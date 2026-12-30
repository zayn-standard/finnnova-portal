import { expect, test } from "@playwright/test";
import { addBusinessDays } from "../lib/compliance/clocks";
import { EMAILS, IDS, adminClient, loginWithMagicLink } from "./helpers";

test.describe("upkeep", () => {
  test("staff can record ledger events and compliance clocks", async ({ page }) => {
    await loginWithMagicLink(page, EMAILS.staff);
    await page.goto(`/staff/merchants/${IDS.merchant}`);
    await expect(page.getByText("Weekly payment ledger")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Citadel Business Legal Plan" })).toBeVisible();

    const admin = adminClient();
    const { data: payment } = await admin
      .from("weekly_payments")
      .insert({
        merchant_id: IDS.merchant,
        scheduled_for: "2026-12-30",
        amount: 1000,
        status: "scheduled",
      })
      .select("id")
      .single();

    const cleared = await page.request.post("/api/payments/clear", {
      data: { paymentId: payment!.id, action: "clear" },
    });
    expect(cleared.ok(), await cleared.text()).toBeTruthy();

    const { data: clearedRow } = await admin
      .from("weekly_payments")
      .select("status, fee_collected")
      .eq("id", payment!.id)
      .single();
    expect(clearedRow?.status).toBe("cleared");
    expect(Number(clearedRow?.fee_collected)).toBe(330);

    const returned = await page.request.post("/api/payments/clear", {
      data: { paymentId: payment!.id, action: "return" },
    });
    expect(returned.ok(), await returned.text()).toBeTruthy();
  });

  test("cancellation refund window and complaint clock", async ({ page }) => {
    const admin = adminClient();
    await loginWithMagicLink(page, EMAILS.compliance);
    const before = new Date();
    const complaint = await page.request.post("/api/complaints", {
      data: {
        merchantId: IDS.merchant,
        concern: "Merchant asked for a written status update.",
        channel: "email",
      },
    });
    expect(complaint.ok(), await complaint.text()).toBeTruthy();
    const { data: complaintRow } = await admin
      .from("complaints")
      .select("created_at, reliant_notice_due_at")
      .eq("merchant_id", IDS.merchant)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const received = new Date(String(complaintRow?.created_at));
    const due = new Date(String(complaintRow?.reliant_notice_due_at));
    const expected = addBusinessDays(received, 3);
    expect(Math.abs(due.getTime() - expected.getTime())).toBeLessThan(10_000);
    expect(due.getTime()).toBeGreaterThan(before.getTime());

    await admin
      .from("merchants")
      .update({ enrolled_at: new Date().toISOString() })
      .eq("id", IDS.merchant);
    await admin.from("weekly_payments").insert({
      merchant_id: IDS.merchant,
      scheduled_for: "2026-12-27",
      amount: 1000,
      status: "cleared",
      fee_collected: 330,
      settlement_credit: 670,
    });

    await loginWithMagicLink(page, EMAILS.staff);
    const inside = await page.request.post("/api/cancellations", {
      data: { merchantId: IDS.merchant, reason: "Merchant requested cancellation." },
    });
    expect(inside.ok(), await inside.text()).toBeTruthy();
    const { data: insideRow } = await admin
      .from("cancellation_requests")
      .select("within_refund_window, refund_amount, clawback_amount")
      .eq("merchant_id", IDS.merchant)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    expect(insideRow?.within_refund_window).toBe(true);
    expect(Number(insideRow?.refund_amount)).toBeGreaterThan(0);
    expect(Number(insideRow?.clawback_amount)).toBeGreaterThan(0);

    const oldSigned = new Date();
    oldSigned.setUTCDate(oldSigned.getUTCDate() - 20);
    await admin
      .from("merchants")
      .update({ enrolled_at: oldSigned.toISOString() })
      .eq("id", IDS.otherMerchant);
    const outside = await page.request.post("/api/cancellations", {
      data: { merchantId: IDS.otherMerchant, reason: "Merchant requested cancellation." },
    });
    expect(outside.ok(), await outside.text()).toBeTruthy();
    const { data: outsideRow } = await admin
      .from("cancellation_requests")
      .select("within_refund_window, refund_amount")
      .eq("merchant_id", IDS.otherMerchant)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    expect(outsideRow?.within_refund_window).toBe(false);
    expect(Number(outsideRow?.refund_amount)).toBe(0);
  });

  test("legal hold can be set by compliance", async ({ page }) => {
    await loginWithMagicLink(page, EMAILS.compliance);
    const response = await page.request.post("/api/retention", {
      data: {
        merchantId: IDS.merchant,
        legalHold: true,
        holdReason: "Preserve the file for a pending review.",
      },
    });
    expect(response.ok(), await response.text()).toBeTruthy();
    const admin = adminClient();
    const { data } = await admin
      .from("merchants")
      .select("legal_hold")
      .eq("id", IDS.merchant)
      .single();
    expect(data?.legal_hold).toBe(true);

    const deletion = await admin.from("merchants").delete().eq("id", IDS.merchant);
    expect(deletion.error).toBeTruthy();
  });
});
