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
import { assignPartnerManager } from "@/lib/data/partner-managers";
import { getRequestAuditMeta } from "@/lib/request-meta";
import { logError, logInfo } from "@/lib/logging";

const SIGNUP_SOURCES = ["ad", "partner_referral", "finnova_staff", "other"] as const;

const schema = z.object({
  fullName: z.string().trim().min(2),
  email: z.string().trim().email(),
  phone: z.string().trim().min(7),
  password: z.string().min(1),
  signupSource: z.enum(SIGNUP_SOURCES),
  signupSourceDetail: z.string().trim().max(200).optional(),
  honeypot: z.string().optional(),
  startedAt: z.number().optional(),
});

const EXISTS_RESPONSE = {
  ok: false,
  code: "exists",
  error: "That email already has a FinNova login.",
} as const;

/** Escape LIKE wildcards so an address is matched literally, case-insensitively. */
function likeLiteral(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    const sourceMissing = parsed.error.issues.some((issue) => issue.path[0] === "signupSource");
    return NextResponse.json(
      {
        ok: false,
        error: sourceMissing
          ? "Tell us how you heard about FinNova."
          : "Enter your name, email, phone, and password.",
      },
      { status: 400 },
    );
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
  const sourceDetail =
    parsed.data.signupSource === "partner_referral" || parsed.data.signupSource === "other"
      ? parsed.data.signupSourceDetail?.trim() || null
      : null;

  try {
    const admin = createAdminClient();
    // Any existing login for this address, partner or not, means "sign in" rather than a second account.
    const [{ data: existingIso }, { data: existingProfile }] = await Promise.all([
      admin.from("isos").select("id").eq("email_normalized", email).limit(1).maybeSingle(),
      admin.from("profiles").select("id").ilike("email", likeLiteral(email)).limit(1).maybeSingle(),
    ]);
    if (existingIso || existingProfile) {
      return NextResponse.json(EXISTS_RESPONSE, { status: 409 });
    }

    const created = await admin.auth.admin.createUser({
      email,
      password: parsed.data.password,
      email_confirm: false,
      app_metadata: { role: "iso" },
      user_metadata: { full_name: parsed.data.fullName },
    });
    if (created.error || !created.data.user) {
      // The auth user already exists (a login without a profile row). Same answer: sign in.
      if (created.error?.code === "email_exists" || /already|exists|registered/i.test(created.error?.message ?? "")) {
        return NextResponse.json(EXISTS_RESPONSE, { status: 409 });
      }
      logError("iso_apply_auth_create_failed");
      return NextResponse.json(
        { ok: false, error: "The account could not be created. Nothing was saved. Try again." },
        { status: 500 },
      );
    }
    const userId = created.data.user.id;

    // Profile and partner rows, or nothing: an auth user with no partner row cannot sign in anywhere useful.
    let isoId: string;
    try {
      const { error: profileError } = await admin.from("profiles").upsert({
        id: userId,
        role: "iso",
        email,
        full_name: parsed.data.fullName,
      });
      if (profileError) throw profileError;

      const referralCode = await uniqueReferralCode();
      const { data: iso, error } = await admin
        .from("isos")
        .insert({
          profile_id: userId,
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
          signup_source: parsed.data.signupSource,
          signup_source_detail: sourceDetail,
        })
        .select("id")
        .single();
      if (error || !iso) throw error ?? new Error("iso_insert_failed");
      isoId = iso.id as string;
    } catch {
      await Promise.allSettled([
        admin.from("profiles").delete().eq("id", userId),
        admin.auth.admin.deleteUser(userId),
      ]);
      logInfo("iso_apply_rolled_back");
      return NextResponse.json(
        { ok: false, error: "The account could not be created. Nothing was saved. Try again." },
        { status: 500 },
      );
    }

    try {
      await assignPartnerManager(isoId);
    } catch {
      logError("iso_apply_manager_assign_failed");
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
      actorId: userId,
      actorRole: "iso",
      action: "iso.apply",
      recordId: isoId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { signupSource: parsed.data.signupSource },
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
