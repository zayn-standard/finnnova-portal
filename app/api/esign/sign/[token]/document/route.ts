import { NextResponse } from "next/server";
import { looksLikeSigningToken } from "@/lib/esign/tokens";
import { envelopeDocumentBytes, loadByToken, logDownload } from "@/lib/esign/service";
import { getRequestAuditMeta } from "@/lib/request-meta";
import { isDemoMode } from "@/lib/supabase/env";

/** Streams the document behind a signing link: the current copy while signing, the signed copy once complete. */
export async function GET(request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  if (!looksLikeSigningToken(token) || isDemoMode()) return new NextResponse("Not found", { status: 404 });
  const bundle = await loadByToken(token);
  if (!bundle) return new NextResponse("Not found", { status: 404 });
  const wantsDownload = new URL(request.url).searchParams.get("download") === "1";
  const kind = bundle.envelope.status === "completed" ? "signed" : "current";
  const bytes = await envelopeDocumentBytes(bundle.envelope, kind);
  if (!bytes) return new NextResponse("Not found", { status: 404 });
  if (wantsDownload) await logDownload(bundle.envelope.id, bundle.signer.id, { id: null, role: "signer" }, await getRequestAuditMeta(), kind);
  const name = `${bundle.envelope.title.replace(/[^a-zA-Z0-9-_ ]/g, "").trim() || "document"}${kind === "signed" ? "-signed" : ""}.pdf`;
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `${wantsDownload ? "attachment" : "inline"}; filename="${name}"`,
      "cache-control": "private, no-store",
      "x-frame-options": "SAMEORIGIN",
    },
  });
}
