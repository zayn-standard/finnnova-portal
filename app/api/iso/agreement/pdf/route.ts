import { NextResponse } from "next/server";
import { getPortalSession } from "@/lib/auth/session";
import { loadIsoOnboarding } from "@/lib/data/iso-onboarding";
import { mailingAddressFromEnv, renderIsoAgreement } from "@/lib/iso/agreement";
import { buildSignedAgreementPdf } from "@/lib/iso/pdfs";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  const session = await getPortalSession();
  if (!session || session.role !== "iso" || !session.isoId) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const iso = await loadIsoOnboarding(session.isoId);
  if (!iso) {
    return NextResponse.json({ ok: false, error: "Partner file not found." }, { status: 404 });
  }
  const admin = createAdminClient();
  const { data: version } = await admin
    .from("iso_agreement_versions")
    .select("body, version")
    .eq("active", true)
    .limit(1)
    .maybeSingle();
  const rendered = renderIsoAgreement(
    {
      effectiveDate: new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }),
      mailingAddress: mailingAddressFromEnv(),
      isoLegalName: iso.companyLegalName || iso.legalName,
      isoEntityType: iso.entityType || "business",
      isoAddress: iso.principalAddress || "",
      isoSignerName: iso.legalName,
      isoTitle: iso.signerTitle || "Authorized signer",
      isoCompany: iso.dbaName || iso.companyLegalName || iso.legalName,
      isoEmail: iso.email,
      isoPhone: iso.phone || "",
      isoState: iso.companyState || "",
      isoTier: iso.commissionRate >= 0.2 ? "Founding" : "Standard",
      isoRate: iso.commissionRate >= 0.2 ? "20%" : "15%",
      w9Status: iso.w9OnFile ? "Yes" : "Not yet received",
    },
    version?.body,
  );
  const pdf = await buildSignedAgreementPdf({
    rendered,
    typedName: "Unsigned preview",
    signedAt: "Not signed",
    sha256: "preview",
    ipAddress: null,
    userAgent: null,
    version: version?.version ?? "1.0",
  });
  return new NextResponse(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": "attachment; filename=iso-agreement.pdf",
    },
  });
}
