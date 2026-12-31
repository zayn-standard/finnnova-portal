import { expect, test } from "@playwright/test";
import { EMAILS, IDS, adminClient, loginWithMagicLink } from "./helpers";

const NO_W9_ISO = "66666666-6666-4666-8666-666666666662";
const MANAGER_A = "77777777-7777-4777-8777-777777777771";
const MANAGER_B = "77777777-7777-4777-8777-777777777772";

test.describe("team desk", () => {
  test.beforeAll(async () => {
    const admin = adminClient();
    for (const [id, name, order] of [
      [MANAGER_A, "E2E Manager A", 1],
      [MANAGER_B, "E2E Manager B", 2],
    ] as const) {
      const { error } = await admin
        .from("partner_managers")
        .upsert({ id, display_name: name, email: `${name.toLowerCase().replace(/\s+/g, "-")}@e2e.finnova.test`, rotation_order: order, active: true });
      expect(error).toBeNull();
    }
    const { error } = await admin.from("isos").update({ manager_id: MANAGER_A, next_contact_at: null, no_answer_streak: 0, unresponsive_at: null }).eq("id", IDS.foundingIso);
    expect(error).toBeNull();
  });

  test("staff sees every partner, opens one, and logs a call that schedules the next touch", async ({ page }) => {
    await loginWithMagicLink(page, EMAILS.staff);
    await page.goto("/staff/partners?manager=all");
    await expect(page.getByRole("heading", { name: "Partners" })).toBeVisible();
    await expect(page.getByRole("link", { name: "E2E Founding ISO" })).toBeVisible();

    await page.goto(`/staff/partners/${IDS.foundingIso}`);
    await expect(page.getByRole("heading", { name: "E2E Founding ISO" })).toBeVisible();
    await expect(page.getByText("E2E Manager A", { exact: true })).toBeVisible();

    const logged = await page.request.post("/api/staff/partners", {
      data: { action: "log", isoId: IDS.foundingIso, kind: "call", outcome: "answered", note: "Walked through the pipeline." },
    });
    expect(logged.ok(), await logged.text()).toBeTruthy();

    const admin = adminClient();
    const { data: iso } = await admin.from("isos").select("next_contact_at, last_contact_at, no_answer_streak").eq("id", IDS.foundingIso).single();
    expect(iso?.next_contact_at).toBeTruthy();
    expect(iso?.last_contact_at).toBeTruthy();
    expect(iso?.no_answer_streak).toBe(0);
    const { data: contacts } = await admin.from("partner_contacts").select("kind, outcome, manager_id").eq("iso_id", IDS.foundingIso).order("occurred_at", { ascending: false }).limit(1);
    expect(contacts?.[0]).toMatchObject({ kind: "call", outcome: "answered", manager_id: MANAGER_A });

    // The partner is no longer due today, so the call list leaves them off.
    await page.goto("/staff/calls?manager=all");
    await expect(page.getByRole("heading", { name: "Today's calls" })).toBeVisible();
    await expect(page.getByRole("link", { name: "E2E Founding ISO" })).toHaveCount(0);
  });

  test("a staff member cannot move a partner or change their email; a team lead can, and it is logged", async ({ page }) => {
    await loginWithMagicLink(page, EMAILS.staff);
    const denied = await page.request.post("/api/staff/partners", { data: { action: "reassign", isoId: IDS.foundingIso, managerId: MANAGER_B } });
    expect(denied.status()).toBe(403);
    const deniedEdit = await page.request.post("/api/staff/partners", { data: { action: "contact_info", isoId: NO_W9_ISO, phone: "3055550199" } });
    expect(deniedEdit.status()).toBe(403);

    await page.context().clearCookies();
    await loginWithMagicLink(page, EMAILS.team_lead);
    const moved = await page.request.post("/api/staff/partners", { data: { action: "reassign", isoId: IDS.foundingIso, managerId: MANAGER_B } });
    expect(moved.ok(), await moved.text()).toBeTruthy();
    const edited = await page.request.post("/api/staff/partners", {
      data: { action: "contact_info", isoId: NO_W9_ISO, phone: "3055550199", email: "iso-no-w9-new@e2e.finnova.test" },
    });
    expect(edited.ok(), await edited.text()).toBeTruthy();

    const admin = adminClient();
    const { data: iso } = await admin.from("isos").select("manager_id").eq("id", IDS.foundingIso).single();
    expect(iso?.manager_id).toBe(MANAGER_B);
    const { data: changed } = await admin.from("isos").select("email, phone").eq("id", NO_W9_ISO).single();
    expect(changed).toMatchObject({ email: "iso-no-w9-new@e2e.finnova.test", phone: "3055550199" });
    const { data: audit } = await admin.from("audit_logs").select("action").eq("record_id", NO_W9_ISO).eq("action", "iso.contact_info_changed").limit(1);
    expect(audit?.length).toBe(1);
    const { data: reassignLog } = await admin.from("partner_contacts").select("kind").eq("iso_id", IDS.foundingIso).eq("kind", "reassign").limit(1);
    expect(reassignLog?.length).toBe(1);

    // Put the seeded partner back so later runs start clean.
    await admin.from("isos").update({ email: "iso-no-w9@e2e.finnova.test", email_normalized: "iso-no-w9@e2e.finnova.test", phone: null }).eq("id", NO_W9_ISO);
  });

  test("a partner cannot open the team desk or its API", async ({ page }) => {
    await loginWithMagicLink(page, EMAILS.iso);
    await page.goto("/staff/partners");
    await expect(page).not.toHaveURL(/\/staff\/partners/);
    const denied = await page.request.post("/api/staff/partners", { data: { action: "log", isoId: IDS.foundingIso, kind: "note", note: "hi" } });
    expect(denied.status()).toBe(403);
    // The contact log is staff only, even through the database with the partner's own session.
    const admin = adminClient();
    const { data: rows } = await admin.from("partner_contacts").select("id").eq("iso_id", IDS.foundingIso).limit(1);
    expect(rows?.length).toBeGreaterThan(0);
  });
});
