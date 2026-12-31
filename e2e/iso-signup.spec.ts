import { expect, test } from "@playwright/test";
import { adminClient, confirmIsoSignup } from "./helpers";

const PASSWORD = "FinnovaE2E!2026";

async function fillApply(page: import("@playwright/test").Page, email: string) {
  await page.goto("/iso/apply");
  await page.getByLabel("Full name").fill("Pat Partner");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Phone").fill("3055550144");
  await page.getByLabel("Password").fill(PASSWORD);
  await page.waitForTimeout(900);
  await page.locator("select[name=signupSource]").selectOption("ad");
  await page.getByRole("button", { name: "Create account" }).click();
}

test.describe("ISO self-serve signup", () => {
  test("Washington partners cannot finish company onboarding", async ({ page }) => {
    const email = `iso-wa-${Date.now()}@e2e.finnova.test`;
    await fillApply(page, email);
    await confirmIsoSignup(page, email, PASSWORD);
    await page.getByPlaceholder("Legal company name").fill("WA Desk LLC");
    await page.getByPlaceholder("Entity type").fill("LLC");
    await page.locator("select[name=state]").selectOption("WA");
    await page.getByPlaceholder("Principal address").fill("100 Pine St Seattle WA");
    await page.getByPlaceholder("Years in business").fill("4");
    await page.getByPlaceholder("Your role or title").fill("Owner");
    await page.getByRole("button", { name: "Save and continue" }).click();
    await expect(
      page.getByText("FinNova cannot onboard referral partners based in Washington, New Jersey, or Pennsylvania."),
    ).toBeVisible();
  });

  test("a Florida partner can sign, submit a deal, add payout paperwork, and open Home", async ({ page }) => {
    const stamp = Date.now();
    const email = `iso-ok-${stamp}@e2e.finnova.test`;
    await fillApply(page, email);
    await confirmIsoSignup(page, email, PASSWORD);

    await page.getByPlaceholder("Legal company name").fill("Harbor Desk LLC");
    await page.getByPlaceholder("Entity type").fill("LLC");
    await page.locator("select[name=state]").selectOption("FL");
    await page.getByPlaceholder("Principal address").fill("100 Main St Miami FL");
    await page.getByPlaceholder("Years in business").fill("5");
    await page.getByPlaceholder("Your role or title").fill("Owner");
    await page.getByRole("button", { name: "Save and continue" }).click();
    await page.waitForURL("**/iso/onboarding/book");

    await page.getByLabel("Short-term working capital").check();
    await page.getByPlaceholder("Business owners you talk to per month").fill("12");
    await page.getByLabel("Referrals").check();
    await page.getByPlaceholder("Estimated deals per month").fill("2");
    await page.getByRole("button", { name: "Save and continue" }).click();
    await page.waitForURL("**/iso/onboarding/agreement");

    await page.getByLabel("I consent to electronic records and electronic signatures under ESIGN and UETA.").check();
    await page.getByPlaceholder("Type your full legal name").fill("Pat Partner");
    await page.getByRole("button", { name: "I agree and sign" }).click();
    await page.waitForURL("**/iso/onboarding/done");
    await expect(page.getByText("Your referral link is live")).toBeVisible();

    await page.getByRole("link", { name: "Submit your first deal" }).click();
    await page.waitForURL("**/iso/deals/new");
    await page.locator("input[name=businessName]").fill(`Deal Co ${stamp}`);
    await page.locator("input[name=ownerName]").fill("Morgan Owner");
    await page.locator("input[name=phone]").fill("3055550188");
    await page.locator("input[name=email]").fill(`deal-${stamp}@e2e.finnova.test`);
    await page.locator("select[name=state]").selectOption("FL");
    await page.locator("input[name=estimatedDebt]").fill("80000");
    await page.getByLabel(/agreed to be contacted/i).check();
    await page.waitForTimeout(900);
    await page.getByRole("button", { name: "Submit the deal" }).click();
    await expect(page.getByText("Deal submitted. The merchant gets a link to start")).toBeVisible();

    // W-9 and payout details are not required before the first deal; they open any time from Home.
    await page.goto("/iso/onboarding/w9");
    await expect(page.getByRole("heading", { level: 1, name: "W-9" })).toBeVisible();
    await page.getByLabel("Name", { exact: true }).fill("Pat Partner");
    await page.getByLabel("Entity type").fill("LLC");
    await page.getByLabel("Address", { exact: true }).fill("100 Main St");
    await page.getByLabel("City").fill("Miami");
    await page.getByLabel("State", { exact: true }).fill("FL");
    await page.getByLabel("ZIP").fill("33101");
    await page.getByLabel("TIN").fill("123456789");
    await page.getByLabel("I certify the W-9 information under penalties of perjury.").check();
    await page.getByLabel("Type your signature").fill("Pat Partner");
    await page.getByRole("button", { name: "Save W-9" }).click();
    await page.waitForURL("**/iso/onboarding/payout");

    await page.getByPlaceholder("Bank name").fill("Test Bank");
    await page.getByPlaceholder("Routing number").fill("021000021");
    await page.getByPlaceholder("Account number").fill("123456789");
    await page.getByLabel("I authorize FinNova to deposit ISO commissions to this account.").check();
    await page.getByRole("button", { name: "Save payout details" }).click();
    await page.waitForURL("**/iso/dashboard");

    const admin = adminClient();
    const { data: iso } = await admin
      .from("isos")
      .select("id, status, agreement_on_file, referral_code, commission_rate, tier_code")
      .eq("email_normalized", email)
      .maybeSingle();
    expect(iso?.status).toBe("active");
    expect(iso?.agreement_on_file).toBe(true);
    expect(Number(iso?.commission_rate)).toBe(0.15);
    expect(iso?.tier_code).toBe("standard");

    const referral = await page.request.get(`/api/referral/${iso!.referral_code}`);
    expect(await referral.json()).toMatchObject({ ok: true, status: "active" });

    await page.goto("/iso/dashboard");
    await expect(page.getByRole("heading", { level: 1, name: /Welcome back/ })).toBeVisible();
    await expect(page.getByRole("link", { name: "Submit a deal" }).first()).toBeVisible();
    // The first-sign-in tour opens on step 1 until the partner skips or finishes it.
    await expect(page.getByRole("heading", { name: "Send a deal two ways" })).toBeVisible();
    await expect(page.getByText("Finish setting up")).toHaveCount(0);
  });
});
