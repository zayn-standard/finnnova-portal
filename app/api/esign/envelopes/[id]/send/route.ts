import { NextResponse } from "next/server";
import { requireEsignSender } from "@/lib/esign/guard";
import { sendEnvelope } from "@/lib/esign/service";
import { getRequestAuditMeta } from "@/lib/request-meta";
import { logError } from "@/lib/logging";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const guard = await requireEsignSender();
  if ("response" in guard) return guard.response;
  const { id } = await context.params;
  try {
    const result = await sendEnvelope(id, { id: guard.session.userId, role: guard.session.role }, await getRequestAuditMeta());
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch (error) {
    logError("esign_send_failed", { message: error instanceof Error ? error.message : "unknown" });
    return NextResponse.json({ ok: false, error: "The envelope could not be sent." }, { status: 500 });
  }
}
