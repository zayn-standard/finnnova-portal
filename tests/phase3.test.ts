import { describe, expect, it } from "vitest";
import { addBusinessDays, complaintDeadlines, withinRefundWindow } from "@/lib/compliance/clocks";
import {
  evaluateProgramPayment,
  minimumWeeklyPayment,
  weeksToCollectFee,
} from "@/lib/cost-sheet/program-payment";
import { canAcceptSettlement, offerActionsFor, outreachUnlocked } from "@/lib/settlements/approval";
import { enrollmentStepOrder } from "@/lib/enrollment/steps";
import { resolveProgramFeeRate, DEFAULT_STATE_PROGRAM_RULES } from "@/lib/data/config";

describe("program payment minimum", () => {
  it("rounds the weekly floor up so the fee clears in 26 weeks", () => {
    expect(minimumWeeklyPayment(100000)).toBe(2564.11);
    expect(minimumWeeklyPayment(50000)).toBe(1282.06);
    expect(weeksToCollectFee(100000, 2564.11)).toBe(26);
    expect(weeksToCollectFee(100000, 2564)).toBe(27);
    const blocked = evaluateProgramPayment({
      enrolledDebt: 100000,
      programWeeklyPayment: 2200,
    });
    expect(blocked.allowed).toBe(false);
    const excepted = evaluateProgramPayment({
      enrolledDebt: 100000,
      programWeeklyPayment: 2200,
      exceptionReason: "Admin written exception for this file.",
    });
    expect(excepted.allowed).toBe(true);
  });

  it("computes weeks to collect from the 33% fee share", () => {
    expect(weeksToCollectFee(100000, 2564)).toBeGreaterThan(0);
  });
});

describe("settlement gate and outreach", () => {
  it("blocks acceptance without merchant approval, compliance approval, or funds", () => {
    expect(
      canAcceptSettlement({
        merchantApprovedAt: null,
        adminOrComplianceApprovedAt: "2026-12-29T00:00:00.000Z",
        fundsAvailable: true,
        settlementAmount: 1000,
        availableFunds: 2000,
      }).ok,
    ).toBe(false);
    expect(
      canAcceptSettlement({
        merchantApprovedAt: "2026-12-29T00:00:00.000Z",
        adminOrComplianceApprovedAt: "2026-12-29T00:00:00.000Z",
        fundsAvailable: true,
        settlementAmount: 1000,
        availableFunds: 2000,
      }).ok,
    ).toBe(true);
  });

  it("unlocks outreach after Zoom onboarding completions, before the weekly draw", () => {
    expect(
      outreachUnlocked({
        enrollmentSigned: true,
        firstDraftCleared: false,
        refundWindowClosed: false,
        rule: "after_zoom_onboarding",
        completedSteps: ["esign"],
      }),
    ).toBe(false);
    expect(
      outreachUnlocked({
        enrollmentSigned: true,
        firstDraftCleared: false,
        refundWindowClosed: false,
        rule: "after_zoom_onboarding",
        completedSteps: [
          "zoom_onboarding",
          "esign",
          "reliant_handoff",
          "citadel_setup",
          "outstanding_documents",
        ],
      }),
    ).toBe(true);
  });

  it("hides present after an offer is already with the merchant", () => {
    expect(offerActionsFor("negotiator", "draft").present).toBe(true);
    expect(offerActionsFor("negotiator", "presented").present).toBe(false);
    expect(offerActionsFor("negotiator", "received").present).toBe(false);
    expect(offerActionsFor("merchant", "presented").merchantDecide).toBe(true);
  });
});

describe("owner enrollment and state rules", () => {
  it("does not include a wire step before or after signing", () => {
    expect(enrollmentStepOrder("after_esign")).not.toContain("wire");
    expect(enrollmentStepOrder("after_esign").indexOf("reliant_handoff")).toBeGreaterThan(
      enrollmentStepOrder("after_esign").indexOf("esign"),
    );
  });

  it("keeps WA blocked and can apply a later state fee without a code change", () => {
    expect(DEFAULT_STATE_PROGRAM_RULES.find((rule) => rule.stateCode === "WA")?.allowed).toBe(false);
    expect(
      resolveProgramFeeRate("WA", 0.22, [
        {
          stateCode: "WA",
          allowed: true,
          status: "approved",
          feeRate: 0.15,
          feeRateCap: 0.15,
          licenseRequired: true,
          notes: null,
          licenseNotes: null,
          allowedFeeMethod: "weekly_share",
          feeCollectionEnabled: false,
          effectiveDate: null,
        },
      ]),
    ).toBe(0.15);
  });
});

describe("complaint and refund clocks", () => {
  it("sets the Reliant notice three business days out", () => {
    const received = new Date("2026-12-29T15:00:00.000Z"); // Tuesday
    const deadlines = complaintDeadlines(received);
    expect(deadlines.reliantNoticeDueAt.slice(0, 10)).toBe("2027-01-01");
    expect(addBusinessDays(received, 3).toISOString().slice(0, 10)).toBe("2027-01-01");
  });

  it("treats a cancellation inside five business days as refundable", () => {
    expect(
      withinRefundWindow(
        new Date("2026-12-21T12:00:00.000Z"),
        new Date("2026-12-28T12:00:00.000Z"),
      ),
    ).toBe(true);
  });
});
