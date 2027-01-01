import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { completeDemoIsoTraining } from "@/lib/data/phase2-store";
import { reevaluateIsoTier } from "@/lib/data/iso-progress";
import { isDemoMode } from "@/lib/supabase/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { TRAINING_KEYS, gradeTraining } from "@/lib/iso/training";

const schema = z
  .object({ isoId: z.string().uuid().optional() })
  .catchall(z.string());

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || !["iso", "admin"].includes(session.role) || (session.role === "iso" && !session.isoId)) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Answer every training question." }, { status: 400 });
  }
  const { isoId: isoIdParam, ...answers } = parsed.data;
  if (TRAINING_KEYS.some((key) => !answers[key])) {
    return NextResponse.json({ ok: false, error: "Answer every training question." }, { status: 400 });
  }
  const isoId = session.role === "admin" ? isoIdParam ?? null : session.isoId;
  if (!isoId) {
    return NextResponse.json(
      { ok: false, error: "An ISO file is required." },
      { status: 400 },
    );
  }
  if (isDemoMode()) {
    const result = await completeDemoIsoTraining({
      isoId,
      answers,
      actorRole: session.role,
    });
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  }
  const { score, total, passed } = gradeTraining(answers);
  const supabase = createAdminClient();
  await supabase.from("iso_training_attempts").insert({
    iso_id: isoId,
    score,
    passed,
    answers,
  });
  if (!passed) {
    return NextResponse.json(
      { ok: false, error: `${score} of ${total} right. Review the answers above and try again.` },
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
