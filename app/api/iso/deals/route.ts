import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadIsoOnboarding, writeIsoAudit } from "@/lib/data/iso-onboarding";
import { isRestrictedIsoState } from "@/lib/iso/onboarding";
import { botCheckFailed } from "@/lib/iso/bot-check";
import { rateLimitExceeded } from "@/lib/iso/rate-limit";
import { sendPortalEmail } from "@/lib/email/send";
import { getRequestAuditMeta } from "@/lib/request-meta";
import { DEFAULT_MINIMUM_ENROLLED_DEBT } from "@/config/program";
import { logError } from "@/lib/logging";

const schema = z.object({
  businessName: z.string().trim().min(2),
  ownerName: z.string().trim().min(2),
  phone: z.string().trim().min(7),
  email: z.string().trim().email(),
  state: z.string().trim().length(2),
  estimatedDebt: z.number(),
  notes: z.string().optional(),
  honeypot: z.string().optional(),
  startedAt: z.number().optional(),
});

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || session.role !== "iso" || !session.isoId) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Complete the deal form." }, { status: 400 });
  }
  if (botCheckFailed(parsed.data)) {
    return NextResponse.json({ ok: false, error: "The deal could not be submitted." }, { status: 400 });
  }
  const meta = await getRequestAuditMeta();
  if (rateLimitExceeded(`iso-deal:${session.isoId}`, 20, 15 * 60_000)) {
    return NextResponse.json({ ok: false, error: "Too many deals from this account. Try again later." }, { status: 429 });
  }
  const iso = await loadIsoOnboarding(session.isoId);
  if (!iso?.agreementOnFile || iso.status !== "active") {
    return NextResponse.json({ ok: false, error: "Sign the agreement before submitting deals." }, { status: 403 });
  }
  if (isRestrictedIsoState(parsed.data.state)) {
    return NextResponse.json(
      { ok: false, error: "FinNova cannot take files from Washington, New Jersey, or Pennsylvania." },
      { status: 400 },
    );
  }
  if (parsed.data.estimatedDebt < DEFAULT_MINIMUM_ENROLLED_DEBT) {
    return NextResponse.json(
      { ok: false, error: "This program is for unsecured business debt of $50,000 or more." },
      { status: 400 },
    );
  }

  try {
    const admin = createAdminClient();
    const [first, ...rest] = parsed.data.ownerName.split(" ");
    const email = parsed.data.email.trim().toLowerCase();
    const tenMinutesAgo = new Date(Date.now() - 10 * 60_000).toISOString();
    const { data: recent } = await admin
      .from("merchants")
      .select("id")
      .eq("iso_id", iso.id)
      .eq("business_email_normalized", email)
      .gte("created_at", tenMinutesAgo)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (recent) {
      // A repeated press of "Submit the deal": the first one already went through.
      return NextResponse.json({ ok: true, merchantId: recent.id, duplicate: true });
    }
    const { data: merchant, error } = await admin
      .from("merchants")
      .insert({
        iso_id: iso.id,
        referral_code_used: iso.referralCode,
        legal_business_name: parsed.data.businessName,
        business_phone: parsed.data.phone,
        business_email: email,
        business_email_normalized: email,
        business_state: parsed.data.state.toUpperCase(),
        owner_first_name: first,
        owner_last_name: rest.join(" ") || first,
        owner_email: email,
        owner_email_normalized: email,
        owner_phone: parsed.data.phone,
        owner_state: parsed.data.state.toUpperCase(),
        status: "started",
      })
      .select("id")
      .single();
    if (error || !merchant) {
      throw error ?? new Error("deal_insert_failed");
    }
    await sendPortalEmail({
      to: email,
      template: "onboarding_invite",
      body: `A FinNova partner referred ${parsed.data.businessName}. Start your file here: ${new URL("/qualify", request.url).origin}/qualify`,
    });
    await writeIsoAudit({
      actorId: session.userId,
      actorRole: "iso",
      action: "iso.deal.submitted",
      recordId: iso.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { merchantId: merchant.id },
    });
    return NextResponse.json({ ok: true, merchantId: merchant.id });
  } catch {
    logError("iso_deal_failed");
    return NextResponse.json({ ok: false, error: "The deal could not be submitted." }, { status: 500 });
  }
}
