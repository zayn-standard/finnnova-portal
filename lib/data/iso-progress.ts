import { DEFAULT_ISO_TIERS } from "@/config/program";
import {
  countActiveEnrollments,
  evaluateIsoLevelUp,
  holdUntilIso,
  type IsoLevelUpRule,
} from "@/lib/iso/tiers";
import { getDemoIsoProfile } from "@/lib/data/phase2-store";
import { isDemoMode } from "@/lib/supabase/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { logError } from "@/lib/logging";

export type IsoProgress = {
  id: string;
  legalName: string;
  tierCode: string;
  commissionRate: number;
  negotiatedStartingRate: number;
  foundingIso: boolean;
  trainingCompleted: boolean;
  tierHeldUntil: string | null;
  activeEnrollmentCount: number;
  progressLabel: string;
  held: boolean;
};

async function loadLevelUpRules(): Promise<IsoLevelUpRule[]> {
  const supabase = createAdminClient();
  const { data } = await supabase
    .from("iso_tier_definitions")
    .select("code, commission_rate, active_enrollment_threshold, display_name")
    .not("active_enrollment_threshold", "is", null)
    .gt("active_enrollment_threshold", 0)
    .eq("is_active", true);
  if (!data?.length) {
    return [
      { code: "level_up", commissionRate: 0.25, activeEnrollmentThreshold: 10 },
      { code: "level_up_max", commissionRate: 0.3, activeEnrollmentThreshold: 20 },
    ];
  }
  return data.map((row) => ({
    code: String(row.code),
    commissionRate: Number(row.commission_rate),
    activeEnrollmentThreshold: Number(row.active_enrollment_threshold),
    displayName: row.display_name ? String(row.display_name) : undefined,
  }));
}

async function loadIsoSettings() {
  const supabase = createAdminClient();
  const { data } = await supabase.from("program_settings").select("key, value");
  const map = new Map((data ?? []).map((row) => [row.key, row.value]));
  return {
    trainingGateEnabled: map.get("iso_level_up_training_gate") !== false,
    graceDays: Number(map.get("iso_tier_drop_grace_days") ?? 90),
    defaultOfferRate: Number(
      map.get("default_iso_offer_rate") ?? DEFAULT_ISO_TIERS.startingOffer.commissionRate,
    ),
  };
}

export async function loadIsoProgress(isoId: string | null): Promise<IsoProgress | null> {
  if (isDemoMode()) {
    return getDemoIsoProfile(isoId);
  }
  if (!isoId) {
    return null;
  }
  try {
    const supabase = createAdminClient();
    const { data: iso } = await supabase
      .from("isos")
      .select(
        "id, legal_name, tier_code, commission_rate, negotiated_starting_rate, founding_iso, training_completed, tier_held_until, active_enrollment_count",
      )
      .eq("id", isoId)
      .maybeSingle();
    if (!iso) {
      return null;
    }
    const settings = await loadIsoSettings();
    const evaluation = evaluateIsoLevelUp({
      startingRate: Number(iso.negotiated_starting_rate ?? iso.commission_rate),
      currentRate: Number(iso.commission_rate),
      currentTier: String(iso.tier_code),
      activeEnrollmentCount: Number(iso.active_enrollment_count ?? 0),
      trainingCompleted: Boolean(iso.training_completed),
      trainingGateEnabled: settings.trainingGateEnabled,
      graceDays: settings.graceDays,
      tierHeldUntil: iso.tier_held_until,
    });
    return {
      id: iso.id,
      legalName: iso.legal_name,
      tierCode: iso.tier_code,
      commissionRate: Number(iso.commission_rate),
      negotiatedStartingRate: Number(iso.negotiated_starting_rate ?? iso.commission_rate),
      foundingIso: Boolean(iso.founding_iso),
      trainingCompleted: Boolean(iso.training_completed),
      tierHeldUntil: iso.tier_held_until,
      activeEnrollmentCount: Number(iso.active_enrollment_count ?? 0),
      progressLabel: evaluation.progressLabel,
      held: evaluation.held,
    };
  } catch {
    logError("iso_progress_load_failed");
    return null;
  }
}

export async function reevaluateIsoTier(isoId: string, actorId: string | null) {
  if (isDemoMode()) {
    return;
  }
  try {
    const supabase = createAdminClient();
    const { data: iso } = await supabase
      .from("isos")
      .select(
        "id, tier_code, commission_rate, negotiated_starting_rate, training_completed, tier_held_until",
      )
      .eq("id", isoId)
      .maybeSingle();
    if (!iso) {
      return;
    }
    const { data: merchants } = await supabase
      .from("merchants")
      .select("id, enrollment_status")
      .eq("iso_id", isoId);
    const merchantIds = (merchants ?? []).map((merchant) => merchant.id);
    const { data: payments } = merchantIds.length
      ? await supabase
          .from("weekly_payments")
          .select("merchant_id, status")
          .in("merchant_id", merchantIds)
      : { data: [] };
    const paying = new Set(
      (payments ?? [])
        .filter((payment) => payment.status === "cleared")
        .map((payment) => payment.merchant_id),
    );
    const activeEnrollmentCount = countActiveEnrollments(
      (merchants ?? []).map((merchant) => ({
        enrollmentStatus: merchant.enrollment_status,
        paying: paying.has(merchant.id),
      })),
    );
    const settings = await loadIsoSettings();
    const rules = await loadLevelUpRules();
    const evaluation = evaluateIsoLevelUp({
      startingRate: Number(iso.negotiated_starting_rate ?? iso.commission_rate),
      currentRate: Number(iso.commission_rate),
      currentTier: String(iso.tier_code),
      activeEnrollmentCount,
      trainingCompleted: Boolean(iso.training_completed),
      trainingGateEnabled: settings.trainingGateEnabled,
      graceDays: settings.graceDays,
      tierHeldUntil: iso.tier_held_until,
      rules,
    });
    const nextHold = evaluation.startHold
      ? holdUntilIso(new Date(), settings.graceDays)
      : evaluation.held
        ? iso.tier_held_until
        : null;
    await supabase
      .from("isos")
      .update({
        active_enrollment_count: activeEnrollmentCount,
        tier_held_until: nextHold,
        ...(evaluation.changed
          ? {
              tier_code: evaluation.tierCode,
              commission_rate: evaluation.commissionRate,
              tier_held_until: null,
            }
          : {}),
      })
      .eq("id", isoId);
    if (evaluation.changed) {
      await supabase.from("iso_tier_change_log").insert({
        iso_id: isoId,
        from_tier: iso.tier_code,
        to_tier: evaluation.tierCode,
        from_rate: iso.commission_rate,
        to_rate: evaluation.commissionRate,
        active_enrollment_count: activeEnrollmentCount,
        reason: "Automatic level-up or grace re-evaluation from active enrollments.",
        changed_by: actorId,
        applies_going_forward: true,
      });
      await supabase.from("audit_logs").insert({
        actor_id: actorId,
        action: "iso.tier_changed",
        table_name: "isos",
        record_id: isoId,
        metadata: {
          from: iso.tier_code,
          to: evaluation.tierCode,
          goingForward: true,
        },
      });
      const { notifyIsoLevelUp } = await import("@/lib/data/iso-game");
      const { data: named } = await supabase
        .from("iso_tier_definitions")
        .select("display_name")
        .eq("code", evaluation.tierCode)
        .maybeSingle();
      const { data: isoRow } = await supabase.from("isos").select("email").eq("id", isoId).maybeSingle();
      await notifyIsoLevelUp(isoId, named?.display_name ?? evaluation.tierCode, isoRow?.email ?? null);
    }
  } catch {
    logError("iso_tier_reevaluate_failed");
  }
}

export async function listIsoAdminRows() {
  if (isDemoMode()) {
    const profile = await getDemoIsoProfile(null);
    return profile
      ? [{
          ...profile,
          email: "iso-founding@example.com",
          status: "active",
          agreementOnFile: true,
          w9OnFile: true,
          achOnFile: true,
        }]
      : [];
  }
  const supabase = createAdminClient();
  const { data } = await supabase
    .from("isos")
    .select(
      "id, legal_name, email, status, tier_code, commission_rate, negotiated_starting_rate, founding_iso, training_completed, active_enrollment_count, agreement_on_file, w9_on_file, ach_on_file",
    )
    .order("legal_name");
  return (data ?? []).map((iso) => ({
    id: iso.id,
    legalName: iso.legal_name,
    email: iso.email,
    status: iso.status,
    tierCode: iso.tier_code,
    commissionRate: Number(iso.commission_rate),
    negotiatedStartingRate: Number(iso.negotiated_starting_rate ?? iso.commission_rate),
    foundingIso: Boolean(iso.founding_iso),
    trainingCompleted: Boolean(iso.training_completed),
    activeEnrollmentCount: Number(iso.active_enrollment_count ?? 0),
    agreementOnFile: Boolean(iso.agreement_on_file),
    w9OnFile: Boolean(iso.w9_on_file),
    achOnFile: Boolean(iso.ach_on_file),
  }));
}
