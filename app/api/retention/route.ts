import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { writeRetention } from "@/lib/data/portal-writes";

const schema = z.object({
  merchantId: z.string().uuid(),
  legalHold: z.boolean(),
  holdReason: z.string().trim().optional(),
  retainUntil: z.string().optional(),
});

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || !["admin", "compliance"].includes(session.role)) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid retention update." }, { status: 400 });
  }
  const result = await writeRetention({
    merchantId: parsed.data.merchantId,
    legalHold: parsed.data.legalHold,
    holdReason: parsed.data.holdReason ?? null,
    retainUntil: parsed.data.retainUntil ?? null,
    actorId: session.userId,
    actorRole: session.role,
  });
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
