import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { logCreditorOutreach } from "@/lib/data/phase2-store";

const schema = z.object({
  merchantId: z.string().uuid(),
  creditorId: z.string().nullable().optional(),
  notes: z.string().trim().min(1),
});

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || !["admin", "staff"].includes(session.role)) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid outreach." }, { status: 400 });
  }
  const result = await logCreditorOutreach({
    merchantId: parsed.data.merchantId,
    creditorId: parsed.data.creditorId ?? null,
    notes: parsed.data.notes,
    actorRole: session.role,
  });
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
