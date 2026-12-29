import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { DEMO_SESSION_COOKIE } from "@/lib/auth/session";
import {
  DEMO_ADMIN_COOKIE,
  QUALIFICATION_COOKIE,
  REFERRAL_COOKIE,
} from "@/lib/session-cookie";
import { isDemoMode } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

function clearPortalCookies(cookieStore: Awaited<ReturnType<typeof cookies>>) {
  cookieStore.delete(DEMO_SESSION_COOKIE);
  cookieStore.delete(DEMO_ADMIN_COOKIE);
  cookieStore.delete(QUALIFICATION_COOKIE);
  cookieStore.delete(REFERRAL_COOKIE);
}

export async function POST() {
  const cookieStore = await cookies();
  clearPortalCookies(cookieStore);
  if (isDemoMode()) {
    return NextResponse.json({ ok: true });
  }
  const supabase = await createClient();
  await supabase.auth.signOut();
  return NextResponse.json({ ok: true });
}
