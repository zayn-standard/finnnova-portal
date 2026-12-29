import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { writeOutreach } from "@/lib/data/portal-writes";

const schema = z.object({
  merchantId: z.string().uuid(),
  creditorId: z.string().nullable().optional(),
  notes: z.string().trim().min(1),
  channel: z.enum(["call", "email", "letter"]).optional(),
  outcome: z.string().trim().optional(),
  nextFollowUp: z.string().trim().optional(),
});

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || !["admin", "staff", "negotiator"].includes(session.role)) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid outreach." }, { status: 400 });
  }
  const result = await writeOutreach({
    merchantId: parsed.data.merchantId,
    creditorId: parsed.data.creditorId ?? null,
    notes: parsed.data.notes,
    actorRole: session.role,
    actorId: session.userId,
    channel: parsed.data.channel,
    outcome: parsed.data.outcome ?? null,
    nextFollowUp: parsed.data.nextFollowUp ?? null,
  });
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
