import { expect, test } from "@playwright/test";
import { EMAILS, loginWithMagicLink, qualificationPayload, qualify } from "./helpers";

test.describe("qualification", () => {
  test("accept path reaches the cost sheet", async ({ page }) => {
    const payload = qualificationPayload({ suffix: `accept${Date.now()}` });
    const response = await qualify(page.request, payload);
    expect(response.ok()).toBeTruthy();
    expect(await response.json()).toMatchObject({ ok: true, qualified: true });
    await page.goto("/qualify/plan");
    await expect(page.getByRole("heading", { name: "Review the plan and cost sheet" })).toBeVisible();
    await expect(page.getByText("$17,600.00", { exact: true })).toBeVisible();
    await page.getByLabel("Include the optional add-on").check();
    await expect(page.getByLabel("Add-on tier")).toBeVisible();
    const planText = await page.locator("body").innerText();
    const planOptions = (await page.locator("option").allTextContents()).join("\n");
    expect(`${planText}\n${planOptions}`).not.toMatch(/\bCitadel\b/);
  });

  for (const state of ["WA", "NJ", "PA"] as const) {
    test(`declines ${state} on business address, owner address, and entity`, async ({ request }) => {
      const business = qualificationPayload({
        suffix: `biz${state}${Date.now()}`,
        businessAddress: {
          line1: "1 Restricted",
          city: "Town",
          state,
          zip: "98101",
        },
      });
      const owner = qualificationPayload({
        suffix: `own${state}${Date.now()}`,
        ownerAddress: {
          line1: "1 Restricted",
          city: "Town",
          state,
          zip: "98101",
        },
      });
      const entity = qualificationPayload({ suffix: `ent${state}${Date.now()}` });
      (entity.entities as Array<{ stateOfFormation: string; address: { state: string } }>)[0].stateOfFormation = state;
      (entity.entities as Array<{ address: { state: string } }>)[0].address.state = state;

      for (const payload of [business, owner, entity]) {
        const response = await qualify(request, payload);
        expect(response.ok()).toBeTruthy();
        expect(await response.json()).toMatchObject({ ok: true, qualified: false });
      }
    });
  }

  test("declines debt below $50,000 and accepts the boundary", async ({ request }) => {
    const low = qualificationPayload({ suffix: `low${Date.now()}` });
    (low.debts as Array<{ currentBalance: number }>)[0].currentBalance = 49999;
    const lowResponse = await qualify(request, low);
    expect(await lowResponse.json()).toMatchObject({ qualified: false });

    const edge = qualificationPayload({ suffix: `edge${Date.now()}` });
    (edge.debts as Array<{ currentBalance: number }>)[0].currentBalance = 50000;
    const edgeResponse = await qualify(request, edge);
    expect(await edgeResponse.json()).toMatchObject({ qualified: true });
  });

  test("rejects missing and invalid fields", async ({ request }) => {
    const missing = await qualify(request, { legalBusinessName: "Only name" });
    expect(missing.status()).toBe(400);

    const badEin = qualificationPayload({ suffix: `ein${Date.now()}`, ein: "123" });
    expect((await qualify(request, badEin)).status()).toBe(400);

    const badEmail = qualificationPayload({
      suffix: `mail${Date.now()}`,
      businessEmail: "not-an-email",
    });
    expect((await qualify(request, badEmail)).status()).toBe(400);

    const badPhone = qualificationPayload({
      suffix: `phone${Date.now()}`,
      businessPhone: "abcdefghij",
    });
    expect((await qualify(request, badPhone)).status()).toBe(400);
  });

  test("duplicate qualified submission returns the existing file", async ({ request }) => {
    const payload = qualificationPayload({ suffix: `dup${Date.now()}` });
    const first = await qualify(request, payload);
    const second = await qualify(request, payload);
    expect(await first.json()).toMatchObject({ qualified: true });
    expect(await second.json()).toMatchObject({ qualified: true });
  });

  test("decline lock holds across EIN, owner, and email variations", async ({ request }) => {
    const suffix = `lock${Date.now()}`;
    const payload = qualificationPayload({ suffix });
    (payload.debts as Array<{ currentBalance: number }>)[0].currentBalance = 1000;
    const declined = await qualify(request, payload);
    expect(await declined.json()).toMatchObject({ qualified: false });

    const variation = qualificationPayload({
      suffix: `${Date.now()}99`,
      ein: String(payload.ein),
      businessEmail: `other-${suffix}@e2e.finnova.test`,
      ownerEmail: `other-owner-${suffix}@e2e.finnova.test`,
    });
    (variation.debts as Array<{ currentBalance: number }>)[0].currentBalance = 90000;
    const blocked = await qualify(request, variation);
    expect(await blocked.json()).toMatchObject({ qualified: false });

    const ownerOnly = qualificationPayload({
      suffix: `${Date.now()}88`,
      ownerFirstName: payload.ownerFirstName,
      ownerLastName: payload.ownerLastName,
      ownerPhone: payload.ownerPhone,
    });
    (ownerOnly.debts as Array<{ currentBalance: number }>)[0].currentBalance = 90000;
    expect(await (await qualify(request, ownerOnly)).json()).toMatchObject({ qualified: false });

    const emailOnly = qualificationPayload({
      suffix: `${Date.now()}77`,
      businessEmail: payload.businessEmail,
    });
    (emailOnly.debts as Array<{ currentBalance: number }>)[0].currentBalance = 90000;
    expect(await (await qualify(request, emailOnly)).json()).toMatchObject({ qualified: false });
  });

  test("admin override needs a reason and cannot lift WA/NJ/PA", async ({ page, request }) => {
    const restricted = qualificationPayload({
      suffix: `wa${Date.now()}`,
      businessAddress: { line1: "1 Pine", city: "Seattle", state: "WA", zip: "98101" },
    });
    await qualify(request, restricted);

    const low = qualificationPayload({ suffix: `ovr${Date.now()}` });
    (low.debts as Array<{ currentBalance: number }>)[0].currentBalance = 12000;
    await qualify(request, low);

    await loginWithMagicLink(page, EMAILS.admin);
    await page.goto("/admin/overrides");
    await expect(page.getByRole("heading", { name: "Qualification overrides" })).toBeVisible();

    const admin = await import("./helpers").then((mod) => mod.adminClient());
    const { data: declined } = await admin
      .from("qualification_results")
      .select("id, decline_reasons, merchants!inner(ein)")
      .eq("qualified", false)
      .order("evaluated_at", { ascending: false })
      .limit(10);
    const lowRow = (declined ?? []).find((row) =>
      (row.decline_reasons as string[] | null)?.includes("minimum_debt"),
    );
    const waRow = (declined ?? []).find((row) =>
      (row.decline_reasons as string[] | null)?.includes("restricted_state"),
    );
    expect(lowRow?.id).toBeTruthy();
    expect(waRow?.id).toBeTruthy();

    const short = await page.request.post("/api/admin/override", {
      data: { sessionId: lowRow!.id, reason: "too short" },
    });
    expect(short.status()).toBe(400);

    const ok = await page.request.post("/api/admin/override", {
      data: {
        sessionId: lowRow!.id,
        reason: "Owner documented a temporary revenue dip.",
      },
    });
    expect(ok.ok()).toBeTruthy();

    const blocked = await page.request.post("/api/admin/override", {
      data: {
        sessionId: waRow!.id,
        reason: "Trying to override a restricted state decline.",
      },
    });
    expect(blocked.status()).toBe(403);
  });

  test("script-like input is stored without executing", async ({ page }) => {
    const payload = qualificationPayload({
      suffix: `xss${Date.now()}`,
      legalBusinessName: `<script>window.__xss=1</script>`,
    });
    const response = await qualify(page.request, payload);
    expect(await response.json()).toMatchObject({ qualified: true });
    await page.goto("/qualify/plan");
    const executed = await page.evaluate(() => (window as unknown as { __xss?: number }).__xss);
    expect(executed).toBeUndefined();
    await expect(page.locator("script", { hasText: "window.__xss" })).toHaveCount(0);
  });

  test("double submit stays idempotent", async ({ request }) => {
    const payload = qualificationPayload({ suffix: `dbl${Date.now()}` });
    const [first, second] = await Promise.all([
      qualify(request, payload),
      qualify(request, payload),
    ]);
    expect(first.ok(), await first.text()).toBeTruthy();
    expect(second.ok(), await second.text()).toBeTruthy();
    const admin = await import("./helpers").then((mod) => mod.adminClient());
    const { count } = await admin
      .from("merchants")
      .select("id", { count: "exact", head: true })
      .eq("ein", payload.ein);
    expect(count).toBe(1);
  });
});
