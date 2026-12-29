import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { addMerchantTask } from "@/lib/data/phase2-store";

const schema = z.object({
  merchantId: z.string().uuid(),
  title: z.string().trim().min(1),
  owner: z.string().trim().min(1),
  dueAt: z.string().trim().min(1),
});

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || !["admin", "staff"].includes(session.role)) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid task." }, { status: 400 });
  }
  await addMerchantTask({ ...parsed.data, actorRole: session.role });
  return NextResponse.json({ ok: true });
}
