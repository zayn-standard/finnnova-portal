import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { isDemoMode } from "@/lib/supabase/env";
import { passwordIsAcceptable, passwordIssues } from "@/lib/auth/password";
import { sendEmailConfirmationLink } from "@/lib/auth/email-confirmation";
import { botCheckFailed } from "@/lib/iso/bot-check";
import { rateLimitExceeded } from "@/lib/iso/rate-limit";
import { uniqueReferralCode, writeIsoAudit } from "@/lib/data/iso-onboarding";
import { getRequestAuditMeta } from "@/lib/request-meta";
import { logError } from "@/lib/logging";

const schema = z.object({
  fullName: z.string().trim().min(2),
  email: z.string().trim().email(),
  phone: z.string().trim().min(7),
  password: z.string().min(1),
  honeypot: z.string().optional(),
  startedAt: z.number().optional(),
});

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Enter your name, email, phone, and password." }, { status: 400 });
  }
  if (!passwordIsAcceptable(parsed.data.password)) {
    return NextResponse.json({ ok: false, error: passwordIssues(parsed.data.password).join(" ") }, { status: 400 });
  }
  if (botCheckFailed(parsed.data)) {
    return NextResponse.json({ ok: false, error: "The application could not be submitted." }, { status: 400 });
  }
  const meta = await getRequestAuditMeta();
  if (rateLimitExceeded(`iso-apply:${meta.ipAddress ?? "unknown"}`, 8, 15 * 60_000)) {
    return NextResponse.json({ ok: false, error: "Too many applications from this network. Try again later." }, { status: 429 });
  }
  if (isDemoMode()) {
    return NextResponse.json({ ok: false, error: "Partner signup needs the live database." }, { status: 400 });
  }

  const email = parsed.data.email.trim().toLowerCase();
  try {
    const admin = createAdminClient();
    const { data: existing } = await admin.from("isos").select("id").eq("email_normalized", email).maybeSingle();
    if (existing) {
      return NextResponse.json({ ok: false, error: "An account with that email already exists. Log in to continue." }, { status: 409 });
    }

    const created = await admin.auth.admin.createUser({
      email,
      password: parsed.data.password,
      email_confirm: false,
      app_metadata: { role: "iso" },
      user_metadata: { full_name: parsed.data.fullName },
    });
    if (created.error || !created.data.user) {
      return NextResponse.json({ ok: false, error: "The account could not be created. Try logging in." }, { status: 400 });
    }

    await admin.from("profiles").upsert({
      id: created.data.user.id,
      role: "iso",
      email,
      full_name: parsed.data.fullName,
    });

    const referralCode = await uniqueReferralCode();
    const { data: iso, error } = await admin
      .from("isos")
      .insert({
        profile_id: created.data.user.id,
        legal_name: parsed.data.fullName,
        email,
        email_normalized: email,
        phone: parsed.data.phone,
        referral_code: referralCode,
        tier_code: "standard",
        commission_rate: 0.15,
        negotiated_starting_rate: 0.15,
        status: "pending",
        onboarding_step: "company",
      })
      .select("id")
      .single();
    if (error || !iso) {
      throw error ?? new Error("iso_insert_failed");
    }

    const supabase = await createClient();
    const { data: signedIn } = await supabase.auth.signInWithPassword({
      email,
      password: parsed.data.password,
    });
    if (!signedIn.session) {
      // Email confirmation is on, so the password sign-in is refused until the
      // email is verified. Send our own link: it works on any device and signs
      // the partner in at the next onboarding step.
      await sendEmailConfirmationLink({
        request,
        email,
        next: "/iso/onboarding/company",
        door: "iso",
      });
    }

    await writeIsoAudit({
      actorId: created.data.user.id,
      actorRole: "iso",
      action: "iso.apply",
      recordId: iso.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return NextResponse.json({
      ok: true,
      next: signedIn.session ? "/iso/onboarding/company" : "/iso/apply/check-email",
    });
  } catch {
    logError("iso_apply_failed");
    return NextResponse.json({ ok: false, error: "The application could not be submitted." }, { status: 500 });
  }
}
