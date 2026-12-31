import { expect, type APIRequestContext, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { createHmac } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const TOTP_STORE = "/tmp/finnova-e2e-totp.json";

function readTotpStore(): Record<string, string> {
  try {
    return JSON.parse(readFileSync(TOTP_STORE, "utf8")) as Record<string, string>;
  } catch {
    return {};
  }
}

function saveTotpSecret(email: string, secret: string) {
  const store = readTotpStore();
  store[email] = secret;
  writeFileSync(TOTP_STORE, JSON.stringify(store));
}

export const PASSWORD = "FinnovaE2E!2026";

export const IDS = {
  admin: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  staff: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  isoUser: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
  merchantUser: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
  negotiator: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
  compliance: "ffffffff-ffff-4fff-8fff-ffffffffffff",
  foundingIso: "11111111-1111-4111-8111-111111111111",
  pendingIso: "22222222-2222-4222-8222-222222222222",
  otherIso: "44444444-4444-4444-8444-444444444444",
  merchant: "33333333-3333-4333-8333-333333333333",
  otherMerchant: "55555555-5555-4555-8555-555555555555",
};

export const EMAILS = {
  admin: "admin@e2e.finnova.test",
  staff: "staff@e2e.finnova.test",
  iso: "iso@e2e.finnova.test",
  merchant: "merchant@e2e.finnova.test",
  negotiator: "negotiator@e2e.finnova.test",
  compliance: "compliance@e2e.finnova.test",
  otherIso: "iso-other@e2e.finnova.test",
  otherMerchant: "merchant-other@e2e.finnova.test",
  attorney: "attorney@e2e.finnova.test",
  team_lead: "lead@e2e.finnova.test",
};

export function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error("E2E Supabase env is not configured");
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function decodeMailLink(value: string) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&#38;/g, "&")
    .replace(/&quot;/g, '"');
}

async function mailpitMessages(mailpit: string) {
  const inbox = await fetch(`${mailpit}/api/v1/messages`);
  const body = (await inbox.json()) as {
    messages?: Array<{ ID: string; To?: Array<{ Address: string }> }>;
  };
  return body.messages ?? [];
}

export async function confirmIsoSignup(page: Page, email: string, password: string) {
  await page.waitForURL(
    (url) => url.pathname === "/iso/apply/check-email" || url.pathname === "/iso/onboarding/company",
  );
  if (page.url().includes("/iso/onboarding/company")) {
    return;
  }
  await expect(page.getByRole("heading", { name: "Confirm your email" })).toBeVisible();
  const admin = adminClient();
  const redirectTo = `${process.env.PLAYWRIGHT_BASE_URL || "http://localhost:3010"}/auth/callback?next=/iso/onboarding/company`;
  const generated = await admin.auth.admin.generateLink({
    type: "signup",
    email,
    password,
    options: { redirectTo },
  });
  let link = generated.data.properties?.action_link ?? null;
  if (!link) {
    const magic = await admin.auth.admin.generateLink({
      type: "magiclink",
      email,
      options: { redirectTo },
    });
    link = magic.data.properties?.action_link ?? null;
  }
  if (!link) {
    throw new Error(
      `Confirmation link for ${email} was not generated: ${generated.error?.message ?? "unknown error"}`,
    );
  }
  await page.goto(link);
  await page.waitForURL("**/iso/onboarding/company", { timeout: 20_000 });
}

export async function loginWithMagicLink(page: Page, email: string) {
  const mailpit = process.env.MAILPIT_URL || "http://127.0.0.1:54324";
  const seen = new Set(
    (await mailpitMessages(mailpit))
      .filter((message) => (message.To ?? []).some((recipient) => recipient.Address === email))
      .map((message) => message.ID),
  );
  let response = await page.request.post("/api/auth/magic-link", {
    data: { email },
  });
  for (let attempt = 0; attempt < 6 && !response.ok(); attempt += 1) {
    await page.waitForTimeout(1000);
    response = await page.request.post("/api/auth/magic-link", {
      data: { email },
    });
  }
  expect(response.ok(), await response.text()).toBeTruthy();
  let link: string | null = null;
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const match = (await mailpitMessages(mailpit)).find(
      (message) =>
        !seen.has(message.ID) &&
        (message.To ?? []).some((recipient) => recipient.Address === email),
    );
    if (match) {
      const detail = await fetch(`${mailpit}/api/v1/message/${match.ID}`);
      const message = (await detail.json()) as { HTML?: string; Text?: string };
      const haystack = decodeMailLink(`${message.Text ?? ""}\n${message.HTML ?? ""}`);
      const found = haystack.match(/https?:\/\/[^\s"'<>]+/g) ?? [];
      link =
        found.find((item) => item.includes("/auth/v1/verify") || item.includes("token=")) ??
        null;
      if (link) break;
    }
    await page.waitForTimeout(500);
  }
  if (!link) {
    throw new Error(`Magic link for ${email} was not found in Mailpit`);
  }
  await page.goto(link);
  await page.waitForURL((url) => !url.pathname.startsWith("/login") && !url.pathname.startsWith("/auth/"), {
    timeout: 20_000,
  });
  if (page.url().includes("/mfa")) {
    await completeStaffMfa(page, email);
  }
}

function base32decode(secret: string) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const char of secret.replace(/=+$/g, "").toUpperCase()) {
    const value = alphabet.indexOf(char);
    if (value < 0) continue;
    bits += value.toString(2).padStart(5, "0");
  }
  const bytes: number[] = [];
  for (let index = 0; index + 8 <= bits.length; index += 8) {
    bytes.push(Number.parseInt(bits.slice(index, index + 8), 2));
  }
  return Buffer.from(bytes);
}

function totp(secret: string) {
  const counter = Math.floor(Date.now() / 1000 / 30);
  const buffer = Buffer.alloc(8);
  buffer.writeBigUInt64BE(BigInt(counter));
  const hmac = createHmac("sha1", base32decode(secret)).update(buffer).digest();
  const offset = hmac[hmac.length - 1] & 0xf;
  const code = (hmac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return String(code).padStart(6, "0");
}

async function completeStaffMfa(page: Page, email: string) {
  await expect(page.getByLabel("Authenticator code")).toBeVisible({ timeout: 15_000 });
  const secretNode = page.getByTestId("totp-secret");
  let secret = readTotpStore()[email] || "";
  if (!secret) {
    await secretNode.waitFor({ state: "visible", timeout: 15_000 });
    secret = (await secretNode.textContent())?.trim() || "";
    if (secret) saveTotpSecret(email, secret);
  }
  if (!secret) {
    throw new Error(`No TOTP secret stored for ${email}`);
  }
  await page.getByLabel("Authenticator code").fill(totp(secret));
  await page.getByRole("button", { name: "Verify" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/mfa"), { timeout: 20_000 });
}

export function qualificationPayload(overrides: Record<string, unknown> = {}) {
  const suffix = String(overrides.suffix ?? Date.now());
  delete overrides.suffix;
  return {
    legalBusinessName: `E2E Co ${suffix}`,
    dbaName: "",
    ein: `12-${suffix.slice(-7).padStart(7, "0")}`,
    businessPhone: "3055550100",
    businessEmail: `biz-${suffix}@e2e.finnova.test`,
    industry: "Retail",
    yearsInBusiness: 4,
    monthlyRevenue: 80000,
    businessAddress: {
      line1: "100 Main St",
      line2: "",
      city: "Miami",
      state: "FL",
      zip: "33101",
    },
    entities: [
      {
        legalName: `E2E Co ${suffix}`,
        dbaName: "",
        ein: `12-${suffix.slice(-7).padStart(7, "0")}`,
        entityType: "LLC",
        stateOfFormation: "FL",
        address: {
          line1: "100 Main St",
          line2: "",
          city: "Miami",
          state: "FL",
          zip: "33101",
        },
        isPrimary: true,
      },
    ],
    ownerFirstName: "Pat",
    // Seven digits: four made two tests inside the same ten seconds share an owner key.
    ownerLastName: `Owner${suffix.slice(-7)}`,
    ownerEmail: `owner-${suffix}@e2e.finnova.test`,
    ownerPhone: "3055550111",
    ownerAddress: {
      line1: "100 Main St",
      line2: "",
      city: "Miami",
      state: "FL",
      zip: "33101",
    },
    bankStatementAddresses: [
      {
        bankName: "Test Bank",
        accountLast4: "1234",
        address: {
          line1: "100 Main St",
          line2: "",
          city: "Miami",
          state: "FL",
          zip: "33101",
        },
      },
    ],
    debts: [
      {
        debtType: "working_capital",
        funderName: "Example Funder",
        currentBalance: 80000,
        weeklyPayment: 2500,
        relatedEntityName: "",
      },
    ],
    referralCode: "",
    pendingLawsuit: false,
    otherProgramEnrolled: false,
    ...overrides,
  };
}

export async function qualify(request: APIRequestContext, payload: Record<string, unknown>) {
  return request.post("/api/qualify", { data: payload });
}

export const ENROLLMENT_PAYLOADS: Record<string, Record<string, unknown>> = {
  sales_close: { planReviewed: true },
  disclosures: {
    disclosureAccepted: true,
    disclosureVersionId: "v1.0",
  },
  verbal_yes: {
    zoomLink: "https://zoom.example/e2e",
    attestedScriptRead: true,
  },
  signer_verification: {
    signerFullName: "Evan Merchant",
    signerTitle: "Owner",
    ownershipPercent: 100,
    staffAttested: true,
    staffAttestName: "Kiana",
  },
  zoom_onboarding: {
    zoomScheduledAt: "2026-12-30T15:00:00.000Z",
    zoomAgenda: "Onboarding",
    zoomCompleted: true,
    zoomHost: "Kiana",
  },
  esign: {
    esignProvider: "Manual packet",
    esignEnvelopeId: "ENV-E2E-1",
    esignMarkedSent: true,
    esignMarkedSigned: true,
  },
  wire: {
    wireStatus: "received",
    wireAmount: 1000,
    wireDate: "2026-12-30",
    wireReference: "WIRE-1",
    wirePurpose: "Program funding",
  },
  reliant_handoff: {
    reliantAccountId: "RAM-E2E-1",
    reliantClientId: "CLIENT-E2E-1",
    firstAchDate: "2026-12-30",
    weeklyAmount: 2500,
    reliantOpened: true,
  },
  citadel_setup: { citadelSetupConfirmed: true },
  outstanding_documents: { outstandingDocumentsCleared: true },
  weekly_draw: {
    achDay: "Monday",
    weeklyAmount: 2500,
    weeklyDrawConfirmed: true,
  },
};
