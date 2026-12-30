import { describe, expect, it } from "vitest";
import { collectFeeFromClearedPayment } from "@/lib/ledger/fees";
import { enrollmentStepOrder } from "@/lib/enrollment/steps";
import { requiresStaffMfa } from "@/lib/auth/roles";
import { withinRefundWindow } from "@/lib/compliance/clocks";
import { EDUCATION, FAQS, PROBLEM_CARDS, PROGRAM_STEPS } from "@/lib/marketing/copy";
import { learnNavLabel } from "@/lib/marketing/learn-label";

describe("gates and access", () => {
  it("accrues no fee when the state fee gate is off", () => {
    const result = collectFeeFromClearedPayment({
      paymentAmount: 1000,
      programFeeAmount: 11000,
      feeAlreadyCollected: 0,
      feeCollectionEnabled: false,
    });
    expect(result.feeCollected).toBe(0);
    expect(result.settlementCredit).toBe(1000);
    expect(result.gateOff).toBe(true);
  });

  it("does not collect a weekly fee when the method is post-settlement", () => {
    const result = collectFeeFromClearedPayment({
      paymentAmount: 1000,
      programFeeAmount: 11000,
      feeAlreadyCollected: 0,
      feeCollectionEnabled: true,
      feeCollectionMethod: "post_settlement",
    });
    expect(result.feeCollected).toBe(0);
  });

  it("removes the wire step from enrollment", () => {
    expect(enrollmentStepOrder()).not.toContain("wire");
  });

  it("requires MFA for staff roles and not for merchants", () => {
    expect(requiresStaffMfa("admin")).toBe(true);
    expect(requiresStaffMfa("team_lead")).toBe(true);
    expect(requiresStaffMfa("attorney")).toBe(true);
    expect(requiresStaffMfa("merchant")).toBe(false);
    expect(requiresStaffMfa("iso")).toBe(false);
  });

  it("uses the configured cancellation window", () => {
    const signed = new Date("2026-12-21T12:00:00.000Z");
    const later = new Date("2026-12-23T12:00:00.000Z");
    expect(withinRefundWindow(signed, later, 1)).toBe(false);
    expect(withinRefundWindow(signed, later, 5)).toBe(true);
  });

  it("keeps MCA education free of savings promises and stop-payment advice", () => {
    const copy = [...PROBLEM_CARDS, ...EDUCATION, ...PROGRAM_STEPS, ...FAQS]
      .map((item) => ("body" in item ? `${item.title} ${item.body}` : `${item.q} ${item.a}`))
      .join("\n")
      .toLowerCase();
    expect(copy).toContain("merchant cash advance");
    expect(copy).not.toMatch(/stop paying|stop the debit|do not pay|don't pay|cease paying/);
    expect(copy).not.toMatch(/you will save|guaranteed savings|we will settle|promised savings/);
    expect(copy).not.toContain("citadel");
    expect(copy).toContain("optional add-ons");
    expect(learnNavLabel("/learn")).toBe("Understand MCAs");
    expect(learnNavLabel("/qualify")).toBe("Learn");
    expect(learnNavLabel("/merchant")).toBe("Learn");
  });
});
