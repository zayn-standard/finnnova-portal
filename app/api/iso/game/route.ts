import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { markIsoAnimationSeen, spinIsoWheel } from "@/lib/data/iso-game";
import { markIsoSpiffSeen } from "@/lib/data/iso-spiffs";

const schema = z.object({
  action: z.enum(["spin", "seen_level_up", "seen_spiff"]),
});

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || session.role !== "iso" || !session.isoId) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid game action." }, { status: 400 });
  }
  if (parsed.data.action === "seen_spiff") {
    await markIsoSpiffSeen(session.isoId);
    return NextResponse.json({ ok: true });
  }
  if (parsed.data.action === "seen_level_up") {
    await markIsoAnimationSeen(session.isoId);
    return NextResponse.json({ ok: true });
  }
  const result = await spinIsoWheel(session.isoId);
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
