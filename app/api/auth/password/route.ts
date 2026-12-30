import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { isDemoMode } from "@/lib/supabase/env";
import { isAppRole, requiresStaffMfa } from "@/lib/auth/roles";
import { isSafeRelativePath } from "@/lib/auth/callback";
import { destinationAfterAuth } from "@/lib/auth/iso-destination";
import { isLoginDoor } from "@/lib/auth/login-doors";
import { syncPortalAccount } from "@/lib/auth/account-link";
import { sendEmailConfirmationLink } from "@/lib/auth/email-confirmation";
import { logError } from "@/lib/logging";

const schema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
  as: z.string().trim().nullish(),
  next: z.string().trim().nullish(),
});

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Enter the email and password for your portal account." },
      { status: 400 },
    );
  }
  if (isDemoMode()) {
    return NextResponse.json(
      { ok: false, error: "Password sign-in needs Supabase. Use a demo role button on this page." },
      { status: 400 },
    );
  }

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: parsed.data.email,
      password: parsed.data.password,
    });
    if (error) {
      if (error.code === "email_not_confirmed") {
        // Supabase checks the password before the confirmation flag, so the
        // person typed the right password. Send a fresh link rather than
        // telling them the password was wrong.
        const door = isLoginDoor(parsed.data.as) ? parsed.data.as : null;
        const sent = await sendEmailConfirmationLink({
          request,
          email: parsed.data.email.toLowerCase(),
          next: isSafeRelativePath(parsed.data.next) ? parsed.data.next : null,
          door,
        });
        return NextResponse.json(
          {
            ok: false,
            error:
              sent === "sent"
                ? "This email is not confirmed yet. We just sent a fresh confirmation link. Open it on any device and you will be signed in."
                : "This email is not confirmed yet and a new link could not be sent. Try again in a minute.",
          },
          { status: 403 },
        );
      }
      return NextResponse.json(
        {
          ok: false,
          error:
            "That email or password did not match. Try again, or use Forgot password to set a new one.",
        },
        { status: 401 },
      );
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { ok: false, error: "Sign-in did not finish. Try again." },
        { status: 401 },
      );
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
      return NextResponse.json(
        {
          ok: false,
          error: "This account does not have a portal role yet. Ask an admin to add your email.",
        },
        { status: 403 },
      );
    }

    const door = isLoginDoor(parsed.data.as) ? parsed.data.as : null;
    const next = isSafeRelativePath(parsed.data.next) ? parsed.data.next : null;
    const destination = await destinationAfterAuth({
      role: profile.role,
      userId: user.id,
      door,
      next,
    });
    if (requiresStaffMfa(profile.role)) {
      const { data: assurance } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (assurance?.currentLevel !== "aal2") {
        return NextResponse.json({
          ok: true,
          redirect: `/mfa?next=${encodeURIComponent(destination)}`,
        });
      }
    }
    return NextResponse.json({ ok: true, redirect: destination });
  } catch (error) {
    logError("password_login_failed", {
      message: error instanceof Error ? error.message : "unknown",
    });
    return NextResponse.json(
      { ok: false, error: "Sign-in could not finish. Try again in a minute." },
      { status: 500 },
    );
  }
}
