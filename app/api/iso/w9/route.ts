import { NextResponse } from "next/server";
import { getPortalSession } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadIsoOnboarding, writeIsoAudit } from "@/lib/data/iso-onboarding";
import { encryptPii, last4 } from "@/lib/iso/crypto";
import { buildW9Pdf } from "@/lib/iso/pdfs";
import { getRequestAuditMeta } from "@/lib/request-meta";
import { logError } from "@/lib/logging";

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || session.role !== "iso" || !session.isoId) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const iso = await loadIsoOnboarding(session.isoId);
  if (!iso?.agreementOnFile) {
    return NextResponse.json({ ok: false, error: "Sign the agreement first." }, { status: 400 });
  }

  try {
    const admin = createAdminClient();
    const contentType = request.headers.get("content-type") || "";
    const meta = await getRequestAuditMeta();
    const documentPath = `${iso.id}/w9.pdf`;

    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      const file = form.get("file");
      if (!(file instanceof File) || file.type !== "application/pdf") {
        return NextResponse.json({ ok: false, error: "Upload a signed W-9 PDF." }, { status: 400 });
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      const { error: uploadError } = await admin.storage.from("iso-documents").upload(documentPath, bytes, {
        contentType: "application/pdf",
        upsert: true,
      });
      if (uploadError) {
        throw uploadError;
      }
      const { error: recordError } = await admin.from("iso_w9_records").upsert({
        iso_id: iso.id,
        legal_name: iso.legalName,
        business_name: iso.dbaName,
        entity_type: iso.entityType || "uploaded",
        address_line1: iso.principalAddress || "On file",
        city: "On file",
        state: iso.companyState || "FL",
        zip: "00000",
        tin_kind: "ein",
        tin_encrypted: encryptPii("uploaded"),
        tin_last4: "0000",
        typed_signature: iso.legalName,
        certified: true,
        document_path: documentPath,
        uploaded: true,
      });
      if (recordError) {
        throw recordError;
      }
    } else {
      const body = (await request.json()) as {
        legalName?: string;
        businessName?: string;
        entityType?: string;
        addressLine1?: string;
        city?: string;
        state?: string;
        zip?: string;
        tinKind?: "ssn" | "ein";
        tin?: string;
        certified?: boolean;
        typedSignature?: string;
      };
      const tin = String(body.tin ?? "").replace(/\D/g, "");
      if (!body.legalName || !body.entityType || !body.addressLine1 || !body.city || !body.state || !body.zip || tin.length !== 9 || !body.certified || !body.typedSignature) {
        return NextResponse.json({ ok: false, error: "Complete the W-9, including a 9-digit TIN and certification." }, { status: 400 });
      }
      const pdf = await buildW9Pdf({
        legalName: body.legalName,
        businessName: body.businessName || "",
        entityType: body.entityType,
        address: `${body.addressLine1}, ${body.city}, ${body.state} ${body.zip}`,
        tinKind: body.tinKind === "ssn" ? "ssn" : "ein",
        tinLast4: last4(tin),
        typedSignature: body.typedSignature,
        signedAt: new Date().toISOString(),
      });
      const { error: uploadError } = await admin.storage.from("iso-documents").upload(documentPath, pdf, {
        contentType: "application/pdf",
        upsert: true,
      });
      if (uploadError) {
        throw uploadError;
      }
      const { error: recordError } = await admin.from("iso_w9_records").upsert({
        iso_id: iso.id,
        legal_name: body.legalName,
        business_name: body.businessName || null,
        entity_type: body.entityType,
        address_line1: body.addressLine1,
        city: body.city,
        state: body.state.toUpperCase(),
        zip: body.zip,
        tin_kind: body.tinKind === "ssn" ? "ssn" : "ein",
        tin_encrypted: encryptPii(tin),
        tin_last4: last4(tin),
        typed_signature: body.typedSignature,
        certified: true,
        document_path: documentPath,
        uploaded: false,
      });
      if (recordError) {
        throw recordError;
      }
    }

    const { error: isoError } = await admin.from("isos").update({ w9_on_file: true, w9_document_path: documentPath, onboarding_step: "payout" }).eq("id", iso.id);
    if (isoError) {
      throw isoError;
    }
    await writeIsoAudit({
      actorId: session.userId,
      actorRole: "iso",
      action: "iso.w9.saved",
      recordId: iso.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return NextResponse.json({ ok: true, next: "/iso/onboarding/payout" });
  } catch {
    logError("iso_w9_failed");
    return NextResponse.json({ ok: false, error: "The W-9 could not be saved." }, { status: 500 });
  }
}
