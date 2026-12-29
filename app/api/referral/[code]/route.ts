import { NextResponse } from "next/server";
import { findIsoByReferralCode, isoReferralIsActive } from "@/lib/data/isos";
import { REFERRAL_COOKIE, cookieBase } from "@/lib/session-cookie";

export async function GET(
  _request: Request,
  context: { params: Promise<{ code: string }> },
) {
  const { code } = await context.params;
  const iso = await findIsoByReferralCode(code);
  if (!iso) {
    return NextResponse.json({ ok: false, status: "missing" }, { status: 404 });
  }
  if (!isoReferralIsActive(iso)) {
    return NextResponse.json({ ok: false, status: "inactive" });
  }

  const response = NextResponse.json({
    ok: true,
    status: "active",
    referralCode: iso.referralCode,
  });
  response.cookies.set(REFERRAL_COOKIE, iso.referralCode, {
    ...cookieBase,
    maxAge: 60 * 60 * 24 * 30,
  });
  return response;
}
