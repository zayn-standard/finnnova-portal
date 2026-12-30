import { NextResponse } from "next/server";
import { looksLikeSigningToken } from "@/lib/esign/tokens";
import { declineByToken } from "@/lib/esign/service";
import { declineSchema } from "@/lib/esign/validate";
import { getRequestAuditMeta } from "@/lib/request-meta";
import { isDemoMode } from "@/lib/supabase/env";

export async function POST(request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  if (!looksLikeSigningToken(token)) return NextResponse.json({ ok: false, error: "This signing link is not valid." }, { status: 404 });
  if (isDemoMode()) return NextResponse.json({ ok: false, error: "E-sign needs the live database." }, { status: 400 });
  const parsed = declineSchema.safeParse(await request.json().catch(() => ({})));
  const result = await declineByToken(token, parsed.success ? parsed.data.reason : "", await getRequestAuditMeta());
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
