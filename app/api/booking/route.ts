import { NextResponse } from "next/server";
import { z } from "zod";
import { isDemoMode } from "@/lib/supabase/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { getRequestAuditMeta } from "@/lib/request-meta";
import { emitEmailEvent } from "@/lib/email/dispatch";

const schema = z.object({
  fullName: z.string().trim().min(1).max(200),
  email: z.string().trim().email(),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  businessName: z.string().trim().max(200).optional().or(z.literal("")),
  preferredTimes: z.string().trim().min(1).max(2000),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
  callConsent: z.boolean().optional(),
  textConsent: z.boolean().optional(),
});

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Please review the booking request." }, { status: 400 });
  }
  if (isDemoMode()) {
    return NextResponse.json({ ok: true, demo: true });
  }
  const meta = await getRequestAuditMeta();
  const supabase = createAdminClient();
  const { data: versionRow } = await supabase
    .from("program_settings")
    .select("value")
    .eq("key", "consent_text_version")
    .maybeSingle();
  const consentVersion = typeof versionRow?.value === "string" ? versionRow.value : "draft-2026-12-29";
  const { data: blocked } = await supabase.rpc("contact_is_blocked", {
    target_email: parsed.data.email,
    target_phone: parsed.data.phone || null,
  });
  if (blocked) {
    return NextResponse.json({ ok: false, error: "This contact is on the do-not-contact list." }, { status: 409 });
  }
  const { error } = await supabase.from("booking_requests").insert({
    full_name: parsed.data.fullName,
    email: parsed.data.email,
    phone: parsed.data.phone || null,
    business_name: parsed.data.businessName || null,
    preferred_times: parsed.data.preferredTimes,
    notes: parsed.data.notes || null,
    call_consent: Boolean(parsed.data.callConsent),
    text_consent: Boolean(parsed.data.textConsent),
    consent_version: consentVersion,
    ip_address: meta.ipAddress,
  });
  if (error) {
    return NextResponse.json({ ok: false, error: "The request could not be saved." }, { status: 500 });
  }
  await supabase.from("contact_consents").insert({
    email: parsed.data.email,
    phone: parsed.data.phone || null,
    call_consent: Boolean(parsed.data.callConsent),
    text_consent: Boolean(parsed.data.textConsent),
    consent_version: consentVersion,
    ip_address: meta.ipAddress,
    user_agent: meta.userAgent,
  });
  const partnerInquiry = (parsed.data.notes ?? "").toLowerCase().includes("iso partner inquiry");
  await emitEmailEvent({
    event: partnerInquiry ? "iso.application_received" : "merchant.review_call_booked",
    recipient: parsed.data.email,
  });
  return NextResponse.json({ ok: true });
}
