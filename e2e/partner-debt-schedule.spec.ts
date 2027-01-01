import { expect, test } from "@playwright/test";
import { EMAILS, IDS, adminClient, loginWithMagicLink } from "./helpers";

/**
 * The structured debt schedule: a partner lists a funder on their deal,
 * staff take it into the file, and the partner sees it marked as taken.
 * Partner rows never touch merchant_debts until staff press the button.
 */
test.describe("partner debt schedule", () => {
  const FUNDER = "E2E Funder Co";

  test.afterAll(async () => {
    // Clean up only the rows this suite created, by funder name.
    const admin = adminClient();
    await admin.from("merchant_debts").delete().eq("merchant_id", IDS.merchant).eq("funder_name", FUNDER);
    await admin.from("partner_debt_entries").delete().eq("merchant_id", IDS.merchant).eq("funder_name", FUNDER);
  });

  test("partner lists a funder, staff add it to the file, partner sees it taken", async ({ page }) => {
    await loginWithMagicLink(page, EMAILS.iso);

    // Bad input is refused.
    const bad = await page.request.post(`/api/iso/deals/${IDS.merchant}/debts`, {
      data: { funderName: FUNDER, originalAmount: null, payoffAmount: 0, paymentAmount: 10, paymentFrequency: "daily", secured: false, zeroBalanceLetter: false },
    });
    expect(bad.status()).toBe(400);

    // Another partner's deal is not found.
    const foreign = await page.request.post(`/api/iso/deals/${IDS.otherMerchant}/debts`, {
      data: { funderName: FUNDER, originalAmount: null, payoffAmount: 1000, paymentAmount: 10, paymentFrequency: "daily", secured: false, zeroBalanceLetter: false },
    });
    expect(foreign.status()).toBe(404);

    await page.goto(`/iso/deals/${IDS.merchant}`);
    await expect(page.getByRole("heading", { name: "Debt schedule" })).toBeVisible();
    await page.getByLabel("Funder").fill(FUNDER);
    await page.getByLabel("Original amount").fill("60,000");
    await page.getByLabel("Payoff amount").fill("42000");
    await page.getByLabel("Payment amount").fill("450");
    await page.getByLabel("How often").selectOption("daily");
    await page.getByRole("button", { name: "Add funder" }).click();
    await expect(page.getByText("Added. FinNova can see it now.")).toBeVisible();
    await expect(page.getByRole("cell", { name: FUNDER, exact: true })).toBeVisible();
    await expect(page.getByText("$450.00 daily")).toBeVisible();

    const admin = adminClient();
    const { data: before } = await admin.from("merchant_debts").select("id").eq("merchant_id", IDS.merchant).eq("funder_name", FUNDER);
    expect(before?.length ?? 0).toBe(0);

    // Staff take it into the file.
    await page.context().clearCookies();
    await loginWithMagicLink(page, EMAILS.staff);
    await page.goto(`/staff/merchants/${IDS.merchant}`);
    await expect(page.getByRole("heading", { name: "From the partner" })).toBeVisible();
    await page.getByRole("button", { name: "Add to the file" }).first().click();
    await expect(page.getByText("Added to the file. Check the type and status above.")).toBeVisible();

    const { data: debts } = await admin
      .from("merchant_debts")
      .select("funder_name, current_balance, original_balance, weekly_payment, debt_type, secured")
      .eq("merchant_id", IDS.merchant)
      .eq("funder_name", FUNDER);
    expect(debts?.length).toBe(1);
    expect(Number(debts?.[0].current_balance)).toBe(42000);
    expect(Number(debts?.[0].original_balance)).toBe(60000);
    expect(Number(debts?.[0].weekly_payment)).toBe(2250);
    expect(debts?.[0].debt_type).toBe("working_capital");

    // A second press does nothing more.
    const { data: entry } = await admin
      .from("partner_debt_entries")
      .select("id, promoted_at")
      .eq("merchant_id", IDS.merchant)
      .eq("funder_name", FUNDER)
      .single();
    expect(entry?.promoted_at).toBeTruthy();
    const again = await page.request.post("/api/staff/debts/promote", { data: { entryId: entry?.id } });
    expect(again.status()).toBe(409);

    // The partner sees it taken and cannot remove it or promote anything.
    await page.context().clearCookies();
    await loginWithMagicLink(page, EMAILS.iso);
    await page.goto(`/iso/deals/${IDS.merchant}`);
    await expect(page.getByText("In the file", { exact: false }).first()).toBeVisible();
    const remove = await page.request.delete(`/api/iso/deals/${IDS.merchant}/debts`, { data: { entryId: entry?.id } });
    expect(remove.status()).toBe(409);
    const promote = await page.request.post("/api/staff/debts/promote", { data: { entryId: entry?.id } });
    expect(promote.status()).toBe(403);
  });
});
