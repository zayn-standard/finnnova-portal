import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { isDemoMode } from "@/lib/supabase/env";
import { loadIsoOnboarding, writeIsoAudit } from "@/lib/data/iso-onboarding";
import { isRestrictedIsoState } from "@/lib/iso/onboarding";
import { botCheckFailed } from "@/lib/iso/bot-check";
import { rateLimitExceeded } from "@/lib/iso/rate-limit";
import { createPartnerDealStub } from "@/lib/iso/partner-deals";
import { alertFirstPartnerDeal } from "@/lib/data/partner-mail";
import { sendPortalEmail } from "@/lib/email/send";
import { SITE_URL } from "@/lib/marketing/site";
import { getRequestAuditMeta } from "@/lib/request-meta";
import { DEFAULT_MINIMUM_ENROLLED_DEBT } from "@/config/program";
import { logError, logInfo } from "@/lib/logging";

const schema = z.object({
  businessName: z.string().trim().min(2),
  ownerName: z.string().trim().min(2),
  phone: z.string().trim().min(7),
  email: z.string().trim().email(),
  state: z.string().trim().length(2),
  estimatedDebt: z.number(),
  notes: z.string().optional(),
  contactConsent: z.literal(true),
  honeypot: z.string().optional(),
  startedAt: z.number().optional(),
});

/**
 * The client invite rides on the partner stage-change automation's switch:
 * when staff pause "iso.merchant_stage" (or it has no row yet), no invite goes out.
 */
async function clientInviteEnabled(admin: ReturnType<typeof createAdminClient>): Promise<boolean> {
  if (isDemoMode()) return false;
  try {
    const { data, error } = await admin
      .from("email_automations")
      .select("paused")
      .eq("event_name", "iso.merchant_stage")
      .maybeSingle();
    if (error || !data) return false;
    return data.paused === false;
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || session.role !== "iso" || !session.isoId) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    const consentMissing = parsed.error.issues.some((issue) => issue.path[0] === "contactConsent");
    return NextResponse.json(
      { ok: false, error: consentMissing ? "Confirm the client agreed to be contacted." : "Complete the deal form." },
      { status: 400 },
    );
  }
  if (botCheckFailed(parsed.data)) {
    return NextResponse.json({ ok: false, error: "The deal could not be submitted." }, { status: 400 });
  }
  const meta = await getRequestAuditMeta();
  if (rateLimitExceeded(`iso-deal:${session.isoId}`, 20, 15 * 60_000)) {
    return NextResponse.json({ ok: false, error: "Too many deals from this account. Try again later." }, { status: 429 });
  }
  const iso = await loadIsoOnboarding(session.isoId);
  if (!iso?.agreementOnFile || iso.status !== "active") {
    return NextResponse.json({ ok: false, error: "Sign the agreement before submitting deals." }, { status: 403 });
  }
  if (isRestrictedIsoState(parsed.data.state)) {
    return NextResponse.json(
      { ok: false, error: "FinNova cannot take files from Washington, New Jersey, or Pennsylvania." },
      { status: 400 },
    );
  }
  if (parsed.data.estimatedDebt < DEFAULT_MINIMUM_ENROLLED_DEBT) {
    return NextResponse.json(
      { ok: false, error: "This program is for unsecured business debt of $50,000 or more." },
      { status: 400 },
    );
  }
  if (isDemoMode()) {
    return NextResponse.json({ ok: false, error: "Deal submission needs the live database." }, { status: 400 });
  }

  try {
    const admin = createAdminClient();
    const email = parsed.data.email.trim().toLowerCase();
    const result = await createPartnerDealStub(admin, {
      isoId: iso.id,
      referralCode: iso.referralCode,
      businessName: parsed.data.businessName,
      ownerName: parsed.data.ownerName,
      phone: parsed.data.phone,
      email,
      state: parsed.data.state,
      estimatedDebt: parsed.data.estimatedDebt,
      notes: parsed.data.notes,
      contactConsentAt: new Date().toISOString(),
    });
    if (result.repeat) {
      // A repeated press of "Submit the deal": the first one already went through.
      return NextResponse.json({ ok: true, merchantId: result.merchantId, flagged: false, duplicate: true });
    }
    await alertFirstPartnerDeal({
      isoId: iso.id,
      partnerName: iso.legalName,
      businessName: parsed.data.businessName.trim(),
      wasFirst: !iso.firstDealAt,
    });

    if (await clientInviteEnabled(admin)) {
      // The link carries the partner's code so the client's file keeps the partner's credit.
      await sendPortalEmail({
        to: email,
        template: "onboarding_invite",
        body: `A FinNova partner referred ${parsed.data.businessName}. Start your file here: ${SITE_URL}/r/${iso.referralCode}`,
      });
    } else {
      logInfo("iso_deal_invite_skipped_paused", { merchantId: result.merchantId });
    }

    await writeIsoAudit({
      actorId: session.userId,
      actorRole: "iso",
      action: "iso.deal.submitted",
      recordId: iso.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { merchantId: result.merchantId, flagged: result.flagged },
    });
    return NextResponse.json({ ok: true, merchantId: result.merchantId, flagged: result.flagged });
  } catch {
    logError("iso_deal_failed");
    return NextResponse.json({ ok: false, error: "The deal could not be submitted." }, { status: 500 });
  }
}
