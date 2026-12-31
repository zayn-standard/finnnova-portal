import { NextResponse } from "next/server";
import { getPortalSession } from "@/lib/auth/session";
import { markIsoTourSeen } from "@/lib/data/iso-onboarding";

/** Marks the first-sign-in tour as seen. Skip and Done both land here. */
export async function POST() {
  const session = await getPortalSession();
  if (!session || session.role !== "iso" || !session.isoId) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const ok = await markIsoTourSeen(session.isoId);
  if (!ok) {
    return NextResponse.json({ ok: false, error: "That did not save. Try again." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
