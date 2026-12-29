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

export async function loadRestrictedStateCodes(): Promise<string[]> {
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
