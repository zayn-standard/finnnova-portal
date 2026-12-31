import { randomUUID } from "node:crypto";
import { buildCostSheet } from "@/lib/cost-sheet/calculate";
import {
  evaluateQualification,
  priorDeclineDecision,
} from "@/lib/qualification/evaluate";
import { buildMerchantIdentity } from "@/lib/qualification/identity";
import {
  canAdminOverride,
  effectiveQualified,
  validateOverrideReason,
} from "@/lib/qualification/override";
import {
  loadCitadelTiers,
  loadProgramSettings,
  loadQualificationRules,
  loadStateProgramRules,
  resolveProgramFeeRate,
} from "@/lib/data/config";
import {
  demoFindExistingMerchant,
  demoFindPriorDecline,
  demoGetSession,
  demoListDeclinedSessions,
  demoSaveOverride,
  demoSaveSession,
} from "@/lib/data/demo-store";
import { findIsoByReferralCode, isoReferralIsActive } from "@/lib/data/isos";
import { decryptPii, encryptPii } from "@/lib/iso/crypto";
import { generateReferralCode } from "@/lib/iso/tiers";
import type {
  QualificationOverride,
  QualificationSession,
} from "@/lib/data/types";
import { logError, logInfo } from "@/lib/logging";
import { isDemoMode } from "@/lib/supabase/env";
import { createAdminClient } from "@/lib/supabase/admin";
import type { QualificationFormInput } from "@/lib/validation/qualification";

function toDecisionInput(form: QualificationFormInput) {
  return {
    businessAddress: form.businessAddress,
    ownerAddress: form.ownerAddress,
    entities: form.entities.map((entity) => ({
      legalName: entity.legalName,
      stateOfFormation: entity.stateOfFormation,
      address: entity.address,
    })),
    bankStatementAddresses: form.bankStatementAddresses.map((item) => item.address),
    debts: form.debts.map((debt) => ({ currentBalance: debt.currentBalance })),
  };
}

function identityFromForm(form: QualificationFormInput) {
  return buildMerchantIdentity({
    ein: form.ein,
    businessEmail: form.businessEmail,
    ownerEmail: form.ownerEmail,
    ownerFirstName: form.ownerFirstName,
    ownerLastName: form.ownerLastName,
    ownerPhone: form.ownerPhone,
  });
}

export async function submitQualification(options: {
  form: QualificationFormInput;
  referralCode: string | null;
  ipAddress: string | null;
  userAgent: string | null;
}): Promise<QualificationSession> {
  const rules = await loadQualificationRules();
  const identity = identityFromForm(options.form);

  const priorDecline = await findPriorDecline(identity);
  if (priorDecline) {
    const locked: QualificationSession = {
      ...priorDecline,
      decision: priorDeclineDecision(rules.minimumEnrolledDebt),
      qualified: false,
    };
    await recordAudit({
      action: "qualification.resubmit_blocked",
      recordId: priorDecline.id,
      merchantId: priorDecline.merchantId,
      ipAddress: options.ipAddress,
      userAgent: options.userAgent,
      metadata: { decline_reason: "prior_decline" },
    });
    logInfo("qualification_resubmit_blocked", { sessionId: priorDecline.id });
    return locked;
  }

  // A partner may have started this file already. The client finishing on
  // their own adopts that row, so the partner's credit survives.
  const partnerStub = isDemoMode() ? null : await findPartnerStub(identity);

  const existing = await findExistingMerchant(identity);
  if (existing?.qualified) {
    logInfo("qualification_existing_file", { sessionId: existing.id });
    return { ...existing, reusedExisting: true };
  }

  const decision = evaluateQualification(toDecisionInput(options.form), rules);
  const ineligible = options.form.debts.some(
    (debt) => debt.debtType === "secured" || debt.debtType === "consumer",
  );
  if (ineligible) {
    decision.qualified = false;
    decision.declineReasons = [...decision.declineReasons, "ineligible_debt"];
    decision.declineReason = decision.declineReason ?? "ineligible_debt";
  }
  if (options.form.otherProgramEnrolled) {
    decision.qualified = false;
    decision.declineReasons = [...decision.declineReasons, "other_program"];
    decision.declineReason = decision.declineReason ?? "other_program";
  }

  let isoId: string | null = null;
  let referralCodeUsed: string | null = null;
  if (options.referralCode) {
    const iso = await findIsoByReferralCode(options.referralCode);
    if (iso && isoReferralIsActive(iso)) {
      isoId = iso.id;
      referralCodeUsed = iso.referralCode;
    }
  }
  if (!isoId && partnerStub?.isoId) {
    isoId = partnerStub.isoId;
    referralCodeUsed = partnerStub.referralCodeUsed;
  }

  const settings = await loadProgramSettings();
  const stateRules = await loadStateProgramRules();
  const feeRate = resolveProgramFeeRate(
    options.form.businessAddress.state,
    settings.programFeeRate,
    stateRules,
  );
  const costSheet = decision.qualified
    ? buildCostSheet(
        options.form.debts.map((debt) => ({
          currentBalance: debt.currentBalance,
          weeklyPayment: debt.weeklyPayment,
        })),
        { selected: false },
        { ...settings, programFeeRate: feeRate },
      )
    : null;

  const adoptedStubId = partnerStub?.id ?? null;
  const session: QualificationSession = {
    id: randomUUID(),
    merchantId: adoptedStubId ?? randomUUID(),
    isoId,
    referralCodeUsed,
    qualified: decision.qualified,
    originallyQualified: decision.qualified,
    form: options.form,
    decision,
    identity,
    override: null,
    costSheet,
    createdAt: new Date().toISOString(),
  };

  if (isDemoMode()) {
    await demoSaveSession(session);
    logInfo("qualification_submitted", {
      sessionId: session.id,
      qualified: session.qualified,
      demo: true,
    });
    return session;
  }

  try {
    await persistQualificationToSupabase(session, options.ipAddress, options.userAgent, adoptedStubId);
  } catch (error) {
    if (error instanceof Error && error.message === "qualification_duplicate") {
      for (let attempt = 0; attempt < 8; attempt += 1) {
        const existing = await findExistingMerchant(identity);
        if (existing) {
          logInfo("qualification_existing_file", { sessionId: existing.id });
          return { ...existing, reusedExisting: true };
        }
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    }
    throw error;
  }
  logInfo("qualification_submitted", {
    sessionId: session.id,
    qualified: session.qualified,
    demo: false,
  });
  return session;
}

async function findPriorDecline(
  identity: QualificationSession["identity"],
): Promise<QualificationSession | null> {
  if (isDemoMode()) {
    return demoFindPriorDecline(identity);
  }

  try {
    const merchants = await findMerchantByIdentity(identity);
    const declined = merchants.find((row) => row.status === "declined");
    if (!declined) {
      return null;
    }
    const supabase = createAdminClient();
    const { data: override } = await supabase
      .from("qualification_overrides")
      .select("id")
      .eq("merchant_id", declined.id)
      .limit(1)
      .maybeSingle();
    if (override) {
      return null;
    }
    const { data: result } = await supabase
      .from("qualification_results")
      .select("id")
      .eq("merchant_id", declined.id)
      .order("evaluated_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!result) {
      return null;
    }
    return getQualificationSession(result.id);
  } catch {
    logError("prior_decline_lookup_failed");
    return null;
  }
}

async function restrictedStateOverrideAllowed(): Promise<boolean> {
  if (isDemoMode()) {
    return false;
  }
  try {
    const supabase = createAdminClient();
    const { data } = await supabase
      .from("program_settings")
      .select("value")
      .eq("key", "restricted_state_override_allowed")
      .maybeSingle();
    return data?.value === true;
  } catch {
    return false;
  }
}

function quotedFilterValue(value: string): string {
  return `"${value.replace(/"/g, "")}"`;
}

async function findMerchantByIdentity(
  identity: QualificationSession["identity"],
): Promise<Array<{ id: string; status: string }>> {
  const supabase = createAdminClient();
  const { data: merchants } = await supabase
    .from("merchants")
    .select("id, status")
    .or(
      [
        `ein_normalized.eq.${quotedFilterValue(identity.einNormalized)}`,
        `business_email_normalized.eq.${quotedFilterValue(identity.businessEmailNormalized)}`,
        `owner_email_normalized.eq.${quotedFilterValue(identity.ownerEmailNormalized)}`,
        `owner_key.eq.${quotedFilterValue(identity.ownerKey)}`,
      ].join(","),
    );
  return merchants ?? [];
}

type PartnerStub = {
  id: string;
  isoId: string | null;
  referralCodeUsed: string | null;
};

/**
 * The oldest partner-submitted row for this identity that the client has not
 * finished yet: status "started" and no qualification result. Hosted mode only.
 */
async function findPartnerStub(
  identity: QualificationSession["identity"],
): Promise<PartnerStub | null> {
  try {
    const supabase = createAdminClient();
    const { data: stubs } = await supabase
      .from("merchants")
      .select("id, iso_id, referral_code_used")
      .or(
        [
          `ein_normalized.eq.${quotedFilterValue(identity.einNormalized)}`,
          `business_email_normalized.eq.${quotedFilterValue(identity.businessEmailNormalized)}`,
          `owner_email_normalized.eq.${quotedFilterValue(identity.ownerEmailNormalized)}`,
          `owner_key.eq.${quotedFilterValue(identity.ownerKey)}`,
        ].join(","),
      )
      .eq("status", "started")
      .order("created_at", { ascending: true })
      .limit(10);
    for (const stub of stubs ?? []) {
      const { data: result } = await supabase
        .from("qualification_results")
        .select("id")
        .eq("merchant_id", stub.id)
        .limit(1)
        .maybeSingle();
      if (!result) {
        return {
          id: String(stub.id),
          isoId: stub.iso_id ? String(stub.iso_id) : null,
          referralCodeUsed: stub.referral_code_used ? String(stub.referral_code_used) : null,
        };
      }
    }
    return null;
  } catch {
    logError("partner_stub_lookup_failed");
    return null;
  }
}

async function findExistingMerchant(
  identity: QualificationSession["identity"],
): Promise<QualificationSession | null> {
  if (isDemoMode()) {
    return demoFindExistingMerchant(identity);
  }

  try {
    const merchants = await findMerchantByIdentity(identity);
    const existing = merchants.find((row) => row.status !== "declined") ?? merchants[0];
    if (!existing) {
      return null;
    }
    const supabase = createAdminClient();
    const { data: result } = await supabase
      .from("qualification_results")
      .select("id")
      .eq("merchant_id", existing.id)
      .order("evaluated_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!result) {
      return null;
    }
    return getQualificationSession(result.id);
  } catch {
    logError("existing_merchant_lookup_failed");
    return null;
  }
}

async function consentVersion(): Promise<string> {
  try {
    const supabase = createAdminClient();
    const { data } = await supabase
      .from("program_settings")
      .select("value")
      .eq("key", "consent_text_version")
      .maybeSingle();
    return typeof data?.value === "string" ? data.value : "draft-2026-12-29";
  } catch {
    return "draft-2026-12-29";
  }
}

async function persistQualificationToSupabase(
  session: QualificationSession,
  ipAddress: string | null,
  userAgent: string | null,
  adoptedStubId: string | null = null,
) {
  const supabase = createAdminClient();
  const form = session.form;

  const merchantColumns = {
    iso_id: session.isoId,
    referral_code_used: session.referralCodeUsed,
    legal_business_name: form.legalBusinessName,
    dba_name: form.dbaName || null,
    ein: form.ein,
    ein_normalized: session.identity.einNormalized,
    business_phone: form.businessPhone,
    business_email: form.businessEmail,
    business_email_normalized: session.identity.businessEmailNormalized,
    industry: form.industry,
    years_in_business: form.yearsInBusiness,
    monthly_revenue: form.monthlyRevenue,
    business_address_line1: form.businessAddress.line1,
    business_address_line2: form.businessAddress.line2 || null,
    business_city: form.businessAddress.city,
    business_state: form.businessAddress.state,
    business_zip: form.businessAddress.zip,
    owner_first_name: form.ownerFirstName,
    owner_last_name: form.ownerLastName,
    owner_email: form.ownerEmail,
    owner_email_normalized: session.identity.ownerEmailNormalized,
    owner_phone: form.ownerPhone,
    owner_key: session.identity.ownerKey,
    owner_address_line1: form.ownerAddress.line1,
    owner_address_line2: form.ownerAddress.line2 || null,
    owner_city: form.ownerAddress.city,
    owner_state: form.ownerAddress.state,
    owner_zip: form.ownerAddress.zip,
    status: session.qualified ? "qualified" : "declined",
    pending_lawsuit: Boolean(form.pendingLawsuit),
    other_program_enrolled: Boolean(form.otherProgramEnrolled),
    affordability_notes: form.affordabilityNotes || null,
    program_weekly_payment: form.affordableWeeklyPayment ?? null,
  };

  // A partner-started row is completed in place; anything else is a new file.
  const { error: merchantError } = adoptedStubId
    ? await supabase.from("merchants").update(merchantColumns).eq("id", adoptedStubId)
    : await supabase.from("merchants").insert({ id: session.merchantId, ...merchantColumns });
  if (merchantError) {
    if (merchantError.code === "23505") {
      throw new Error("qualification_duplicate");
    }
    logError(adoptedStubId ? "merchant_stub_update_failed" : "merchant_insert_failed", { sessionId: session.id });
    throw new Error("Unable to save qualification");
  }
  if (adoptedStubId) {
    logInfo("qualification_adopted_partner_stub", { sessionId: session.id, merchantId: adoptedStubId });
  }

  const { error: consentError } = await supabase.from("contact_consents").insert({
    merchant_id: session.merchantId,
    email: form.ownerEmail,
    phone: form.ownerPhone,
    call_consent: Boolean(form.callConsent),
    text_consent: Boolean(form.textConsent),
    consent_version: await consentVersion(),
    consented_at: new Date().toISOString(),
    ip_address: ipAddress,
    user_agent: userAgent,
  });
  if (consentError) {
    logError("consent_write_failed", { sessionId: session.id });
  }

  const { error: entityError } = await supabase.from("merchant_entities").insert(
    form.entities.map((entity, index) => ({
      merchant_id: session.merchantId,
      legal_name: entity.legalName,
      dba_name: entity.dbaName || null,
      ein: entity.ein || null,
      entity_type: entity.entityType,
      state_of_formation: entity.stateOfFormation,
      address_line1: entity.address.line1,
      address_line2: entity.address.line2 || null,
      city: entity.address.city,
      state: entity.address.state,
      zip: entity.address.zip,
      is_primary: entity.isPrimary ?? index === 0,
    })),
  );
  if (entityError) {
    logError("entity_insert_failed", { sessionId: session.id });
    throw new Error("Unable to save qualification");
  }

  const { error: bankError } = await supabase
    .from("merchant_bank_statement_addresses")
    .insert(
      form.bankStatementAddresses.map((item) => ({
        merchant_id: session.merchantId,
        bank_name: item.bankName,
        account_last4: item.accountLast4 || null,
        address_line1: item.address.line1,
        address_line2: item.address.line2 || null,
        city: item.address.city,
        state: item.address.state,
        zip: item.address.zip,
      })),
    );
  if (bankError) {
    logError("bank_address_insert_failed", { sessionId: session.id });
    throw new Error("Unable to save qualification");
  }

  const { error: debtError } = await supabase.from("merchant_debts").insert(
    form.debts.map((debt) => ({
      merchant_id: session.merchantId,
      debt_type: debt.debtType,
      funder_name: debt.funderName,
      current_balance: debt.currentBalance,
      weekly_payment: debt.weeklyPayment,
      related_entity_name: debt.relatedEntityName || null,
      secured: debt.debtType === "secured",
      consumer_or_personal: debt.debtType === "consumer",
    })),
  );
  if (debtError) {
    logError("debt_insert_failed", { sessionId: session.id });
    throw new Error("Unable to save qualification");
  }

  const { error: resultError } = await supabase.from("qualification_results").insert({
    id: session.id,
    merchant_id: session.merchantId,
    qualified: session.qualified,
    decline_reason: session.decision.declineReason,
    decline_reasons: session.decision.declineReasons,
    restricted_states_hit: session.decision.restrictedStatesHit,
    enrolled_debt_total: session.decision.enrolledDebtTotal,
    minimum_enrolled_debt: session.decision.minimumEnrolledDebt,
    evaluated_at: session.createdAt,
  });
  if (resultError) {
    logError("qualification_result_insert_failed", { sessionId: session.id });
    throw new Error("Unable to save qualification");
  }

  if (session.costSheet) {
    const { error: sheetError } = await supabase.from("plan_cost_sheets").insert({
      merchant_id: session.merchantId,
      qualification_result_id: session.id,
      enrolled_debt: session.costSheet.enrolledDebt,
      program_fee_rate: session.costSheet.programFeeRate,
      program_fee_amount: session.costSheet.programFeeAmount,
      weekly_collection_rate: session.costSheet.weeklyFeeCollectionRate,
      weekly_payment_total: session.costSheet.weeklyPaymentTotal,
      weekly_fee_collection: session.costSheet.weeklyFeeCollection,
      citadel_selected: false,
    });
    if (sheetError) {
      logError("cost_sheet_insert_failed", { sessionId: session.id });
      throw new Error("Unable to save qualification");
    }
  }

  await supabase.from("step_completions").insert({
    merchant_id: session.merchantId,
    step_key: "qualification",
    completed_at: session.createdAt,
  });

  await recordAudit({
    action: session.qualified ? "qualification.accepted" : "qualification.declined",
    recordId: session.id,
    merchantId: session.merchantId,
    ipAddress,
    userAgent,
    metadata: {
      iso_id: session.isoId,
      decline_reason: session.decision.declineReason,
      decline_reasons: session.decision.declineReasons,
      restricted_states_hit: session.decision.restrictedStatesHit,
      enrolled_debt_total: session.decision.enrolledDebtTotal,
      minimum_enrolled_debt: session.decision.minimumEnrolledDebt,
    },
  });
}

async function recordAudit(options: {
  action: string;
  recordId: string;
  merchantId: string;
  ipAddress: string | null;
  userAgent: string | null;
  actorId?: string | null;
  actorRole?: string | null;
  metadata?: Record<string, unknown>;
}) {
  if (isDemoMode()) {
    return;
  }
  try {
    const supabase = createAdminClient();
    const { error } = await supabase.from("audit_logs").insert({
      actor_id: options.actorId ?? null,
      actor_role: options.actorRole ?? null,
      action: options.action,
      table_name: "qualification_results",
      record_id: options.recordId,
      ip_address: options.ipAddress,
      user_agent: options.userAgent,
      metadata: {
        merchant_id: options.merchantId,
        ...(options.metadata ?? {}),
      },
    });
    if (error) {
      logError("audit_insert_failed", { sessionId: options.recordId });
    }
  } catch {
    logError("audit_insert_failed", { sessionId: options.recordId });
  }
}

export async function getQualificationSession(
  sessionId: string,
): Promise<QualificationSession | null> {
  if (isDemoMode()) {
    return demoGetSession(sessionId);
  }

  try {
    const supabase = createAdminClient();
    const { data: result, error } = await supabase
      .from("qualification_results")
      .select(
        "id, merchant_id, qualified, decline_reason, decline_reasons, restricted_states_hit, enrolled_debt_total, minimum_enrolled_debt, evaluated_at",
      )
      .eq("id", sessionId)
      .maybeSingle();
    if (error || !result) {
      return null;
    }

    const { data: merchant } = await supabase
      .from("merchants")
      .select("*")
      .eq("id", result.merchant_id)
      .maybeSingle();
    if (!merchant) {
      return null;
    }

    const { data: overrideRow } = await supabase
      .from("qualification_overrides")
      .select("*")
      .eq("qualification_result_id", sessionId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const override: QualificationOverride | null = overrideRow
      ? {
          id: overrideRow.id,
          merchantId: overrideRow.merchant_id,
          qualificationResultId: overrideRow.qualification_result_id,
          adminActor: overrideRow.admin_actor,
          adminProfileId: overrideRow.admin_profile_id,
          reason: overrideRow.reason,
          createdAt: overrideRow.created_at,
        }
      : null;

    const { data: sheet } = await supabase
      .from("plan_cost_sheets")
      .select("*")
      .eq("qualification_result_id", sessionId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const settings = await loadProgramSettings();
    const debts = (
      await supabase
        .from("merchant_debts")
        .select("current_balance, weekly_payment, debt_type, funder_name, related_entity_name")
        .eq("merchant_id", result.merchant_id)
    ).data;

    const form = reconstructForm(merchant, debts ?? []);
    const originallyQualified = Boolean(result.qualified);
    const qualified = effectiveQualified({
      originallyQualified,
      hasAdminOverride: Boolean(override),
    });
    const costSheet = qualified
      ? sheet
        ? {
            enrolledDebt: Number(sheet.enrolled_debt),
            weeklyPaymentTotal: Number(sheet.weekly_payment_total),
            programFeeRate: Number(sheet.program_fee_rate),
            programFeeAmount: Number(sheet.program_fee_amount),
            weeklyFeeCollectionRate: Number(sheet.weekly_collection_rate),
            weeklyFeeCollection: Number(sheet.weekly_fee_collection),
            weeklyRemainder:
              Number(sheet.weekly_payment_total) - Number(sheet.weekly_fee_collection),
            citadelSelected: Boolean(sheet.citadel_selected),
            citadelTierCode: sheet.citadel_tier,
            citadelEnrollmentFee: sheet.citadel_enrollment_fee
              ? Number(sheet.citadel_enrollment_fee)
              : null,
            citadelMonthlyFee: sheet.citadel_monthly_fee
              ? Number(sheet.citadel_monthly_fee)
              : null,
          }
        : buildCostSheet(
            (debts ?? []).map((debt) => ({
              currentBalance: Number(debt.current_balance),
              weeklyPayment: Number(debt.weekly_payment),
            })),
            { selected: false },
            settings,
          )
      : null;

    return {
      id: result.id,
      merchantId: result.merchant_id,
      isoId: merchant.iso_id,
      referralCodeUsed: merchant.referral_code_used,
      qualified,
      originallyQualified,
      form,
      decision: {
        qualified: originallyQualified,
        declineReason: result.decline_reason,
        declineReasons: result.decline_reasons ?? [],
        restrictedStatesHit: result.restricted_states_hit ?? [],
        hits: [],
        enrolledDebtTotal: Number(result.enrolled_debt_total ?? 0),
        minimumEnrolledDebt: Number(
          result.minimum_enrolled_debt ?? settings.minimumEnrolledDebt,
        ),
      },
      identity: {
        einNormalized: String(merchant.ein_normalized ?? ""),
        businessEmailNormalized: String(merchant.business_email_normalized ?? ""),
        ownerEmailNormalized: String(merchant.owner_email_normalized ?? ""),
        ownerKey: String(merchant.owner_key ?? ""),
      },
      override,
      costSheet,
      createdAt: result.evaluated_at,
    };
  } catch {
    logError("qualification_session_load_failed", { sessionId });
    return null;
  }
}

function reconstructForm(
  merchant: Record<string, unknown>,
  debts: Array<Record<string, unknown>>,
): QualificationFormInput {
  return {
    legalBusinessName: String(merchant.legal_business_name ?? ""),
    dbaName: String(merchant.dba_name ?? ""),
    ein: String(merchant.ein ?? ""),
    businessPhone: String(merchant.business_phone ?? ""),
    businessEmail: String(merchant.business_email ?? ""),
    industry: String(merchant.industry ?? ""),
    yearsInBusiness: Number(merchant.years_in_business ?? 0),
    monthlyRevenue: Number(merchant.monthly_revenue ?? 0),
    businessAddress: {
      line1: String(merchant.business_address_line1 ?? ""),
      line2: String(merchant.business_address_line2 ?? ""),
      city: String(merchant.business_city ?? ""),
      state: String(merchant.business_state ?? ""),
      zip: String(merchant.business_zip ?? ""),
    },
    entities: [],
    ownerFirstName: String(merchant.owner_first_name ?? ""),
    ownerLastName: String(merchant.owner_last_name ?? ""),
    ownerEmail: String(merchant.owner_email ?? ""),
    ownerPhone: String(merchant.owner_phone ?? ""),
    ownerAddress: {
      line1: String(merchant.owner_address_line1 ?? ""),
      line2: String(merchant.owner_address_line2 ?? ""),
      city: String(merchant.owner_city ?? ""),
      state: String(merchant.owner_state ?? ""),
      zip: String(merchant.owner_zip ?? ""),
    },
    bankStatementAddresses: [],
    debts: debts.map((debt) => ({
      debtType: (debt.debt_type as "mca" | "loan" | "other") ?? "mca",
      funderName: String(debt.funder_name ?? ""),
      currentBalance: Number(debt.current_balance ?? 0),
      weeklyPayment: Number(debt.weekly_payment ?? 0),
      relatedEntityName: String(debt.related_entity_name ?? ""),
    })),
    referralCode: String(merchant.referral_code_used ?? ""),
    callConsent: false,
    textConsent: false,
  };
}

export async function updateSessionCostSheet(options: {
  sessionId: string;
  citadelSelected: boolean;
  citadelTierCode?: string | null;
}): Promise<QualificationSession | null> {
  const session = await getQualificationSession(options.sessionId);
  if (!session || !session.qualified) {
    return null;
  }

  const settings = await loadProgramSettings();
  const stateRules = await loadStateProgramRules();
  const feeRate = resolveProgramFeeRate(
    session.form.businessAddress.state,
    settings.programFeeRate,
    stateRules,
  );
  const tiers = await loadCitadelTiers();
  const costSheet = buildCostSheet(
    session.form.debts.map((debt) => ({
      currentBalance: debt.currentBalance,
      weeklyPayment: debt.weeklyPayment,
    })),
    {
      selected: options.citadelSelected,
      tierCode: options.citadelTierCode,
    },
    { ...settings, programFeeRate: feeRate },
    tiers,
  );

  const updated: QualificationSession = { ...session, costSheet };

  if (isDemoMode()) {
    await demoSaveSession(updated);
    return updated;
  }

  try {
    const supabase = createAdminClient();
    const { error } = await supabase.from("plan_cost_sheets").insert({
      merchant_id: session.merchantId,
      qualification_result_id: session.id,
      enrolled_debt: costSheet.enrolledDebt,
      program_fee_rate: costSheet.programFeeRate,
      program_fee_amount: costSheet.programFeeAmount,
      weekly_collection_rate: costSheet.weeklyFeeCollectionRate,
      weekly_payment_total: costSheet.weeklyPaymentTotal,
      weekly_fee_collection: costSheet.weeklyFeeCollection,
      citadel_selected: costSheet.citadelSelected,
      citadel_tier: costSheet.citadelTierCode,
      citadel_enrollment_fee: costSheet.citadelEnrollmentFee,
      citadel_monthly_fee: costSheet.citadelMonthlyFee,
    });
    if (error) {
      throw error;
    }
    await supabase.from("step_completions").insert({
      merchant_id: session.merchantId,
      step_key: "sales_close",
      completed_at: new Date().toISOString(),
    });
    return updated;
  } catch {
    logError("cost_sheet_update_failed", { sessionId: options.sessionId });
    return null;
  }
}

export async function listDeclinedSessions(): Promise<QualificationSession[]> {
  if (isDemoMode()) {
    return demoListDeclinedSessions();
  }

  try {
    const supabase = createAdminClient();
    const { data } = await supabase
      .from("qualification_results")
      .select("id")
      .eq("qualified", false)
      .order("evaluated_at", { ascending: false });
    const sessions = await Promise.all(
      (data ?? []).map((row) => getQualificationSession(row.id)),
    );
    return sessions.filter((session): session is QualificationSession => Boolean(session));
  } catch {
    logError("declined_sessions_load_failed");
    return [];
  }
}

export async function applyAdminOverride(options: {
  sessionId: string;
  role: string | null;
  adminActor: string;
  adminProfileId: string | null;
  reason: string;
  ipAddress: string | null;
  userAgent: string | null;
}): Promise<{ ok: true; session: QualificationSession } | { ok: false; error: string }> {
  if (!canAdminOverride(options.role)) {
    return { ok: false, error: "Only an admin can override a declined qualification." };
  }
  const reasonCheck = validateOverrideReason(options.reason);
  if (!reasonCheck.ok) {
    return { ok: false, error: reasonCheck.error ?? "A written reason is required." };
  }

  const session = await getQualificationSession(options.sessionId);
  if (!session) {
    return { ok: false, error: "Qualification file not found." };
  }
  if (session.originallyQualified) {
    return { ok: false, error: "This file already qualified." };
  }
  if (session.override) {
    return { ok: false, error: "An override is already on file." };
  }
  if (session.decision.declineReasons.includes("restricted_state")) {
    const allowed = await restrictedStateOverrideAllowed();
    if (!allowed) {
      return {
        ok: false,
        error:
          "WA, NJ, and PA stay hard-blocked until compliance confirms state rules. There is no override.",
      };
    }
  }

  const override: QualificationOverride = {
    id: randomUUID(),
    merchantId: session.merchantId,
    qualificationResultId: session.id,
    adminActor: options.adminActor,
    adminProfileId: options.adminProfileId,
    reason: options.reason.trim(),
    createdAt: new Date().toISOString(),
  };

  if (isDemoMode()) {
    const updated = await demoSaveOverride(override);
    if (!updated) {
      return { ok: false, error: "Unable to record the override." };
    }
    logInfo("qualification_override_recorded", { sessionId: session.id });
    return { ok: true, session: { ...updated, qualified: true, override } };
  }

  try {
    const supabase = createAdminClient();
    const { error } = await supabase.from("qualification_overrides").insert({
      id: override.id,
      merchant_id: override.merchantId,
      qualification_result_id: override.qualificationResultId,
      admin_profile_id: override.adminProfileId,
      admin_actor: override.adminActor,
      reason: override.reason,
      created_at: override.createdAt,
    });
    if (error) {
      throw error;
    }

    await supabase
      .from("merchants")
      .update({ status: "qualified_override" })
      .eq("id", session.merchantId);

    const settings = await loadProgramSettings();
    const stateRules = await loadStateProgramRules();
    const feeRate = resolveProgramFeeRate(
      session.form.businessAddress.state,
      settings.programFeeRate,
      stateRules,
    );
    const debts = session.form.debts;
    const costSheet = buildCostSheet(
      debts.map((debt) => ({
        currentBalance: debt.currentBalance,
        weeklyPayment: debt.weeklyPayment,
      })),
      { selected: false },
      { ...settings, programFeeRate: feeRate },
    );
    await supabase.from("plan_cost_sheets").insert({
      merchant_id: session.merchantId,
      qualification_result_id: session.id,
      enrolled_debt: costSheet.enrolledDebt,
      program_fee_rate: costSheet.programFeeRate,
      program_fee_amount: costSheet.programFeeAmount,
      weekly_collection_rate: costSheet.weeklyFeeCollectionRate,
      weekly_payment_total: costSheet.weeklyPaymentTotal,
      weekly_fee_collection: costSheet.weeklyFeeCollection,
      citadel_selected: false,
    });

    await recordAudit({
      action: "qualification.admin_override",
      recordId: session.id,
      merchantId: session.merchantId,
      ipAddress: options.ipAddress,
      userAgent: options.userAgent,
      actorId: options.adminProfileId,
      actorRole: "admin",
      metadata: {
        admin_actor: options.adminActor,
        reason: override.reason,
        overridden_at: override.createdAt,
      },
    });

    const refreshed = await getQualificationSession(session.id);
    if (!refreshed) {
      return { ok: false, error: "Override saved but the file could not be reloaded." };
    }
    return { ok: true, session: refreshed };
  } catch {
    logError("qualification_override_failed", { sessionId: options.sessionId });
    return { ok: false, error: "Unable to record the override." };
  }
}

// ---------------------------------------------------------------------------
// Saved applications: the client stops on one device and finishes on another.
// Service role only; the payload is encrypted at rest.
// ---------------------------------------------------------------------------

export type QualificationDraftRecord = {
  id: string;
  resumeCode: string;
  referralCode: string | null;
  isoId: string | null;
  values: Record<string, unknown>;
  expiresAt: string;
};

export const QUALIFICATION_DRAFT_TTL_DAYS = 30;

export function normalizeResumeCode(code: string): string {
  return code.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16);
}

/** An open, unexpired draft, or null. Never anything in demo mode. */
export async function loadQualificationDraft(code: string): Promise<QualificationDraftRecord | null> {
  const resumeCode = normalizeResumeCode(code);
  if (!resumeCode || isDemoMode()) return null;
  try {
    const supabase = createAdminClient();
    const { data } = await supabase
      .from("qualification_drafts")
      .select("id, resume_code, referral_code, iso_id, payload_encrypted, expires_at, completed_merchant_id")
      .eq("resume_code", resumeCode)
      .is("completed_merchant_id", null)
      .gt("expires_at", new Date().toISOString())
      .maybeSingle();
    if (!data) return null;
    const parsed: unknown = JSON.parse(decryptPii(String(data.payload_encrypted)));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    return {
      id: String(data.id),
      resumeCode: String(data.resume_code),
      referralCode: data.referral_code ? String(data.referral_code) : null,
      isoId: data.iso_id ? String(data.iso_id) : null,
      values: parsed as Record<string, unknown>,
      expiresAt: String(data.expires_at),
    };
  } catch {
    logError("qualification_draft_load_failed");
    return null;
  }
}

/**
 * Stores (or, with an existing open code, replaces) a saved application and
 * returns the resume code. Throws when the database refuses.
 */
export async function saveQualificationDraft(input: {
  values: Record<string, unknown>;
  emailNormalized: string | null;
  referralCode: string | null;
  isoId: string | null;
  existingResumeCode?: string | null;
}): Promise<{ resumeCode: string }> {
  const supabase = createAdminClient();
  const payload = encryptPii(JSON.stringify(input.values));
  const now = new Date();
  const expiresAt = new Date(now.getTime() + QUALIFICATION_DRAFT_TTL_DAYS * 24 * 60 * 60 * 1000).toISOString();

  if (input.existingResumeCode) {
    const code = normalizeResumeCode(input.existingResumeCode);
    const { data: updated, error } = await supabase
      .from("qualification_drafts")
      .update({
        email_normalized: input.emailNormalized,
        referral_code: input.referralCode,
        iso_id: input.isoId,
        payload_encrypted: payload,
        updated_at: now.toISOString(),
        expires_at: expiresAt,
      })
      .eq("resume_code", code)
      .is("completed_merchant_id", null)
      .select("resume_code")
      .maybeSingle();
    if (!error && updated) {
      return { resumeCode: String(updated.resume_code) };
    }
  }

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const resumeCode = generateReferralCode(10);
    const { error } = await supabase.from("qualification_drafts").insert({
      resume_code: resumeCode,
      email_normalized: input.emailNormalized,
      referral_code: input.referralCode,
      iso_id: input.isoId,
      payload_encrypted: payload,
      expires_at: expiresAt,
    });
    if (!error) {
      return { resumeCode };
    }
    if (error.code !== "23505") {
      throw error;
    }
  }
  throw new Error("qualification_draft_code_exhausted");
}

/** Ties a finished file to the draft it came from, so the link cannot be reused. */
export async function markQualificationDraftCompleted(code: string, merchantId: string): Promise<void> {
  const resumeCode = normalizeResumeCode(code);
  if (!resumeCode || isDemoMode()) return;
  try {
    const supabase = createAdminClient();
    await supabase
      .from("qualification_drafts")
      .update({ completed_merchant_id: merchantId, updated_at: new Date().toISOString() })
      .eq("resume_code", resumeCode)
      .is("completed_merchant_id", null);
  } catch {
    logError("qualification_draft_complete_failed");
  }
}
