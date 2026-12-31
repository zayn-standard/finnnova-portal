import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { writeNote } from "@/lib/data/portal-writes";

const schema = z.object({
  merchantId: z.string().uuid(),
  body: z.string().trim().min(1),
});

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || !["admin", "staff"].includes(session.role)) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid note." }, { status: 400 });
  }
  const result = await writeNote({ ...parsed.data, actorRole: session.role, actorId: session.userId });
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
