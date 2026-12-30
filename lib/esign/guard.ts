import { NextResponse } from "next/server";
import { getPortalSession, type PortalSession } from "@/lib/auth/session";
import { isDemoMode } from "@/lib/supabase/env";

export const ESIGN_SENDER_ROLES = ["admin", "staff"] as const;

/** Admin and staff can create, send, remind, void and download envelopes. */
export async function requireEsignSender(): Promise<{ session: PortalSession } | { response: NextResponse }> {
  const session = await getPortalSession();
  if (!session || !(ESIGN_SENDER_ROLES as readonly string[]).includes(session.role)) {
    return { response: NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 }) };
  }
  if (isDemoMode()) {
    return { response: NextResponse.json({ ok: false, error: "Connect Supabase to use e-sign." }, { status: 400 }) };
  }
  return { session };
}
