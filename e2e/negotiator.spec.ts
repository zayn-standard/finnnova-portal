import { expect, test } from "@playwright/test";
import { EMAILS, IDS, loginWithMagicLink } from "./helpers";

test.describe("negotiator", () => {
  test("sees assigned files only", async ({ page }) => {
    await loginWithMagicLink(page, EMAILS.negotiator);
    await page.goto("/negotiator");
    await expect(page.getByText("E2E Merchant LLC")).toBeVisible();
    await expect(page.getByText("Other ISO Merchant LLC")).toHaveCount(0);

    await page.goto(`/negotiator/files/${IDS.merchant}`);
    await expect(page.getByRole("heading", { name: "E2E Merchant LLC" })).toBeVisible();

    await page.goto(`/negotiator/files/${IDS.otherMerchant}`);
    await expect(page).toHaveURL(/\/negotiator$/);
    await expect(page.getByText("Other ISO Merchant LLC")).toHaveCount(0);
  });

  test("CSV import accepts a good file and rejects bad ones", async ({ page }) => {
    await loginWithMagicLink(page, EMAILS.negotiator);
    const good = await page.request.post("/api/creditors/import", {
      headers: { "content-type": "text/csv" },
      data: "legal_name,department,phone,email,address,portal_url,source_url\nAcme Funding,collections,3055550100,a@example.com,1 Main,https://example.com,https://example.com\n",
    });
    expect(good.ok(), await good.text()).toBeTruthy();

    const duplicate = await page.request.post("/api/creditors/import", {
      headers: { "content-type": "text/csv" },
      data: "legal_name,department,phone,email,address,portal_url,source_url\nAcme Funding,collections,3055550100,a@example.com,1 Main,https://example.com,https://example.com\n",
    });
    expect(duplicate.ok()).toBeTruthy();

    const malformed = await page.request.post("/api/creditors/import", {
      headers: { "content-type": "text/csv" },
      data: "not,a,valid,header\n,,,\n",
    });
    expect(malformed.status()).toBe(400);

    const huge = "legal_name,department\n" + "Big Creditor,collections\n".repeat(30000);
    const hugeResponse = await page.request.post("/api/creditors/import", {
      headers: { "content-type": "text/csv" },
      data: huge,
    });
    expect(hugeResponse.status()).toBe(413);
  });

  test("outreach stays locked until enrollment is signed", async ({ page }) => {
    await loginWithMagicLink(page, EMAILS.negotiator);
    const locked = await page.request.post("/api/creditors/outreach", {
      data: {
        merchantId: IDS.merchant,
        notes: "Called the funder before enrollment was signed.",
        channel: "call",
      },
    });
    expect(locked.status()).toBeGreaterThanOrEqual(400);
  });

  test("offer cannot be accepted before merchant and compliance approval", async ({ page }) => {
    await loginWithMagicLink(page, EMAILS.negotiator);
    const created = await page.request.post("/api/settlements/approve", {
      data: {
        action: "create",
        merchantId: IDS.merchant,
        debtId: "77777777-7777-4777-8777-777777777777",
        offeredAmount: 1000,
        scheduleText: "One payment",
      },
    });
    expect(created.ok(), await created.text()).toBeTruthy();
    const admin = await import("./helpers").then((mod) => mod.adminClient());
    const { data: offer } = await admin
      .from("settlement_offers")
      .select("id")
      .eq("merchant_id", IDS.merchant)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    expect(offer?.id).toBeTruthy();

    await loginWithMagicLink(page, EMAILS.compliance);
    const accepted = await page.request.post("/api/settlements/approve", {
      data: {
        action: "accept",
        merchantId: IDS.merchant,
        offerId: offer!.id,
      },
    });
    expect(accepted.status()).toBeGreaterThanOrEqual(400);
  });
});
