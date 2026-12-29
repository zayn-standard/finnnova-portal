import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { homeForRole, isAppRole } from "@/lib/auth/roles";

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
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  const role = isAppRole(profile?.role) ? profile.role : "merchant";
  return NextResponse.redirect(new URL(homeForRole(role), url.origin));
}
