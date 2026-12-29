import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { isDemoMode } from "@/lib/supabase/env";
import { createAdminClient } from "@/lib/supabase/admin";

const schema = z.object({
  wireStepPosition: z.enum(["after_esign", "on_closing_call"]).optional(),
  trainingGate: z.boolean().optional(),
  graceDays: z.number().int().min(0).max(365).optional(),
  levelUpRate: z.number().min(0).max(1).optional(),
  levelUpThreshold: z.number().int().min(1).optional(),
  maxRate: z.number().min(0).max(1).optional(),
  maxThreshold: z.number().int().min(1).optional(),
  stateCode: z.string().trim().length(2).optional(),
  stateAllowed: z.boolean().optional(),
  stateFeeRate: z.number().min(0).max(1).nullable().optional(),
  stateFeeRateCap: z.number().min(0).max(1).nullable().optional(),
  stateNotes: z.string().trim().max(2000).optional(),
});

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
      message: "Demo mode keeps owner defaults. Connect Supabase to persist admin edits.",
    });
  }
  const supabase = createAdminClient();
  if (parsed.data.wireStepPosition) {
    await supabase.from("program_settings").upsert({
      key: "wire_step_position",
      value: parsed.data.wireStepPosition,
    });
  }
  if (parsed.data.trainingGate != null) {
    await supabase.from("program_settings").upsert({
      key: "iso_level_up_training_gate",
      value: parsed.data.trainingGate,
    });
  }
  if (parsed.data.graceDays != null) {
    await supabase.from("program_settings").upsert({
      key: "iso_tier_drop_grace_days",
      value: parsed.data.graceDays,
    });
  }
  if (parsed.data.levelUpRate != null || parsed.data.levelUpThreshold != null) {
    await supabase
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
  }
  if (parsed.data.maxRate != null || parsed.data.maxThreshold != null) {
    await supabase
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
  }
  if (parsed.data.stateCode) {
    await supabase.from("state_program_rules").upsert({
      state_code: parsed.data.stateCode.toUpperCase(),
      allowed: parsed.data.stateAllowed ?? false,
      fee_rate: parsed.data.stateFeeRate ?? null,
      fee_rate_cap: parsed.data.stateFeeRateCap ?? null,
      notes: parsed.data.stateNotes ?? null,
      updated_by: session.userId,
      updated_at: new Date().toISOString(),
    });
  }
  return NextResponse.json({ ok: true });
}
