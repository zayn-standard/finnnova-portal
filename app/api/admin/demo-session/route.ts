import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { isDemoMode } from "@/lib/supabase/env";
import { DEMO_ADMIN_COOKIE, cookieBase } from "@/lib/session-cookie";

export async function POST() {
  if (!isDemoMode()) {
    return NextResponse.json(
      { ok: false, error: "Demo admin is available only when Supabase is not configured." },
      { status: 403 },
    );
  }

  const cookieStore = await cookies();
  cookieStore.set(DEMO_ADMIN_COOKIE, "1", {
    ...cookieBase,
    maxAge: 60 * 60 * 8,
  });
  return NextResponse.json({ ok: true });
}
