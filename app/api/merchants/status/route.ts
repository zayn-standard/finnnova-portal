import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { setMerchantHoldOrCancel } from "@/lib/data/phase2-store";

const schema = z.object({
  merchantId: z.string().uuid(),
  action: z.enum(["hold", "cancel", "resume"]),
  reason: z.string().trim().min(3),
});

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || !["admin", "staff"].includes(session.role)) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "A reason is required." }, { status: 400 });
  }
  const result = await setMerchantHoldOrCancel({
    ...parsed.data,
    actorRole: session.role,
  });
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
