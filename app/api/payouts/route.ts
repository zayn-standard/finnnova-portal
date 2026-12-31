import { NextResponse } from "next/server";
import { isDemoMode } from "@/lib/supabase/env";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { DEMO_ISO_ID } from "@/lib/data/phase2-store";
import { writePayout } from "@/lib/data/portal-writes";

const schema = z.object({
  isoId: z.string().uuid().optional(),
  reference: z.string().trim().min(1),
});

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "A payment reference is required." }, { status: 400 });
  }
  if (!parsed.data.isoId && !isDemoMode()) {
    return NextResponse.json({ ok: false, error: "Choose the partner this payout is for." }, { status: 400 });
  }
  const result = await writePayout(
    parsed.data.isoId ?? DEMO_ISO_ID,
    parsed.data.reference,
    session.role,
  );
  return NextResponse.json(result);
}
