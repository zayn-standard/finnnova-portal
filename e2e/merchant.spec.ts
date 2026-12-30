import { expect, test } from "@playwright/test";
import {
  EMAILS,
  ENROLLMENT_PAYLOADS,
  adminClient,
  loginWithMagicLink,
  qualificationPayload,
  qualify,
} from "./helpers";

const ORDER = [
  "sales_close",
  "disclosures",
  "verbal_yes",
  "signer_verification",
  "zoom_onboarding",
  "esign",
  "reliant_handoff",
  "citadel_setup",
  "outstanding_documents",
  "weekly_draw",
];

test.describe("merchant enrollment", () => {
  test("cannot skip ahead and can resume after refresh", async ({ page, browser, request }) => {
    test.setTimeout(120_000);
    const suffix = `enroll${Date.now()}`;
    const email = `enroll-${suffix}@e2e.finnova.test`;
    const admin = adminClient();
    const created = await admin.auth.admin.createUser({
      email,
      email_confirm: true,
      password: "FinnovaE2E!2026",
    });
    expect(created.error).toBeNull();

    const payload = qualificationPayload({
      suffix,
      businessEmail: email,
      ownerEmail: email,
    });
    const qualified = await qualify(request, payload);
    expect(await qualified.json()).toMatchObject({ ok: true, qualified: true });
    const { data: merchant } = await admin
      .from("merchants")
      .select("id")
      .eq("business_email", email)
      .maybeSingle();
    expect(merchant?.id).toBeTruthy();
    const merchantId = merchant!.id;

    await loginWithMagicLink(page, EMAILS.staff);
    const skip = await page.request.post("/api/enrollment/complete", {
      data: { merchantId, step: "esign", esignConfirmed: true },
    });
    expect(skip.status()).toBeGreaterThanOrEqual(400);

    await page.goto(`/staff/merchants/${merchantId}?step=esign`);
    await expect(page.getByText("Sales close and plan review")).toBeVisible();
    await expect(page.getByText("Locked until the previous step is complete").first()).toBeVisible();
    await page.reload();
    await expect(page.getByText("Sales close and plan review")).toBeVisible();

    const sales = await page.request.post("/api/enrollment/complete", {
      data: { merchantId, step: "sales_close", ...ENROLLMENT_PAYLOADS.sales_close },
    });
    expect(sales.ok()).toBeTruthy();

    const merchantPage = await browser.newPage();
    await loginWithMagicLink(merchantPage, email);
    const { data: linked } = await admin
      .from("merchants")
      .select("profile_id")
      .eq("id", merchantId)
      .maybeSingle();
    expect(linked?.profile_id).toBe(created.data.user?.id);

    const disclosures = await merchantPage.request.post("/api/enrollment/complete", {
      data: {
        merchantId,
        step: "disclosures",
        ...ENROLLMENT_PAYLOADS.disclosures,
      },
    });
    expect(disclosures.ok(), await disclosures.text()).toBeTruthy();

    const { data: acceptance } = await admin
      .from("disclosure_acceptances")
      .select("accepted_at, ip_address, user_agent, disclosure_version_id")
      .eq("merchant_id", merchantId)
      .maybeSingle();
    expect(acceptance?.accepted_at).toBeTruthy();
    expect(acceptance?.ip_address).toBeTruthy();
    expect(acceptance?.user_agent).toBeTruthy();
    expect(acceptance?.disclosure_version_id).toBeTruthy();
    const { data: disclosureVersion } = await admin
      .from("disclosure_versions")
      .select("version, title")
      .eq("id", acceptance!.disclosure_version_id)
      .maybeSingle();
    expect(disclosureVersion?.version).toBe("v1.0");
    expect(disclosureVersion?.title).toBe("FinNova Relief Program Disclosure");

    for (const step of ORDER.slice(2)) {
      const extra: Record<string, unknown> = { ...ENROLLMENT_PAYLOADS[step] };
      if (step === "verbal_yes") {
        extra.recordingStoragePath = await uploadEnrollmentFile(page, merchantId, "recording", "verbal.wav", "audio/wav");
      }
      if (step === "signer_verification") {
        extra.idDocumentStoragePath = await uploadEnrollmentFile(page, merchantId, "id", "id.pdf", "application/pdf");
      }
      if (step === "esign") {
        extra.signedPacketPath = await uploadEnrollmentFile(page, merchantId, "signed_packet", "signed.pdf", "application/pdf");
      }
      const response = await page.request.post("/api/enrollment/complete", {
        data: { merchantId, step, ...extra },
      });
      expect(response.ok(), `${step} ${await response.text()}`).toBeTruthy();
    }

    await merchantPage.goto("/merchant");
    await merchantPage.goBack();
    await merchantPage.close();
  });
});

async function uploadEnrollmentFile(
  page: import("@playwright/test").Page,
  merchantId: string,
  kind: string,
  name: string,
  mimeType: string,
) {
  const response = await page.request.post("/api/enrollment/upload", {
    multipart: {
      merchantId,
      kind,
      file: {
        name,
        mimeType,
        buffer: Buffer.from(kind === "recording" ? "RIFF" : "%PDF-1.4 e2e"),
      },
    },
  });
  expect(response.ok(), await response.text()).toBeTruthy();
  const body = (await response.json()) as { storagePath: string };
  return body.storagePath;
}
