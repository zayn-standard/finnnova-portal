import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { setDemoIsoNegotiatedRate } from "@/lib/data/phase2-store";
import { isDemoMode } from "@/lib/supabase/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { reevaluateIsoTier } from "@/lib/data/iso-progress";
import { emitEmailEvent } from "@/lib/email/dispatch";

const schema = z.object({
  isoId: z.string().uuid(),
  rate: z.number().min(0).max(0.3),
  reason: z.string().trim().min(8).max(2000),
});

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Rate and written reason are required." }, { status: 400 });
  }
  if (isDemoMode()) {
    const result = await setDemoIsoNegotiatedRate({
      isoId: parsed.data.isoId,
      rate: parsed.data.rate,
      reason: parsed.data.reason,
      actorId: session.userId,
      actorRole: session.role,
    });
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  }
  const supabase = createAdminClient();
  const { data: iso } = await supabase
    .from("isos")
    .select("id, email, commission_rate, tier_code, active_enrollment_count")
    .eq("id", parsed.data.isoId)
    .maybeSingle();
  if (!iso) {
    return NextResponse.json({ ok: false, error: "ISO not found." }, { status: 404 });
  }
  const { error } = await supabase
    .from("isos")
    .update({
      negotiated_starting_rate: parsed.data.rate,
      negotiated_starting_rate_reason: parsed.data.reason,
      negotiated_starting_rate_by: session.userId,
      negotiated_starting_rate_at: new Date().toISOString(),
      commission_rate: iso.tier_code === "starting_offer" ? parsed.data.rate : iso.commission_rate,
    })
    .eq("id", parsed.data.isoId);
  if (error) {
    return NextResponse.json({ ok: false, error: "Starting rate could not be saved." }, { status: 400 });
  }
  await supabase.from("iso_tier_change_log").insert({
    iso_id: parsed.data.isoId,
    from_tier: iso.tier_code,
    to_tier: iso.tier_code,
    from_rate: iso.commission_rate,
    to_rate: iso.tier_code === "starting_offer" ? parsed.data.rate : iso.commission_rate,
    active_enrollment_count: iso.active_enrollment_count ?? 0,
    reason: parsed.data.reason,
    changed_by: session.userId,
    applies_going_forward: true,
  });
  await supabase.from("audit_logs").insert({
    actor_id: session.userId,
    actor_role: "admin",
    action: "iso.negotiated_starting_rate",
    table_name: "isos",
    record_id: parsed.data.isoId,
    metadata: { rate: parsed.data.rate, reason: parsed.data.reason },
  });
  await reevaluateIsoTier(parsed.data.isoId, session.userId);
  if (iso.email) {
    await emitEmailEvent({
      event: "iso.approved",
      recipient: iso.email,
      relatedId: iso.id,
    });
  }
  return NextResponse.json({ ok: true });
}
