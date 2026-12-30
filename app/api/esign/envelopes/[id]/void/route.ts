import { NextResponse } from "next/server";
import { requireEsignSender } from "@/lib/esign/guard";
import { voidEnvelope } from "@/lib/esign/service";
import { voidSchema } from "@/lib/esign/validate";
import { getRequestAuditMeta } from "@/lib/request-meta";
import { logError } from "@/lib/logging";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const guard = await requireEsignSender();
  if ("response" in guard) return guard.response;
  const { id } = await context.params;
  const parsed = voidSchema.safeParse(await request.json().catch(() => ({})));
  try {
    const result = await voidEnvelope(id, parsed.success ? parsed.data.reason : "", { id: guard.session.userId, role: guard.session.role }, await getRequestAuditMeta());
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch (error) {
    logError("esign_void_failed", { message: error instanceof Error ? error.message : "unknown" });
    return NextResponse.json({ ok: false, error: "The envelope could not be voided." }, { status: 500 });
  }
}
