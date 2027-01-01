import { expect, test } from "@playwright/test";
import { EMAILS, IDS, adminClient, loginWithMagicLink, qualificationPayload, qualify } from "./helpers";

test.describe("ISO", () => {
  test("referral codes: valid, invalid, inactive", async ({ page }) => {
    const valid = await page.request.get("/api/referral/FOUNDING1");
    expect(valid.ok()).toBeTruthy();
    expect(await valid.json()).toMatchObject({ ok: true, status: "active" });

    const missing = await page.request.get("/api/referral/NOPE");
    expect(missing.status()).toBe(404);

    const inactive = await page.request.get("/api/referral/PENDING1");
    expect(await inactive.json()).toMatchObject({ ok: false, status: "inactive" });

    const noAgreement = await page.request.get("/api/referral/NOAGREE1");
    expect(await noAgreement.json()).toMatchObject({ ok: false, status: "inactive" });

    for (const code of ["NOW91", "NOACH1"]) {
      const active = await page.request.get(`/api/referral/${code}`);
      expect(await active.json()).toMatchObject({ ok: true, status: "active" });
    }

    // An inactive link lands on the intake form with a plain note and no partner attached.
    await page.context().clearCookies();
    await page.goto("/r/PENDING1");
    await page.waitForURL("**/qualify?ref=inactive");
    await expect(page.getByText("That partner link is not active yet")).toBeVisible();
    const cookies = await page.context().cookies();
    expect(cookies.find((cookie) => cookie.name === "finnova_ref")).toBeUndefined();
  });

  test("attribution sticks from referral through qualification", async ({ page }) => {
    await page.goto("/r/FOUNDING1");
    await page.waitForURL("**/qualify");
    const payload = qualificationPayload({
      suffix: `ref${Date.now()}`,
      referralCode: "FOUNDING1",
    });
    const response = await qualify(page.request, payload);
    expect(await response.json()).toMatchObject({ qualified: true });
    const admin = adminClient();
    const { data } = await admin
      .from("merchants")
      .select("iso_id, referral_code_used")
      .eq("ein", payload.ein)
      .maybeSingle();
    expect(data?.iso_id).toBe(IDS.foundingIso);
    expect(data?.referral_code_used).toBe("FOUNDING1");
  });

  test("ISO dashboard shows only own merchants", async ({ page }) => {
    await loginWithMagicLink(page, EMAILS.iso);
    await page.goto("/iso/dashboard");
    await expect(page.getByText("E2E Merchant LLC")).toBeVisible();
    await expect(page.getByText("Other ISO Merchant LLC")).toHaveCount(0);
  });

  test("a partner cannot open another partner's deal, files, messages, or statement", async ({ page }) => {
    await loginWithMagicLink(page, EMAILS.iso);
    // Own deal opens.
    await page.goto(`/iso/deals/${IDS.merchant}`);
    await expect(page.getByText("E2E Merchant LLC").first()).toBeVisible();
    // Another partner's deal, by changing the address, does not. The app streams the
    // shell before the not-found boundary renders, so assert on the page, not the status.
    await page.goto(`/iso/deals/${IDS.otherMerchant}`);
    await expect(page.getByText(/could not be found/i)).toBeVisible();
    await expect(page.getByText("Other ISO Merchant LLC")).toHaveCount(0);
    // Uploading to it is refused.
    const upload = await page.request.post(`/api/iso/deals/${IDS.otherMerchant}/documents`, {
      multipart: { documentType: "other", file: { name: "note.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF") } },
    });
    expect([403, 404]).toContain(upload.status());
    // Messaging about it is refused.
    const message = await page.request.post("/api/iso/messages", {
      data: { merchantId: IDS.otherMerchant, body: "Hello" },
    });
    expect([403, 404]).toContain(message.status());
    // The statement never names the other partner's deal.
    const statement = await page.request.get("/api/iso/statement?format=csv");
    expect(statement.ok()).toBeTruthy();
    expect(await statement.text()).not.toContain("Other ISO Merchant LLC");
  });

  test("leaderboard shows display names only", async ({ page }) => {
    await loginWithMagicLink(page, EMAILS.iso);
    await page.goto("/iso/leaderboard");
    await expect(page.getByText("Display names only")).toBeVisible();
    await expect(page.getByText("Founding Desk").first()).toBeVisible();
    await expect(page.getByText("E2E Other ISO")).toHaveCount(0);
    await expect(page.getByText("Other Desk")).toHaveCount(0);
    await expect(page.getByText("E2E Merchant LLC")).toHaveCount(0);
  });

  test("commission, reversal, tiers, cap, and statement reconcile", async ({ page }) => {
    const admin = adminClient();
    await loginWithMagicLink(page, EMAILS.staff);
    const { data: payment, error } = await admin
      .from("weekly_payments")
      .insert({
        merchant_id: IDS.merchant,
        scheduled_for: "2026-12-29",
        amount: 1000,
        status: "scheduled",
      })
      .select("id")
      .single();
    expect(error).toBeNull();

    const cleared = await page.request.post("/api/payments/clear", {
      data: { paymentId: payment!.id, action: "clear" },
    });
    expect(cleared.ok(), await cleared.text()).toBeTruthy();

    const { data: accrual } = await admin
      .from("commission_ledger")
      .select("commission_amount, commission_rate, fee_collected, entry_type")
      .eq("weekly_payment_id", payment!.id)
      .eq("entry_type", "accrual")
      .maybeSingle();
    expect(Number(accrual?.fee_collected)).toBe(330);
    expect(Number(accrual?.commission_rate)).toBe(0.2);
    expect(Number(accrual?.commission_amount)).toBe(66);

    await loginWithMagicLink(page, EMAILS.iso);
    const statement = await page.request.get("/api/iso/statement?format=csv");
    expect(statement.ok()).toBeTruthy();
    const csv = await statement.text();
    const { data: ledgerRows } = await admin
      .from("commission_ledger")
      .select("commission_amount")
      .eq("iso_id", IDS.foundingIso);
    const ledgerTotal = (ledgerRows ?? []).reduce(
      (sum, row) => sum + Number(row.commission_amount),
      0,
    );
    const csvTotal = csv
      .trim()
      .split("\n")
      .slice(1)
      .reduce((sum, line) => sum + Number(line.split(",")[3] || 0), 0);
    expect(csvTotal).toBeCloseTo(ledgerTotal, 2);

    await loginWithMagicLink(page, EMAILS.staff);
    const returned = await page.request.post("/api/payments/clear", {
      data: { paymentId: payment!.id, action: "return" },
    });
    expect(returned.ok(), await returned.text()).toBeTruthy();

    const { data: ledger } = await admin
      .from("commission_ledger")
      .select("commission_amount")
      .eq("weekly_payment_id", payment!.id);
    const total = (ledger ?? []).reduce((sum, row) => sum + Number(row.commission_amount), 0);
    expect(total).toBe(0);

    const { data: tiers } = await admin
      .from("iso_tier_definitions")
      .select("code, commission_rate, active_enrollment_threshold")
      .in("code", ["standard", "starting_offer", "level_up", "level_up_max"]);
    const byCode = Object.fromEntries((tiers ?? []).map((row) => [row.code, row]));
    expect(Number(byCode.standard.commission_rate)).toBe(0.15);
    expect(Number(byCode.starting_offer.commission_rate)).toBe(0.2);
    expect(Number(byCode.level_up.commission_rate)).toBe(0.25);
    expect(Number(byCode.level_up_max.commission_rate)).toBe(0.3);
    expect(Number(byCode.level_up.active_enrollment_threshold)).toBe(10);
    expect(Number(byCode.level_up_max.active_enrollment_threshold)).toBe(20);
    expect(Math.max(...(tiers ?? []).map((row) => Number(row.commission_rate)))).toBeLessThanOrEqual(0.3);
  });

  test("tier progression stops at the 30 percent cap", async ({ page }) => {
    const admin = adminClient();
    await admin
      .from("isos")
      .update({ training_completed: true, tier_code: "standard", commission_rate: 0.15 })
      .eq("id", IDS.otherIso);
    const merchantIds: string[] = [];
    for (let index = 0; index < 20; index += 1) {
      const id = `88888888-8888-4888-8888-${String(index).padStart(12, "0")}`;
      merchantIds.push(id);
      const { error } = await admin.from("merchants").upsert({
        id,
        iso_id: IDS.otherIso,
        legal_business_name: `Tier Merchant ${index}`,
        ein: `55-${String(1000000 + index)}`,
        ein_normalized: `55${String(1000000 + index)}`,
        business_email: `tier-${index}@e2e.finnova.test`,
        business_email_normalized: `tier-${index}@e2e.finnova.test`,
        owner_first_name: "Tier",
        owner_last_name: `Owner${index}`,
        owner_email: `tier-owner-${index}@e2e.finnova.test`,
        owner_email_normalized: `tier-owner-${index}@e2e.finnova.test`,
        owner_phone: "3055550100",
        owner_key: `tier|owner${index}|3055550100`,
        business_state: "FL",
        owner_state: "FL",
        status: "qualified",
        enrollment_status: "qualified",
      });
      expect(error).toBeNull();
    }

    await loginWithMagicLink(page, EMAILS.staff);
    for (const [index, merchantId] of merchantIds.entries()) {
      const { error: activateError } = await admin
        .from("merchants")
        .update({ enrollment_status: "active", status: "qualified" })
        .eq("id", merchantId);
      expect(activateError).toBeNull();
      const { data: payment } = await admin
        .from("weekly_payments")
        .insert({
          merchant_id: merchantId,
          scheduled_for: "2026-12-28",
          amount: 1000,
          status: "scheduled",
        })
        .select("id")
        .single();
      const cleared = await page.request.post("/api/payments/clear", {
        data: { paymentId: payment!.id, action: "clear" },
      });
      expect(cleared.ok(), await cleared.text()).toBeTruthy();
      if (index === 9 || index === 19) {
        const { data: iso } = await admin
          .from("isos")
          .select("tier_code, commission_rate")
          .eq("id", IDS.otherIso)
          .single();
        expect(Number(iso?.commission_rate)).toBe(index === 9 ? 0.25 : 0.3);
      }
    }

    await loginWithMagicLink(page, EMAILS.admin);
    const overCap = await page.request.post("/api/admin/iso-rate", {
      data: {
        isoId: IDS.otherIso,
        rate: 0.31,
        reason: "Trying to exceed the commission cap.",
      },
    });
    expect(overCap.status()).toBe(400);
  });

  test("wheel spin awards a perk only once", async ({ page }) => {
    await loginWithMagicLink(page, EMAILS.iso);
    const first = await page.request.post("/api/iso/game", { data: { action: "spin" } });
    const second = await page.request.post("/api/iso/game", { data: { action: "spin" } });
    const admin = adminClient();
    const { count } = await admin
      .from("iso_wheel_spins")
      .select("id", { count: "exact", head: true })
      .eq("iso_id", IDS.foundingIso);
    if (first.ok()) {
      expect(second.ok()).toBeFalsy();
      expect(count).toBe(1);
    } else {
      expect(count ?? 0).toBe(0);
    }
  });
});
