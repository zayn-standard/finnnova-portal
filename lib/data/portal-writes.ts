import { isDemoMode } from "@/lib/supabase/env";
import {
  addDemoCancellation,
  addDemoComplaint,
  addDemoDocument,
  addDemoLegalEvent,
  addDemoOffer,
  addMerchantNote,
  addMerchantTask,
  clearWeeklyPayment,
  completeEnrollmentStep,
  getMerchantFile,
  importDemoCreditors,
  logCreditorOutreach,
  markPayoutPaid,
  returnWeeklyPayment,
  setDemoProgramPayment,
  setDemoRetention,
  setMerchantHoldOrCancel,
  updateDemoOffer,
} from "@/lib/data/phase2-store";
import {
  persistAcceptOffer,
  persistCancellation,
  persistClearPayment,
  persistComplaint,
  persistComplianceOfferApproval,
  persistCreditorImport,
  persistEnrollmentStep,
  persistLegalEvent,
  persistMerchantOfferDecision,
  persistMerchantStatus,
  persistNote,
  persistOffer,
  persistOutreach,
  persistPayout,
  persistPresentOffer,
  persistProgramPayment,
  persistRetention,
  persistReturnPayment,
  persistTask,
} from "@/lib/data/supabase-writes";
import type { EnrollmentCompleteInput } from "@/lib/enrollment/validate-step";
import { complaintDeadlines, withinRefundWindow } from "@/lib/compliance/clocks";
import { loadProgramSettings } from "@/lib/data/config";
import { canAcceptSettlement } from "@/lib/settlements/approval";
import { evaluateProgramPayment } from "@/lib/cost-sheet/program-payment";

export async function writeEnrollmentStep(
  input: EnrollmentCompleteInput & {
    actorId: string;
    actorRole: string;
    ipAddress?: string | null;
    userAgent?: string | null;
  },
) {
  if (isDemoMode()) {
    return completeEnrollmentStep(input);
  }
  return persistEnrollmentStep(input);
}

export async function writeClearPayment(paymentId: string, actorRole: string) {
  if (isDemoMode()) {
    return clearWeeklyPayment(paymentId, actorRole);
  }
  return persistClearPayment(paymentId);
}

export async function writeReturnPayment(paymentId: string, actorRole: string) {
  if (isDemoMode()) {
    return returnWeeklyPayment(paymentId, actorRole);
  }
  return persistReturnPayment(paymentId);
}

export async function writeTask(options: {
  merchantId: string;
  title: string;
  owner: string;
  dueAt: string;
  actorRole: string;
  actorId: string;
}) {
  if (isDemoMode()) {
    return addMerchantTask(options);
  }
  return persistTask(options);
}

export async function writeNote(options: {
  merchantId: string;
  body: string;
  actorRole: string;
  actorId: string;
}) {
  if (isDemoMode()) {
    return addMerchantNote(options);
  }
  return persistNote(options);
}

export async function writeMerchantStatus(options: {
  merchantId: string;
  action: "hold" | "cancel" | "resume";
  reason: string;
  actorRole: string;
  actorId: string;
}) {
  if (isDemoMode()) {
    return setMerchantHoldOrCancel(options);
  }
  return persistMerchantStatus(options);
}

export async function writeOutreach(options: {
  merchantId: string;
  creditorId: string | null;
  notes: string;
  actorRole: string;
  actorId: string;
  channel?: string;
  outcome?: string | null;
  nextFollowUp?: string | null;
}) {
  if (isDemoMode()) {
    return logCreditorOutreach(options);
  }
  return persistOutreach({
    merchantId: options.merchantId,
    creditorId: options.creditorId,
    channel: options.channel ?? "call",
    outcome: options.outcome ?? null,
    nextFollowUp: options.nextFollowUp ?? null,
    notes: options.notes,
    actorId: options.actorId,
  });
}

export async function writePayout(isoId: string, reference: string, actorRole: string) {
  if (isDemoMode()) {
    return markPayoutPaid(isoId, reference, actorRole);
  }
  return persistPayout(isoId, reference);
}

export async function writeComplaint(options: {
  merchantId: string | null;
  isoId: string | null;
  channel: string;
  concern: string;
  requestedOutcome: string | null;
  actorId: string;
  actorRole: string;
}) {
  const deadlines = complaintDeadlines(new Date());
  if (isDemoMode()) {
    const saved = await addDemoComplaint({
      merchantId: options.merchantId,
      channel: options.channel,
      concern: options.concern,
      deadlines,
      actorRole: options.actorRole,
    });
    return { ...saved, deadlines };
  }
  const saved = await persistComplaint({ ...options, deadlines });
  return { ...saved, deadlines };
}

export async function writeLegalEvent(options: {
  merchantId: string;
  merchantDebtId: string | null;
  eventType: string;
  filedOn: string | null;
  answerDeadline: string | null;
  notes: string | null;
  actorId: string;
  actorRole: string;
}) {
  if (isDemoMode()) {
    return addDemoLegalEvent(options);
  }
  return persistLegalEvent(options);
}

export async function writeOffer(options: {
  merchantId: string;
  debtId: string;
  offeredAmount: number;
  scheduleText: string | null;
  actorRole: string;
}) {
  if (isDemoMode()) {
    return addDemoOffer(options);
  }
  return persistOffer(options);
}

export async function writePresentOffer(options: {
  merchantId: string;
  offerId: string;
  actorRole: string;
}) {
  if (isDemoMode()) {
    return updateDemoOffer({
      merchantId: options.merchantId,
      offerId: options.offerId,
      status: "presented",
      actorRole: options.actorRole,
    });
  }
  return persistPresentOffer(options.offerId);
}

export async function writeMerchantOfferDecision(options: {
  merchantId: string;
  offerId: string;
  approved: boolean;
  note: string | null;
  actorRole: string;
}) {
  if (isDemoMode()) {
    return updateDemoOffer({
      merchantId: options.merchantId,
      offerId: options.offerId,
      status: options.approved ? "merchant_approved" : "merchant_declined",
      acceptedTerms: options.note,
      actorRole: options.actorRole,
    });
  }
  return persistMerchantOfferDecision(options);
}

export async function writeComplianceOfferApproval(options: {
  merchantId: string;
  offerId: string;
  actorId: string;
  actorRole: string;
}) {
  if (isDemoMode()) {
    return updateDemoOffer({
      merchantId: options.merchantId,
      offerId: options.offerId,
      status: "compliance_approved",
      actorRole: options.actorRole,
    });
  }
  return persistComplianceOfferApproval(options.offerId, options.actorId);
}

export async function writeAcceptOffer(options: {
  merchantId: string;
  offerId: string;
  actorRole: string;
}) {
  const merchant = await getMerchantFile(options.merchantId);
  const offer = merchant?.debts.flatMap((debt) => debt.offers).find((item) => item.id === options.offerId);
  if (!merchant || !offer) {
    return { ok: false, error: "Offer not found." };
  }
  if (isDemoMode()) {
    const gate = canAcceptSettlement({
      merchantApprovedAt:
        offer.status === "merchant_approved" || offer.status === "compliance_approved"
          ? "demo"
          : null,
      adminOrComplianceApprovedAt: offer.status === "compliance_approved" ? "demo" : null,
      fundsAvailable: merchant.settlementAvailable >= offer.offeredAmount,
      settlementAmount: offer.offeredAmount,
      availableFunds: merchant.settlementAvailable,
    });
    if (!gate.ok) {
      return gate;
    }
    return updateDemoOffer({
      merchantId: options.merchantId,
      offerId: options.offerId,
      status: "accepted",
      actorRole: options.actorRole,
    });
  }
  return persistAcceptOffer(options.offerId);
}

export async function writeCancellation(options: {
  merchantId: string;
  reason: string;
  actorId: string;
  actorRole: string;
}) {
  const merchant = await getMerchantFile(options.merchantId);
  if (!merchant) {
    return { ok: false, error: "Merchant not found." };
  }
  const signedAt = merchant.signedAt ? new Date(merchant.signedAt) : null;
  const windowDays = (await loadProgramSettings()).cancellationWindowBusinessDays ?? 5;
  const within = signedAt ? withinRefundWindow(signedAt, new Date(), windowDays) : false;
  const refundAmount = within ? merchant.feeCollected : 0;
  if (isDemoMode()) {
    return addDemoCancellation({
      merchantId: options.merchantId,
      reason: options.reason,
      withinRefundWindow: within,
      refundAmount,
      clawbackAmount: refundAmount,
      actorRole: options.actorRole,
    });
  }
  return persistCancellation({
    merchantId: options.merchantId,
    reason: options.reason,
    signedAt: merchant.signedAt ?? null,
    feeCollected: merchant.feeCollected,
    actorId: options.actorId,
    withinRefundWindow: within,
  });
}

export async function writeRetention(options: {
  merchantId: string;
  legalHold: boolean;
  holdReason: string | null;
  retainUntil: string | null;
  actorId: string;
  actorRole: string;
}) {
  if (isDemoMode()) {
    return setDemoRetention(options);
  }
  return persistRetention(options);
}

export async function writeCreditorImport(
  rows: Array<{
    legalName: string;
    department: string;
    phone: string;
    email: string;
    address: string;
    portalUrl: string;
    sourceUrl: string;
  }>,
  actorRole: string,
) {
  if (isDemoMode()) {
    return importDemoCreditors(rows, actorRole);
  }
  return persistCreditorImport(rows);
}

export async function writeProgramPayment(options: {
  merchantId: string;
  programWeeklyPayment: number;
  exceptionReason: string | null;
  actorId: string;
  actorRole: string;
}) {
  const merchant = await getMerchantFile(options.merchantId);
  if (!merchant) {
    return { ok: false, error: "Merchant not found." };
  }
  const check = evaluateProgramPayment({
    enrolledDebt: merchant.enrolledDebt,
    programWeeklyPayment: options.programWeeklyPayment,
    exceptionReason: options.exceptionReason,
  });
  if (!check.allowed) {
    return { ok: false, error: check.reason ?? "Weekly payment is below the minimum." };
  }
  if (isDemoMode()) {
    return setDemoProgramPayment(options);
  }
  return persistProgramPayment(options);
}

export async function writeDemoDocument(options: {
  merchantId: string | null;
  isoId: string | null;
  documentType: string;
  fileName: string;
  uploadedBy: string;
}) {
  return addDemoDocument(options);
}
