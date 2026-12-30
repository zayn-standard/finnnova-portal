import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { homeForRole, isAppRole } from "@/lib/auth/roles";
import { syncPortalAccount } from "@/lib/auth/account-link";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  if (!code) {
    return NextResponse.redirect(new URL("/login", url.origin));
  }

  const supabase = await createClient();
  await supabase.auth.exchangeCodeForSession(code);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.redirect(new URL("/login", url.origin));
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
    return NextResponse.redirect(new URL("/login", url.origin));
  }
  return NextResponse.redirect(new URL(homeForRole(profile.role), url.origin));
}
