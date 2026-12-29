import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { isAppRole } from "@/lib/auth/roles";
import { DEMO_SESSION_COOKIE } from "@/lib/auth/session";
import { isDemoMode } from "@/lib/supabase/env";
import { cookieBase, DEMO_ADMIN_COOKIE } from "@/lib/session-cookie";

export async function POST(request: Request) {
  if (!isDemoMode()) {
    return NextResponse.json(
      { ok: false, error: "Demo login is available only when Supabase is not configured." },
      { status: 403 },
    );
  }
  const body = (await request.json()) as { role?: string };
  if (!isAppRole(body.role)) {
    return NextResponse.json({ ok: false, error: "Choose a valid role." }, { status: 400 });
  }
  const cookieStore = await cookies();
  cookieStore.set(DEMO_SESSION_COOKIE, body.role, {
    ...cookieBase,
    maxAge: 60 * 60 * 8,
  });
  if (body.role === "admin") {
    cookieStore.set(DEMO_ADMIN_COOKIE, "1", {
      ...cookieBase,
      maxAge: 60 * 60 * 8,
    });
  }
  return NextResponse.json({ ok: true, role: body.role });
}
