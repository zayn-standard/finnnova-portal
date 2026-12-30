import { NextResponse } from "next/server";
import { getPortalSession } from "@/lib/auth/session";
import { ESIGN_SENDER_ROLES } from "@/lib/esign/guard";
import { envelopeDocumentBytes, loadEnvelope, logDownload } from "@/lib/esign/service";
import { getRequestAuditMeta } from "@/lib/request-meta";
import { isDemoMode } from "@/lib/supabase/env";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getPortalSession();
  if (!session) return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  if (isDemoMode()) return NextResponse.json({ ok: false, error: "Connect Supabase to use e-sign." }, { status: 400 });
  const { id } = await context.params;
  const bundle = await loadEnvelope(id);
  if (!bundle) return NextResponse.json({ ok: false, error: "Envelope not found." }, { status: 404 });
  const sender = (ESIGN_SENDER_ROLES as readonly string[]).includes(session.role);
  const owner =
    (session.role === "merchant" && session.merchantId && bundle.envelope.merchant_id === session.merchantId) ||
    (session.role === "iso" && session.isoId && bundle.envelope.iso_id === session.isoId);
  if (!sender && !owner) return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  const kindParam = new URL(request.url).searchParams.get("kind");
  const kind = sender && (kindParam === "source" || kindParam === "current") ? kindParam : "signed";
  const bytes = await envelopeDocumentBytes(bundle.envelope, kind);
  if (!bytes) return NextResponse.json({ ok: false, error: "That copy is not available yet." }, { status: 404 });
  await logDownload(id, null, { id: session.userId, role: session.role }, await getRequestAuditMeta(), kind);
  const name = `${bundle.envelope.title.replace(/[^a-zA-Z0-9-_ ]/g, "").trim() || "document"}-${kind}.pdf`;
  return new NextResponse(Buffer.from(bytes), {
    headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="${name}"`, "cache-control": "private, no-store" },
  });
}
