import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { writeTask } from "@/lib/data/portal-writes";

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
  const result = await writeTask({ ...parsed.data, actorRole: session.role, actorId: session.userId });
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
