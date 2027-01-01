import { expect, test } from "@playwright/test";
import { EMAILS, IDS, adminClient, loginWithMagicLink } from "./helpers";

/**
 * Phase 3: the team bell, the weekly call card, and the partner follow-up
 * switches. Nothing in these tests sends an email: every partner automation
 * is paused, the local run has no mailing address, and the only sends the
 * suite triggers are magic links.
 */
test.describe("partner follow-ups and the team bell", () => {
  test.beforeAll(async () => {
    const admin = adminClient();
    const { error } = await admin.from("team_alerts").insert({
      kind: "partner_signed",
      title: "E2E alert: new partner",
      body: "Seeded by the Phase 3 suite.",
      href: `/staff/partners/${IDS.foundingIso}`,
      iso_id: IDS.foundingIso,
    });
    expect(error).toBeNull();
  });

  test.afterAll(async () => {
    const admin = adminClient();
    await admin.from("team_alerts").delete().like("title", "E2E alert:%");
    await admin.from("program_settings").update({ value: {} }).eq("key", "partner_call_card");
  });

  test("staff sees the bell with an unread alert, opens it, and the alert is read for them only", async ({ page }) => {
    await loginWithMagicLink(page, EMAILS.staff);
    await page.goto("/staff/partners?manager=all");
    const bell = page.getByRole("button", { name: /Team alerts, \d+ unread/ }).first();
    await expect(bell).toBeVisible();
    // Opening the bell marks the alerts read in the background; wait for that request to land.
    const marked = page.waitForResponse((response) => response.url().includes("/api/staff/alerts") && response.request().method() === "POST");
    await bell.click();
    await expect(page.getByText("E2E alert: new partner")).toBeVisible();
    await marked;

    const after = await page.request.get("/api/staff/alerts");
    const body = (await after.json()) as { alerts: Array<{ title: string; read: boolean }> };
    expect(body.alerts.find((alert) => alert.title === "E2E alert: new partner")?.read).toBe(true);

    // Another person has not read it.
    await page.context().clearCookies();
    await loginWithMagicLink(page, EMAILS.team_lead);
    const lead = await page.request.get("/api/staff/alerts");
    const leadBody = (await lead.json()) as { alerts: Array<{ title: string; read: boolean }> };
    expect(leadBody.alerts.find((alert) => alert.title === "E2E alert: new partner")?.read).toBe(false);
  });

  test("a partner cannot read team alerts or set the call card", async ({ page }) => {
    await loginWithMagicLink(page, EMAILS.iso);
    const alerts = await page.request.get("/api/staff/alerts");
    expect(alerts.status()).toBe(403);
    const card = await page.request.post("/api/admin/partner-call-card", { data: { action: "set", day: "Thursday", time: "2:00 pm ET", link: "", note: "" } });
    expect(card.status()).toBe(403);
  });

  test("admin sets the weekly call, the partner Home shows it, and hiding it takes it away", async ({ page }) => {
    await loginWithMagicLink(page, EMAILS.admin);
    const bad = await page.request.post("/api/admin/partner-call-card", { data: { action: "set", day: "Thursday", time: "2:00 pm ET", link: "http://insecure.test", note: "" } });
    expect(bad.status()).toBe(400);
    const set = await page.request.post("/api/admin/partner-call-card", {
      data: { action: "set", day: "Thursday", time: "2:00 pm ET", link: "https://meet.example.com/finnova", note: "Bring a file." },
    });
    expect(set.ok(), await set.text()).toBeTruthy();

    // Every partner follow-up starts paused, and the admin page lists them with a preview.
    await page.goto("/admin/emails");
    await expect(page.getByRole("heading", { name: "Partner follow-ups" })).toBeVisible();
    await expect(page.getByText("Partner follow-up: welcome, day 0")).toBeVisible();
    const admin = adminClient();
    const { data: rows } = await admin.from("email_automations").select("event_name, paused").like("event_name", "partner.%");
    expect(rows?.length).toBe(6);
    expect(rows?.every((row) => row.paused)).toBe(true);
    const preview = await page.request.get("/api/admin/email-preview?event=partner.welcome_0");
    expect(preview.ok()).toBeTruthy();
    const html = await preview.text();
    expect(html).toContain("Preview with sample names");
    expect(html).toContain("Weekly partner call: Thursdays at 2:00 pm ET.");

    await page.context().clearCookies();
    await loginWithMagicLink(page, EMAILS.iso);
    await page.goto("/iso/dashboard");
    await expect(page.getByRole("heading", { name: "Thursdays at 2:00 pm ET" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Join the call" })).toHaveAttribute("href", "https://meet.example.com/finnova");

    await page.context().clearCookies();
    await loginWithMagicLink(page, EMAILS.admin);
    const cleared = await page.request.post("/api/admin/partner-call-card", { data: { action: "clear" } });
    expect(cleared.ok()).toBeTruthy();

    await page.context().clearCookies();
    await loginWithMagicLink(page, EMAILS.iso);
    await page.goto("/iso/dashboard");
    await expect(page.getByText("Weekly partner call")).toHaveCount(0);
  });
});
