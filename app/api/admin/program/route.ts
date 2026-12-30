import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { isDemoMode } from "@/lib/supabase/env";
import { createAdminClient } from "@/lib/supabase/admin";

const schema = z.object({
  trainingGate: z.boolean().optional(),
  graceDays: z.number().int().min(0).max(365).optional(),
  levelUpRate: z.number().min(0).max(1).optional(),
  levelUpThreshold: z.number().int().min(1).optional(),
  maxRate: z.number().min(0).max(1).optional(),
  maxThreshold: z.number().int().min(1).optional(),
  programFeeRate: z.number().min(0).max(1).optional(),
  weeklyFeeCollectionRate: z.number().min(0).max(1).optional(),
  minimumEnrolledDebt: z.number().min(0).optional(),
  cancellationWindowBusinessDays: z.number().int().min(1).max(60).optional(),
  feeCollectionMethod: z.enum(["weekly_share", "post_settlement"]).optional(),
  staffIdleMinutes: z.number().int().min(5).max(480).optional(),
  stateCode: z.string().trim().length(2).optional(),
  stateNotes: z.string().trim().max(2000).optional(),
  stateStatus: z.enum(["approved", "blocked", "needs_review"]).optional(),
  allowedFeeMethod: z.enum(["weekly_share", "post_settlement"]).optional(),
  feeCollectionEnabled: z.boolean().optional(),
  stateFeeRate: z.number().min(0).max(1).nullable().optional(),
  stateFeeRateCap: z.number().min(0).max(1).nullable().optional(),
  effectiveDate: z.string().trim().optional(),
  settingKey: z.string().trim().min(1).max(80).optional(),
  settingValue: z.unknown().optional(),
  reason: z.string().trim().max(500).optional(),
});

async function writeSetting(
  supabase: ReturnType<typeof createAdminClient>,
  key: string,
  value: unknown,
  actorId: string,
  effectiveDate: string,
  reason: string,
) {
  const { error } = await supabase.from("program_settings").upsert({
    key,
    value,
    updated_at: new Date().toISOString(),
  });
  if (error) {
    throw new Error(error.message);
  }
  const version = await supabase.from("program_setting_versions").insert({
    key,
    value,
    changed_by: actorId,
    reason,
    effective_date: effectiveDate,
  });
  if (version.error) {
    throw new Error(version.error.message);
  }
}

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid program setting." }, { status: 400 });
  }
  if (isDemoMode()) {
    return NextResponse.json({
      ok: true,
      demo: true,
      message: "Local storage keeps owner defaults. Connect Supabase to persist admin edits.",
    });
  }

  const supabase = createAdminClient();
  const effectiveDate = parsed.data.effectiveDate || new Date().toISOString().slice(0, 10);
  const reason = parsed.data.reason || "Admin settings edit";

  try {
    if (parsed.data.trainingGate != null) {
      await writeSetting(supabase, "iso_level_up_training_gate", parsed.data.trainingGate, session.userId, effectiveDate, reason);
    }
    if (parsed.data.graceDays != null) {
      await writeSetting(supabase, "iso_tier_drop_grace_days", parsed.data.graceDays, session.userId, effectiveDate, reason);
    }
    if (parsed.data.programFeeRate != null) {
      await writeSetting(supabase, "program_fee_rate", parsed.data.programFeeRate, session.userId, effectiveDate, reason);
    }
    if (parsed.data.weeklyFeeCollectionRate != null) {
      await writeSetting(supabase, "weekly_fee_collection_rate", parsed.data.weeklyFeeCollectionRate, session.userId, effectiveDate, reason);
    }
    if (parsed.data.minimumEnrolledDebt != null) {
      await writeSetting(supabase, "minimum_enrolled_debt", parsed.data.minimumEnrolledDebt, session.userId, effectiveDate, reason);
    }
    if (parsed.data.cancellationWindowBusinessDays != null) {
      await writeSetting(
        supabase,
        "cancellation_window_business_days",
        parsed.data.cancellationWindowBusinessDays,
        session.userId,
        effectiveDate,
        reason,
      );
    }
    if (parsed.data.feeCollectionMethod) {
      await writeSetting(supabase, "fee_collection_method", parsed.data.feeCollectionMethod, session.userId, effectiveDate, reason);
    }
    if (parsed.data.staffIdleMinutes != null) {
      await writeSetting(supabase, "staff_idle_minutes", parsed.data.staffIdleMinutes, session.userId, effectiveDate, reason);
    }
    if (parsed.data.settingKey && parsed.data.settingValue !== undefined) {
      await writeSetting(supabase, parsed.data.settingKey, parsed.data.settingValue, session.userId, effectiveDate, reason);
    }
    if (parsed.data.levelUpRate != null || parsed.data.levelUpThreshold != null) {
      const { error } = await supabase
        .from("iso_tier_definitions")
        .update({
          ...(parsed.data.levelUpRate != null ? { commission_rate: parsed.data.levelUpRate } : {}),
          ...(parsed.data.levelUpThreshold != null
            ? {
                active_enrollment_threshold: parsed.data.levelUpThreshold,
                level_up_threshold: parsed.data.levelUpThreshold,
              }
            : {}),
        })
        .eq("code", "level_up");
      if (error) throw new Error(error.message);
      await writeSetting(
        supabase,
        "iso_tier_level_up",
        { rate: parsed.data.levelUpRate ?? null, threshold: parsed.data.levelUpThreshold ?? null },
        session.userId,
        effectiveDate,
        reason,
      );
    }
    if (parsed.data.maxRate != null || parsed.data.maxThreshold != null) {
      const { error } = await supabase
        .from("iso_tier_definitions")
        .update({
          ...(parsed.data.maxRate != null ? { commission_rate: parsed.data.maxRate } : {}),
          ...(parsed.data.maxThreshold != null
            ? {
                active_enrollment_threshold: parsed.data.maxThreshold,
                level_up_threshold: parsed.data.maxThreshold,
              }
            : {}),
        })
        .eq("code", "level_up_max");
      if (error) throw new Error(error.message);
      await writeSetting(
        supabase,
        "iso_tier_level_up_max",
        { rate: parsed.data.maxRate ?? null, threshold: parsed.data.maxThreshold ?? null },
        session.userId,
        effectiveDate,
        reason,
      );
    }
    if (parsed.data.stateCode) {
      const stateCode = parsed.data.stateCode.toUpperCase();
      if (["WA", "NJ", "PA"].includes(stateCode) && parsed.data.stateStatus && parsed.data.stateStatus !== "blocked") {
        return NextResponse.json({ ok: false, error: "WA, NJ, and PA cannot be overridden." }, { status: 400 });
      }
      const { data: current } = await supabase
        .from("state_program_rules")
        .select("status, allowed_fee_method, fee_collection_enabled, fee_rate, fee_rate_cap, license_notes, notes")
        .eq("state_code", stateCode)
        .maybeSingle();
      const status = ["WA", "NJ", "PA"].includes(stateCode)
        ? "blocked"
        : parsed.data.stateStatus ?? current?.status ?? "needs_review";
      const { error } = await supabase.from("state_program_rules").upsert({
        state_code: stateCode,
        status,
        allowed: status === "approved",
        fee_rate: parsed.data.stateFeeRate === undefined ? current?.fee_rate ?? null : parsed.data.stateFeeRate,
        fee_rate_cap: parsed.data.stateFeeRateCap === undefined ? current?.fee_rate_cap ?? null : parsed.data.stateFeeRateCap,
        notes: parsed.data.stateNotes ?? current?.notes ?? null,
        license_notes: parsed.data.stateNotes ?? current?.license_notes ?? null,
        allowed_fee_method: parsed.data.allowedFeeMethod ?? current?.allowed_fee_method ?? "weekly_share",
        fee_collection_enabled: ["WA", "NJ", "PA"].includes(stateCode)
          ? false
          : parsed.data.feeCollectionEnabled ?? current?.fee_collection_enabled ?? false,
        effective_date: effectiveDate,
        updated_by: session.userId,
        updated_at: new Date().toISOString(),
      });
      if (error) {
        return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
      }
      await writeSetting(
        supabase,
        `state_rule_${stateCode}`,
        { status, feeCollectionEnabled: parsed.data.feeCollectionEnabled ?? current?.fee_collection_enabled ?? false },
        session.userId,
        effectiveDate,
        reason,
      );
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Program setting could not be saved.";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
