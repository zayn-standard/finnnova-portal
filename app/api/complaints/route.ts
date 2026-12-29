import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { writeComplaint } from "@/lib/data/portal-writes";

const schema = z.object({
  concern: z.string().trim().min(3),
  channel: z.string().trim().min(1),
  requestedOutcome: z.string().trim().optional(),
  merchantId: z.string().uuid().optional(),
});

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "A concern and channel are required." }, { status: 400 });
  }
  const merchantId = parsed.data.merchantId ?? session.merchantId;
  if (!merchantId) {
    return NextResponse.json({ ok: false, error: "Choose the merchant file for this complaint." }, { status: 400 });
  }
  if (session.role === "merchant" && session.merchantId !== merchantId) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const result = await writeComplaint({
    merchantId,
    isoId: session.isoId,
    channel: parsed.data.channel,
    concern: parsed.data.concern,
    requestedOutcome: parsed.data.requestedOutcome ?? null,
    actorId: session.userId,
    actorRole: session.role,
  });
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
