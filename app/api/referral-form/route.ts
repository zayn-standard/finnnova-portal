import { NextResponse } from "next/server";
import { z } from "zod";
import { DEFAULT_MINIMUM_ENROLLED_DEBT } from "@/config/program";
import { findIsoByReferralCode, isoReferralIsActive } from "@/lib/data/isos";
import { writeIsoAudit } from "@/lib/data/iso-onboarding";
import { botCheckFailed } from "@/lib/iso/bot-check";
import { isRestrictedIsoState } from "@/lib/iso/onboarding";
import { createPartnerDealStub } from "@/lib/iso/partner-deals";
import { rateLimitExceeded } from "@/lib/iso/rate-limit";
import { logError } from "@/lib/logging";
import { getRequestAuditMeta } from "@/lib/request-meta";
import { createAdminClient } from "@/lib/supabase/admin";
import { isDemoMode } from "@/lib/supabase/env";

const schema = z.object({
  code: z.string().trim().min(3).max(32),
  businessName: z.string().trim().min(2).max(200),
  yourName: z.string().trim().min(2).max(200),
  phone: z.string().trim().min(7).max(30),
  email: z.string().trim().email().max(200),
  state: z.string().trim().length(2),
  estimatedDebt: z.coerce.number().finite(),
  consent: z.literal(true),
  honeypot: z.string().optional(),
  startedAt: z.number().optional(),
});

/**
 * The public endpoint behind a partner's embedded referral form. The partner's
 * code is in the body, so the resulting file carries their credit.
 */
export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    const consentMissing = parsed.error.issues.some((issue) => issue.path[0] === "consent");
    return NextResponse.json(
      { ok: false, error: consentMissing ? "Confirm you agree to be contacted." : "Complete the form." },
      { status: 400 },
    );
  }
  if (botCheckFailed(parsed.data)) {
    return NextResponse.json({ ok: false, error: "The form could not be sent." }, { status: 400 });
  }
  const meta = await getRequestAuditMeta();
  if (rateLimitExceeded(`referral-form:${meta.ipAddress ?? "unknown"}`, 10, 15 * 60_000)) {
    return NextResponse.json({ ok: false, error: "Too many submissions from this network. Try again later." }, { status: 429 });
  }

  const iso = await findIsoByReferralCode(parsed.data.code);
  if (!iso || !isoReferralIsActive(iso)) {
    return NextResponse.json({ ok: false, error: "This partner link is not active." }, { status: 400 });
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
    return NextResponse.json({ ok: false, error: "This form needs the live database." }, { status: 400 });
  }

  try {
    const admin = createAdminClient();
    const result = await createPartnerDealStub(admin, {
      isoId: iso.id,
      referralCode: iso.referralCode,
      businessName: parsed.data.businessName,
      ownerName: parsed.data.yourName,
      phone: parsed.data.phone,
      email: parsed.data.email,
      state: parsed.data.state,
      estimatedDebt: parsed.data.estimatedDebt,
      notes: null,
      contactConsentAt: new Date().toISOString(),
    });
    if (!result.repeat) {
      await writeIsoAudit({
        actorId: null,
        actorRole: null,
        action: "iso.deal.embed_submitted",
        recordId: iso.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: { merchantId: result.merchantId, flagged: result.flagged },
      });
    }
    return NextResponse.json({ ok: true });
  } catch {
    logError("referral_form_failed");
    return NextResponse.json({ ok: false, error: "The form could not be sent." }, { status: 500 });
  }
}
