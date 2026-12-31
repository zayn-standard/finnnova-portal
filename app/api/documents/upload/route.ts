import { NextResponse } from "next/server";
import { getPortalSession } from "@/lib/auth/session";
import { safeFileName, validateDocumentUpload } from "@/lib/documents/access";
import { isDemoMode } from "@/lib/supabase/env";
import { uploadPrivateDocument } from "@/lib/data/supabase-writes";
import { writeDemoDocument } from "@/lib/data/portal-writes";
import { isoOwnsMerchant, uploadIsoDealDocument } from "@/lib/data/iso-deals";
import { isIsoDealDocumentType } from "@/lib/iso/deal-documents";

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || !["admin", "staff", "merchant", "iso"].includes(session.role)) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const form = await request.formData();
  const file = form.get("file");
  const documentType = String(form.get("documentType") || "client_document");
  if (!(file instanceof File)) {
    return NextResponse.json({ ok: false, error: "A file is required." }, { status: 400 });
  }
  const valid = validateDocumentUpload(file);
  if (!valid.ok) {
    return NextResponse.json(valid, { status: 400 });
  }

  const requestedMerchantId = String(form.get("merchantId") || "").trim() || null;
  const requestedIsoId = String(form.get("isoId") || "").trim() || null;
  let merchantId: string | null = null;
  let isoId: string | null = null;
  if (session.role === "iso") {
    isoId = session.isoId;
    if (requestedMerchantId) {
      // A partner may attach a file to a deal only when that deal is theirs.
      // Same ownership check and same writer as /api/iso/deals/[id]/documents.
      if (!isoId || !(await isoOwnsMerchant(isoId, requestedMerchantId))) {
        return NextResponse.json({ ok: false, error: "That deal was not found." }, { status: 404 });
      }
      if (!isIsoDealDocumentType(documentType)) {
        return NextResponse.json({ ok: false, error: "Choose what the file is." }, { status: 400 });
      }
      const result = await uploadIsoDealDocument({
        merchantId: requestedMerchantId,
        isoId,
        documentType,
        file,
        uploadedBy: session.userId,
        uploadedByName: session.fullName,
      });
      return NextResponse.json(result, { status: result.ok ? 200 : 400 });
    }
  } else if (session.role === "merchant") {
    merchantId = session.merchantId;
  } else {
    merchantId = requestedMerchantId;
    isoId = requestedIsoId;
  }
  if (!merchantId && !isoId) {
    return NextResponse.json(
      { ok: false, error: "A merchant or ISO file is required." },
      { status: 400 },
    );
  }

  const fileName = safeFileName(file.name);

  if (isDemoMode()) {
    await writeDemoDocument({
      merchantId,
      isoId,
      documentType,
      fileName,
      uploadedBy: session.fullName,
    });
    return NextResponse.json({ ok: true, demo: true });
  }

  const result = await uploadPrivateDocument({
    merchantId,
    isoId,
    documentType,
    file,
    uploadedBy: session.userId,
  });
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
