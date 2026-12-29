import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { DEFAULT_ISO_TIERS, DEFAULT_PROGRAM_SETTINGS } from "@/config/program";
import { accrueCommission, reverseCommission } from "@/lib/commissions/accrual";
import {
  DRAFT_DISCLOSURE_VERSION,
  DRAFT_VERBAL_SCRIPT_VERSION,
} from "@/lib/enrollment/disclosures";
import {
  canCompleteStep,
  enrollmentIsActive,
} from "@/lib/enrollment/steps";
import {
  validateEnrollmentStepPayload,
  type EnrollmentCompleteInput,
} from "@/lib/enrollment/validate-step";
import { collectFeeFromClearedPayment, reverseClearedPayment } from "@/lib/ledger/fees";
import { getEsignProvider } from "@/lib/esign/provider";
import { getReliantClient } from "@/lib/reliant/client";

const DATA_DIR = path.join(process.cwd(), ".data");
const STORE_PATH = path.join(DATA_DIR, "phase2-store.json");

export type EnrollmentRecord = {
  planReviewedAt: string | null;
  disclosureAcceptedAt: string | null;
  disclosureVersionId: string | null;
  disclosureIp: string | null;
  disclosureUserAgent: string | null;
  verbalYesAt: string | null;
  zoomLink: string | null;
  recordingFileName: string | null;
  providerRecordingId: string | null;
  attestedScriptRead: boolean;
  scriptVersionId: string | null;
  signerFullName: string | null;
  signerTitle: string | null;
  ownershipPercent: number | null;
  idFileName: string | null;
  signerNotes: string | null;
  signerVerifiedAt: string | null;
  esignEnvelopeId: string | null;
  esignStatus: string | null;
  esignSignedAt: string | null;
  reliantAccountId: string | null;
  reliantAchDay: string | null;
  reliantWeeklyAmount: number | null;
  reliantStatus: string | null;
  zoomScheduledAt: string | null;
  zoomAgenda: string | null;
  zoomNotes: string | null;
  zoomCompletedAt: string | null;
};

export type Phase2Merchant = {
  id: string;
  legalName: string;
  isoId: string | null;
  enrollmentStatus: string;
  enrolledDebt: number;
  weeklyPayment: number;
  programFee: number;
  feeCollected: number;
  settlementAvailable: number;
  citadelSelected: boolean;
  completedSteps: string[];
  reliantConfirmed: boolean;
  holdReason: string | null;
  cancellationReason: string | null;
  enrollment: EnrollmentRecord;
  debts: Array<{
    id: string;
    funder: string;
    originalBalance: number;
    status: string;
    offers: Array<{
      id: string;
      offeredAmount: number;
      status: string;
      acceptedTerms: string | null;
    }>;
    creditorSchedule: Array<{
      id: string;
      dueDate: string;
      amount: number;
      status: string;
    }>;
  }>;
};

export type Phase2Payment = {
  id: string;
  merchantId: string;
  scheduledFor: string;
  amount: number;
  status: "scheduled" | "cleared" | "returned" | "nsf";
  feeCollected: number;
  settlementCredit: number;
  remainingFeeAfter: number | null;
};

export type Phase2Commission = {
  id: string;
  isoId: string;
  merchantId: string;
  paymentId: string | null;
  feeCollected: number;
  rate: number;
  amount: number;
  entryType: "accrual" | "reversal" | "adjustment";
  status: "earned" | "pending" | "paid";
  occurredAt: string;
};

export type Phase2Store = {
  merchants: Phase2Merchant[];
  payments: Phase2Payment[];
  commissions: Phase2Commission[];
  tasks: Array<{
    id: string;
    merchantId: string;
    title: string;
    owner: string;
    dueAt: string;
    status: string;
  }>;
  notes: Array<{ id: string; merchantId: string; body: string; createdAt: string }>;
  alerts: Array<{ id: string; merchantId: string; message: string; status: string }>;
  statusHistory: Array<{
    id: string;
    merchantId: string;
    fromStatus: string | null;
    toStatus: string;
    reason: string | null;
    changedAt: string;
    changedBy: string;
  }>;
  documents: Array<{
    id: string;
    merchantId: string | null;
    isoId: string | null;
    documentType: string;
    fileName: string;
    uploadedBy: string;
    uploadedAt: string;
  }>;
  documentAccessLogs: Array<{
    id: string;
    documentId: string;
    actorRole: string;
    action: "view" | "download";
    occurredAt: string;
  }>;
  creditors: Array<{ id: string; legalName: string; directoryKey: string | null }>;
  outreach: Array<{
    id: string;
    merchantId: string;
    creditorId: string | null;
    notes: string;
    createdAt: string;
  }>;
  resources: Array<{ id: string; title: string; resourceType: string }>;
  emailLogs: Array<{
    recipient: string;
    template: string;
    status: string;
    providerMessageId: string | null;
    createdAt: string;
  }>;
  payouts: Array<{
    id: string;
    isoId: string;
    amount: number;
    status: string;
    paidAt: string | null;
    reference: string | null;
  }>;
  audit: Array<{
    id: string;
    action: string;
    recordId: string;
    actorRole: string;
    occurredAt: string;
  }>;
};

const ENROLLING_ID = "33333333-3333-4333-8333-333333333333";
const ACTIVE_ID = "44444444-4444-4444-8444-444444444444";
const ISO_ID = "11111111-1111-4111-8111-111111111111";

function emptyEnrollment(): EnrollmentRecord {
  return {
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
  };
}

function seedStore(): Phase2Store {
  const programFee = 50000 * DEFAULT_PROGRAM_SETTINGS.programFeeRate;
  const now = "2026-12-01T12:00:00.000Z";
  return {
    merchants: [
      {
        id: ENROLLING_ID,
        legalName: "Harbor Demo LLC",
        isoId: ISO_ID,
        enrollmentStatus: "enrolling",
        enrolledDebt: 50000,
        weeklyPayment: 900,
        programFee,
        feeCollected: 0,
        settlementAvailable: 0,
        citadelSelected: false,
        completedSteps: ["plan_review"],
        reliantConfirmed: false,
        holdReason: null,
        cancellationReason: null,
        enrollment: {
          ...emptyEnrollment(),
          planReviewedAt: now,
        },
        debts: [
          {
            id: "debt-1",
            funder: "Demo Funder A",
            originalBalance: 30000,
            status: "enrolled",
            offers: [],
            creditorSchedule: [],
          },
          {
            id: "debt-2",
            funder: "Demo Funder B",
            originalBalance: 20000,
            status: "enrolled",
            offers: [],
            creditorSchedule: [],
          },
        ],
      },
      {
        id: ACTIVE_ID,
        legalName: "Active Demo LLC",
        isoId: ISO_ID,
        enrollmentStatus: "active",
        enrolledDebt: 80000,
        weeklyPayment: 1200,
        programFee: 17600,
        feeCollected: 792,
        settlementAvailable: 1608,
        citadelSelected: true,
        completedSteps: [
          "plan_review",
          "disclosures",
          "verbal_yes",
          "signer_verification",
          "esign",
          "reliant_handoff",
          "zoom_onboarding",
        ],
        reliantConfirmed: true,
        holdReason: null,
        cancellationReason: null,
        enrollment: {
          ...emptyEnrollment(),
          planReviewedAt: now,
          disclosureAcceptedAt: now,
          disclosureVersionId: DRAFT_DISCLOSURE_VERSION,
          verbalYesAt: now,
          attestedScriptRead: true,
          scriptVersionId: DRAFT_VERBAL_SCRIPT_VERSION,
          signerFullName: "Demo Signer",
          signerTitle: "Managing Member",
          ownershipPercent: 100,
          signerVerifiedAt: now,
          esignEnvelopeId: "mock-env-44444444",
          esignStatus: "completed",
          esignSignedAt: now,
          reliantAccountId: "reliant-mock-44444444",
          reliantAchDay: "Monday",
          reliantWeeklyAmount: 1200,
          reliantStatus: "confirmed",
          zoomCompletedAt: now,
        },
        debts: [
          {
            id: "debt-3",
            funder: "Demo Funder C",
            originalBalance: 80000,
            status: "in_negotiation",
            offers: [
              {
                id: "offer-1",
                offeredAmount: 42000,
                status: "received",
                acceptedTerms: null,
              },
            ],
            creditorSchedule: [],
          },
        ],
      },
    ],
    payments: [
      {
        id: "pay-1",
        merchantId: ACTIVE_ID,
        scheduledFor: "2026-12-08",
        amount: 1200,
        status: "cleared",
        feeCollected: 396,
        settlementCredit: 804,
        remainingFeeAfter: 17204,
      },
      {
        id: "pay-2",
        merchantId: ACTIVE_ID,
        scheduledFor: "2026-12-15",
        amount: 1200,
        status: "cleared",
        feeCollected: 396,
        settlementCredit: 804,
        remainingFeeAfter: 16808,
      },
      {
        id: "pay-3",
        merchantId: ACTIVE_ID,
        scheduledFor: "2026-12-22",
        amount: 1200,
        status: "nsf",
        feeCollected: 0,
        settlementCredit: 0,
        remainingFeeAfter: 16808,
      },
      {
        id: "pay-4",
        merchantId: ACTIVE_ID,
        scheduledFor: "2026-12-29",
        amount: 1200,
        status: "scheduled",
        feeCollected: 0,
        settlementCredit: 0,
        remainingFeeAfter: null,
      },
    ],
    commissions: [
      {
        id: "com-1",
        isoId: ISO_ID,
        merchantId: ACTIVE_ID,
        paymentId: "pay-1",
        feeCollected: 396,
        rate: DEFAULT_ISO_TIERS.founding.commissionRate,
        amount: 79.2,
        entryType: "accrual",
        status: "earned",
        occurredAt: "2026-12-08T15:00:00.000Z",
      },
      {
        id: "com-2",
        isoId: ISO_ID,
        merchantId: ACTIVE_ID,
        paymentId: "pay-2",
        feeCollected: 396,
        rate: DEFAULT_ISO_TIERS.founding.commissionRate,
        amount: 79.2,
        entryType: "accrual",
        status: "earned",
        occurredAt: "2026-12-15T15:00:00.000Z",
      },
    ],
    tasks: [
      {
        id: "task-1",
        merchantId: ACTIVE_ID,
        title: "Follow up on NSF payment",
        owner: "Kiana",
        dueAt: "2026-12-30",
        status: "open",
      },
    ],
    notes: [
      {
        id: "note-1",
        merchantId: ACTIVE_ID,
        body: "Merchant confirmed the replacement debit date.",
        createdAt: "2026-12-23T16:00:00.000Z",
      },
    ],
    alerts: [
      {
        id: "alert-1",
        merchantId: ACTIVE_ID,
        message: "Missed weekly payment on 2026-12-22",
        status: "open",
      },
    ],
    statusHistory: [
      {
        id: "hist-1",
        merchantId: ACTIVE_ID,
        fromStatus: "enrolling",
        toStatus: "active",
        reason: "All enrollment steps and Reliant confirmation completed",
        changedAt: now,
        changedBy: "Kiana",
      },
    ],
    documents: [
      {
        id: "doc-1",
        merchantId: ACTIVE_ID,
        isoId: null,
        documentType: "bank_statement",
        fileName: "statement-demo.pdf",
        uploadedBy: "Kiana",
        uploadedAt: now,
      },
      {
        id: "doc-2",
        merchantId: null,
        isoId: ISO_ID,
        documentType: "w9",
        fileName: "iso-w9-demo.pdf",
        uploadedBy: "FinNova Admin",
        uploadedAt: now,
      },
    ],
    documentAccessLogs: [],
    creditors: [
      { id: "cred-1", legalName: "Demo Funder C", directoryKey: null },
    ],
    outreach: [],
    resources: [
      { id: "res-1", title: "ISO referral script", resourceType: "script" },
      { id: "res-2", title: "Partner onboarding guide", resourceType: "guide" },
      { id: "res-3", title: "One-page merchant overview", resourceType: "marketing" },
    ],
    emailLogs: [],
    payouts: [],
    audit: [],
  };
}

function normalizeStore(raw: Phase2Store): Phase2Store {
  const seeded = seedStore();
  return {
    ...seeded,
    ...raw,
    merchants: (raw.merchants ?? seeded.merchants).map((merchant) => ({
      ...merchant,
      holdReason: merchant.holdReason ?? null,
      cancellationReason: merchant.cancellationReason ?? null,
      enrollment: merchant.enrollment ?? emptyEnrollment(),
      debts: merchant.debts.map((debt) => ({
        ...debt,
        offers: debt.offers ?? [],
        creditorSchedule: debt.creditorSchedule ?? [],
      })),
    })),
    statusHistory: raw.statusHistory ?? [],
    documentAccessLogs: raw.documentAccessLogs ?? [],
    creditors: raw.creditors ?? seeded.creditors,
    outreach: raw.outreach ?? [],
    audit: raw.audit ?? [],
  };
}

async function readStore(): Promise<Phase2Store> {
  try {
    const raw = await readFile(STORE_PATH, "utf8");
    return normalizeStore(JSON.parse(raw) as Phase2Store);
  } catch {
    const seeded = seedStore();
    await writeStore(seeded);
    return seeded;
  }
}

async function writeStore(store: Phase2Store): Promise<void> {
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(STORE_PATH, JSON.stringify(store, null, 2), "utf8");
}

function appendAudit(
  store: Phase2Store,
  action: string,
  recordId: string,
  actorRole: string,
) {
  store.audit.push({
    id: randomUUID(),
    action,
    recordId,
    actorRole,
    occurredAt: new Date().toISOString(),
  });
}

export async function getPhase2Store(): Promise<Phase2Store> {
  return readStore();
}

export async function getMerchantFile(merchantId: string) {
  const store = await readStore();
  return store.merchants.find((merchant) => merchant.id === merchantId) ?? null;
}

export async function completeEnrollmentStep(
  options: EnrollmentCompleteInput & {
    actorRole: string;
    ipAddress?: string | null;
    userAgent?: string | null;
  },
): Promise<{ ok: boolean; error?: string }> {
  const validated = validateEnrollmentStepPayload(options);
  if (!validated.ok) {
    return validated;
  }

  const store = await readStore();
  const merchant = store.merchants.find((item) => item.id === options.merchantId);
  if (!merchant) {
    return { ok: false, error: "Merchant not found" };
  }
  if (!canCompleteStep(options.step, merchant.completedSteps)) {
    return { ok: false, error: "Previous enrollment step is not complete" };
  }

  const stamped = new Date().toISOString();
  if (!merchant.completedSteps.includes(options.step)) {
    merchant.completedSteps.push(options.step);
  }

  if (options.step === "plan_review") {
    merchant.enrollment.planReviewedAt = stamped;
  }

  if (options.step === "disclosures") {
    merchant.enrollment.disclosureAcceptedAt = stamped;
    merchant.enrollment.disclosureVersionId = options.disclosureVersionId ?? DRAFT_DISCLOSURE_VERSION;
    merchant.enrollment.disclosureIp = options.ipAddress ?? null;
    merchant.enrollment.disclosureUserAgent = options.userAgent ?? null;
  }

  if (options.step === "verbal_yes") {
    merchant.enrollment.verbalYesAt = stamped;
    merchant.enrollment.zoomLink = options.zoomLink ?? null;
    merchant.enrollment.recordingFileName = options.recordingFileName ?? null;
    merchant.enrollment.providerRecordingId = options.providerRecordingId ?? null;
    merchant.enrollment.attestedScriptRead = true;
    merchant.enrollment.scriptVersionId = DRAFT_VERBAL_SCRIPT_VERSION;
    if (options.recordingFileName) {
      store.documents.push({
        id: randomUUID(),
        merchantId: merchant.id,
        isoId: null,
        documentType: "call_recording",
        fileName: options.recordingFileName,
        uploadedBy: options.actorRole,
        uploadedAt: stamped,
      });
    }
  }

  if (options.step === "signer_verification") {
    merchant.enrollment.signerFullName = options.signerFullName ?? null;
    merchant.enrollment.signerTitle = options.signerTitle ?? null;
    merchant.enrollment.ownershipPercent = options.ownershipPercent ?? null;
    merchant.enrollment.idFileName = options.idFileName ?? null;
    merchant.enrollment.signerNotes = options.signerNotes ?? null;
    merchant.enrollment.signerVerifiedAt = stamped;
    if (options.idFileName) {
      store.documents.push({
        id: randomUUID(),
        merchantId: merchant.id,
        isoId: null,
        documentType: "id",
        fileName: options.idFileName,
        uploadedBy: options.actorRole,
        uploadedAt: stamped,
      });
    }
  }

  if (options.step === "esign") {
    const provider = getEsignProvider();
    const packet = await provider.createPacket({
      merchantId: merchant.id,
      includesCitadel: merchant.citadelSelected,
    });
    const completed = await provider.markCompleted(packet.envelopeId);
    merchant.enrollment.esignEnvelopeId = completed.envelopeId;
    merchant.enrollment.esignStatus = completed.status;
    merchant.enrollment.esignSignedAt = stamped;
    store.documents.push({
      id: randomUUID(),
      merchantId: merchant.id,
      isoId: null,
      documentType: "signed_packet",
      fileName: `${completed.envelopeId}.pdf`,
      uploadedBy: options.actorRole,
      uploadedAt: stamped,
    });
  }

  if (options.step === "reliant_handoff") {
    const client = getReliantClient();
    const created = await client.createAccount({
      merchantId: merchant.id,
      weeklyAmount: options.weeklyAmount ?? merchant.weeklyPayment,
      achDay: options.achDay ?? "Monday",
    });
    const confirmed = await client.confirmAccount(created.accountId);
    merchant.reliantConfirmed = confirmed.status === "confirmed";
    merchant.enrollment.reliantAccountId = confirmed.accountId;
    merchant.enrollment.reliantAchDay = options.achDay ?? "Monday";
    merchant.enrollment.reliantWeeklyAmount = options.weeklyAmount ?? merchant.weeklyPayment;
    merchant.enrollment.reliantStatus = confirmed.status;
  }

  if (options.step === "zoom_onboarding") {
    merchant.enrollment.zoomScheduledAt = options.zoomScheduledAt ?? stamped;
    merchant.enrollment.zoomAgenda = options.zoomAgenda ?? null;
    merchant.enrollment.zoomNotes = options.zoomNotes ?? null;
    merchant.enrollment.zoomCompletedAt = stamped;
  }

  const previousStatus = merchant.enrollmentStatus;
  if (
    enrollmentIsActive({
      completed: merchant.completedSteps,
      reliantConfirmed: merchant.reliantConfirmed,
    })
  ) {
    merchant.enrollmentStatus = "active";
    if (previousStatus !== "active") {
      store.statusHistory.push({
        id: randomUUID(),
        merchantId: merchant.id,
        fromStatus: previousStatus,
        toStatus: "active",
        reason: "All enrollment steps and Reliant confirmation completed",
        changedAt: stamped,
        changedBy: options.actorRole,
      });
    }
  } else {
    merchant.enrollmentStatus = "enrolling";
  }

  appendAudit(store, `enrollment.${options.step}`, merchant.id, options.actorRole);
  await writeStore(store);
  return { ok: true };
}

export async function clearWeeklyPayment(paymentId: string, actorRole = "staff") {
  const store = await readStore();
  const payment = store.payments.find((item) => item.id === paymentId);
  if (!payment || payment.status !== "scheduled") {
    return { ok: false, error: "Payment cannot be cleared" };
  }
  const merchant = store.merchants.find((item) => item.id === payment.merchantId);
  if (!merchant) {
    return { ok: false, error: "Merchant not found" };
  }
  const collected = collectFeeFromClearedPayment({
    paymentAmount: payment.amount,
    programFeeAmount: merchant.programFee,
    feeAlreadyCollected: merchant.feeCollected,
  });
  payment.status = "cleared";
  payment.feeCollected = collected.feeCollected;
  payment.settlementCredit = collected.settlementCredit;
  payment.remainingFeeAfter = collected.remainingFee;
  merchant.feeCollected = round(merchant.feeCollected + collected.feeCollected);
  merchant.settlementAvailable = round(
    merchant.settlementAvailable + collected.settlementCredit,
  );

  if (merchant.isoId) {
    store.commissions.push({
      id: randomUUID(),
      isoId: merchant.isoId,
      merchantId: merchant.id,
      paymentId: payment.id,
      feeCollected: collected.feeCollected,
      rate: DEFAULT_ISO_TIERS.founding.commissionRate,
      amount: accrueCommission(
        collected.feeCollected,
        DEFAULT_ISO_TIERS.founding.commissionRate,
      ),
      entryType: "accrual",
      status: "earned",
      occurredAt: new Date().toISOString(),
    });
  }

  appendAudit(store, "payment.cleared", payment.id, actorRole);
  await writeStore(store);
  return { ok: true };
}

export async function returnWeeklyPayment(paymentId: string, actorRole = "staff") {
  const store = await readStore();
  const payment = store.payments.find((item) => item.id === paymentId);
  if (!payment || payment.status !== "cleared") {
    return { ok: false, error: "Only a cleared payment can be returned" };
  }
  const merchant = store.merchants.find((item) => item.id === payment.merchantId);
  if (!merchant) {
    return { ok: false, error: "Merchant not found" };
  }
  const reversed = reverseClearedPayment({
    feeCollected: payment.feeCollected,
    settlementCredit: payment.settlementCredit,
    feeAlreadyCollected: merchant.feeCollected,
    settlementAvailable: merchant.settlementAvailable,
    programFeeAmount: merchant.programFee,
  });
  merchant.feeCollected = reversed.feeAlreadyCollected;
  merchant.settlementAvailable = reversed.settlementAvailable;
  payment.status = "returned";

  const original = store.commissions.find(
    (entry) => entry.paymentId === payment.id && entry.entryType === "accrual",
  );
  if (original) {
    store.commissions.push({
      ...original,
      id: randomUUID(),
      amount: reverseCommission(original.amount),
      entryType: "reversal",
      occurredAt: new Date().toISOString(),
    });
  }

  store.alerts.push({
    id: randomUUID(),
    merchantId: merchant.id,
    message: "Returned weekly payment",
    status: "open",
  });

  appendAudit(store, "payment.returned", payment.id, actorRole);
  await writeStore(store);
  return { ok: true };
}

export async function addMerchantTask(options: {
  merchantId: string;
  title: string;
  owner: string;
  dueAt: string;
  actorRole: string;
}) {
  const store = await readStore();
  store.tasks.push({
    id: randomUUID(),
    merchantId: options.merchantId,
    title: options.title,
    owner: options.owner,
    dueAt: options.dueAt,
    status: "open",
  });
  appendAudit(store, "task.created", options.merchantId, options.actorRole);
  await writeStore(store);
  return { ok: true };
}

export async function addMerchantNote(options: {
  merchantId: string;
  body: string;
  actorRole: string;
}) {
  const store = await readStore();
  store.notes.push({
    id: randomUUID(),
    merchantId: options.merchantId,
    body: options.body,
    createdAt: new Date().toISOString(),
  });
  appendAudit(store, "note.created", options.merchantId, options.actorRole);
  await writeStore(store);
  return { ok: true };
}

export async function setMerchantHoldOrCancel(options: {
  merchantId: string;
  action: "hold" | "cancel" | "resume";
  reason: string;
  actorRole: string;
}) {
  const store = await readStore();
  const merchant = store.merchants.find((item) => item.id === options.merchantId);
  if (!merchant) {
    return { ok: false, error: "Merchant not found" };
  }
  const previous = merchant.enrollmentStatus;
  if (options.action === "hold") {
    merchant.enrollmentStatus = "hold";
    merchant.holdReason = options.reason;
  } else if (options.action === "cancel") {
    merchant.enrollmentStatus = "cancelled";
    merchant.cancellationReason = options.reason;
  } else {
    merchant.enrollmentStatus = merchant.reliantConfirmed ? "active" : "enrolling";
    merchant.holdReason = null;
  }
  store.statusHistory.push({
    id: randomUUID(),
    merchantId: merchant.id,
    fromStatus: previous,
    toStatus: merchant.enrollmentStatus,
    reason: options.reason,
    changedAt: new Date().toISOString(),
    changedBy: options.actorRole,
  });
  appendAudit(store, `merchant.${options.action}`, merchant.id, options.actorRole);
  await writeStore(store);
  return { ok: true };
}

export async function logCreditorOutreach(options: {
  merchantId: string;
  creditorId: string | null;
  notes: string;
  actorRole: string;
}) {
  const store = await readStore();
  const merchant = store.merchants.find((item) => item.id === options.merchantId);
  if (!merchant) {
    return { ok: false, error: "Merchant not found" };
  }
  if (!merchant.completedSteps.includes("esign")) {
    return { ok: false, error: "Creditor outreach unlocks after signed enrollment." };
  }
  store.outreach.push({
    id: randomUUID(),
    merchantId: options.merchantId,
    creditorId: options.creditorId,
    notes: options.notes,
    createdAt: new Date().toISOString(),
  });
  appendAudit(store, "creditor.outreach", options.merchantId, options.actorRole);
  await writeStore(store);
  return { ok: true };
}

export async function recordDocumentAccess(options: {
  documentId: string;
  actorRole: string;
  action: "view" | "download";
}) {
  const store = await readStore();
  const document = store.documents.find((item) => item.id === options.documentId);
  if (!document) {
    return { ok: false as const, error: "Document not found" };
  }
  store.documentAccessLogs.push({
    id: randomUUID(),
    documentId: options.documentId,
    actorRole: options.actorRole,
    action: options.action,
    occurredAt: new Date().toISOString(),
  });
  appendAudit(store, `document.${options.action}`, options.documentId, options.actorRole);
  await writeStore(store);
  return { ok: true as const, document };
}

export async function appendEmailLog(options: {
  recipient: string;
  template: string;
  status: string;
  providerMessageId: string | null;
}) {
  const store = await readStore();
  store.emailLogs.push({
    ...options,
    createdAt: new Date().toISOString(),
  });
  await writeStore(store);
}

export async function markPayoutPaid(isoId: string, reference: string, actorRole = "admin") {
  const store = await readStore();
  const earned = store.commissions
    .filter((entry) => entry.isoId === isoId)
    .reduce((sum, entry) => sum + entry.amount, 0);
  const alreadyPaid = store.payouts
    .filter((payout) => payout.isoId === isoId)
    .reduce((sum, payout) => sum + payout.amount, 0);
  const amount = round(Math.max(0, earned - alreadyPaid));
  store.payouts.push({
    id: randomUUID(),
    isoId,
    amount,
    status: "paid",
    paidAt: new Date().toISOString().slice(0, 10),
    reference,
  });
  appendAudit(store, "payout.paid", isoId, actorRole);
  await writeStore(store);
  return { ok: true, amount };
}

function round(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export const DEMO_ENROLLING_MERCHANT_ID = ENROLLING_ID;
export const DEMO_ACTIVE_MERCHANT_ID = ACTIVE_ID;
export const DEMO_ISO_ID = ISO_ID;
