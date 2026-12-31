import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { DemoIsoProfile, Phase2Store } from "@/lib/data/phase2-store";
import { logError } from "@/lib/logging";

function emptyEnrollment(): import("@/lib/data/phase2-store").EnrollmentRecord {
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

function roundMoney(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

const STAFF_ROLES_FOR_ISO_PROFILES = new Set(["admin", "staff", "team_lead"]);

function mapIsoProfile(row: Record<string, unknown>): DemoIsoProfile {
  return {
    id: String(row.id),
    legalName: String(row.legal_name ?? ""),
    tierCode: String(row.tier_code ?? "standard"),
    commissionRate: Number(row.commission_rate ?? 0),
    negotiatedStartingRate: Number(row.negotiated_starting_rate ?? row.commission_rate ?? 0),
    foundingIso: Boolean(row.founding_iso),
    trainingCompleted: Boolean(row.training_completed),
    tierHeldUntil: row.tier_held_until ? String(row.tier_held_until) : null,
    activeEnrollmentCount: Number(row.active_enrollment_count ?? 0),
  };
}

/**
 * Every partner's profile, for staff and admin screens only. Uses the admin
 * client, so callers must already have checked the session role. Partners
 * never receive this list: it would show them other partners' names.
 */
export async function loadIsoProfilesForStaff(): Promise<DemoIsoProfile[]> {
  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("isos")
      .select(
        "id, legal_name, tier_code, commission_rate, negotiated_starting_rate, founding_iso, training_completed, tier_held_until, active_enrollment_count",
      )
      .order("legal_name", { ascending: true });
    if (error) {
      logError("iso_profiles_load_failed");
      return [];
    }
    return (data ?? []).map((row) => mapIsoProfile(row as Record<string, unknown>));
  } catch {
    logError("iso_profiles_load_failed");
    return [];
  }
}

/** The signed-in role as the database sees it, or null when it cannot be read. */
async function currentRoleForStore(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string | null> {
  try {
    const { data, error } = await supabase.rpc("current_app_role");
    if (error || data == null) return null;
    return String(data);
  } catch {
    return null;
  }
}

export async function loadSupabasePortalStore(): Promise<Phase2Store> {
  const supabase = await createClient();
  const [
    merchantsResult,
    debtsResult,
    stepsResult,
    paymentsResult,
    commissionsResult,
    tasksResult,
    notesResult,
    alertsResult,
    documentsResult,
    creditorsResult,
    contactsResult,
    resourcesResult,
    payoutsResult,
    offersResult,
    schedulesResult,
    historyResult,
    outreachResult,
    legalResult,
    complaintsResult,
    cancellationsResult,
    retentionResult,
    disclosuresResult,
    verbalResult,
    signerResult,
    esignResult,
    reliantResult,
    zoomResult,
    sheetsResult,
    wiresResult,
  ] = await Promise.all([
    supabase
      .from("merchants")
      .select(
        "id, legal_business_name, iso_id, assigned_negotiator_id, enrollment_status, program_weekly_payment, weekly_minimum_exception_reason, hold_reason, cancellation_reason, legal_hold, retention_until, pending_lawsuit, other_program_enrolled, affordability_notes, enrolled_at",
      ),
    supabase
      .from("merchant_debts")
      .select("id, merchant_id, funder_name, current_balance, original_balance, status, weekly_payment"),
    supabase.from("step_completions").select("merchant_id, step_key, completed_at"),
    supabase
      .from("weekly_payments")
      .select("id, merchant_id, scheduled_for, amount, status, fee_collected, settlement_credit, remaining_fee_after"),
    supabase
      .from("commission_ledger")
      .select("id, iso_id, merchant_id, weekly_payment_id, fee_collected, commission_rate, commission_amount, entry_type, status, occurred_at"),
    supabase.from("merchant_tasks").select("id, merchant_id, title, due_at, status"),
    supabase.from("merchant_notes").select("id, merchant_id, body, created_at"),
    supabase.from("merchant_alerts").select("id, merchant_id, message, status"),
    supabase.from("documents").select("id, merchant_id, iso_id, document_type, file_name, uploaded_by, uploaded_at"),
    supabase.from("creditors").select("id, legal_name, directory_key"),
    supabase
      .from("creditor_contacts")
      .select("id, creditor_id, department, contact_name, phone, email, address, portal_url, source_url, last_verified_at"),
    supabase.from("iso_resources").select("id, title, resource_type"),
    supabase.from("commission_payout_batches").select("id, iso_id, amount, status, paid_at, payment_reference"),
    supabase
      .from("settlement_offers")
      .select("id, merchant_id, merchant_debt_id, offered_amount, status, accepted_terms, presented_to_merchant, merchant_approved_at, compliance_approved_at"),
    supabase
      .from("creditor_payment_schedules")
      .select("id, merchant_debt_id, due_date, amount, status"),
    supabase
      .from("merchant_status_history")
      .select("id, merchant_id, from_status, to_status, reason, changed_at, changed_by"),
    supabase
      .from("outreach_logs")
      .select("id, merchant_id, creditor_id, channel, outcome, next_follow_up, notes, created_at"),
    supabase
      .from("legal_events")
      .select("id, merchant_id, merchant_debt_id, event_type, filed_on, answer_deadline, status, notes"),
    supabase
      .from("complaints")
      .select("id, merchant_id, channel, concern, status, acknowledge_due_at, reliant_notice_due_at, update_due_at, resolve_due_at"),
    supabase
      .from("cancellation_requests")
      .select("id, merchant_id, requested_at, within_refund_window, refund_amount, refund_status, clawback_amount, reason"),
    supabase.from("retention_flags").select("id, merchant_id, legal_hold, hold_reason, retain_until"),
    supabase.from("disclosure_acceptances").select("merchant_id, accepted_at, ip_address, user_agent, disclosure_version_id"),
    supabase.from("verbal_yes_records").select("merchant_id, recorded_at, zoom_link, provider_recording_id, attested_script_read"),
    supabase.from("signer_verifications").select("merchant_id, signer_full_name, signer_title, ownership_percent, notes, verified_at"),
    supabase.from("esign_packets").select("merchant_id, provider_envelope_id, status, completed_at, includes_citadel"),
    supabase.from("reliant_accounts").select("merchant_id, reliant_account_id, ach_day, weekly_debit_amount, status"),
    supabase.from("zoom_onboarding_calls").select("merchant_id, scheduled_at, agenda, notes, completed_at, host_name"),
    supabase.from("plan_cost_sheets").select("merchant_id, program_fee_amount, weekly_payment_total, citadel_selected, created_at"),
    supabase.from("wire_records").select("merchant_id, status, amount, wire_date, reference, purpose, confirmed_by"),
  ]);

  // Partner profiles carry other partners' names, so only staff and admin get them.
  const role = await currentRoleForStore(supabase);
  const isoProfiles = role && STAFF_ROLES_FOR_ISO_PROFILES.has(role) ? await loadIsoProfilesForStaff() : [];

  const firstError = [merchantsResult.error, debtsResult.error, paymentsResult.error].find(Boolean);
  if (firstError) {
    logError("supabase_portal_load_failed");
    throw new Error("Portal data could not be loaded");
  }

  const debts = debtsResult.data ?? [];
  const steps = stepsResult.data ?? [];
  const payments = paymentsResult.data ?? [];
  const offers = offersResult.data ?? [];
  const schedules = schedulesResult.data ?? [];
  const sheets = sheetsResult.data ?? [];

  return {
    merchants: (merchantsResult.data ?? []).map((merchant) => {
      const merchantDebts = debts.filter((debt) => debt.merchant_id === merchant.id);
      const merchantPayments = payments.filter((payment) => payment.merchant_id === merchant.id);
      const enrolledDebt = merchantDebts.reduce(
        (sum, debt) => sum + Number(debt.current_balance || 0),
        0,
      );
      const sheet = sheets
        .filter((item) => item.merchant_id === merchant.id)
        .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))[0];
      const weeklyPayment = Number(
        merchant.program_weekly_payment ||
          sheet?.weekly_payment_total ||
          merchantDebts.reduce((sum, debt) => sum + Number(debt.weekly_payment || 0), 0),
      );
      const feeCollected = roundMoney(
        merchantPayments
          .filter((payment) => payment.status === "cleared")
          .reduce((sum, payment) => sum + Number(payment.fee_collected || 0), 0),
      );
      const settlementAvailable = roundMoney(
        merchantPayments
          .filter((payment) => payment.status === "cleared")
          .reduce((sum, payment) => sum + Number(payment.settlement_credit || 0), 0),
      );
      const disclosure = (disclosuresResult.data ?? []).find((row) => row.merchant_id === merchant.id);
      const verbal = (verbalResult.data ?? []).find((row) => row.merchant_id === merchant.id);
      const signer = (signerResult.data ?? []).find((row) => row.merchant_id === merchant.id);
      const esign = (esignResult.data ?? []).find((row) => row.merchant_id === merchant.id);
      const reliant = (reliantResult.data ?? []).find((row) => row.merchant_id === merchant.id);
      const zoom = (zoomResult.data ?? []).find((row) => row.merchant_id === merchant.id);
      const enrollment = emptyEnrollment();
      enrollment.disclosureAcceptedAt = disclosure?.accepted_at ?? null;
      enrollment.disclosureIp = disclosure?.ip_address ?? null;
      enrollment.disclosureUserAgent = disclosure?.user_agent ?? null;
      enrollment.verbalYesAt = verbal?.recorded_at ?? null;
      enrollment.zoomLink = verbal?.zoom_link ?? null;
      enrollment.providerRecordingId = verbal?.provider_recording_id ?? null;
      enrollment.attestedScriptRead = Boolean(verbal?.attested_script_read);
      enrollment.signerFullName = signer?.signer_full_name ?? null;
      enrollment.signerTitle = signer?.signer_title ?? null;
      enrollment.ownershipPercent = signer?.ownership_percent == null ? null : Number(signer.ownership_percent);
      enrollment.signerNotes = signer?.notes ?? null;
      enrollment.signerVerifiedAt = signer?.verified_at ?? null;
      enrollment.esignEnvelopeId = esign?.provider_envelope_id ?? null;
      enrollment.esignStatus = esign?.status ?? null;
      enrollment.esignSignedAt = esign?.completed_at ?? null;
      enrollment.reliantAccountId = reliant?.reliant_account_id ?? null;
      enrollment.reliantAchDay = reliant?.ach_day ?? null;
      enrollment.reliantWeeklyAmount =
        reliant?.weekly_debit_amount == null ? null : Number(reliant.weekly_debit_amount);
      enrollment.reliantStatus = reliant?.status ?? null;
      enrollment.zoomScheduledAt = zoom?.scheduled_at ?? null;
      enrollment.zoomAgenda = zoom?.agenda ?? null;
      enrollment.zoomNotes = zoom?.notes ?? null;
      enrollment.zoomCompletedAt = zoom?.completed_at ?? null;
      enrollment.zoomHost = zoom?.host_name ?? null;
      const wire = (wiresResult.data ?? []).find((row) => row.merchant_id === merchant.id);
      enrollment.wireStatus = wire?.status ?? null;
      enrollment.wireAmount = wire?.amount == null ? null : Number(wire.amount);
      enrollment.wireDate = wire?.wire_date ?? null;
      enrollment.wireReference = wire?.reference ?? null;
      enrollment.wirePurpose = wire?.purpose ?? null;
      enrollment.wireConfirmedBy = wire?.confirmed_by ?? null;
      const planStep = steps.find(
        (step) =>
          step.merchant_id === merchant.id &&
          (step.step_key === "sales_close" || step.step_key === "plan_review"),
      );
      enrollment.planReviewedAt = planStep?.completed_at ?? null;
      const citadelStep = steps.find(
        (step) => step.merchant_id === merchant.id && step.step_key === "citadel_setup",
      );
      enrollment.citadelSetupAt = citadelStep?.completed_at ?? null;
      const docsStep = steps.find(
        (step) => step.merchant_id === merchant.id && step.step_key === "outstanding_documents",
      );
      enrollment.outstandingDocumentsClearedAt = docsStep?.completed_at ?? null;
      const drawStep = steps.find(
        (step) => step.merchant_id === merchant.id && step.step_key === "weekly_draw",
      );
      enrollment.weeklyDrawSetAt = drawStep?.completed_at ?? null;

      return {
        id: merchant.id,
        legalName: merchant.legal_business_name,
        isoId: merchant.iso_id,
        assignedNegotiatorId: merchant.assigned_negotiator_id,
        enrollmentStatus: merchant.enrollment_status || "qualified",
        enrolledDebt,
        weeklyPayment,
        programWeeklyPayment: weeklyPayment,
        weeklyMinimumExceptionReason: merchant.weekly_minimum_exception_reason,
        programFee: Number(sheet?.program_fee_amount ?? roundMoney(enrolledDebt * 0.22)),
        feeCollected,
        settlementAvailable,
        citadelSelected: Boolean(sheet?.citadel_selected || esign?.includes_citadel),
        completedSteps: steps
          .filter((step) => step.merchant_id === merchant.id)
          .map((step) => step.step_key),
        reliantConfirmed: reliant?.status === "confirmed" || reliant?.status === "opened",
        holdReason: merchant.hold_reason,
        cancellationReason: merchant.cancellation_reason,
        legalHold: Boolean(merchant.legal_hold),
        retentionUntil: merchant.retention_until,
        pendingLawsuit: Boolean(merchant.pending_lawsuit),
        otherProgramEnrolled: Boolean(merchant.other_program_enrolled),
        affordabilityNotes: merchant.affordability_notes,
        signedAt: merchant.enrolled_at || esign?.completed_at || null,
        enrollment,
        debts: merchantDebts.map((debt) => ({
          id: debt.id,
          funder: debt.funder_name,
          originalBalance: Number(debt.original_balance || debt.current_balance || 0),
          status: debt.status || "enrolled",
          offers: offers
            .filter((offer) => offer.merchant_debt_id === debt.id)
            .map((offer) => ({
              id: offer.id,
              offeredAmount: Number(offer.offered_amount),
              status: offer.status,
              acceptedTerms: offer.accepted_terms,
            })),
          creditorSchedule: schedules
            .filter((schedule) => schedule.merchant_debt_id === debt.id)
            .map((schedule) => ({
              id: schedule.id,
              dueDate: schedule.due_date,
              amount: Number(schedule.amount),
              status: schedule.status,
            })),
        })),
      };
    }),
    payments: payments.map((payment) => ({
      id: payment.id,
      merchantId: payment.merchant_id,
      scheduledFor: payment.scheduled_for,
      amount: Number(payment.amount),
      status: payment.status,
      feeCollected: Number(payment.fee_collected || 0),
      settlementCredit: Number(payment.settlement_credit || 0),
      remainingFeeAfter: payment.remaining_fee_after == null ? null : Number(payment.remaining_fee_after),
    })),
    commissions: (commissionsResult.data ?? []).map((entry) => ({
      id: entry.id,
      isoId: entry.iso_id,
      merchantId: entry.merchant_id,
      paymentId: entry.weekly_payment_id,
      feeCollected: Number(entry.fee_collected),
      rate: Number(entry.commission_rate),
      amount: Number(entry.commission_amount),
      entryType: entry.entry_type,
      status: entry.status,
      occurredAt: entry.occurred_at,
    })),
    tasks: (tasksResult.data ?? []).map((task) => ({
      id: task.id,
      merchantId: task.merchant_id,
      title: task.title,
      owner: "Staff",
      dueAt: task.due_at || "",
      status: task.status,
    })),
    notes: (notesResult.data ?? []).map((note) => ({
      id: note.id,
      merchantId: note.merchant_id,
      body: note.body,
      createdAt: note.created_at,
    })),
    alerts: (alertsResult.data ?? []).map((alert) => ({
      id: alert.id,
      merchantId: alert.merchant_id,
      message: alert.message,
      status: alert.status,
    })),
    statusHistory: (historyResult.data ?? []).map((item) => ({
      id: item.id,
      merchantId: item.merchant_id,
      fromStatus: item.from_status,
      toStatus: item.to_status,
      reason: item.reason,
      changedAt: item.changed_at,
      changedBy: item.changed_by || "staff",
    })),
    documents: (documentsResult.data ?? []).map((document) => ({
      id: document.id,
      merchantId: document.merchant_id,
      isoId: document.iso_id,
      documentType: document.document_type,
      fileName: document.file_name,
      uploadedBy: document.uploaded_by || "unknown",
      uploadedAt: document.uploaded_at,
    })),
    documentAccessLogs: [],
    creditors: (creditorsResult.data ?? []).map((creditor) => ({
      id: creditor.id,
      legalName: creditor.legal_name,
      directoryKey: creditor.directory_key,
      contacts: (contactsResult.data ?? [])
        .filter((contact) => contact.creditor_id === creditor.id)
        .map((contact) => ({
          id: contact.id,
          department: contact.department,
          contactName: contact.contact_name,
          phone: contact.phone,
          email: contact.email,
          address: contact.address,
          portalUrl: contact.portal_url,
          sourceUrl: contact.source_url,
          lastVerifiedAt: contact.last_verified_at,
        })),
    })),
    outreach: (outreachResult.data ?? []).map((item) => ({
      id: item.id,
      merchantId: item.merchant_id,
      creditorId: item.creditor_id,
      channel: item.channel,
      outcome: item.outcome,
      nextFollowUp: item.next_follow_up,
      notes: item.notes || "",
      createdAt: item.created_at,
    })),
    legalEvents: (legalResult.data ?? []).map((item) => ({
      id: item.id,
      merchantId: item.merchant_id,
      merchantDebtId: item.merchant_debt_id,
      eventType: item.event_type,
      filedOn: item.filed_on,
      answerDeadline: item.answer_deadline,
      status: item.status,
      notes: item.notes,
    })),
    complaints: (complaintsResult.data ?? []).map((item) => ({
      id: item.id,
      merchantId: item.merchant_id,
      channel: item.channel,
      concern: item.concern,
      status: item.status,
      acknowledgeDueAt: item.acknowledge_due_at,
      reliantNoticeDueAt: item.reliant_notice_due_at,
      updateDueAt: item.update_due_at,
      resolveDueAt: item.resolve_due_at,
    })),
    cancellationRequests: (cancellationsResult.data ?? []).map((item) => ({
      id: item.id,
      merchantId: item.merchant_id,
      requestedAt: item.requested_at,
      withinRefundWindow: item.within_refund_window,
      refundAmount: item.refund_amount == null ? null : Number(item.refund_amount),
      refundStatus: item.refund_status,
      clawbackAmount: item.clawback_amount == null ? null : Number(item.clawback_amount),
      reason: item.reason,
    })),
    retentionFlags: (retentionResult.data ?? []).map((item) => ({
      id: item.id,
      merchantId: item.merchant_id,
      legalHold: item.legal_hold,
      holdReason: item.hold_reason,
      retainUntil: item.retain_until,
    })),
    resources: (resourcesResult.data ?? []).map((resource) => ({
      id: resource.id,
      title: resource.title,
      resourceType: resource.resource_type,
    })),
    emailLogs: [],
    payouts: (payoutsResult.data ?? []).map((payout) => ({
      id: payout.id,
      isoId: payout.iso_id,
      amount: Number(payout.amount),
      status: payout.status,
      paidAt: payout.paid_at,
      reference: payout.payment_reference,
    })),
    isoProfiles,
    isoTierChanges: [],
    audit: [],
  };
}

export async function loadIsoMerchantSummaries() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("iso_merchant_summaries")
    .select(
      "id, business_name, stage, enrolled_debt, program_fee, status, enrollment_status, created_at, updated_at, iso_estimated_debt, duplicate_flagged_at, decline_reason",
    );
  if (error) {
    logError("iso_summary_load_failed");
    return [];
  }
  return data ?? [];
}
