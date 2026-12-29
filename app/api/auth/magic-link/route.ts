import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { isDemoMode } from "@/lib/supabase/env";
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
    const { error } = await supabase.auth.signInWithOtp({
      email: parsed.data.email,
      options: { emailRedirectTo: `${origin}/auth/callback` },
    });
    if (error) {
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
