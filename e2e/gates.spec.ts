import { expect, test } from "@playwright/test";
import { EMAILS, adminClient, loginWithMagicLink, qualificationPayload, qualify } from "./helpers";

test.describe("gates and access", () => {
  test("needs_review state can qualify but cannot sign", async ({ request }) => {
    const admin = adminClient();
    await admin.from("state_program_rules").update({ status: "needs_review", allowed: false }).eq("state_code", "GA");
    const suffix = `gate${Date.now()}`;
    const payload = qualificationPayload({
      suffix,
      businessAddress: { line1: "1 Main", line2: "", city: "Atlanta", state: "GA", zip: "30301" },
      ownerAddress: { line1: "1 Main", line2: "", city: "Atlanta", state: "GA", zip: "30301" },
    });
    const response = await qualify(request, payload);
    const body = await response.json();
    expect(response.ok(), JSON.stringify(body)).toBeTruthy();
    expect(body.qualified).toBe(true);
    const { data: merchant } = await admin
      .from("merchants")
      .select("id, state_gate_status")
      .eq("legal_business_name", `E2E Co ${suffix}`)
      .maybeSingle();
    expect(merchant?.state_gate_status).toBe("awaiting_state_approval");
    const step = await admin.from("step_completions").insert({
      merchant_id: merchant!.id,
      step_key: "sales_close",
    });
    expect(step.error).toBeTruthy();
    const packet = await admin.from("esign_packets").insert({
      merchant_id: merchant!.id,
      status: "sent",
    });
    expect(packet.error).toBeTruthy();
  });

  test("approved state can advance past the cost sheet", async ({ request }) => {
    const admin = adminClient();
    const suffix = `ok${Date.now()}`;
    const payload = qualificationPayload({ suffix });
    const response = await qualify(request, payload);
    expect(response.ok(), await response.text()).toBeTruthy();
    const { data: merchant } = await admin
      .from("merchants")
      .select("id, state_gate_status")
      .eq("legal_business_name", `E2E Co ${suffix}`)
      .maybeSingle();
    expect(merchant?.state_gate_status).toBe("clear");
    const step = await admin.from("step_completions").insert({
      merchant_id: merchant!.id,
      step_key: "sales_close",
    });
    expect(step.error).toBeNull();
  });

  test("blocked state cannot qualify", async ({ request }) => {
    const suffix = `block${Date.now()}`;
    const payload = qualificationPayload({
      suffix,
      businessAddress: { line1: "1 Main", line2: "", city: "Seattle", state: "WA", zip: "98101" },
      ownerAddress: { line1: "1 Main", line2: "", city: "Seattle", state: "WA", zip: "98101" },
    });
    const response = await qualify(request, payload);
    const body = await response.json();
    expect(body.qualified).toBe(false);
  });

  test("fee gate off accrues zero and cannot turn on without an attorney document", async ({ page }) => {
    const admin = adminClient();
    await admin.from("state_program_rules").update({ fee_collection_enabled: false }).eq("state_code", "FL");
    try {
    const { data: payment } = await admin
      .from("weekly_payments")
      .insert({
        merchant_id: "33333333-3333-4333-8333-333333333333",
        scheduled_for: "2026-12-30",
        amount: 1000,
        status: "scheduled",
      })
      .select("id")
      .single();
    expect(payment?.id).toBeTruthy();

    await loginWithMagicLink(page, EMAILS.staff);
    const cleared = await page.request.post("/api/payments/clear", {
      data: { paymentId: payment!.id, action: "clear" },
    });
    expect(cleared.ok(), await cleared.text()).toBeTruthy();
    const { data: clearedRow } = await admin
      .from("weekly_payments")
      .select("fee_collected")
      .eq("id", payment!.id)
      .single();
    expect(Number(clearedRow?.fee_collected)).toBe(0);

    const blocked = await admin
      .from("state_program_rules")
      .update({ status: "approved", fee_collection_enabled: true })
      .eq("state_code", "GA");
    expect(blocked.error).toBeTruthy();
    } finally {
      await admin.from("state_program_rules").update({ fee_collection_enabled: true }).eq("state_code", "FL");
    }
  });

  test("non-admin cannot change gates", async ({ page }) => {
    await loginWithMagicLink(page, EMAILS.staff);
    const response = await page.request.post("/api/admin/program", {
      data: { stateCode: "GA", stateStatus: "approved", effectiveDate: "2026-12-30", reason: "staff attempt" },
    });
    expect(response.status()).toBe(403);
  });

  test("staff route requires MFA before the authenticator is verified", async ({ page }) => {
    await page.goto("/staff");
    await expect(page).toHaveURL(/login|mfa/);
    const api = await page.request.post("/api/admin/program", {
      data: { graceDays: 90 },
    });
    expect(api.status()).toBeGreaterThanOrEqual(401);
  });

  test("team lead cannot open settings", async ({ page }) => {
    const admin = adminClient();
    const email = "lead@e2e.finnova.test";
    const listed = await admin.auth.admin.listUsers({ perPage: 200 });
    const userId = listed.data.users.find((user) => user.email === email)?.id;
    expect(userId).toBeTruthy();
    await admin.from("profiles").upsert({ id: userId, role: "team_lead", email, full_name: "E2E Team Lead" });
    await admin.from("isos").update({ team_lead_profile_id: userId }).eq("id", "11111111-1111-4111-8111-111111111111");
    await loginWithMagicLink(page, email);
    await page.goto("/admin/program");
    await expect(page).not.toHaveURL(/\/admin\/program/);
    await page.goto("/staff/merchants/33333333-3333-4333-8333-333333333333");
    await expect(page.getByText("Demo Bank")).toHaveCount(0);
    await expect(page.getByText("1234")).toHaveCount(0);
  });

  test("attorney is limited to assigned legal files", async ({ page }) => {
    const admin = adminClient();
    const email = "attorney@e2e.finnova.test";
    const listed = await admin.auth.admin.listUsers({ perPage: 200 });
    const userId = listed.data.users.find((user) => user.email === email)?.id;
    expect(userId).toBeTruthy();
    await admin.from("profiles").upsert({ id: userId, role: "attorney", email, full_name: "E2E Attorney" });
    await admin
      .from("merchants")
      .update({ assigned_attorney_id: userId })
      .eq("id", "33333333-3333-4333-8333-333333333333");
    await loginWithMagicLink(page, email);
    await page.goto("/attorney");
    await expect(page.getByRole("heading", { name: "Assigned legal files" })).toBeVisible();
    await expect(page.getByText("E2E Merchant LLC")).toBeVisible();
    await expect(page.getByText("Other ISO Merchant LLC")).toHaveCount(0);
    await page.goto("/admin/program");
    await expect(page).not.toHaveURL(/\/admin\/program/);
  });

  test("onboarding and merchant portal pages do not say MCA", async ({ page }) => {
    const suffix = `nomca${Date.now()}`;
    const email = `nomca-${suffix}@e2e.finnova.test`;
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
    const qualified = await qualify(page.request, payload);
    expect(await qualified.json()).toMatchObject({ qualified: true });

    for (const path of ["/qualify", "/qualify/plan"]) {
      await page.goto(path);
      const text = await page.locator("body").innerText();
      const options = (await page.locator("option").allTextContents()).join("\n");
      const visible = `${text}\n${options}`;
      expect(visible).not.toMatch(/\bMCA\b/);
      expect(visible.toLowerCase()).not.toContain("merchant cash advance");
    }
    await expect(page.getByRole("heading", { name: "Plan and cost sheet", exact: true })).toBeVisible();
    await page.goto("/qualify");
    await expect(page.locator('option[value="working_capital"]').first()).toHaveText(
      "Short-term working capital",
    );

    await loginWithMagicLink(page, email);
    await page.goto("/merchant");
    await expect(page.getByText("Merchant portal")).toBeVisible();
    await expect(page.getByText("Sales close and plan review")).toBeVisible();
    const portal = await page.locator("body").innerText();
    const portalOptions = (await page.locator("option").allTextContents()).join("\n");
    const portalVisible = `${portal}\n${portalOptions}`;
    expect(portalVisible).not.toMatch(/\bMCA\b/);
    expect(portalVisible.toLowerCase()).not.toContain("merchant cash advance");
  });

  test("admin can see the state review list", async ({ page }) => {
    await loginWithMagicLink(page, EMAILS.admin);
    await page.goto("/admin/state-review");
    await expect(page.getByRole("heading", { name: "Awaiting state approval" })).toBeVisible();
  });
});
