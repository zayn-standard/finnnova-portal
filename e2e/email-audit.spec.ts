import { expect, test } from "@playwright/test";
import { render } from "react-email";
import { PortalEmail, subjectForTemplate, type EmailTemplateKey } from "../lib/email/templates";
import { adminClient } from "./helpers";

const TEMPLATES: EmailTemplateKey[] = [
  "magic_link",
  "onboarding_invite",
  "step_reminder",
  "disclosure_copy",
  "esign_ready",
  "enrollment_confirmed",
  "missed_payment",
  "iso_referral",
  "iso_statement_ready",
  "iso_level_up",
  "iso_badge_unlocked",
  "iso_agreement_copy",
  "iso_agreement_signed",
  "iso_email_confirm",
];

test.describe("email and audit", () => {
  test("every template renders", async () => {
    for (const template of TEMPLATES) {
      const html = await render(
        PortalEmail({
          preview: subjectForTemplate(template),
          heading: subjectForTemplate(template),
          body: `Body for ${template}`,
        }),
      );
      expect(html).toContain("Finnova Relief");
      expect(html).toContain(template === "magic_link" ? "login link" : "Body for");
    }
  });

  test("missing Resend key logs email without crashing", async ({ request }) => {
    const response = await request.post("/api/auth/magic-link", {
      data: { email: "staff@e2e.finnova.test" },
    });
    expect(response.ok()).toBeTruthy();
    const admin = adminClient();
    const { data } = await admin
      .from("email_logs")
      .select("status, template_key")
      .eq("template_key", "magic_link")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    expect(data?.status).toBe("logged_demo");
  });

  test("qualification writes an audit row and audit log rejects mutation", async ({ request }) => {
    const admin = adminClient();
    const { data: before } = await admin
      .from("audit_logs")
      .select("id")
      .order("id", { ascending: false })
      .limit(1);
    const stamp = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
    const response = await request.post("/api/qualify", {
      data: {
        legalBusinessName: "Audit Co",
        ein: `11-${stamp.slice(-7)}`,
        businessPhone: "3055550100",
        businessEmail: `audit-${stamp}@e2e.finnova.test`,
        industry: "Retail",
        yearsInBusiness: 3,
        monthlyRevenue: 10000,
        businessAddress: { line1: "1 Main", city: "Miami", state: "FL", zip: "33101" },
        entities: [
          {
            legalName: "Audit Co",
            entityType: "LLC",
            stateOfFormation: "FL",
            address: { line1: "1 Main", city: "Miami", state: "FL", zip: "33101" },
          },
        ],
        ownerFirstName: "Ann",
        ownerLastName: `Audit${stamp.slice(-4)}`,
        ownerEmail: `audit-owner-${stamp}@e2e.finnova.test`,
        ownerPhone: `305${stamp.slice(-7)}`,
        ownerAddress: { line1: "1 Main", city: "Miami", state: "FL", zip: "33101" },
        bankStatementAddresses: [
          {
            bankName: "Bank",
            address: { line1: "1 Main", city: "Miami", state: "FL", zip: "33101" },
          },
        ],
        debts: [
          {
            debtType: "working_capital",
            funderName: "Funder",
            currentBalance: 60000,
            weeklyPayment: 2000,
          },
        ],
      },
    });
    expect(response.ok(), await response.text()).toBeTruthy();
    const { data: after } = await admin
      .from("audit_logs")
      .select("id, action")
      .order("id", { ascending: false })
      .limit(5);
    expect((after ?? []).length).toBeGreaterThan(0);
    expect((after ?? [])[0]?.id).not.toBe(before?.[0]?.id);

    const target = after![0].id;
    const updated = await admin.from("audit_logs").update({ action: "tamper" }).eq("id", target);
    expect(updated.error).toBeTruthy();
    const deleted = await admin.from("audit_logs").delete().eq("id", target);
    expect(deleted.error).toBeTruthy();
  });
});
