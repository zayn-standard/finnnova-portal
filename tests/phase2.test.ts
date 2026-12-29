import { describe, expect, it } from "vitest";
import { accrueCommission, resolveCommissionRate, reverseCommission } from "@/lib/commissions/accrual";
import { canCompleteStep, enrollmentIsActive } from "@/lib/enrollment/steps";
import { validateEnrollmentStepPayload } from "@/lib/enrollment/validate-step";
import { statementCsv } from "@/lib/statements/export";
import { assignIsoTier } from "@/lib/iso/tiers";
import { collectFeeFromClearedPayment, reverseClearedPayment } from "@/lib/ledger/fees";

describe("fee collection math", () => {
  it("collects 33% of a cleared payment until the 22% fee is fully collected", () => {
    const first = collectFeeFromClearedPayment({
      paymentAmount: 1200,
      programFeeAmount: 17600,
      feeAlreadyCollected: 0,
    });
    expect(first.feeCollected).toBe(396);
    expect(first.settlementCredit).toBe(804);
    expect(first.remainingFee).toBe(17204);
  });

  it("caps the last collection at the remaining fee", () => {
    const last = collectFeeFromClearedPayment({
      paymentAmount: 1200,
      programFeeAmount: 17600,
      feeAlreadyCollected: 17500,
    });
    expect(last.feeCollected).toBe(100);
    expect(last.settlementCredit).toBe(1100);
    expect(last.remainingFee).toBe(0);
  });

  it("reverses fee and settlement credit on a return", () => {
    const reversed = reverseClearedPayment({
      feeCollected: 396,
      settlementCredit: 804,
      feeAlreadyCollected: 792,
      settlementAvailable: 1608,
      programFeeAmount: 17600,
    });
    expect(reversed.feeAlreadyCollected).toBe(396);
    expect(reversed.settlementAvailable).toBe(804);
    expect(reversed.remainingFee).toBe(17204);
  });
});

describe("commission accrual and reversal", () => {
  it("accrues the ISO tier percent of collected fees", () => {
    expect(accrueCommission(396, 0.2)).toBe(79.2);
    expect(accrueCommission(396, 0.15)).toBe(59.4);
  });

  it("reverses a prior accrual", () => {
    expect(reverseCommission(79.2)).toBe(-79.2);
  });

  it("does not raise a stored commission from collected-fee totals alone", () => {
    expect(
      resolveCommissionRate({
        currentRate: 0.2,
        levelUpRate: 0.25,
        levelUpThreshold: null,
        collectedFeesToDate: 100000,
      }),
    ).toBe(0.2);
  });
});

describe("tier logic and step gating", () => {
  it("assigns the default starting offer rate", () => {
    expect(assignIsoTier(0).commissionRate).toBe(0.2);
    expect(assignIsoTier(20).commissionRate).toBe(0.2);
  });

  it("unlocks a step only after the previous one", () => {
    expect(canCompleteStep("sales_close", [])).toBe(true);
    expect(canCompleteStep("disclosures", [])).toBe(false);
    expect(canCompleteStep("disclosures", ["sales_close"])).toBe(true);
    expect(canCompleteStep("verbal_yes", ["sales_close"])).toBe(false);
    expect(canCompleteStep("wire", ["sales_close", "disclosures", "verbal_yes", "signer_verification", "zoom_onboarding", "esign"])).toBe(true);
  });

  it("marks enrollment active only after every step and Reliant confirmation", () => {
    expect(
      enrollmentIsActive({
        completed: [
          "sales_close",
          "disclosures",
          "verbal_yes",
          "signer_verification",
          "zoom_onboarding",
          "esign",
          "wire",
          "reliant_handoff",
          "citadel_setup",
          "outstanding_documents",
          "weekly_draw",
        ],
        reliantConfirmed: true,
      }),
    ).toBe(true);
    expect(
      enrollmentIsActive({
        completed: ["sales_close", "disclosures"],
        reliantConfirmed: true,
      }),
    ).toBe(false);
  });

  it("requires the disclosure checkbox and version", () => {
    expect(
      validateEnrollmentStepPayload({
        merchantId: "33333333-3333-4333-8333-333333333333",
        step: "disclosures",
        disclosureAccepted: false,
        disclosureVersionId: "draft-2026-12-29",
      }).ok,
    ).toBe(false);
    expect(
      validateEnrollmentStepPayload({
        merchantId: "33333333-3333-4333-8333-333333333333",
        step: "disclosures",
        disclosureAccepted: true,
        disclosureVersionId: "draft-2026-12-29",
      }).ok,
    ).toBe(true);
  });
});

describe("ISO statement export", () => {
  it("writes merchant fee and commission rows to CSV", () => {
    const csv = statementCsv(
      [
        {
          id: "com-1",
          isoId: "11111111-1111-4111-8111-111111111111",
          merchantId: "44444444-4444-4444-8444-444444444444",
          paymentId: "pay-1",
          feeCollected: 396,
          rate: 0.2,
          amount: 79.2,
          entryType: "accrual",
          status: "earned",
          occurredAt: "2026-12-08T15:00:00.000Z",
        },
      ],
      [
        {
          id: "44444444-4444-4444-8444-444444444444",
          legalName: "Active Demo LLC",
          isoId: "11111111-1111-4111-8111-111111111111",
          enrollmentStatus: "active",
          enrolledDebt: 80000,
          weeklyPayment: 1200,
          programFee: 17600,
          feeCollected: 396,
          settlementAvailable: 804,
          citadelSelected: true,
          completedSteps: [],
          reliantConfirmed: true,
          holdReason: null,
          cancellationReason: null,
          enrollment: {
            planReviewedAt: null,
            disclosureAcceptedAt: null,
            disclosureVersionId: null,
            disclosureIp: null,
            disclosureUserAgent: null,
            verbalYesAt: null,
            zoomLink: null,
            recordingFileName: null,
            providerRecordingId: null,
            attestedScriptRead: false,
            scriptVersionId: null,
            signerFullName: null,
            signerTitle: null,
            ownershipPercent: null,
            idFileName: null,
            signerNotes: null,
            signerVerifiedAt: null,
            esignEnvelopeId: null,
            esignStatus: null,
            esignSignedAt: null,
            reliantAccountId: null,
            reliantAchDay: null,
            reliantWeeklyAmount: null,
            reliantStatus: null,
            zoomScheduledAt: null,
            zoomAgenda: null,
            zoomNotes: null,
            zoomCompletedAt: null,
            zoomHost: null,
            wireStatus: null,
            wireAmount: null,
            wireDate: null,
            wireReference: null,
            wirePurpose: null,
            wireConfirmedBy: null,
            citadelSetupAt: null,
            outstandingDocumentsClearedAt: null,
            weeklyDrawSetAt: null,
          },
          debts: [],
        },
      ],
    );
    expect(csv).toContain("Active Demo LLC,396.00,0.2,79.20");
  });
});
