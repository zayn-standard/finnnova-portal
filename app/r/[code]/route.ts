import { NextResponse } from "next/server";
import { findIsoByReferralCode, isoReferralIsActive } from "@/lib/data/isos";
import { REFERRAL_COOKIE, cookieBase } from "@/lib/session-cookie";

/**
 * A partner's referral link. The check happens here on the server and the
 * visitor lands straight on the intake form with the partner's code attached:
 * no script to download, nothing to wait on.
 */
export async function GET(request: Request, context: { params: Promise<{ code: string }> }) {
  const { code } = await context.params;
  const iso = await findIsoByReferralCode(code);
  const active = Boolean(iso && isoReferralIsActive(iso));
  const target = new URL(active ? "/qualify" : "/qualify?ref=inactive", request.url);
  const response = NextResponse.redirect(target, 307);
  if (iso && active) {
    response.cookies.set(REFERRAL_COOKIE, iso.referralCode, { ...cookieBase, maxAge: 60 * 60 * 24 * 30 });
  }
  return response;
}
