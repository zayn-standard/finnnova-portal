import { NextResponse } from "next/server";
import { isAutomationEvent } from "@/lib/email/automations";
import { esignComplete } from "@/lib/email/contacts";
import { emitEmailEvent, sendAutomationEmail } from "@/lib/email/dispatch";
import { listedAdminEmails } from "@/lib/auth/account-link";
import { runIsoHourlyJobs } from "@/lib/data/iso-mail";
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
      await sendAutomationEmail({
        event: row.event_name,
        recipient: row.recipient,
        relatedId: row.related_id,
      });
      await supabase.from("scheduled_emails").update({ status: "sent" }).eq("id", row.id);
      processed += 1;
    }

    if (new Date().getUTCHours() === 13) {
      for (const email of listedAdminEmails()) {
        await emitEmailEvent({ event: "staff.lead_digest", recipient: email });
      }
    }

    const iso = await runIsoHourlyJobs();

    return NextResponse.json({ ok: true, processed, iso });
  } catch {
    logError("scheduled_email_cron_failed");
    return NextResponse.json({ ok: false, error: "The queue could not be processed." }, { status: 500 });
  }
}
