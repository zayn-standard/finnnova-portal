import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { writeLegalEvent } from "@/lib/data/portal-writes";

const schema = z.object({
  merchantId: z.string().uuid(),
  merchantDebtId: z.string().uuid().nullable().optional(),
  eventType: z.enum(["lawsuit", "judgment", "arbitration", "ucc", "garnishment", "other"]),
  filedOn: z.string().optional(),
  answerDeadline: z.string().optional(),
  notes: z.string().trim().optional(),
});

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || !["admin", "staff", "negotiator"].includes(session.role)) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid legal event." }, { status: 400 });
  }
  const result = await writeLegalEvent({
    merchantId: parsed.data.merchantId,
    merchantDebtId: parsed.data.merchantDebtId ?? null,
    eventType: parsed.data.eventType,
    filedOn: parsed.data.filedOn ?? null,
    answerDeadline: parsed.data.answerDeadline ?? null,
    notes: parsed.data.notes ?? null,
    actorId: session.userId,
    actorRole: session.role,
  });
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
