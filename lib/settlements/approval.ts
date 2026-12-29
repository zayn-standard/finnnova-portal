export type SettlementGateInput = {
  merchantApprovedAt: string | null;
  adminOrComplianceApprovedAt: string | null;
  fundsAvailable: boolean;
  settlementAmount: number;
  availableFunds: number;
};

export function canAcceptSettlement(input: SettlementGateInput): {
  ok: boolean;
  reason: string | null;
} {
  if (!input.merchantApprovedAt) {
    return { ok: false, reason: "Merchant written approval is required." };
  }
  if (!input.adminOrComplianceApprovedAt) {
    return { ok: false, reason: "Admin or compliance approval is required." };
  }
  if (!input.fundsAvailable || input.availableFunds < input.settlementAmount) {
    return { ok: false, reason: "Available settlement funds are not sufficient." };
  }
  return { ok: true, reason: null };
}

import { outreachUnlockedAfterEnrollment } from "@/lib/enrollment/steps";

export function outreachUnlocked(options: {
  enrollmentSigned: boolean;
  firstDraftCleared: boolean;
  refundWindowClosed: boolean;
  rule: string;
  completedSteps?: readonly string[];
}): boolean {
  if (options.rule === "after_zoom_onboarding") {
    return outreachUnlockedAfterEnrollment(options.completedSteps ?? []);
  }
  if (options.rule === "cleared_draft_and_window") {
    return options.enrollmentSigned && options.firstDraftCleared && options.refundWindowClosed;
  }
  return options.enrollmentSigned;
}
