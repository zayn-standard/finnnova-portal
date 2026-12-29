import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { writeCancellation } from "@/lib/data/portal-writes";

const schema = z.object({
  merchantId: z.string().uuid(),
  reason: z.string().trim().min(3),
});

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || !["admin", "staff", "merchant"].includes(session.role)) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "A cancellation reason is required." }, { status: 400 });
  }
  if (session.role === "merchant" && session.merchantId !== parsed.data.merchantId) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const result = await writeCancellation({
    ...parsed.data,
    actorId: session.userId,
    actorRole: session.role,
  });
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
