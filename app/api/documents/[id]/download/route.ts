import { NextResponse } from "next/server";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { getPortalSession } from "@/lib/auth/session";
import { canAccessDocument } from "@/lib/documents/access";
import { getPhase2Store, recordDocumentAccess } from "@/lib/data/phase2-store";
import { createSignedDocumentUrl } from "@/lib/data/supabase-writes";
import { isDemoMode } from "@/lib/supabase/env";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getPortalSession();
  if (!session) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const { id } = await context.params;
  if (!isDemoMode()) {
    const admin = createAdminClient();
    const { data: document } = await admin
      .from("documents")
      .select("id, merchant_id, iso_id")
      .eq("id", id)
      .maybeSingle();
    if (!document) {
      return NextResponse.json({ ok: false, error: "Document not found" }, { status: 404 });
    }
    let assignedNegotiatorId: string | null = null;
    if (document.merchant_id) {
      const { data: merchant } = await admin
        .from("merchants")
        .select("assigned_negotiator_id")
        .eq("id", document.merchant_id)
        .maybeSingle();
      assignedNegotiatorId = merchant?.assigned_negotiator_id ?? null;
    }
    if (
      !canAccessDocument(session, {
        merchantId: document.merchant_id,
        isoId: document.iso_id,
        assignedNegotiatorId,
      })
    ) {
      return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
    }
    const signed = await createSignedDocumentUrl(id);
    if (!signed) {
      return NextResponse.json({ ok: false, error: "Document not found" }, { status: 404 });
    }
    return NextResponse.redirect(signed.url);
  }
  const store = await getPhase2Store();
  const existing = store.documents.find((item) => item.id === id);
  if (!existing) {
    return NextResponse.json({ ok: false, error: "Document not found" }, { status: 404 });
  }
  const merchant = store.merchants.find((item) => item.id === existing.merchantId);
  if (
    !canAccessDocument(session, {
      merchantId: existing.merchantId,
      isoId: existing.isoId,
      assignedNegotiatorId: merchant?.assignedNegotiatorId ?? null,
    })
  ) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const result = await recordDocumentAccess({
    documentId: id,
    actorRole: session.role,
    action: "download",
  });
  if (!result.ok) {
    return NextResponse.json(result, { status: 404 });
  }
  const document = result.document;

  const pdf = await PDFDocument.create();
  const page = pdf.addPage([612, 792]);
  const font = await pdf.embedFont(StandardFonts.TimesRoman);
  page.drawText("FinNova private document", { x: 48, y: 720, size: 16, font });
  page.drawText(`Type: ${document.documentType}`, { x: 48, y: 690, size: 12, font });
  page.drawText(`File: ${document.fileName}`, { x: 48, y: 670, size: 12, font });
  page.drawText("Demo signed download. Production uses a private-bucket signed URL.", {
    x: 48,
    y: 640,
    size: 11,
    font,
  });
  const bytes = await pdf.save();
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${document.fileName}"`,
    },
  });
}
