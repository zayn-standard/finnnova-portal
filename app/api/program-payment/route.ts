import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { writeProgramPayment } from "@/lib/data/portal-writes";

const schema = z.object({
  merchantId: z.string().uuid(),
  programWeeklyPayment: z.number().positive(),
  exceptionReason: z.string().trim().optional(),
});

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || !["admin", "staff"].includes(session.role)) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "A program weekly payment is required." }, { status: 400 });
  }
  if (parsed.data.exceptionReason && session.role !== "admin") {
    return NextResponse.json(
      { ok: false, error: "Only an admin can record a weekly-minimum exception." },
      { status: 403 },
    );
  }
  const result = await writeProgramPayment({
    merchantId: parsed.data.merchantId,
    programWeeklyPayment: parsed.data.programWeeklyPayment,
    exceptionReason: parsed.data.exceptionReason ?? null,
    actorId: session.userId,
    actorRole: session.role,
  });
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
