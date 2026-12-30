import {
  DEFAULT_CITADEL_TIERS,
  DEFAULT_MINIMUM_ENROLLED_DEBT,
  DEFAULT_PROGRAM_SETTINGS,
  DEFAULT_RESTRICTED_STATE_CODES,
} from "@/config/program";
import type { CitadelTier, ProgramSettings } from "@/lib/cost-sheet/calculate";
import { isDemoMode } from "@/lib/supabase/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { logError } from "@/lib/logging";

export type StateProgramStatus = "approved" | "blocked" | "needs_review";

export type StateProgramRule = {
  stateCode: string;
  allowed: boolean;
  status: StateProgramStatus;
  feeRate: number | null;
  feeRateCap: number | null;
  licenseRequired: boolean;
  notes: string | null;
  licenseNotes: string | null;
  allowedFeeMethod: "weekly_share" | "post_settlement";
  feeCollectionEnabled: boolean;
  effectiveDate: string | null;
};

export const DEFAULT_STATE_PROGRAM_RULES: StateProgramRule[] = [
  {
    stateCode: "WA",
    allowed: false,
    status: "blocked",
    feeRate: null,
    feeRateCap: 0.15,
    licenseRequired: true,
    notes: "Hard-blocked. No override.",
    licenseNotes: "Hard-blocked. No override.",
    allowedFeeMethod: "weekly_share",
    feeCollectionEnabled: false,
    effectiveDate: null,
  },
  {
    stateCode: "NJ",
    allowed: false,
    status: "blocked",
    feeRate: null,
    feeRateCap: null,
    licenseRequired: true,
    notes: "Hard-blocked. No override.",
    licenseNotes: "Hard-blocked. No override.",
    allowedFeeMethod: "weekly_share",
    feeCollectionEnabled: false,
    effectiveDate: null,
  },
  {
    stateCode: "PA",
    allowed: false,
    status: "blocked",
    feeRate: null,
    feeRateCap: null,
    licenseRequired: true,
    notes: "Hard-blocked. No override.",
    licenseNotes: "Hard-blocked. No override.",
    allowedFeeMethod: "weekly_share",
    feeCollectionEnabled: false,
    effectiveDate: null,
  },
];

export async function loadStateProgramRules(): Promise<StateProgramRule[]> {
  if (isDemoMode()) {
    return DEFAULT_STATE_PROGRAM_RULES.map((rule) => ({ ...rule }));
  }

  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("state_program_rules")
      .select(
        "state_code, allowed, status, fee_rate, fee_rate_cap, license_required, notes, license_notes, allowed_fee_method, fee_collection_enabled, effective_date",
      );
    if (error) {
      throw error;
    }
    if (!data?.length) {
      return DEFAULT_STATE_PROGRAM_RULES.map((rule) => ({ ...rule }));
    }
    return data.map((row) => ({
      stateCode: String(row.state_code).toUpperCase(),
      allowed: row.status === "approved",
      status: (row.status as StateProgramStatus) || (row.allowed ? "approved" : "needs_review"),
      feeRate: row.fee_rate == null ? null : Number(row.fee_rate),
      feeRateCap: row.fee_rate_cap == null ? null : Number(row.fee_rate_cap),
      licenseRequired: Boolean(row.license_required),
      notes: row.notes == null ? null : String(row.notes),
      licenseNotes: row.license_notes == null ? null : String(row.license_notes),
      allowedFeeMethod: row.allowed_fee_method === "post_settlement" ? "post_settlement" : "weekly_share",
      feeCollectionEnabled: Boolean(row.fee_collection_enabled),
      effectiveDate: row.effective_date == null ? null : String(row.effective_date),
    }));
  } catch {
    logError("state_program_rules_load_failed");
    return DEFAULT_STATE_PROGRAM_RULES.map((rule) => ({ ...rule }));
  }
}

export function resolveProgramFeeRate(
  stateCode: string,
  defaultRate: number,
  rules: readonly StateProgramRule[],
): number {
  const rule = rules.find(
    (item) => item.stateCode === stateCode.trim().toUpperCase(),
  );
  if (!rule || !rule.allowed) {
    return defaultRate;
  }
  if (rule.feeRate != null) {
    return rule.feeRate;
  }
  if (rule.feeRateCap != null) {
    return Math.min(defaultRate, rule.feeRateCap);
  }
  return defaultRate;
}

export async function loadRestrictedStateCodes(): Promise<string[]> {
  const rules = await loadStateProgramRules();
  const blocked = rules
    .filter((rule) => rule.status === "blocked" || (!rule.status && !rule.allowed))
    .map((rule) => rule.stateCode);
  if (blocked.length > 0) {
    return blocked;
  }

  if (isDemoMode()) {
    return [...DEFAULT_RESTRICTED_STATE_CODES];
  }

  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("restricted_states")
      .select("state_code")
      .eq("is_active", true);
    if (error) {
      throw error;
    }
    const codes = (data ?? []).map((row) => String(row.state_code).toUpperCase());
    return codes.length > 0 ? codes : [...DEFAULT_RESTRICTED_STATE_CODES];
  } catch {
    logError("restricted_states_load_failed");
    return [...DEFAULT_RESTRICTED_STATE_CODES];
  }
}

export async function loadWireStepPosition(): Promise<"after_esign" | "on_closing_call"> {
  if (isDemoMode()) {
    return "after_esign";
  }
  try {
    const supabase = createAdminClient();
    const { data } = await supabase
      .from("program_settings")
      .select("value")
      .eq("key", "wire_step_position")
      .maybeSingle();
    return data?.value === "on_closing_call" ? "on_closing_call" : "after_esign";
  } catch {
    return "after_esign";
  }
}

export async function loadProgramSettings(): Promise<ProgramSettings> {
  if (isDemoMode()) {
    return { ...DEFAULT_PROGRAM_SETTINGS };
  }

  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("program_settings")
      .select("key, value");
    if (error) {
      throw error;
    }
    const map = new Map((data ?? []).map((row) => [row.key, row.value]));
    const fee = Number(map.get("program_fee_rate") ?? DEFAULT_PROGRAM_SETTINGS.programFeeRate);
    const weekly = Number(
      map.get("weekly_fee_collection_rate") ??
        DEFAULT_PROGRAM_SETTINGS.weeklyFeeCollectionRate,
    );
    const minimumEnrolledDebt = Number(
      map.get("minimum_enrolled_debt") ?? DEFAULT_MINIMUM_ENROLLED_DEBT,
    );
    return {
      programFeeRate: fee,
      weeklyFeeCollectionRate: weekly,
      minimumEnrolledDebt,
      minimumWeeklyPaymentPer100k: Number(
        map.get("minimum_weekly_payment_per_100k") ??
          DEFAULT_PROGRAM_SETTINGS.minimumWeeklyPaymentPer100k,
      ),
      cancellationWindowBusinessDays: Number(
        map.get("cancellation_window_business_days") ?? 5,
      ),
      feeCollectionMethod:
        map.get("fee_collection_method") === "post_settlement"
          ? "post_settlement"
          : "weekly_share",
      staffIdleMinutes: Number(map.get("staff_idle_minutes") ?? 30),
    };
  } catch {
    logError("program_settings_load_failed");
    return { ...DEFAULT_PROGRAM_SETTINGS };
  }
}

export async function loadQualificationRules(): Promise<{
  restrictedStateCodes: string[];
  minimumEnrolledDebt: number;
}> {
  const [restrictedStateCodes, settings] = await Promise.all([
    loadRestrictedStateCodes(),
    loadProgramSettings(),
  ]);
  return {
    restrictedStateCodes,
    minimumEnrolledDebt: settings.minimumEnrolledDebt,
  };
}

export async function loadCitadelTiers(): Promise<CitadelTier[]> {
  if (isDemoMode()) {
    return DEFAULT_CITADEL_TIERS.map((tier) => ({ ...tier }));
  }

  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("citadel_plan_tiers")
      .select("code, label, enrollment_fee, monthly_fee, pending_lawsuit")
      .eq("is_active", true)
      .order("sort_order", { ascending: true });
    if (error) {
      throw error;
    }
    if (!data?.length) {
      return DEFAULT_CITADEL_TIERS.map((tier) => ({ ...tier }));
    }
    return data.map((row) => ({
      code: String(row.code),
      label: String(row.label),
      enrollmentFee: Number(row.enrollment_fee),
      monthlyFee: Number(row.monthly_fee),
      pendingLawsuit: Boolean(row.pending_lawsuit),
    }));
  } catch {
    logError("citadel_tiers_load_failed");
    return DEFAULT_CITADEL_TIERS.map((tier) => ({ ...tier }));
  }
}
