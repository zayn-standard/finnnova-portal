import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isDemoMode } from "@/lib/supabase/env";
import { listedAdminEmails, listedStaffEmails } from "@/lib/auth/account-link";
import { isLoginDoor } from "@/lib/auth/login-doors";
import { magicLinkFailure, magicLinkRedirectTo } from "@/lib/auth/magic-link";
import { sendPortalEmail } from "@/lib/email/send";
import { logError } from "@/lib/logging";

const schema = z.object({
  email: z.string().trim().email(),
  as: z.string().trim().nullish(),
  next: z.string().trim().nullish(),
});

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Enter a valid email." }, { status: 400 });
  }

  if (isDemoMode()) {
    await sendPortalEmail({
      to: parsed.data.email,
      template: "magic_link",
      body: "Local sign-in is on. Use the role buttons on the login page instead of a login link.",
    });
    return NextResponse.json({
      ok: true,
      demo: true,
      message: "The login-link email was logged instead of sent.",
    });
  }

  try {
    const supabase = await createClient();
    const email = parsed.data.email.trim().toLowerCase();
    const door = isLoginDoor(parsed.data.as) ? parsed.data.as : null;
    let shouldCreateUser = listedAdminEmails().includes(email) || listedStaffEmails().includes(email);
    if (!shouldCreateUser) {
      try {
        const admin = createAdminClient();
        const { data: isoRows } = await admin.from("isos").select("email, profile_id");
        const isoMatch = (isoRows ?? []).some(
          (row) => !row.profile_id && String(row.email ?? "").trim().toLowerCase() === email,
        );
        const { data: merchantRows } = await admin
          .from("merchants")
          .select("id")
          .is("profile_id", null)
          .or(`business_email_normalized.eq."${email}",owner_email_normalized.eq."${email}"`)
          .limit(1);
        shouldCreateUser = isoMatch || Boolean(merchantRows?.length);
      } catch {
        shouldCreateUser = false;
      }
    }
    const { error } = await supabase.auth.signInWithOtp({
      email: parsed.data.email,
      options: {
        emailRedirectTo: magicLinkRedirectTo(request, {
          door,
          next: parsed.data.next ?? null,
        }),
        shouldCreateUser,
      },
    });
    if (error) {
      logError("magic_link_failed", { message: error.message, code: error.code ?? "unknown" });
      const failure = magicLinkFailure(error);
      return NextResponse.json({ ok: false, error: failure.error }, { status: failure.status });
    }
    await sendPortalEmail({
      to: parsed.data.email,
      template: "magic_link",
      body: "A login link was requested for the FinNova Relief portal.",
    });
    return NextResponse.json({
      ok: true,
      message: "Check your email for the login link.",
    });
  } catch (error) {
    logError("magic_link_failed", {
      message: error instanceof Error ? error.message : "unknown",
    });
    return NextResponse.json(
      { ok: false, error: "The login link could not be sent. Try again in a minute." },
      { status: 500 },
    );
  }
}
