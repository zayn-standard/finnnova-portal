import { NextResponse } from "next/server";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { getPortalSession } from "@/lib/auth/session";
import { getPhase2Store, recordDocumentAccess } from "@/lib/data/phase2-store";
import { createSignedDocumentUrl } from "@/lib/data/supabase-writes";
import { isDemoMode } from "@/lib/supabase/env";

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
  const allowed =
    session.role === "admin" ||
    session.role === "staff" ||
    (session.role === "merchant" && existing.merchantId === session.merchantId) ||
    (session.role === "iso" && existing.isoId === session.isoId);
  if (!allowed) {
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
