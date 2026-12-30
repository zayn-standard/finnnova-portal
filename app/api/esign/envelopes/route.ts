import { NextResponse } from "next/server";
import { requireEsignSender } from "@/lib/esign/guard";
import { createEnvelope, listEnvelopes } from "@/lib/esign/service";
import { createEnvelopeSchema } from "@/lib/esign/validate";
import { getRequestAuditMeta } from "@/lib/request-meta";
import { logError } from "@/lib/logging";

const MAX_PDF_BYTES = 25 * 1024 * 1024;

export async function GET() {
  const guard = await requireEsignSender();
  if ("response" in guard) return guard.response;
  return NextResponse.json({ ok: true, envelopes: await listEnvelopes() });
}

export async function POST(request: Request) {
  const guard = await requireEsignSender();
  if ("response" in guard) return guard.response;
  const form = await request.formData();
  const file = form.get("document");
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ ok: false, error: "Upload the PDF to be signed." }, { status: 400 });
  }
  if (file.size > MAX_PDF_BYTES) {
    return NextResponse.json({ ok: false, error: "PDFs must be 25 MB or smaller." }, { status: 400 });
  }
  let payload: unknown;
  try {
    payload = JSON.parse(String(form.get("payload") || "{}"));
  } catch {
    return NextResponse.json({ ok: false, error: "The envelope details could not be read." }, { status: 400 });
  }
  const parsed = createEnvelopeSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message ?? "Check the envelope details." }, { status: 400 });
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!(bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46)) {
    return NextResponse.json({ ok: false, error: "That file is not a PDF." }, { status: 400 });
  }
  for (const f of parsed.data.fields) {
    const signer = parsed.data.signers[f.signerIndex - 1];
    if (!signer) return NextResponse.json({ ok: false, error: "A field points at a signer that does not exist." }, { status: 400 });
    if (signer.role === "cc") return NextResponse.json({ ok: false, error: "Copied recipients cannot have fields." }, { status: 400 });
  }
  const meta = await getRequestAuditMeta();
  try {
    const { id } = await createEnvelope({
      ...parsed.data,
      pdf: bytes,
      actor: { id: guard.session.userId, role: guard.session.role },
      meta,
    });
    return NextResponse.json({ ok: true, id, next: `/admin/esign/${id}` });
  } catch (error) {
    logError("esign_create_failed", { message: error instanceof Error ? error.message : "unknown" });
    return NextResponse.json({ ok: false, error: "The envelope could not be created." }, { status: 500 });
  }
}
