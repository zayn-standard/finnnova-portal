import { NextResponse } from "next/server";
import { getPortalSession } from "@/lib/auth/session";
import { callingConfig, mintCallToken } from "@/lib/calls/telnyx";

const DESK_ROLES = new Set(["admin", "staff", "team_lead"]);

/** A short-lived browser calling token for the signed-in rep. Off until Telnyx env vars are set. */
export async function POST() {
  const session = await getPortalSession();
  if (!session || !DESK_ROLES.has(session.role)) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const config = callingConfig();
  if (!config) {
    return NextResponse.json({ ok: false, error: "Browser calling is not set up yet." }, { status: 503 });
  }
  const minted = await mintCallToken(config, session.userId);
  if ("error" in minted) {
    return NextResponse.json({ ok: false, error: minted.error }, { status: 502 });
  }
  return NextResponse.json({ ok: true, token: minted.token, fromNumber: config.fromNumber });
}
