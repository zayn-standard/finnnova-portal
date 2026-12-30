import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isAppRole } from "@/lib/auth/roles";
import { authExchangeFailureRedirect, readAuthCallbackParams } from "@/lib/auth/callback";
import { destinationAfterAuth } from "@/lib/auth/iso-destination";
import { syncPortalAccount } from "@/lib/auth/account-link";
import { authCallbackOrigin } from "@/lib/auth/magic-link";
import { isSupabaseConfigured } from "@/lib/supabase/env";

function loginRedirect(request: Request, reason?: string) {
  const login = new URL("/login", authCallbackOrigin(request));
  if (reason) login.searchParams.set("error", reason);
  return NextResponse.redirect(login);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const params = readAuthCallbackParams(url.searchParams);
  if (!params.code && !params.tokenHash) {
    // Implicit-flow links put tokens in the URL hash, which this route cannot read.
    return NextResponse.redirect(new URL("/login", authCallbackOrigin(request)));
  }
  if (!isSupabaseConfigured()) {
    return loginRedirect(request, "expired");
  }

  const supabase = await createClient();
  if (params.tokenHash) {
    const { error: verifyError } = await supabase.auth.verifyOtp({
      token_hash: params.tokenHash,
      type: params.type,
    });
    if (verifyError) {
      return loginRedirect(request, "expired");
    }
  } else if (params.code) {
    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(params.code);
    if (exchangeError) {
      const redirect = authExchangeFailureRedirect(exchangeError, params);
      const login = new URL(redirect.path, authCallbackOrigin(request));
      for (const [key, value] of Object.entries(redirect.params)) login.searchParams.set(key, value);
      return NextResponse.redirect(login);
    }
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
  const destination = await destinationAfterAuth({
    role: profile.role,
    userId: user.id,
    door: params.door,
    next: params.next,
    type: params.type,
  });
  return NextResponse.redirect(new URL(destination, origin));
}
