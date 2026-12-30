import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { canAccessPath, isAppRole } from "@/lib/auth/roles";
import { destinationAfterLogin } from "@/lib/auth/login-doors";
import { syncPortalAccount } from "@/lib/auth/account-link";
import { authCallbackOrigin } from "@/lib/auth/magic-link";

function loginRedirect(request: Request, reason?: string) {
  const login = new URL("/login", authCallbackOrigin(request));
  if (reason) login.searchParams.set("error", reason);
  return NextResponse.redirect(login);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const door = url.searchParams.get("as");
  const next = url.searchParams.get("next");
  if (!code) {
    return loginRedirect(request, "missing");
  }

  const supabase = await createClient();
  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) {
    return loginRedirect(request, "expired");
  }
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return loginRedirect(request, "expired");
  }
  try {
    await syncPortalAccount(user);
  } catch {
    // Continue with the existing profile if linking cannot run.
  }
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  if (!isAppRole(profile?.role)) {
    return loginRedirect(request, "role");
  }

  const origin = authCallbackOrigin(request);
  if (next?.startsWith("/") && !next.startsWith("//") && canAccessPath(profile.role, next)) {
    return NextResponse.redirect(new URL(next, origin));
  }
  return NextResponse.redirect(new URL(destinationAfterLogin(profile.role, door), origin));
}
