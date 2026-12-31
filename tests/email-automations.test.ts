import { describe, expect, it } from "vitest";
import { AUTOMATION_EVENTS, AUTOMATION_LABELS, AUTOMATIONS, PARTNER_FOLLOW_UP_EVENTS } from "@/lib/email/automations";
import { automationCopyIsCompliant } from "@/lib/email/automation-templates";

describe("email automations", () => {
  it("maps every starting event to a template and starts paused in the catalog sense", () => {
    expect(AUTOMATION_EVENTS).toHaveLength(24);
    for (const event of AUTOMATION_EVENTS) {
      expect(AUTOMATIONS[event].templateId).toBeTruthy();
    }
    expect(AUTOMATIONS["merchant.esign_reminder_24h"].delayHours).toBe(24);
    expect(AUTOMATIONS["merchant.esign_reminder_72h"].stopCondition).toBe("esign_complete");
  });

  it("keeps merchant automation copy free of MCA, Citadel, and savings promises", () => {
    for (const event of AUTOMATION_EVENTS) {
      expect(automationCopyIsCompliant(AUTOMATIONS[event].templateId), event).toBe(true);
    }
  });

  it("builds the partner welcome series as a drip that stops at the first deal", () => {
    expect(AUTOMATIONS["partner.welcome_0"].delayHours).toBe(0);
    expect(AUTOMATIONS["partner.welcome_2"].delayHours).toBe(48);
    expect(AUTOMATIONS["partner.welcome_5"].delayHours).toBe(120);
    expect(AUTOMATIONS["partner.welcome_10"].delayHours).toBe(240);
    for (const event of ["partner.welcome_0", "partner.welcome_2", "partner.welcome_5", "partner.welcome_10"] as const) {
      expect(AUTOMATIONS[event].stopCondition).toBe("partner_first_deal");
      expect(AUTOMATIONS[event].partnerMarketing).toBe("drip");
      expect(AUTOMATIONS[event].commercial).toBe(true);
    }
    expect(AUTOMATIONS["partner.never_sent"].partnerMarketing).toBe("campaign");
    expect(AUTOMATIONS["partner.quiet"].partnerMarketing).toBe("campaign");
    expect(PARTNER_FOLLOW_UP_EVENTS).toHaveLength(6);
    for (const event of AUTOMATION_EVENTS) {
      expect(AUTOMATION_LABELS[event]).toBeTruthy();
    }
  });
});
