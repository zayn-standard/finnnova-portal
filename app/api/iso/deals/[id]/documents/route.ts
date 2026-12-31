import { NextResponse } from "next/server";
import { getPortalSession } from "@/lib/auth/session";
import { isoOwnsMerchant, uploadIsoDealDocument } from "@/lib/data/iso-deals";
import { writeIsoAudit } from "@/lib/data/iso-onboarding";
import { validateDocumentUpload } from "@/lib/documents/access";
import { isIsoDealDocumentType } from "@/lib/iso/deal-documents";
import { getRequestAuditMeta } from "@/lib/request-meta";
import { logError } from "@/lib/logging";

/** A partner attaches a file to one of their own deals. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getPortalSession();
  if (!session || session.role !== "iso" || !session.isoId) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const { id } = await params;
  if (!id) {
    return NextResponse.json({ ok: false, error: "That deal was not found." }, { status: 404 });
  }
  // The admin client bypasses RLS, so the ownership check happens here, explicitly.
  if (!(await isoOwnsMerchant(session.isoId, id))) {
    return NextResponse.json({ ok: false, error: "That deal was not found." }, { status: 404 });
  }

  const form = await request.formData();
  const file = form.get("file");
  const documentType = String(form.get("documentType") || "").trim();
  if (!(file instanceof File)) {
    return NextResponse.json({ ok: false, error: "A file is required." }, { status: 400 });
  }
  if (!isIsoDealDocumentType(documentType)) {
    return NextResponse.json({ ok: false, error: "Choose what the file is." }, { status: 400 });
  }
  const valid = validateDocumentUpload(file);
  if (!valid.ok) {
    return NextResponse.json(valid, { status: 400 });
  }

  try {
    const result = await uploadIsoDealDocument({
      merchantId: id,
      isoId: session.isoId,
      documentType,
      file,
      uploadedBy: session.userId,
      uploadedByName: session.fullName,
    });
    if (!result.ok) {
      return NextResponse.json(result, { status: 400 });
    }
    const meta = await getRequestAuditMeta();
    await writeIsoAudit({
      actorId: session.userId,
      actorRole: "iso",
      action: "iso.document.uploaded",
      recordId: session.isoId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { merchantId: id, documentType },
    });
    return NextResponse.json({ ok: true });
  } catch {
    logError("iso_deal_document_failed");
    return NextResponse.json({ ok: false, error: "The file could not be uploaded." }, { status: 500 });
  }
}
