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
  outreachUnlockedAfterEnrollment,
} from "@/lib/enrollment/steps";
import {
  countActiveEnrollments,
  evaluateIsoLevelUp,
  holdUntilIso,
} from "@/lib/iso/tiers";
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
  zoomHost: string | null;
  wireStatus: "expected" | "received" | null;
  wireAmount: number | null;
  wireDate: string | null;
  wireReference: string | null;
  wirePurpose: string | null;
  wireConfirmedBy: string | null;
  citadelSetupAt: string | null;
  outstandingDocumentsClearedAt: string | null;
  weeklyDrawSetAt: string | null;
};

export type DemoIsoProfile = {
  id: string;
  legalName: string;
  tierCode: string;
  commissionRate: number;
  negotiatedStartingRate: number;
  foundingIso: boolean;
  trainingCompleted: boolean;
  tierHeldUntil: string | null;
  activeEnrollmentCount: number;
};

export type Phase2Merchant = {
  id: string;
  legalName: string;
  isoId: string | null;
  assignedNegotiatorId?: string | null;
  enrollmentStatus: string;
  enrolledDebt: number;
  weeklyPayment: number;
  programWeeklyPayment?: number;
  weeklyMinimumExceptionReason?: string | null;
  programFee: number;
  feeCollected: number;
  settlementAvailable: number;
  citadelSelected: boolean;
  completedSteps: string[];
  wirePosition?: "after_esign" | "on_closing_call";
  reliantConfirmed: boolean;
  holdReason: string | null;
  cancellationReason: string | null;
  legalHold?: boolean;
  retentionUntil?: string | null;
  pendingLawsuit?: boolean;
  otherProgramEnrolled?: boolean;
  affordabilityNotes?: string | null;
  signedAt?: string | null;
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
  creditors: Array<{
    id: string;
    legalName: string;
    directoryKey: string | null;
    contacts: Array<{
      id: string;
      department: string;
      contactName: string | null;
      phone: string | null;
      email: string | null;
      address: string | null;
      portalUrl: string | null;
      sourceUrl: string | null;
      lastVerifiedAt: string | null;
    }>;
  }>;
  outreach: Array<{
    id: string;
    merchantId: string;
    creditorId: string | null;
    channel: string;
    outcome: string | null;
    nextFollowUp: string | null;
    notes: string;
    createdAt: string;
  }>;
  legalEvents: Array<{
    id: string;
    merchantId: string;
    merchantDebtId: string | null;
    eventType: string;
    filedOn: string | null;
    answerDeadline: string | null;
    status: string;
    notes: string | null;
  }>;
  complaints: Array<{
    id: string;
    merchantId: string | null;
    channel: string;
    concern: string;
    status: string;
    acknowledgeDueAt: string | null;
    reliantNoticeDueAt: string | null;
    updateDueAt: string | null;
    resolveDueAt: string | null;
  }>;
  cancellationRequests: Array<{
    id: string;
    merchantId: string;
    requestedAt: string;
    withinRefundWindow: boolean | null;
    refundAmount: number | null;
    refundStatus: string;
    clawbackAmount: number | null;
    reason: string | null;
  }>;
  retentionFlags: Array<{
    id: string;
    merchantId: string;
    legalHold: boolean;
    holdReason: string | null;
    retainUntil: string | null;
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
  isoProfiles: DemoIsoProfile[];
  isoTierChanges: Array<{
    id: string;
    isoId: string;
    fromTier: string | null;
    toTier: string;
    fromRate: number | null;
    toRate: number;
    activeEnrollmentCount: number;
    reason: string;
    changedBy: string | null;
    changedAt: string;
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
        assignedNegotiatorId: null,
        enrollmentStatus: "enrolling",
        enrolledDebt: 50000,
        weeklyPayment: 900,
        programWeeklyPayment: 1282,
        weeklyMinimumExceptionReason: null,
        programFee,
        feeCollected: 0,
        settlementAvailable: 0,
        citadelSelected: false,
        completedSteps: ["sales_close"],
        reliantConfirmed: false,
        holdReason: null,
        cancellationReason: null,
        legalHold: false,
        retentionUntil: null,
        pendingLawsuit: false,
        otherProgramEnrolled: false,
        affordabilityNotes: null,
        signedAt: null,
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
        assignedNegotiatorId: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
        enrollmentStatus: "active",
        enrolledDebt: 80000,
        weeklyPayment: 1200,
        programWeeklyPayment: 2052,
        weeklyMinimumExceptionReason: null,
        programFee: 17600,
        feeCollected: 792,
        settlementAvailable: 1608,
        citadelSelected: true,
        completedSteps: [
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
        holdReason: null,
        cancellationReason: null,
        legalHold: false,
        retentionUntil: "2031-12-01",
        pendingLawsuit: false,
        otherProgramEnrolled: false,
        affordabilityNotes: null,
        signedAt: now,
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
          zoomHost: "Kiana",
          wireStatus: "received",
          wireAmount: 1200,
          wireDate: "2026-12-01",
          wireReference: "WIRE-DEMO-1",
          wirePurpose: "Initial program funding",
          wireConfirmedBy: "Kiana",
          citadelSetupAt: now,
          outstandingDocumentsClearedAt: now,
          weeklyDrawSetAt: now,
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
                status: "presented",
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
        rate: DEFAULT_ISO_TIERS.startingOffer.commissionRate,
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
        rate: DEFAULT_ISO_TIERS.startingOffer.commissionRate,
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
      {
        id: "cred-1",
        legalName: "Demo Funder C",
        directoryKey: null,
        contacts: [
          {
            id: "contact-1",
            department: "settlements",
            contactName: "Demo settlements desk",
            phone: "555-0100",
            email: "settlements@example.com",
            address: null,
            portalUrl: null,
            sourceUrl: "https://example.com/demo-funder",
            lastVerifiedAt: now,
          },
        ],
      },
    ],
    outreach: [],
    legalEvents: [],
    complaints: [],
    cancellationRequests: [],
    retentionFlags: [],
    resources: [
      { id: "res-1", title: "ISO referral script", resourceType: "script" },
      { id: "res-2", title: "Partner onboarding guide", resourceType: "guide" },
      { id: "res-3", title: "One-page merchant overview", resourceType: "marketing" },
    ],
    emailLogs: [],
    payouts: [],
    isoProfiles: [
      {
        id: ISO_ID,
        legalName: "Demo Founding ISO",
        tierCode: "starting_offer",
        commissionRate: DEFAULT_ISO_TIERS.startingOffer.commissionRate,
        negotiatedStartingRate: DEFAULT_ISO_TIERS.startingOffer.commissionRate,
        foundingIso: true,
        trainingCompleted: false,
        tierHeldUntil: null,
        activeEnrollmentCount: 1,
      },
    ],
    isoTierChanges: [],
    audit: [],
  };
}

function migrateCompletedSteps(steps: string[]): string[] {
  const mapped = steps.map((step) => (step === "plan_review" ? "sales_close" : step));
  const legacyComplete =
    mapped.includes("esign") &&
    mapped.includes("reliant_handoff") &&
    mapped.includes("zoom_onboarding") &&
    !mapped.includes("weekly_draw");
  if (!legacyComplete) {
    return mapped;
  }
  return [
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
  ];
}

function normalizeStore(raw: Phase2Store): Phase2Store {
  const seeded = seedStore();
  return {
    ...seeded,
    ...raw,
    merchants: (raw.merchants ?? seeded.merchants).map((merchant) => ({
      ...merchant,
      assignedNegotiatorId:
        merchant.assignedNegotiatorId ??
        (merchant.id === ACTIVE_ID ? "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee" : null),
      programWeeklyPayment: merchant.programWeeklyPayment ?? merchant.weeklyPayment,
      weeklyMinimumExceptionReason: merchant.weeklyMinimumExceptionReason ?? null,
      holdReason: merchant.holdReason ?? null,
      cancellationReason: merchant.cancellationReason ?? null,
      legalHold: merchant.legalHold ?? false,
      retentionUntil: merchant.retentionUntil ?? null,
      pendingLawsuit: merchant.pendingLawsuit ?? false,
      otherProgramEnrolled: merchant.otherProgramEnrolled ?? false,
      affordabilityNotes: merchant.affordabilityNotes ?? null,
      signedAt: merchant.signedAt ?? merchant.enrollment?.esignSignedAt ?? null,
      completedSteps: migrateCompletedSteps(merchant.completedSteps ?? []),
      enrollment: { ...emptyEnrollment(), ...(merchant.enrollment ?? {}) },
      debts: merchant.debts.map((debt) => ({
        ...debt,
        offers: (debt.offers ?? []).map((offer) => ({
          ...offer,
          status: offer.status === "received" ? "presented" : offer.status,
        })),
        creditorSchedule: debt.creditorSchedule ?? [],
      })),
    })),
    statusHistory: raw.statusHistory ?? [],
    documentAccessLogs: raw.documentAccessLogs ?? [],
    creditors: (raw.creditors ?? seeded.creditors).map((creditor) => ({
      ...creditor,
      contacts: creditor.contacts ?? [],
    })),
    outreach: (raw.outreach ?? []).map((item) => ({
      ...item,
      channel: item.channel ?? "call",
      outcome: item.outcome ?? null,
      nextFollowUp: item.nextFollowUp ?? null,
    })),
    legalEvents: raw.legalEvents ?? [],
    complaints: raw.complaints ?? [],
    cancellationRequests: raw.cancellationRequests ?? [],
    retentionFlags: raw.retentionFlags ?? [],
    isoProfiles: raw.isoProfiles?.length ? raw.isoProfiles : seeded.isoProfiles,
    isoTierChanges: raw.isoTierChanges ?? [],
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
  const { isDemoMode } = await import("@/lib/supabase/env");
  if (!isDemoMode()) {
    const { loadSupabasePortalStore } = await import("@/lib/data/supabase-portal");
    return loadSupabasePortalStore();
  }
  return readStore();
}

export async function getMerchantFile(merchantId: string) {
  const store = await getPhase2Store();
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
  if (!canCompleteStep(options.step, merchant.completedSteps, merchant.wirePosition)) {
    return { ok: false, error: "Previous enrollment step is not complete" };
  }

  const stamped = new Date().toISOString();
  if (!merchant.completedSteps.includes(options.step)) {
    merchant.completedSteps.push(options.step);
  }

  if (options.step === "sales_close") {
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
    if (completed.status !== "completed") {
      merchant.enrollment.esignEnvelopeId = completed.envelopeId;
      merchant.enrollment.esignStatus = "pending";
      await writeStore(store);
      return { ok: false, error: "E-sign is pending. A signing provider is not configured for production." };
    }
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
      weeklyAmount: merchant.programWeeklyPayment ?? merchant.weeklyPayment,
      achDay: merchant.enrollment.reliantAchDay ?? "Monday",
    });
    const confirmed = await client.confirmAccount(created.accountId);
    merchant.enrollment.reliantAccountId = confirmed.accountId;
    merchant.enrollment.reliantStatus = confirmed.status;
    if (confirmed.status !== "confirmed") {
      merchant.reliantConfirmed = false;
      await writeStore(store);
      return {
        ok: false,
        error: "Reliant handoff is pending. Reliant credentials are not configured for production.",
      };
    }
    merchant.reliantConfirmed = true;
  }

  if (options.step === "zoom_onboarding") {
    merchant.enrollment.zoomScheduledAt = options.zoomScheduledAt ?? stamped;
    merchant.enrollment.zoomAgenda = options.zoomAgenda ?? null;
    merchant.enrollment.zoomNotes = options.zoomNotes ?? null;
    merchant.enrollment.zoomHost = options.zoomHost ?? null;
    merchant.enrollment.zoomCompletedAt = stamped;
  }

  if (options.step === "wire") {
    merchant.enrollment.wireStatus = options.wireStatus ?? "expected";
    merchant.enrollment.wireAmount = options.wireAmount ?? null;
    merchant.enrollment.wireDate = options.wireDate ?? null;
    merchant.enrollment.wireReference = options.wireReference ?? null;
    merchant.enrollment.wirePurpose = options.wirePurpose ?? null;
    merchant.enrollment.wireConfirmedBy = options.actorRole;
  }

  if (options.step === "citadel_setup") {
    merchant.enrollment.citadelSetupAt = stamped;
  }

  if (options.step === "outstanding_documents") {
    merchant.enrollment.outstandingDocumentsClearedAt = stamped;
  }

  if (options.step === "weekly_draw") {
    merchant.enrollment.reliantAchDay = options.achDay ?? "Monday";
    merchant.enrollment.reliantWeeklyAmount = options.weeklyAmount ?? merchant.weeklyPayment;
    merchant.enrollment.weeklyDrawSetAt = stamped;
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
  if (merchant.isoId) {
    reevaluateDemoIsoTier(store, merchant.isoId, options.actorRole);
  }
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
      rate: demoIsoRate(store, merchant.isoId),
      amount: accrueCommission(
        collected.feeCollected,
        demoIsoRate(store, merchant.isoId),
      ),
      entryType: "accrual",
      status: "earned",
      occurredAt: new Date().toISOString(),
    });
  }

  appendAudit(store, "payment.cleared", payment.id, actorRole);
  if (merchant.isoId) {
    reevaluateDemoIsoTier(store, merchant.isoId, actorRole);
  }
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
    if (merchant.enrollmentStatus !== "hold") {
      return { ok: false, error: "Only a file on hold can be resumed." };
    }
    const prior = [...store.statusHistory]
      .reverse()
      .find((row) => row.merchantId === merchant.id && row.toStatus === "hold");
    merchant.enrollmentStatus =
      prior?.fromStatus && prior.fromStatus !== "hold" && prior.fromStatus !== "cancelled"
        ? prior.fromStatus
        : merchant.reliantConfirmed
          ? "active"
          : "enrolling";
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
  channel?: string;
  outcome?: string | null;
  nextFollowUp?: string | null;
}) {
  const store = await readStore();
  const merchant = store.merchants.find((item) => item.id === options.merchantId);
  if (!merchant) {
    return { ok: false, error: "Merchant not found" };
  }
  if (!outreachUnlockedAfterEnrollment(merchant.completedSteps)) {
    return {
      ok: false,
      error:
        "Creditor outreach unlocks after Zoom onboarding, e-sign, Reliant, Citadel, and outstanding documents.",
    };
  }
  store.outreach.push({
    id: randomUUID(),
    merchantId: options.merchantId,
    creditorId: options.creditorId,
    channel: options.channel ?? "call",
    outcome: options.outcome ?? null,
    nextFollowUp: options.nextFollowUp ?? null,
    notes: options.notes,
    createdAt: new Date().toISOString(),
  });
  appendAudit(store, "creditor.outreach", options.merchantId, options.actorRole);
  await writeStore(store);
  return { ok: true };
}

export async function addDemoComplaint(options: {
  merchantId: string | null;
  channel: string;
  concern: string;
  deadlines: {
    acknowledgeDueAt: string;
    reliantNoticeDueAt: string;
    updateDueAt: string;
    resolveDueAt: string;
  };
  actorRole: string;
}) {
  const store = await readStore();
  const id = randomUUID();
  store.complaints.push({
    id,
    merchantId: options.merchantId,
    channel: options.channel,
    concern: options.concern,
    status: "open",
    acknowledgeDueAt: options.deadlines.acknowledgeDueAt,
    reliantNoticeDueAt: options.deadlines.reliantNoticeDueAt,
    updateDueAt: options.deadlines.updateDueAt,
    resolveDueAt: options.deadlines.resolveDueAt,
  });
  appendAudit(store, "complaint.created", id, options.actorRole);
  await writeStore(store);
  return { ok: true as const, id };
}

export async function addDemoLegalEvent(options: {
  merchantId: string;
  merchantDebtId: string | null;
  eventType: string;
  filedOn: string | null;
  answerDeadline: string | null;
  notes: string | null;
  actorRole: string;
}) {
  const store = await readStore();
  const id = randomUUID();
  store.legalEvents.push({
    id,
    merchantId: options.merchantId,
    merchantDebtId: options.merchantDebtId,
    eventType: options.eventType,
    filedOn: options.filedOn,
    answerDeadline: options.answerDeadline,
    status: "open",
    notes: options.notes,
  });
  store.alerts.push({
    id: randomUUID(),
    merchantId: options.merchantId,
    message: `Legal event logged: ${options.eventType}`,
    status: "open",
  });
  appendAudit(store, "legal_event.created", id, options.actorRole);
  await writeStore(store);
  return { ok: true as const, id };
}

export async function addDemoOffer(options: {
  merchantId: string;
  debtId: string;
  offeredAmount: number;
  actorRole: string;
}) {
  const store = await readStore();
  const merchant = store.merchants.find((item) => item.id === options.merchantId);
  const debt = merchant?.debts.find((item) => item.id === options.debtId);
  if (!merchant || !debt) {
    return { ok: false as const, error: "Debt not found" };
  }
  debt.offers.push({
    id: randomUUID(),
    offeredAmount: options.offeredAmount,
    status: "draft",
    acceptedTerms: null,
  });
  appendAudit(store, "offer.created", options.debtId, options.actorRole);
  await writeStore(store);
  return { ok: true as const };
}

export async function updateDemoOffer(options: {
  merchantId: string;
  offerId: string;
  status: string;
  acceptedTerms?: string | null;
  actorRole: string;
}) {
  const store = await readStore();
  const merchant = store.merchants.find((item) => item.id === options.merchantId);
  const offer = merchant?.debts.flatMap((debt) => debt.offers).find((item) => item.id === options.offerId);
  if (!offer) {
    return { ok: false as const, error: "Offer not found" };
  }
  if (options.status === "presented" && offer.status !== "draft") {
    return { ok: false as const, error: "Only a draft offer can be presented." };
  }
  offer.status = options.status;
  if (options.acceptedTerms !== undefined) {
    offer.acceptedTerms = options.acceptedTerms;
  }
  appendAudit(store, `offer.${options.status}`, options.offerId, options.actorRole);
  await writeStore(store);
  return { ok: true as const };
}

export async function addDemoCancellation(options: {
  merchantId: string;
  reason: string;
  withinRefundWindow: boolean;
  refundAmount: number;
  clawbackAmount: number;
  actorRole: string;
}) {
  const store = await readStore();
  const merchant = store.merchants.find((item) => item.id === options.merchantId);
  if (!merchant) {
    return { ok: false as const, error: "Merchant not found" };
  }
  store.cancellationRequests.push({
    id: randomUUID(),
    merchantId: options.merchantId,
    requestedAt: new Date().toISOString(),
    withinRefundWindow: options.withinRefundWindow,
    refundAmount: options.refundAmount,
    refundStatus: "pending",
    clawbackAmount: options.clawbackAmount,
    reason: options.reason,
  });
  merchant.enrollmentStatus = "cancelled";
  merchant.cancellationReason = options.reason;
  appendAudit(store, "cancellation.requested", options.merchantId, options.actorRole);
  await writeStore(store);
  return { ok: true as const };
}

export async function setDemoRetention(options: {
  merchantId: string;
  legalHold: boolean;
  holdReason: string | null;
  retainUntil: string | null;
  actorRole: string;
}) {
  const store = await readStore();
  const merchant = store.merchants.find((item) => item.id === options.merchantId);
  if (!merchant) {
    return { ok: false as const, error: "Merchant not found" };
  }
  merchant.legalHold = options.legalHold;
  merchant.retentionUntil = options.retainUntil;
  store.retentionFlags.push({
    id: randomUUID(),
    merchantId: options.merchantId,
    legalHold: options.legalHold,
    holdReason: options.holdReason,
    retainUntil: options.retainUntil,
  });
  appendAudit(store, "retention.updated", options.merchantId, options.actorRole);
  await writeStore(store);
  return { ok: true as const };
}

export async function importDemoCreditors(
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
  const store = await readStore();
  for (const row of rows) {
    if (!row.legalName) continue;
    let creditor = store.creditors.find(
      (item) => item.legalName.toLowerCase() === row.legalName.toLowerCase(),
    );
    if (!creditor) {
      creditor = {
        id: randomUUID(),
        legalName: row.legalName,
        directoryKey: row.legalName.toLowerCase(),
        contacts: [],
      };
      store.creditors.push(creditor);
    }
    if (row.department) {
      creditor.contacts.push({
        id: randomUUID(),
        department: row.department,
        contactName: null,
        phone: row.phone || null,
        email: row.email || null,
        address: row.address || null,
        portalUrl: row.portalUrl || null,
        sourceUrl: row.sourceUrl || null,
        lastVerifiedAt: new Date().toISOString(),
      });
    }
  }
  appendAudit(store, "creditors.imported", "directory", actorRole);
  await writeStore(store);
  return { ok: true as const, imported: rows.length };
}

export async function setDemoProgramPayment(options: {
  merchantId: string;
  programWeeklyPayment: number;
  exceptionReason: string | null;
  actorRole: string;
}) {
  const store = await readStore();
  const merchant = store.merchants.find((item) => item.id === options.merchantId);
  if (!merchant) {
    return { ok: false as const, error: "Merchant not found" };
  }
  merchant.programWeeklyPayment = options.programWeeklyPayment;
  merchant.weeklyPayment = options.programWeeklyPayment;
  merchant.weeklyMinimumExceptionReason = options.exceptionReason;
  appendAudit(store, "program_payment.updated", options.merchantId, options.actorRole);
  await writeStore(store);
  return { ok: true as const };
}

export async function addDemoDocument(options: {
  merchantId: string | null;
  isoId: string | null;
  documentType: string;
  fileName: string;
  uploadedBy: string;
}) {
  const store = await readStore();
  store.documents.push({
    id: randomUUID(),
    merchantId: options.merchantId,
    isoId: options.isoId,
    documentType: options.documentType,
    fileName: options.fileName,
    uploadedBy: options.uploadedBy,
    uploadedAt: new Date().toISOString(),
  });
  await writeStore(store);
  return { ok: true as const };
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

function demoIsoRate(store: Phase2Store, isoId: string): number {
  return (
    store.isoProfiles.find((iso) => iso.id === isoId)?.commissionRate ??
    DEFAULT_ISO_TIERS.startingOffer.commissionRate
  );
}

function merchantIsPaying(store: Phase2Store, merchantId: string): boolean {
  return store.payments.some(
    (payment) => payment.merchantId === merchantId && payment.status === "cleared",
  );
}

function reevaluateDemoIsoTier(store: Phase2Store, isoId: string, actorRole: string) {
  const iso = store.isoProfiles.find((item) => item.id === isoId);
  if (!iso) {
    return;
  }
  const activeEnrollmentCount = countActiveEnrollments(
    store.merchants
      .filter((merchant) => merchant.isoId === isoId)
      .map((merchant) => ({
        enrollmentStatus: merchant.enrollmentStatus,
        paying: merchantIsPaying(store, merchant.id),
      })),
  );
  iso.activeEnrollmentCount = activeEnrollmentCount;
  const evaluation = evaluateIsoLevelUp({
    startingRate: iso.negotiatedStartingRate,
    currentRate: iso.commissionRate,
    currentTier: iso.tierCode,
    activeEnrollmentCount,
    trainingCompleted: iso.trainingCompleted,
    trainingGateEnabled: true,
    graceDays: 90,
    tierHeldUntil: iso.tierHeldUntil,
  });
  if (evaluation.startHold) {
    iso.tierHeldUntil = holdUntilIso(new Date(), 90);
  }
  if (!evaluation.held) {
    iso.tierHeldUntil = evaluation.changed ? null : iso.tierHeldUntil;
  }
  if (evaluation.changed) {
    store.isoTierChanges.push({
      id: randomUUID(),
      isoId,
      fromTier: iso.tierCode,
      toTier: evaluation.tierCode,
      fromRate: iso.commissionRate,
      toRate: evaluation.commissionRate,
      activeEnrollmentCount,
      reason: "Automatic level-up or grace re-evaluation from active enrollments.",
      changedBy: actorRole,
      changedAt: new Date().toISOString(),
    });
    iso.tierCode = evaluation.tierCode;
    iso.commissionRate = evaluation.commissionRate;
    iso.tierHeldUntil = null;
    appendAudit(store, "iso.tier_changed", isoId, actorRole);
  }
}

export async function notifyDemoIsoLevelUp(isoId: string, levelName: string) {
  const { notifyIsoLevelUp } = await import("@/lib/data/iso-game");
  await notifyIsoLevelUp(isoId, levelName, "iso-founding@example.com");
}

export async function getDemoIsoProfile(isoId: string | null) {
  const store = await getPhase2Store();
  const profile =
    store.isoProfiles.find((iso) => !isoId || iso.id === isoId) ?? store.isoProfiles[0] ?? null;
  if (!profile) {
    return null;
  }
  const evaluation = evaluateIsoLevelUp({
    startingRate: profile.negotiatedStartingRate,
    currentRate: profile.commissionRate,
    currentTier: profile.tierCode,
    activeEnrollmentCount: profile.activeEnrollmentCount,
    trainingCompleted: profile.trainingCompleted,
    trainingGateEnabled: true,
    graceDays: 90,
    tierHeldUntil: profile.tierHeldUntil,
  });
  return { ...profile, progressLabel: evaluation.progressLabel, held: evaluation.held };
}

export async function setDemoIsoNegotiatedRate(options: {
  isoId: string;
  rate: number;
  reason: string;
  actorId: string;
  actorRole: string;
}) {
  const store = await readStore();
  const iso = store.isoProfiles.find((item) => item.id === options.isoId);
  if (!iso) {
    return { ok: false, error: "ISO not found." };
  }
  if (!options.reason.trim()) {
    return { ok: false, error: "A written reason is required." };
  }
  const previousRate = iso.commissionRate;
  iso.negotiatedStartingRate = options.rate;
  if (iso.commissionRate <= previousRate && iso.tierCode === "starting_offer") {
    iso.commissionRate = options.rate;
  }
  store.isoTierChanges.push({
    id: randomUUID(),
    isoId: iso.id,
    fromTier: iso.tierCode,
    toTier: iso.tierCode,
    fromRate: previousRate,
    toRate: iso.commissionRate,
    activeEnrollmentCount: iso.activeEnrollmentCount,
    reason: options.reason.trim(),
    changedBy: options.actorId,
    changedAt: new Date().toISOString(),
  });
  appendAudit(store, "iso.negotiated_starting_rate", iso.id, options.actorRole);
  await writeStore(store);
  return { ok: true };
}

export async function completeDemoIsoTraining(options: {
  isoId: string;
  answers: Record<string, string>;
  actorRole: string;
}) {
  const store = await readStore();
  const iso = store.isoProfiles.find((item) => item.id === options.isoId);
  if (!iso) {
    return { ok: false, error: "ISO not found." };
  }
  const passed =
    options.answers.q1 === "collected_fees" &&
    options.answers.q2 === "active_paying" &&
    options.answers.q3 === "no";
  if (!passed) {
    return { ok: false, error: "Training quiz was not passed. Review the ISO resources and retry." };
  }
  iso.trainingCompleted = true;
  reevaluateDemoIsoTier(store, iso.id, options.actorRole);
  appendAudit(store, "iso.training_completed", iso.id, options.actorRole);
  await writeStore(store);
  return { ok: true };
}

function round(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export const DEMO_ENROLLING_MERCHANT_ID = ENROLLING_ID;
export const DEMO_ACTIVE_MERCHANT_ID = ACTIVE_ID;
export const DEMO_ISO_ID = ISO_ID;
