import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadIsoOnboarding, writeIsoAudit } from "@/lib/data/iso-onboarding";
import {
  agreementFingerprint,
  mailingAddressFromEnv,
  renderIsoAgreement,
} from "@/lib/iso/agreement";
import { ISO_AGREEMENT_VERSION } from "@/lib/iso/agreement-master";
import { buildSignedAgreementPdf } from "@/lib/iso/pdfs";
import { sendPortalEmail } from "@/lib/email/send";
import { startPartnerWelcome } from "@/lib/data/partner-mail";
import { sendIsoMessage } from "@/lib/data/iso-messages";
import { foundingWelcomeLines, isFoundingRate } from "@/lib/partners/welcome";
import { addTeamAlert } from "@/lib/data/team-alerts";
import { getRequestAuditMeta } from "@/lib/request-meta";
import { logError } from "@/lib/logging";

const schema = z.object({
  typedName: z.string().trim().min(2),
  consent: z.literal(true),
});

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || session.role !== "iso" || !session.isoId) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Consent to electronic records and type your full legal name." }, { status: 400 });
  }
  const iso = await loadIsoOnboarding(session.isoId);
  if (!iso) {
    return NextResponse.json({ ok: false, error: "Partner file not found." }, { status: 404 });
  }

  try {
    const admin = createAdminClient();
    const { data: version } = await admin
      .from("iso_agreement_versions")
      .select("id, version, body")
      .eq("active", true)
      .order("effective_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const founding = iso.tierCode === "founding" || iso.commissionRate >= 0.2;
    const rendered = renderIsoAgreement(
      {
        effectiveDate: new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }),
        mailingAddress: mailingAddressFromEnv(),
        isoLegalName: iso.companyLegalName || iso.legalName,
        isoEntityType: iso.entityType || "business",
        isoAddress: iso.principalAddress || iso.companyState || "",
        isoSignerName: parsed.data.typedName,
        isoTitle: iso.signerTitle || "Authorized signer",
        isoCompany: iso.dbaName || iso.companyLegalName || iso.legalName,
        isoEmail: iso.email,
        isoPhone: iso.phone || "",
        isoState: iso.companyState || "",
        isoTier: founding ? "Founding" : "Standard",
        isoRate: founding ? "20%" : "15%",
        w9Status: iso.w9OnFile ? "Yes" : "Not yet received",
      },
      version?.body,
    );
    const sha = agreementFingerprint(rendered);
    const signedAt = new Date().toISOString();
    const meta = await getRequestAuditMeta();
    const pdf = await buildSignedAgreementPdf({
      rendered,
      typedName: parsed.data.typedName,
      signedAt,
      sha256: sha,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      version: version?.version ?? ISO_AGREEMENT_VERSION,
    });
    const path = `${iso.id}/agreement-signed.pdf`;
    await admin.storage.from("iso-documents").upload(path, pdf, {
      contentType: "application/pdf",
      upsert: true,
    });
    if (version?.id) {
      await admin.from("iso_agreement_signatures").insert({
        iso_id: iso.id,
        agreement_version_id: version.id,
        rendered_sha256: sha,
        typed_name: parsed.data.typedName,
        signed_at: signedAt,
        ip_address: meta.ipAddress,
        user_agent: meta.userAgent,
        consent_electronic: true,
        document_path: path,
      });
    }
    await admin
      .from("isos")
      .update({
        agreement_on_file: true,
        agreement_document_path: path,
        status: "active",
        onboarding_step: "done",
        onboarding_completed_at: new Date().toISOString(),
      })
      .eq("id", iso.id);
    await writeIsoAudit({
      actorId: session.userId,
      actorRole: "iso",
      action: "iso.agreement.signed",
      recordId: iso.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { sha256: sha, version: version?.version ?? ISO_AGREEMENT_VERSION },
    });
    await sendPortalEmail({
      to: iso.email,
      template: "iso_agreement_copy",
      body: `Your signed FinNova ISO Referral Partner Agreement is on file. You can submit deals now. Referral code: ${iso.referralCode}.`,
    });
    await sendPortalEmail({
      to: "zayn@finnnovarelief.com",
      template: "iso_agreement_signed",
      body: `${iso.legalName} signed the ISO agreement. Email: ${iso.email}. Code: ${iso.referralCode}.`,
    });
    await addTeamAlert({
      kind: "partner_signed",
      title: `New partner: ${iso.legalName}`,
      body: "Signed the agreement. The welcome call is the first touch.",
      href: `/staff/partners/${iso.id}`,
      isoId: iso.id,
    });
    // The welcome note in the partner's own Messages, then the welcome drip.
    // Each email checks its own switch and every send gate when its time comes.
    if (isFoundingRate(iso.commissionRate)) {
      await sendIsoMessage({
        isoId: iso.id,
        merchantId: null,
        senderRole: "staff",
        senderProfileId: null,
        body: foundingWelcomeLines(iso.legalName, iso.commissionRate).join("\n\n"),
      });
    }
    await startPartnerWelcome(iso.id);
    return NextResponse.json({ ok: true, next: "/iso/onboarding/done" });
  } catch {
    logError("iso_agreement_sign_failed");
    return NextResponse.json({ ok: false, error: "The agreement could not be signed." }, { status: 500 });
  }
}
