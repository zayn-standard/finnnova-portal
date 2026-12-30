import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { logError } from "@/lib/logging";
import { canCompleteStep, enrollmentIsActive, type EnrollmentStep } from "@/lib/enrollment/steps";
import { loadWireStepPosition } from "@/lib/data/config";
import { reevaluateIsoTier } from "@/lib/data/iso-progress";
import type { EnrollmentCompleteInput } from "@/lib/enrollment/validate-step";
import { collectFeeFromClearedPayment, reverseClearedPayment } from "@/lib/ledger/fees";
import { accrueCommission, reverseCommission } from "@/lib/commissions/accrual";
import {
  ACTIVE_DISCLOSURE_VERSION,
  ACTIVE_VERBAL_SCRIPT_VERSION,
  DISCLOSURE_ADDRESS_ERROR,
  configuredMailingAddress,
} from "@/lib/enrollment/disclosures";
import { outreachUnlocked } from "@/lib/settlements/approval";
import { canAcceptSettlement } from "@/lib/settlements/approval";
import { withinRefundWindow } from "@/lib/compliance/clocks";
import { loadProgramSettings } from "@/lib/data/config";

async function storedObjectExists(bucket: string, path: string) {
  if (!path.includes("/")) {
    return false;
  }
  const admin = createAdminClient();
  const slash = path.lastIndexOf("/");
  const folder = path.slice(0, slash);
  const name = path.slice(slash + 1);
  const listed = await admin.storage.from(bucket).list(folder, { search: name });
  return (listed.data ?? []).some((item) => item.name === name);
}

async function completedSteps(merchantId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("step_completions")
    .select("step_key")
    .eq("merchant_id", merchantId);
  return (data ?? []).map((row) => row.step_key as string);
}

export async function persistEnrollmentStep(
  input: EnrollmentCompleteInput & {
    actorId: string;
    ipAddress?: string | null;
    userAgent?: string | null;
  },
) {
  const supabase = await createClient();
  const adminGate = createAdminClient();
  const { data: gateMerchant } = await adminGate
    .from("merchants")
    .select("business_state, owner_state")
    .eq("id", input.merchantId)
    .maybeSingle();
  const states = [gateMerchant?.business_state, gateMerchant?.owner_state].filter(Boolean);
  const { data: gateRules } = await adminGate
    .from("state_program_rules")
    .select("state_code, status")
    .in("state_code", states.length ? states : ["__"]);
  const approved = states.length === 2 && states.every((code) =>
    (gateRules ?? []).some((rule) => rule.state_code === code && rule.status === "approved"),
  );
  if (!approved) {
    return {
      ok: false,
      error: "Enrollment cannot advance past the cost sheet until the business and owner states are approved.",
    };
  }
  const done = await completedSteps(input.merchantId);
  const wirePosition = await loadWireStepPosition();
  if (!canCompleteStep(input.step as EnrollmentStep, done, wirePosition)) {
    return { ok: false, error: "Previous enrollment step is not complete." };
  }

  if (input.step === "disclosures") {
    if (!configuredMailingAddress()) {
      return { ok: false, error: DISCLOSURE_ADDRESS_ERROR };
    }
    const { data: version } = await supabase
      .from("disclosure_versions")
      .select("id")
      .eq("disclosure_key", "enrollment")
      .eq("version", input.disclosureVersionId || ACTIVE_DISCLOSURE_VERSION)
      .is("retired_at", null)
      .maybeSingle();
    if (!version) {
      return { ok: false, error: "Disclosure version is not on file." };
    }
    const { error } = await supabase.from("disclosure_acceptances").insert({
      merchant_id: input.merchantId,
      disclosure_version_id: version.id,
      ip_address: input.ipAddress,
      user_agent: input.userAgent,
    });
    if (error) {
      logError("disclosure_acceptance_write_failed");
      return { ok: false, error: "Disclosure acceptance could not be saved." };
    }
  }

  if (input.step === "verbal_yes") {
    if (!(await storedObjectExists("call-recordings", input.recordingStoragePath || ""))) {
      return { ok: false, error: "The call recording upload was not found." };
    }
    const { data: script } = await supabase
      .from("verbal_script_versions")
      .select("id")
      .eq("version", ACTIVE_VERBAL_SCRIPT_VERSION)
      .is("retired_at", null)
      .maybeSingle();
    const { error } = await supabase.from("verbal_yes_records").insert({
      merchant_id: input.merchantId,
      zoom_link: input.zoomLink ?? null,
      recording_storage_path: input.recordingStoragePath ?? null,
      script_version_id: script?.id ?? null,
      attested_script_read: true,
      staff_profile_id: input.actorId,
    });
    if (error) {
      logError("verbal_yes_write_failed");
      return { ok: false, error: "Verbal yes could not be saved." };
    }
  }

  if (input.step === "signer_verification") {
    if (!(await storedObjectExists("id-documents", input.idDocumentStoragePath || ""))) {
      return { ok: false, error: "The signer ID upload was not found." };
    }
    const attestedAt = new Date().toISOString();
    const { error } = await supabase.from("signer_verifications").insert({
      merchant_id: input.merchantId,
      signer_full_name: input.signerFullName,
      signer_title: input.signerTitle ?? null,
      ownership_percent: input.ownershipPercent ?? null,
      id_document_storage_path: input.idDocumentStoragePath ?? null,
      notes: input.signerNotes ?? null,
      verified_at: attestedAt,
      verified_by: input.actorId,
      attested_name: input.staffAttestName ?? null,
      attested_at: attestedAt,
      status: "verified",
    });
    if (error) {
      logError("signer_verification_write_failed");
      return { ok: false, error: "Signer verification could not be saved." };
    }
  }

  if (input.step === "esign") {
    if (!(await storedObjectExists("signed-packets", input.signedPacketPath || ""))) {
      return { ok: false, error: "The signed packet upload was not found." };
    }
    const { data: sheet } = await supabase
      .from("plan_cost_sheets")
      .select("citadel_selected")
      .eq("merchant_id", input.merchantId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const signedAt = new Date().toISOString();
    const { error } = await supabase.from("esign_packets").insert({
      merchant_id: input.merchantId,
      provider: input.esignProvider,
      provider_envelope_id: input.esignEnvelopeId,
      status: "signed",
      sent_at: signedAt,
      completed_at: signedAt,
      storage_path: input.signedPacketPath,
      includes_citadel: Boolean(sheet?.citadel_selected),
    });
    if (error) {
      logError("esign_write_failed");
      return { ok: false, error: "E-sign packet could not be saved." };
    }
    const admin = createAdminClient();
    await admin
      .from("merchants")
      .update({ enrolled_at: signedAt })
      .eq("id", input.merchantId);
  }

  if (input.step === "reliant_handoff") {
    const openedAt = new Date().toISOString();
    const { error } = await supabase.from("reliant_accounts").upsert({
      merchant_id: input.merchantId,
      reliant_account_id: input.reliantAccountId,
      reliant_client_id: input.reliantClientId ?? input.reliantAccountId,
      first_ach_date: input.firstAchDate,
      weekly_debit_amount: input.weeklyAmount ?? null,
      ach_authorized: true,
      status: "opened",
      confirmed_at: openedAt,
      last_handoff_at: openedAt,
      last_handoff_status: "opened",
    });
    if (error) {
      logError("reliant_write_failed");
      return { ok: false, error: "Reliant handoff could not be saved." };
    }
  }

  if (input.step === "weekly_draw") {
    const { error } = await supabase
      .from("reliant_accounts")
      .update({
        weekly_debit_amount: input.weeklyAmount ?? null,
        ach_day: input.achDay ?? "Monday",
      })
      .eq("merchant_id", input.merchantId);
    if (error) {
      logError("weekly_draw_write_failed");
      return { ok: false, error: "Weekly draw could not be saved." };
    }
    const admin = createAdminClient();
    await admin
      .from("merchants")
      .update({ weekly_draw_set_at: new Date().toISOString() })
      .eq("id", input.merchantId);
  }

  if (input.step === "zoom_onboarding") {
    const { error } = await supabase.from("zoom_onboarding_calls").insert({
      merchant_id: input.merchantId,
      scheduled_at: input.zoomScheduledAt ?? new Date().toISOString(),
      agenda: input.zoomAgenda ?? null,
      notes: input.zoomNotes ?? null,
      host_name: input.zoomHost ?? null,
      completed_at: new Date().toISOString(),
      completed_by: input.actorId,
    });
    if (error) {
      logError("zoom_write_failed");
      return { ok: false, error: "Zoom onboarding could not be saved." };
    }
  }

  if (input.step === ("wire" as EnrollmentStep)) {
    const { error } = await supabase.from("wire_records").insert({
      merchant_id: input.merchantId,
      status: input.wireStatus ?? "expected",
      amount: input.wireAmount,
      wire_date: input.wireDate ?? null,
      reference: input.wireReference ?? null,
      purpose: input.wirePurpose ?? null,
      confirmed_by: input.actorId,
      confirmed_at: new Date().toISOString(),
    });
    if (error) {
      logError("wire_write_failed");
      return { ok: false, error: "Wire record could not be saved." };
    }
  }

  if (input.step === "sales_close") {
    const admin = createAdminClient();
    await admin
      .from("merchants")
      .update({ sales_closed_at: new Date().toISOString() })
      .eq("id", input.merchantId);
  }

  if (input.step === "citadel_setup") {
    const admin = createAdminClient();
    await admin
      .from("merchants")
      .update({ citadel_setup_at: new Date().toISOString() })
      .eq("id", input.merchantId);
  }

  if (input.step === "outstanding_documents") {
    const admin = createAdminClient();
    await admin
      .from("merchants")
      .update({ outstanding_documents_cleared_at: new Date().toISOString() })
      .eq("id", input.merchantId);
  }

  const { error: stepError } = await supabase.from("step_completions").upsert(
    {
      merchant_id: input.merchantId,
      step_key: input.step,
      completed_by: input.actorId,
      metadata: { step: input.step },
    },
    { onConflict: "merchant_id,step_key" },
  );
  if (stepError) {
    logError("step_completion_write_failed");
    return { ok: false, error: "Step could not be saved." };
  }

  const nextDone = [...done, input.step];
  const { data: reliant } = await supabase
    .from("reliant_accounts")
    .select("status")
    .eq("merchant_id", input.merchantId)
    .maybeSingle();
  const admin = createAdminClient();
  if (
    enrollmentIsActive({
      completed: nextDone,
      reliantConfirmed: reliant?.status === "confirmed" || reliant?.status === "opened",
      wirePosition,
    })
  ) {
    await admin
      .from("merchants")
      .update({
        enrollment_status: "active",
        activated_at: new Date().toISOString(),
      })
      .eq("id", input.merchantId);
  } else {
    await admin
      .from("merchants")
      .update({ enrollment_status: "enrolling" })
      .eq("id", input.merchantId);
  }

  const { data: merchant } = await admin
    .from("merchants")
    .select("iso_id")
    .eq("id", input.merchantId)
    .maybeSingle();
  if (merchant?.iso_id) {
    await reevaluateIsoTier(merchant.iso_id, input.actorId);
  }

  return { ok: true };
}

export async function createSignedDocumentUrl(documentId: string) {
  const admin = createAdminClient();
  const { data: document, error } = await admin
    .from("documents")
    .select("id, bucket_id, storage_path, file_name, merchant_id, iso_id, document_type")
    .eq("id", documentId)
    .maybeSingle();
  if (error || !document) {
    return null;
  }
  const signed = await admin.storage
    .from(document.bucket_id)
    .createSignedUrl(document.storage_path, 60);
  if (signed.error || !signed.data?.signedUrl) {
    logError("signed_url_failed");
    return null;
  }
  await admin.from("document_access_logs").insert({
    document_id: document.id,
    action: "download",
  });
  return { document, url: signed.data.signedUrl };
}

export async function uploadPrivateDocument(options: {
  merchantId: string | null;
  isoId: string | null;
  documentType: string;
  file: File;
  uploadedBy: string;
}) {
  const bucket = options.isoId && !options.merchantId ? "iso-documents" : "merchant-documents";
  const owner = options.merchantId || options.isoId;
  const safeName = options.file.name.replace(/[/\\?%*:|"<>]/g, "-").slice(0, 180) || "upload";
  const path = `${owner}/${Date.now()}-${safeName}`;
  const admin = createAdminClient();
  const bytes = new Uint8Array(await options.file.arrayBuffer());
  const uploaded = await admin.storage.from(bucket).upload(path, bytes, {
    contentType: options.file.type || "application/octet-stream",
    upsert: false,
  });
  if (uploaded.error) {
    logError("document_upload_failed");
    return { ok: false as const, error: "Upload failed." };
  }
  const supabase = await createClient();
  const { error } = await supabase.from("documents").insert({
    merchant_id: options.merchantId,
    iso_id: options.isoId,
    document_type: options.documentType,
    bucket_id: bucket,
    storage_path: path,
    file_name: options.file.name,
    uploaded_by: options.uploadedBy,
    content_type: options.file.type,
    byte_size: options.file.size,
  });
  if (error) {
    logError("document_row_write_failed");
    return { ok: false as const, error: "Document record could not be saved." };
  }
  return { ok: true as const };
}

async function merchantLedger(merchantId: string) {
  const supabase = await createClient();
  const [{ data: merchant }, { data: debts }, { data: payments }, { data: sheet }] = await Promise.all([
    supabase.from("merchants").select("id, iso_id, program_weekly_payment").eq("id", merchantId).maybeSingle(),
    supabase.from("merchant_debts").select("current_balance").eq("merchant_id", merchantId),
    supabase
      .from("weekly_payments")
      .select("status, fee_collected, settlement_credit")
      .eq("merchant_id", merchantId),
    supabase
      .from("plan_cost_sheets")
      .select("program_fee_amount")
      .eq("merchant_id", merchantId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  const enrolledDebt = (debts ?? []).reduce((sum, debt) => sum + Number(debt.current_balance || 0), 0);
  const feeCollected = (payments ?? [])
    .filter((payment) => payment.status === "cleared")
    .reduce((sum, payment) => sum + Number(payment.fee_collected || 0), 0);
  const settlementAvailable = (payments ?? [])
    .filter((payment) => payment.status === "cleared")
    .reduce((sum, payment) => sum + Number(payment.settlement_credit || 0), 0);
  return {
    merchant,
    programFee: Number(sheet?.program_fee_amount ?? enrolledDebt * 0.22),
    feeCollected,
    settlementAvailable,
  };
}

export async function persistClearPayment(paymentId: string) {
  const supabase = await createClient();
  const { data: payment } = await supabase
    .from("weekly_payments")
    .select("id, merchant_id, amount, status")
    .eq("id", paymentId)
    .maybeSingle();
  if (!payment || payment.status !== "scheduled") {
    return { ok: false, error: "Payment cannot be cleared." };
  }
  const ledger = await merchantLedger(payment.merchant_id);
  const admin = createAdminClient();
  const { data: merchantState } = await admin
    .from("merchants")
    .select("business_state")
    .eq("id", payment.merchant_id)
    .maybeSingle();
  const { data: rule } = await admin
    .from("state_program_rules")
    .select("fee_collection_enabled, allowed_fee_method")
    .eq("state_code", merchantState?.business_state ?? "")
    .maybeSingle();
  const { data: methodSetting } = await admin
    .from("program_settings")
    .select("value")
    .eq("key", "fee_collection_method")
    .maybeSingle();
  const { data: rateSetting } = await admin
    .from("program_settings")
    .select("value")
    .eq("key", "weekly_fee_collection_rate")
    .maybeSingle();
  const feeEnabled = Boolean(rule?.fee_collection_enabled);
  const method =
    rule?.allowed_fee_method === "post_settlement" || methodSetting?.value === "post_settlement"
      ? "post_settlement"
      : "weekly_share";
  if (!feeEnabled) {
    const { logInfo } = await import("@/lib/logging");
    logInfo("fee gate off", { merchantId: payment.merchant_id });
  }
  const collected = collectFeeFromClearedPayment({
    paymentAmount: Number(payment.amount),
    programFeeAmount: ledger.programFee,
    feeAlreadyCollected: ledger.feeCollected,
    weeklyFeeCollectionRate: Number(rateSetting?.value ?? 0.33),
    feeCollectionEnabled: feeEnabled,
    feeCollectionMethod: method,
  });
  const { error } = await supabase
    .from("weekly_payments")
    .update({
      status: "cleared",
      cleared_at: new Date().toISOString(),
      fee_collected: collected.feeCollected,
      settlement_credit: collected.settlementCredit,
      remaining_fee_after: collected.remainingFee,
    })
    .eq("id", paymentId);
  if (error) {
    return { ok: false, error: "Payment could not be cleared." };
  }
  if (ledger.merchant?.iso_id) {
    const { data: iso } = await supabase
      .from("isos")
      .select("commission_rate")
      .eq("id", ledger.merchant.iso_id)
      .maybeSingle();
    const rate = Number(iso?.commission_rate ?? 0.15);
    await supabase.from("commission_ledger").insert({
      iso_id: ledger.merchant.iso_id,
      merchant_id: payment.merchant_id,
      weekly_payment_id: payment.id,
      fee_collected: collected.feeCollected,
      commission_rate: rate,
      commission_amount: accrueCommission(collected.feeCollected, rate),
      entry_type: "accrual",
      status: "earned",
    });
    await reevaluateIsoTier(ledger.merchant.iso_id, null);
  }
  return { ok: true };
}

export async function persistReturnPayment(paymentId: string) {
  const supabase = await createClient();
  const { data: payment } = await supabase
    .from("weekly_payments")
    .select("id, merchant_id, status, fee_collected, settlement_credit")
    .eq("id", paymentId)
    .maybeSingle();
  if (!payment || payment.status !== "cleared") {
    return { ok: false, error: "Only a cleared payment can be returned." };
  }
  const ledger = await merchantLedger(payment.merchant_id);
  reverseClearedPayment({
    feeCollected: Number(payment.fee_collected),
    settlementCredit: Number(payment.settlement_credit),
    feeAlreadyCollected: ledger.feeCollected,
    settlementAvailable: ledger.settlementAvailable,
    programFeeAmount: ledger.programFee,
  });
  const { error } = await supabase
    .from("weekly_payments")
    .update({
      status: "returned",
      returned_at: new Date().toISOString(),
    })
    .eq("id", paymentId);
  if (error) {
    return { ok: false, error: "Payment could not be returned." };
  }
  const { data: original } = await supabase
    .from("commission_ledger")
    .select("iso_id, merchant_id, fee_collected, commission_rate, commission_amount")
    .eq("weekly_payment_id", paymentId)
    .eq("entry_type", "accrual")
    .maybeSingle();
  if (original) {
    await supabase.from("commission_ledger").insert({
      iso_id: original.iso_id,
      merchant_id: original.merchant_id,
      weekly_payment_id: paymentId,
      fee_collected: original.fee_collected,
      commission_rate: original.commission_rate,
      commission_amount: reverseCommission(Number(original.commission_amount)),
      entry_type: "reversal",
      status: "earned",
    });
  }
  await supabase.from("merchant_alerts").insert({
    merchant_id: payment.merchant_id,
    alert_type: "returned_payment",
    message: "Returned weekly payment",
    status: "open",
  });
  return { ok: true };
}

export async function persistTask(options: {
  merchantId: string;
  title: string;
  dueAt: string;
  actorId: string;
}) {
  const supabase = await createClient();
  const { error } = await supabase.from("merchant_tasks").insert({
    merchant_id: options.merchantId,
    title: options.title,
    due_at: options.dueAt,
    owner_profile_id: options.actorId,
    status: "open",
  });
  return error ? { ok: false, error: "Task could not be saved." } : { ok: true };
}

export async function persistNote(options: {
  merchantId: string;
  body: string;
  actorId: string;
}) {
  const supabase = await createClient();
  const { error } = await supabase.from("merchant_notes").insert({
    merchant_id: options.merchantId,
    body: options.body,
    author_profile_id: options.actorId,
  });
  return error ? { ok: false, error: "Note could not be saved." } : { ok: true };
}

export async function persistMerchantStatus(options: {
  merchantId: string;
  action: "hold" | "cancel" | "resume";
  reason: string;
  actorId: string;
}) {
  const supabase = await createClient();
  const { data: merchant } = await supabase
    .from("merchants")
    .select("enrollment_status")
    .eq("id", options.merchantId)
    .maybeSingle();
  if (!merchant) {
    return { ok: false, error: "Merchant not found." };
  }
  let next =
    options.action === "hold"
      ? "hold"
      : options.action === "cancel"
        ? "cancelled"
        : "enrolling";
  if (options.action === "resume") {
    if (merchant.enrollment_status !== "hold") {
      return { ok: false, error: "Only a file on hold can be resumed." };
    }
    const { data: history } = await supabase
      .from("merchant_status_history")
      .select("from_status")
      .eq("merchant_id", options.merchantId)
      .eq("to_status", "hold")
      .order("changed_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const previous = history?.from_status;
    next =
      previous && previous !== "hold" && previous !== "cancelled" ? previous : "enrolling";
  }
  const { error } = await supabase
    .from("merchants")
    .update({
      enrollment_status: next,
      hold_reason: options.action === "hold" ? options.reason : null,
      cancellation_reason: options.action === "cancel" ? options.reason : null,
      cancelled_at: options.action === "cancel" ? new Date().toISOString() : null,
    })
    .eq("id", options.merchantId);
  if (error) {
    return { ok: false, error: "Status could not be saved." };
  }
  await supabase.from("merchant_status_history").insert({
    merchant_id: options.merchantId,
    from_status: merchant.enrollment_status,
    to_status: next,
    reason: options.reason,
    changed_by: options.actorId,
  });
  return { ok: true };
}

export async function persistOutreach(options: {
  merchantId: string;
  creditorId: string | null;
  channel: string;
  outcome: string | null;
  nextFollowUp: string | null;
  notes: string;
  actorId: string;
}) {
  const supabase = await createClient();
  const done = await completedSteps(options.merchantId);
  const { data: payments } = await supabase
    .from("weekly_payments")
    .select("status")
    .eq("merchant_id", options.merchantId);
  const { data: setting } = await supabase
    .from("program_settings")
    .select("value")
    .eq("key", "outreach_start_rule")
    .maybeSingle();
  const { data: merchant } = await supabase
    .from("merchants")
    .select("enrolled_at")
    .eq("id", options.merchantId)
    .maybeSingle();
  const signedAt = merchant?.enrolled_at ? new Date(merchant.enrolled_at) : null;
  const rule = typeof setting?.value === "string" ? setting.value : "after_zoom_onboarding";
  const windowDays = (await loadProgramSettings()).cancellationWindowBusinessDays ?? 5;
  const unlocked = outreachUnlocked({
    enrollmentSigned: done.includes("esign"),
    firstDraftCleared: (payments ?? []).some((payment) => payment.status === "cleared"),
    refundWindowClosed: signedAt ? !withinRefundWindow(signedAt, new Date(), windowDays) : false,
    rule,
    completedSteps: done,
  });
  if (!unlocked) {
    return { ok: false, error: "Creditor outreach is still locked by the configured start rule." };
  }
  const { data: contact } = await supabase
    .from("merchants")
    .select("business_email, owner_email, owner_phone, business_phone")
    .eq("id", options.merchantId)
    .maybeSingle();
  const adminContact = createAdminClient();
  for (const email of [contact?.business_email, contact?.owner_email]) {
    if (!email) continue;
    const { data: blocked } = await adminContact.rpc("contact_is_blocked", {
      target_email: email,
      target_phone: null,
    });
    if (blocked) {
      return { ok: false, error: "This file is on the do-not-contact list." };
    }
  }
  const { error } = await supabase.from("outreach_logs").insert({
    merchant_id: options.merchantId,
    creditor_id: options.creditorId,
    channel: options.channel,
    outcome: options.outcome,
    next_follow_up: options.nextFollowUp,
    notes: options.notes,
    created_by: options.actorId,
  });
  return error ? { ok: false, error: "Outreach could not be saved." } : { ok: true };
}

export async function persistPayout(isoId: string, reference: string) {
  const supabase = await createClient();
  const { data: iso } = await supabase
    .from("isos")
    .select("w9_on_file, ach_on_file")
    .eq("id", isoId)
    .maybeSingle();
  if (!iso?.w9_on_file || !iso?.ach_on_file) {
    return { ok: false, error: "Payouts stay blocked until the W-9 and ACH details are on file.", amount: 0 };
  }
  const { data: commissions } = await supabase
    .from("commission_ledger")
    .select("commission_amount")
    .eq("iso_id", isoId);
  const { data: payouts } = await supabase
    .from("commission_payout_batches")
    .select("amount")
    .eq("iso_id", isoId);
  const earned = (commissions ?? []).reduce((sum, row) => sum + Number(row.commission_amount), 0);
  const paid = (payouts ?? []).reduce((sum, row) => sum + Number(row.amount), 0);
  const amount = Math.round((Math.max(0, earned - paid) + Number.EPSILON) * 100) / 100;
  const today = new Date().toISOString().slice(0, 10);
  const { error } = await supabase.from("commission_payout_batches").insert({
    iso_id: isoId,
    period_start: today,
    period_end: today,
    amount,
    status: "paid",
    paid_at: today,
    payment_reference: reference,
  });
  return error ? { ok: false, error: "Payout could not be saved.", amount: 0 } : { ok: true, amount };
}

export async function persistComplaint(options: {
  merchantId: string | null;
  isoId: string | null;
  channel: string;
  concern: string;
  requestedOutcome: string | null;
  actorId: string;
  deadlines: {
    acknowledgeDueAt: string;
    reliantNoticeDueAt: string;
    updateDueAt: string;
    resolveDueAt: string;
  };
}) {
  const supabase = await createClient();
  const { error } = await supabase.from("complaints").insert({
    merchant_id: options.merchantId,
    iso_id: options.isoId,
    channel: options.channel,
    concern: options.concern,
    requested_outcome: options.requestedOutcome,
    acknowledge_due_at: options.deadlines.acknowledgeDueAt,
    reliant_notice_due_at: options.deadlines.reliantNoticeDueAt,
    update_due_at: options.deadlines.updateDueAt,
    resolve_due_at: options.deadlines.resolveDueAt,
    created_by: options.actorId,
  });
  return error ? { ok: false, error: "Complaint could not be saved." } : { ok: true };
}

export async function persistLegalEvent(options: {
  merchantId: string;
  merchantDebtId: string | null;
  eventType: string;
  filedOn: string | null;
  answerDeadline: string | null;
  notes: string | null;
  actorId: string;
}) {
  const supabase = await createClient();
  const { error } = await supabase.from("legal_events").insert({
    merchant_id: options.merchantId,
    merchant_debt_id: options.merchantDebtId,
    event_type: options.eventType,
    filed_on: options.filedOn,
    answer_deadline: options.answerDeadline,
    notes: options.notes,
    created_by: options.actorId,
  });
  if (error) {
    return { ok: false, error: "Legal event could not be saved." };
  }
  const { error: alertError } = await supabase.from("merchant_alerts").insert({
    merchant_id: options.merchantId,
    alert_type: "legal_event",
    message: `Legal event logged: ${options.eventType}`,
    status: "open",
  });
  if (alertError) {
    return { ok: false, error: "Legal event was saved, but the alert could not be recorded." };
  }
  return { ok: true };
}

export async function persistOffer(options: {
  merchantId: string;
  debtId: string;
  offeredAmount: number;
  scheduleText: string | null;
}) {
  const supabase = await createClient();
  const { error } = await supabase.from("settlement_offers").insert({
    merchant_id: options.merchantId,
    merchant_debt_id: options.debtId,
    offered_amount: options.offeredAmount,
    status: "draft",
    schedule_text: options.scheduleText,
    presented_to_merchant: false,
  });
  return error ? { ok: false, error: "Offer could not be saved." } : { ok: true };
}

export async function persistPresentOffer(offerId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("settlement_offers")
    .update({ presented_to_merchant: true, status: "presented" })
    .eq("id", offerId)
    .eq("status", "draft")
    .select("id")
    .maybeSingle();
  if (error || !data) {
    return { ok: false, error: "Only an unpresented offer can be presented." };
  }
  return { ok: true };
}

export async function persistMerchantOfferDecision(options: {
  offerId: string;
  approved: boolean;
  note: string | null;
}) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("settlement_offers")
    .update({
      merchant_approved_at: options.approved ? new Date().toISOString() : null,
      merchant_approval_note: options.note,
      status: options.approved ? "merchant_approved" : "merchant_declined",
      decided_at: new Date().toISOString(),
    })
    .eq("id", options.offerId);
  return error ? { ok: false, error: "Offer decision could not be saved." } : { ok: true };
}

export async function persistComplianceOfferApproval(offerId: string, actorId: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("settlement_offers")
    .update({
      compliance_approved_at: new Date().toISOString(),
      compliance_approved_by: actorId,
    })
    .eq("id", offerId);
  return error ? { ok: false, error: "Approval could not be saved." } : { ok: true };
}

export async function persistAcceptOffer(offerId: string) {
  const supabase = await createClient();
  const { data: offer } = await supabase
    .from("settlement_offers")
    .select("id, merchant_id, offered_amount, merchant_approved_at, compliance_approved_at")
    .eq("id", offerId)
    .maybeSingle();
  if (!offer) {
    return { ok: false, error: "Offer not found." };
  }
  const ledger = await merchantLedger(offer.merchant_id);
  const gate = canAcceptSettlement({
    merchantApprovedAt: offer.merchant_approved_at,
    adminOrComplianceApprovedAt: offer.compliance_approved_at,
    fundsAvailable: ledger.settlementAvailable >= Number(offer.offered_amount),
    settlementAmount: Number(offer.offered_amount),
    availableFunds: ledger.settlementAvailable,
  });
  if (!gate.ok) {
    return gate;
  }
  const { error } = await supabase
    .from("settlement_offers")
    .update({
      status: "accepted",
      funds_available_checked: true,
      decided_at: new Date().toISOString(),
    })
    .eq("id", offerId);
  return error ? { ok: false, error: "Offer could not be accepted." } : { ok: true, reason: null };
}

export async function persistCancellation(options: {
  merchantId: string;
  reason: string;
  signedAt: string | null;
  feeCollected: number;
  actorId: string;
  withinRefundWindow: boolean;
}) {
  const supabase = await createClient();
  const refundAmount = options.withinRefundWindow ? options.feeCollected : 0;
  const { error } = await supabase.from("cancellation_requests").insert({
    merchant_id: options.merchantId,
    signed_at: options.signedAt,
    within_refund_window: options.withinRefundWindow,
    refund_amount: refundAmount,
    refund_status: "pending",
    clawback_amount: refundAmount > 0 ? refundAmount : 0,
    reason: options.reason,
    created_by: options.actorId,
    closing_statement_due_at: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString(),
  });
  if (error) {
    return { ok: false, error: "Cancellation could not be saved." };
  }
  await persistMerchantStatus({
    merchantId: options.merchantId,
    action: "cancel",
    reason: options.reason,
    actorId: options.actorId,
  });
  return { ok: true, refundAmount };
}

export async function persistRetention(options: {
  merchantId: string;
  legalHold: boolean;
  holdReason: string | null;
  retainUntil: string | null;
  actorId: string;
}) {
  const supabase = await createClient();
  const { error } = await supabase.from("retention_flags").insert({
    merchant_id: options.merchantId,
    legal_hold: options.legalHold,
    hold_reason: options.holdReason,
    retain_until: options.retainUntil,
    set_by: options.actorId,
  });
  if (error) {
    return { ok: false, error: "Retention flag could not be saved." };
  }
  const admin = createAdminClient();
  const { error: merchantError } = await admin
    .from("merchants")
    .update({
      legal_hold: options.legalHold,
      retention_until: options.retainUntil,
    })
    .eq("id", options.merchantId);
  if (merchantError) {
    return { ok: false, error: "Legal hold could not be saved on the merchant file." };
  }
  return { ok: true };
}

export async function persistCreditorImport(
  rows: Array<{
    legalName: string;
    department: string;
    phone: string;
    email: string;
    address: string;
    portalUrl: string;
    sourceUrl: string;
  }>,
) {
  const supabase = await createClient();
  let imported = 0;
  for (const row of rows) {
    if (!row.legalName) continue;
    const { data: creditor } = await supabase
      .from("creditors")
      .upsert(
        { legal_name: row.legalName, directory_key: row.legalName.toLowerCase() },
        { onConflict: "directory_key" },
      )
      .select("id")
      .maybeSingle();
    if (creditor && row.department) {
      const { data: existingContact } = await supabase
        .from("creditor_contacts")
        .select("id")
        .eq("creditor_id", creditor.id)
        .eq("department", row.department)
        .maybeSingle();
      if (existingContact) {
        imported += 1;
        continue;
      }
      await supabase.from("creditor_contacts").insert({
        creditor_id: creditor.id,
        department: row.department,
        phone: row.phone || null,
        email: row.email || null,
        address: row.address || null,
        portal_url: row.portalUrl || null,
        source_url: row.sourceUrl || null,
        last_verified_at: new Date().toISOString(),
      });
    }
    imported += 1;
  }
  return { ok: true, imported };
}

export async function persistProgramPayment(options: {
  merchantId: string;
  programWeeklyPayment: number;
  exceptionReason: string | null;
  actorId: string;
}) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("merchants")
    .update({
      program_weekly_payment: options.programWeeklyPayment,
      weekly_minimum_exception_reason: options.exceptionReason,
      weekly_minimum_exception_by: options.exceptionReason ? options.actorId : null,
    })
    .eq("id", options.merchantId);
  return error ? { ok: false, error: "Program payment could not be saved." } : { ok: true };
}
