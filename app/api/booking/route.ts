import { NextResponse } from "next/server";
import { createLeadFromBooking } from "@/lib/data/leads";
import { z } from "zod";
import { isDemoMode } from "@/lib/supabase/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { getRequestAuditMeta } from "@/lib/request-meta";
import { emitEmailEvent } from "@/lib/email/dispatch";
import { sendPortalEmail } from "@/lib/email/send";
import { formatLeadNotification, leadNotifyRecipients, normalizeLeadSource } from "@/lib/leads/notify";
import { SITE_URL } from "@/lib/marketing/site";
import { logError } from "@/lib/logging";

const schema = z.object({
  fullName: z.string().trim().min(1).max(200),
  email: z.string().trim().email(),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  businessName: z.string().trim().max(200).optional().or(z.literal("")),
  preferredTimes: z.string().trim().min(1).max(2000),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
  callConsent: z.boolean().optional(),
  textConsent: z.boolean().optional(),
  source: z.string().trim().max(40).optional().or(z.literal("")),
});

async function notifyTeam(lead: Parameters<typeof formatLeadNotification>[0]) {
  const body = formatLeadNotification(lead, SITE_URL);
  const results = await Promise.allSettled(
    leadNotifyRecipients().map((to) => sendPortalEmail({ to, template: "lead_booking_received", body })),
  );
  for (const result of results) {
    if (result.status === "rejected") logError("lead_notify_failed", {});
  }
}

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Please review the booking request." }, { status: 400 });
  }
  const source = normalizeLeadSource(parsed.data.source);
  const lead = {
    fullName: parsed.data.fullName,
    email: parsed.data.email,
    phone: parsed.data.phone || null,
    businessName: parsed.data.businessName || null,
    preferredTimes: parsed.data.preferredTimes,
    notes: parsed.data.notes || null,
    callConsent: Boolean(parsed.data.callConsent),
    textConsent: Boolean(parsed.data.textConsent),
    source,
  };
  if (isDemoMode()) {
    await notifyTeam(lead);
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
  const { data: bookingRow, error } = await supabase.from("booking_requests").insert({
    full_name: parsed.data.fullName,
    email: parsed.data.email,
    phone: parsed.data.phone || null,
    business_name: parsed.data.businessName || null,
    preferred_times: parsed.data.preferredTimes,
    notes: [parsed.data.notes || null, source ? `[source: ${source}]` : null].filter(Boolean).join("\n") || null,
    call_consent: Boolean(parsed.data.callConsent),
    text_consent: Boolean(parsed.data.textConsent),
    consent_version: consentVersion,
    ip_address: meta.ipAddress,
  }).select("id").single();
  if (error) {
    return NextResponse.json({ ok: false, error: "The request could not be saved." }, { status: 500 });
  }
  if (bookingRow?.id) {
    // The desk works review-call requests as leads alongside the lead-list drops.
    await createLeadFromBooking({
      bookingRequestId: String(bookingRow.id),
      fullName: parsed.data.fullName,
      email: parsed.data.email,
      phone: parsed.data.phone || null,
      businessName: parsed.data.businessName || null,
      preferredTimes: parsed.data.preferredTimes,
      notes: parsed.data.notes || null,
    });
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
  await notifyTeam(lead);
  return NextResponse.json({ ok: true });
}
