import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { completeDemoIsoTraining } from "@/lib/data/phase2-store";
import { reevaluateIsoTier } from "@/lib/data/iso-progress";
import { isDemoMode } from "@/lib/supabase/env";
import { createAdminClient } from "@/lib/supabase/admin";

const schema = z.object({
  q1: z.string(),
  q2: z.string(),
  q3: z.string(),
  isoId: z.string().uuid().optional(),
});

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || !["iso", "admin"].includes(session.role) || (session.role === "iso" && !session.isoId)) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Answer every training question." }, { status: 400 });
  }
  const isoId = session.role === "admin" ? parsed.data.isoId ?? null : session.isoId;
  if (!isoId) {
    return NextResponse.json(
      { ok: false, error: "An ISO file is required." },
      { status: 400 },
    );
  }
  if (isDemoMode()) {
    const result = await completeDemoIsoTraining({
      isoId,
      answers: parsed.data,
      actorRole: session.role,
    });
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  }
  const passed =
    parsed.data.q1 === "collected_fees" &&
    parsed.data.q2 === "active_paying" &&
    parsed.data.q3 === "no";
  const supabase = createAdminClient();
  await supabase.from("iso_training_attempts").insert({
    iso_id: isoId,
    score: passed ? 3 : 0,
    passed,
    answers: parsed.data,
  });
  if (!passed) {
    return NextResponse.json(
      { ok: false, error: "Training quiz was not passed. Review the ISO resources and retry." },
      { status: 400 },
    );
  }
  await supabase
    .from("isos")
    .update({
      training_completed: true,
      training_completed_at: new Date().toISOString(),
    })
    .eq("id", isoId);
  await reevaluateIsoTier(isoId, session.userId);
  return NextResponse.json({ ok: true });
}
