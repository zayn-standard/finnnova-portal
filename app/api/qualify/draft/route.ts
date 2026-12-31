import { NextResponse } from "next/server";
import { z } from "zod";
import { findIsoByReferralCode, isoReferralIsActive } from "@/lib/data/isos";
import { saveQualificationDraft } from "@/lib/data/qualification";
import { botCheckFailed } from "@/lib/iso/bot-check";
import { rateLimitExceeded } from "@/lib/iso/rate-limit";
import { SITE_URL } from "@/lib/marketing/site";
import { getRequestAuditMeta } from "@/lib/request-meta";
import { REFERRAL_COOKIE, cookieBase } from "@/lib/session-cookie";
import { isDemoMode } from "@/lib/supabase/env";
import { logError } from "@/lib/logging";

const MAX_PAYLOAD_CHARS = 60_000;

const schema = z.object({
  values: z.record(z.string(), z.unknown()),
  referralCode: z.string().trim().max(32).optional().or(z.literal("")),
  resumeCode: z.string().trim().max(16).optional().or(z.literal("")),
  honeypot: z.string().optional(),
  startedAt: z.number().optional(),
});

const emailShape = z.string().trim().email();

function optionalEmail(value: unknown): { ok: true; value: string | null } | { ok: false } {
  if (typeof value !== "string" || !value.trim()) return { ok: true, value: null };
  const parsed = emailShape.safeParse(value);
  return parsed.success ? { ok: true, value: parsed.data.toLowerCase() } : { ok: false };
}

/**
 * Saves whatever the client has filled in so far and hands back a link that
 * opens the same form on any device. Public, so it is rate limited and bot
 * checked; the payload is encrypted before it is stored.
 */
export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "The form could not be saved." }, { status: 400 });
  }
  if (botCheckFailed(parsed.data)) {
    return NextResponse.json({ ok: false, error: "The form could not be saved." }, { status: 400 });
  }
  const meta = await getRequestAuditMeta();
  if (rateLimitExceeded(`qualify-draft:${meta.ipAddress ?? "unknown"}`, 10, 15 * 60_000)) {
    return NextResponse.json({ ok: false, error: "Too many saves from this network. Try again later." }, { status: 429 });
  }
  if (isDemoMode()) {
    return NextResponse.json({ ok: false, error: "Saving needs the live database." }, { status: 400 });
  }

  const ownerEmail = optionalEmail(parsed.data.values.ownerEmail);
  const businessEmail = optionalEmail(parsed.data.values.businessEmail);
  if (!ownerEmail.ok || !businessEmail.ok) {
    return NextResponse.json({ ok: false, error: "Enter a valid email address or leave it blank." }, { status: 400 });
  }
  if (JSON.stringify(parsed.data.values).length > MAX_PAYLOAD_CHARS) {
    return NextResponse.json({ ok: false, error: "The form could not be saved." }, { status: 400 });
  }

  let referralCode: string | null = null;
  let isoId: string | null = null;
  const requestedCode = parsed.data.referralCode?.trim();
  if (requestedCode) {
    const iso = await findIsoByReferralCode(requestedCode);
    if (iso) {
      referralCode = iso.referralCode;
      if (isoReferralIsActive(iso)) isoId = iso.id;
    }
  }

  try {
    const { resumeCode } = await saveQualificationDraft({
      values: parsed.data.values,
      emailNormalized: ownerEmail.value ?? businessEmail.value,
      referralCode,
      isoId,
      existingResumeCode: parsed.data.resumeCode || null,
    });
    // No email goes out: sending is off. When it is on, a "merchant.*"
    // automation event carrying this link belongs here.
    const response = NextResponse.json({
      ok: true,
      resumeCode,
      resumeUrl: `${SITE_URL}/qualify?resume=${resumeCode}`,
    });
    if (isoId && referralCode) {
      response.cookies.set(REFERRAL_COOKIE, referralCode, { ...cookieBase, maxAge: 60 * 60 * 24 * 30 });
    }
    return response;
  } catch {
    logError("qualification_draft_save_failed");
    return NextResponse.json({ ok: false, error: "The form could not be saved." }, { status: 500 });
  }
}
