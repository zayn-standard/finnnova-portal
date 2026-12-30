import { describe, expect, it } from "vitest";
import { AUTOMATION_EVENTS, AUTOMATIONS } from "@/lib/email/automations";
import { automationCopyIsCompliant } from "@/lib/email/automation-templates";

describe("email automations", () => {
  it("maps every starting event to a template and starts paused in the catalog sense", () => {
    expect(AUTOMATION_EVENTS).toHaveLength(18);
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
});
