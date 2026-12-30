import { expect, test } from "@playwright/test";
import {
  EMAILS,
  IDS,
  adminClient,
  loginWithMagicLink,
  qualificationPayload,
  qualify,
} from "./helpers";

test.describe("review fixes", () => {
  test("repeat qualification does not hand the existing plan to a new visitor", async ({
    request,
    playwright,
  }) => {
    const payload = qualificationPayload({ suffix: `reuse${Date.now()}` });
    const first = await qualify(request, payload);
    expect(await first.json()).toMatchObject({ ok: true, qualified: true });

    const stranger = await playwright.request.newContext({
      baseURL: process.env.PLAYWRIGHT_BASE_URL || "http://localhost:3010",
    });
    const second = await stranger.post("/api/qualify", { data: payload });
    expect(await second.json()).toMatchObject({ ok: true, qualified: true, existingFile: true });
    const plan = await stranger.get("/qualify/plan");
    expect(plan.url()).toContain("/qualify");
    expect(await plan.text()).not.toContain("Review the plan and cost sheet");
    await stranger.dispose();
  });

  test("resume restores the status from before the hold", async ({ page }) => {
    const admin = adminClient();
    await admin
      .from("merchants")
      .update({ enrollment_status: "enrolling", hold_reason: null })
      .eq("id", IDS.otherMerchant);
    await loginWithMagicLink(page, EMAILS.staff);
    const held = await page.request.post("/api/merchants/status", {
      data: { merchantId: IDS.otherMerchant, action: "hold", reason: "Waiting on documents." },
    });
    expect(held.ok(), await held.text()).toBeTruthy();
    const resumed = await page.request.post("/api/merchants/status", {
      data: { merchantId: IDS.otherMerchant, action: "resume", reason: "Documents received." },
    });
    expect(resumed.ok(), await resumed.text()).toBeTruthy();
    const { data } = await admin
      .from("merchants")
      .select("enrollment_status")
      .eq("id", IDS.otherMerchant)
      .maybeSingle();
    expect(data?.enrollment_status).toBe("enrolling");

    const again = await page.request.post("/api/merchants/status", {
      data: { merchantId: IDS.otherMerchant, action: "resume", reason: "Already open." },
    });
    expect(again.status()).toBeGreaterThanOrEqual(400);
  });

  test("staff can schedule a payment, assign a negotiator, and move a debt", async ({ page }) => {
    await loginWithMagicLink(page, EMAILS.staff);
    const scheduled = await page.request.post("/api/payments/schedule", {
      data: {
        merchantId: IDS.merchant,
        amount: 2500,
        scheduledFor: "2026-12-31",
      },
    });
    expect(scheduled.ok(), await scheduled.text()).toBeTruthy();

    const assigned = await page.request.post("/api/merchants/assign", {
      data: { merchantId: IDS.merchant, negotiatorId: IDS.negotiator },
    });
    expect(assigned.ok(), await assigned.text()).toBeTruthy();

    const moved = await page.request.post("/api/debts/status", {
      data: { debtId: "77777777-7777-4777-8777-777777777777", status: "in_negotiation" },
    });
    expect(moved.ok(), await moved.text()).toBeTruthy();

    const admin = adminClient();
    const { data: payment } = await admin
      .from("weekly_payments")
      .select("status, amount")
      .eq("merchant_id", IDS.merchant)
      .eq("scheduled_for", "2026-12-31")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    expect(payment?.status).toBe("scheduled");
    const { data: merchant } = await admin
      .from("merchants")
      .select("assigned_negotiator_id")
      .eq("id", IDS.merchant)
      .maybeSingle();
    expect(merchant?.assigned_negotiator_id).toBe(IDS.negotiator);
  });

  test("listed admin email is promoted on first login", async ({ page }) => {
    const email = process.env.FINNOVA_ADMIN_EMAILS || "bootstrap-admin@e2e.finnova.test";
    await loginWithMagicLink(page, email);
    await page.goto("/admin/overrides");
    await expect(page.getByRole("heading", { name: /override/i })).toBeVisible();
    const admin = adminClient();
    const { data: profile } = await admin.from("profiles").select("role").eq("email", email).maybeSingle();
    expect(profile?.role).toBe("admin");
    const { data: audit } = await admin
      .from("audit_logs")
      .select("action")
      .eq("action", "admin.bootstrap")
      .limit(1);
    expect(audit?.length).toBeGreaterThan(0);
  });

  test("cleared draft and closed refund window unlock outreach", async ({ page }) => {
    const admin = adminClient();
    const { data: previous } = await admin
      .from("program_settings")
      .select("value")
      .eq("key", "outreach_start_rule")
      .maybeSingle();
    await admin
      .from("program_settings")
      .update({ value: "cleared_draft_and_window" })
      .eq("key", "outreach_start_rule");
    const signedAt = new Date();
    signedAt.setUTCDate(signedAt.getUTCDate() - 14);
    await admin
      .from("merchants")
      .update({ enrolled_at: signedAt.toISOString() })
      .eq("id", IDS.merchant);
    await admin.from("step_completions").upsert(
      { merchant_id: IDS.merchant, step_key: "esign" },
      { onConflict: "merchant_id,step_key" },
    );
    const { data: payment } = await admin
      .from("weekly_payments")
      .insert({
        merchant_id: IDS.merchant,
        scheduled_for: "2026-12-20",
        amount: 1000,
        status: "scheduled",
      })
      .select("id")
      .single();
    await loginWithMagicLink(page, EMAILS.staff);
    const cleared = await page.request.post("/api/payments/clear", {
      data: { paymentId: payment!.id, action: "clear" },
    });
    expect(cleared.ok(), await cleared.text()).toBeTruthy();

    await loginWithMagicLink(page, EMAILS.negotiator);
    try {
      const outreach = await page.request.post("/api/creditors/outreach", {
        data: {
          merchantId: IDS.merchant,
          notes: "Window closed and first draft cleared.",
          channel: "call",
        },
      });
      expect(outreach.ok(), await outreach.text()).toBeTruthy();
    } finally {
      await admin
        .from("program_settings")
        .update({ value: previous?.value ?? "after_zoom_onboarding" })
        .eq("key", "outreach_start_rule");
      await admin.from("merchants").update({ enrolled_at: null }).eq("id", IDS.merchant);
      await admin.from("step_completions").delete().eq("merchant_id", IDS.merchant).eq("step_key", "esign");
    }
  });
});
