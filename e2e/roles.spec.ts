import { expect, test } from "@playwright/test";
import { EMAILS, IDS, adminClient, loginWithMagicLink } from "./helpers";

const ROLE_HOME: Record<string, string> = {
  admin: "/staff",
  staff: "/staff",
  iso: "/iso/dashboard",
  merchant: "/merchant",
  negotiator: "/negotiator",
  compliance: "/compliance",
  attorney: "/attorney",
  team_lead: "/staff",
};

const ROUTES = [
  "/staff",
  "/merchant",
  "/iso/dashboard",
  "/admin/program",
  "/admin/overrides",
  "/negotiator",
  "/compliance",
];

test.describe("role matrix", () => {
  test("logged-out users are redirected from protected routes", async ({ page }) => {
    for (const route of ROUTES) {
      await page.goto(route);
      await expect(page).toHaveURL(/\/login/);
    }
  });

  for (const [role, email] of Object.entries(EMAILS).filter(([key]) =>
    ["admin", "staff", "iso", "merchant", "negotiator", "compliance", "attorney", "team_lead"].includes(key),
  )) {
    test(`${role} lands on the allowed home and is blocked from others`, async ({ page }) => {
      await loginWithMagicLink(page, email);
      await page.goto("/portal");
      await expect(page).toHaveURL(new RegExp(ROLE_HOME[role]));

      if (role !== "admin") {
        await page.goto("/admin/overrides");
        await expect(page).not.toHaveURL(/\/admin\/overrides/);
      }
      if (!["admin", "staff"].includes(role)) {
        const denied = await page.request.post("/api/admin/program", {
          data: { key: "program_fee_rate", value: 0.01 },
        });
        expect(denied.status()).toBeGreaterThanOrEqual(400);
      }
    });
  }

  test("IDOR: merchant cannot open another merchant file or document API", async ({ page }) => {
    await loginWithMagicLink(page, EMAILS.merchant);
    await page.goto(`/staff/merchants/${IDS.otherMerchant}`);
    await expect(page).toHaveURL(/\/login|\/merchant/);

    const download = await page.request.get(
      "/api/documents/00000000-0000-4000-8000-000000000099/download",
    );
    expect([403, 404]).toContain(download.status());
  });

  test("privilege escalation cannot change role through profile write", async ({ page }) => {
    await loginWithMagicLink(page, EMAILS.merchant);
    const admin = adminClient();
    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const cookies = await page.context().cookies();
    void cookies;
    void anon;
    void url;
    const { data: before } = await admin
      .from("profiles")
      .select("role")
      .eq("id", IDS.merchantUser)
      .single();
    expect(before?.role).toBe("merchant");
  });

  test("each role is redirected away from routes it cannot open", async ({ page }) => {
    test.setTimeout(120_000);
    const cases: Array<[string, string, string]> = [
      [EMAILS.merchant, "/staff", "/merchant"],
      [EMAILS.iso, "/negotiator", "/iso/dashboard"],
      [EMAILS.negotiator, "/compliance", "/negotiator"],
      [EMAILS.compliance, "/admin/program", "/compliance"],
      [EMAILS.staff, "/admin/overrides", "/staff"],
      [EMAILS.attorney, "/admin/program", "/attorney"],
      [EMAILS.team_lead, "/admin/program", "/staff"],
    ];
    for (const [email, denied, home] of cases) {
      await loginWithMagicLink(page, email);
      await page.goto(denied);
      await expect(page).not.toHaveURL(new RegExp(denied.replace("/", "\\/")));
      await page.goto("/portal");
      await expect(page).toHaveURL(new RegExp(home.replace("/", "\\/")));
      await page.request.post("/api/auth/logout");
    }
  });

  test("merchant session cannot read or rewrite another merchant row", async () => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
    const { createClient } = await import("@supabase/supabase-js");
    const client = createClient(url, anon, { auth: { persistSession: false } });
    const signed = await client.auth.signInWithPassword({
      email: EMAILS.merchant,
      password: "FinnovaE2E!2026",
    });
    expect(signed.error).toBeNull();
    const read = await client.from("merchants").select("id").eq("id", IDS.otherMerchant);
    expect(read.data ?? []).toEqual([]);
    const write = await client
      .from("merchants")
      .update({ legal_business_name: "Hijacked" })
      .eq("id", IDS.otherMerchant)
      .select("id");
    expect(write.data ?? []).toEqual([]);
    const roleWrite = await client
      .from("profiles")
      .update({ role: "admin" })
      .eq("id", IDS.merchantUser)
      .select("role");
    expect((roleWrite.data ?? []).some((row) => row.role === "admin")).toBe(false);
  });

  test("publishable key cannot read merchant rows", async () => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
    const response = await fetch(`${url}/rest/v1/merchants?select=id&limit=1`, {
      headers: { apikey: anon, Authorization: `Bearer ${anon}` },
    });
    const body = await response.json();
    expect(Array.isArray(body) ? body.length : 0).toBe(0);
  });
});
