import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isDemoMode } from "@/lib/supabase/env";
import { listedAdminEmails } from "@/lib/auth/account-link";
import { sendPortalEmail } from "@/lib/email/send";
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
    await sendPortalEmail({
      to: parsed.data.email,
      template: "magic_link",
      body: "Demo mode is on. Use the role buttons on the login page instead of a magic link.",
    });
    return NextResponse.json({
      ok: true,
      demo: true,
      message: "Demo mode logged the magic-link email instead of sending it.",
    });
  }

  try {
    const supabase = await createClient();
    const origin = new URL(request.url).origin;
    const email = parsed.data.email.trim().toLowerCase();
    let shouldCreateUser = listedAdminEmails().includes(email);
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
        emailRedirectTo: `${origin}/auth/callback`,
        shouldCreateUser,
      },
    });
    if (error) {
      logError("magic_link_failed", { message: error.message });
      throw error;
    }
    await sendPortalEmail({
      to: parsed.data.email,
      template: "magic_link",
      body: "A login link was requested for the FinNova portal.",
    });
    return NextResponse.json({ ok: true });
  } catch {
    logError("magic_link_failed");
    return NextResponse.json(
      { ok: false, error: "The login link could not be sent." },
      { status: 500 },
    );
  }
}
