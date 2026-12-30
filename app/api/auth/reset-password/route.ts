import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { isDemoMode } from "@/lib/supabase/env";
import { magicLinkFailure, magicLinkRedirectTo } from "@/lib/auth/magic-link";
import { logError } from "@/lib/logging";

const schema = z.object({
  email: z.string().trim().email(),
});

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Enter a valid email." }, { status: 400 });
  }
  if (isDemoMode()) {
    return NextResponse.json({
      ok: true,
      message: "Demo mode is on. Use the role buttons on the login page instead of a password reset.",
    });
  }

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
      redirectTo: magicLinkRedirectTo(request, { next: "/reset-password" }),
    });
    if (error) {
      logError("password_reset_failed", { message: error.message, code: error.code ?? "unknown" });
      const failure = magicLinkFailure(error);
      return NextResponse.json(
        {
          ok: false,
          error:
            failure.status === 429
              ? failure.error.replace("login link", "password reset email")
              : "The password reset email could not be sent. Wait a minute, then try again.",
        },
        { status: failure.status },
      );
    }
    return NextResponse.json({
      ok: true,
      message:
        "If that email has a portal account, a reset link is on the way. Open it, then choose a new password.",
    });
  } catch (error) {
    logError("password_reset_failed", {
      message: error instanceof Error ? error.message : "unknown",
    });
    return NextResponse.json(
      { ok: false, error: "The password reset email could not be sent. Wait a minute, then try again." },
      { status: 500 },
    );
  }
}
