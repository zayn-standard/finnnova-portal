import { NextResponse } from "next/server";
import { isAutomationEvent } from "@/lib/email/automations";
import { esignComplete } from "@/lib/email/contacts";
import { emitEmailEvent, sendAutomationEmail } from "@/lib/email/dispatch";
import { listedAdminEmails } from "@/lib/auth/account-link";
import { runIsoHourlyJobs } from "@/lib/data/iso-mail";
import { partnerContentFor, partnerHasFirstDeal, runPartnerFollowUps } from "@/lib/data/partner-mail";
import { parseNudgeHour } from "@/lib/iso/spiffs";
import { createAdminClient } from "@/lib/supabase/admin";
import { isDemoMode } from "@/lib/supabase/env";
import { logError } from "@/lib/logging";

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const header = request.headers.get("authorization");
  return header === `Bearer ${secret}`;
}

export async function GET(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }
  if (isDemoMode()) {
    return NextResponse.json({ ok: true, processed: 0, demo: true });
  }

  try {
    const supabase = createAdminClient();
    const { data: due } = await supabase
      .from("scheduled_emails")
      .select("id, event_name, recipient, related_id, stop_condition")
      .eq("status", "scheduled")
      .lte("send_after", new Date().toISOString())
      .limit(50);

    let processed = 0;
    for (const row of due ?? []) {
      if (!isAutomationEvent(row.event_name)) continue;
      const { data: automation } = await supabase
        .from("email_automations")
        .select("paused")
        .eq("event_name", row.event_name)
        .maybeSingle();
      if (!automation || automation.paused) {
        await supabase.from("scheduled_emails").update({ status: "paused" }).eq("id", row.id);
        continue;
      }
      if (
        row.stop_condition === "esign_complete" &&
        row.related_id &&
        (await esignComplete(row.related_id))
      ) {
        await supabase.from("scheduled_emails").update({ status: "stopped" }).eq("id", row.id);
        continue;
      }
      if (row.stop_condition === "partner_first_deal" && row.related_id && (await partnerHasFirstDeal(row.related_id))) {
        await supabase.from("scheduled_emails").update({ status: "stopped" }).eq("id", row.id);
        continue;
      }
      // Partner mail is written at send time so the manager and the call card are current.
      const partner = row.event_name.startsWith("partner.") && row.related_id ? await partnerContentFor(row.event_name, row.related_id) : null;
      const status = await sendAutomationEmail({
        event: row.event_name,
        recipient: row.recipient,
        relatedId: row.related_id,
        content: partner?.content ?? null,
        replyTo: partner?.replyTo ?? null,
      });
      await supabase.from("scheduled_emails").update({ status: status === "sent" ? "sent" : `skipped_${status}` }).eq("id", row.id);
      processed += 1;
    }

    if (new Date().getUTCHours() === 13) {
      for (const email of listedAdminEmails()) {
        await emitEmailEvent({ event: "staff.lead_digest", recipient: email });
      }
    }

    const iso = await runIsoHourlyJobs();

    // Partner follow-ups go out once a day, at the same hour as the partner reminders.
    const { data: hourSetting } = await supabase.from("program_settings").select("value").eq("key", "iso_nudge_hour_utc").maybeSingle();
    const partners = new Date().getUTCHours() === parseNudgeHour(hourSetting?.value) ? await runPartnerFollowUps() : { considered: 0, emitted: 0 };

    return NextResponse.json({ ok: true, processed, iso, partners });
  } catch {
    logError("scheduled_email_cron_failed");
    return NextResponse.json({ ok: false, error: "The queue could not be processed." }, { status: 500 });
  }
}
