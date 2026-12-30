import { render } from "react-email";
import { Resend } from "resend";
import {
  AUTOMATIONS,
  EMAIL_FROM,
  type AutomationEvent,
} from "@/lib/email/automations";
import {
  AutomationEmail,
  automationSubject,
  type AutomationContent,
} from "@/lib/email/automation-templates";
import { unsubscribeUrl } from "@/lib/email/unsubscribe";
import { SITE_URL } from "@/lib/marketing/site";
import { logError, logInfo } from "@/lib/logging";
import { createAdminClient } from "@/lib/supabase/admin";
import { isDemoMode } from "@/lib/supabase/env";

type EmitInput = {
  event: AutomationEvent;
  recipient: string;
  relatedId?: string | null;
  /** Per-recipient copy for events that carry live numbers. Not stored. */
  content?: AutomationContent | null;
};

async function automationPaused(event: AutomationEvent): Promise<boolean> {
  if (isDemoMode()) return true;
  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("email_automations")
      .select("paused")
      .eq("event_name", event)
      .maybeSingle();
    if (error || !data) return true;
    return data.paused !== false;
  } catch {
    return true;
  }
}

async function recordEvent(input: {
  event: string;
  templateId: string;
  recipient: string;
  relatedId?: string | null;
  status: string;
  providerMessageId?: string | null;
}) {
  if (isDemoMode()) {
    logInfo("email_automation_demo", { event: input.event, status: input.status });
    return;
  }
  try {
    const supabase = createAdminClient();
    await supabase.from("email_events").insert({
      event_name: input.event,
      template_id: input.templateId,
      recipient: input.recipient,
      related_id: input.relatedId ?? null,
      status: input.status,
      provider_message_id: input.providerMessageId ?? null,
    });
  } catch {
    logError("email_event_persist_failed", { event: input.event });
  }
}

async function unsubscribed(email: string): Promise<boolean> {
  if (isDemoMode()) return false;
  try {
    const supabase = createAdminClient();
    const { data } = await supabase
      .from("email_unsubscribes")
      .select("email")
      .eq("email", email.trim().toLowerCase())
      .maybeSingle();
    return Boolean(data);
  } catch {
    return false;
  }
}

export async function sendAutomationEmail(input: {
  event: AutomationEvent;
  recipient: string;
  relatedId?: string | null;
  content?: AutomationContent | null;
}): Promise<string> {
  const definition = AUTOMATIONS[input.event];
  const recipient = input.recipient.trim().toLowerCase();
  if (!recipient) return "skipped";
  if (definition.commercial && (await unsubscribed(recipient))) {
    await recordEvent({
      event: input.event,
      templateId: definition.templateId,
      recipient,
      relatedId: input.relatedId,
      status: "unsubscribed",
    });
    return "unsubscribed";
  }

  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey || isDemoMode()) {
    await recordEvent({
      event: input.event,
      templateId: definition.templateId,
      recipient,
      relatedId: input.relatedId,
      status: "demo",
    });
    return "demo";
  }

  try {
    const html = await render(
      AutomationEmail({
        templateId: definition.templateId,
        unsubscribeUrl: definition.commercial ? unsubscribeUrl(recipient, SITE_URL) : null,
        content: input.content ?? null,
      }),
    );
    const resend = new Resend(apiKey);
    const result = await resend.emails.send({
      from: EMAIL_FROM,
      to: recipient,
      subject: input.content?.subject ?? automationSubject(definition.templateId),
      html,
    });
    const status = result.error ? "failed" : "sent";
    await recordEvent({
      event: input.event,
      templateId: definition.templateId,
      recipient,
      relatedId: input.relatedId,
      status,
      providerMessageId: result.data?.id ?? null,
    });
    return status;
  } catch {
    logError("email_automation_send_failed", { event: input.event });
    await recordEvent({
      event: input.event,
      templateId: definition.templateId,
      recipient,
      relatedId: input.relatedId,
      status: "failed",
    });
    return "failed";
  }
}

export async function emitEmailEvent(input: EmitInput): Promise<void> {
  try {
    const definition = AUTOMATIONS[input.event];
    const recipient = input.recipient.trim().toLowerCase();
    if (!recipient) return;
    const paused = await automationPaused(input.event);
    if (definition.delayHours > 0) {
      if (paused || isDemoMode()) {
        await recordEvent({
          event: input.event,
          templateId: definition.templateId,
          recipient,
          relatedId: input.relatedId,
          status: paused ? "paused" : "demo",
        });
        return;
      }
      const supabase = createAdminClient();
      const sendAfter = new Date(Date.now() + definition.delayHours * 60 * 60 * 1000).toISOString();
      await supabase.from("scheduled_emails").insert({
        event_name: input.event,
        template_id: definition.templateId,
        recipient,
        related_id: input.relatedId ?? null,
        send_after: sendAfter,
        stop_condition: definition.stopCondition,
        status: "scheduled",
      });
      await recordEvent({
        event: input.event,
        templateId: definition.templateId,
        recipient,
        relatedId: input.relatedId,
        status: "scheduled",
      });
      return;
    }
    if (paused) {
      await recordEvent({
        event: input.event,
        templateId: definition.templateId,
        recipient,
        relatedId: input.relatedId,
        status: "paused",
      });
      return;
    }
    await sendAutomationEmail({
      event: input.event,
      recipient,
      relatedId: input.relatedId,
      content: input.content ?? null,
    });
  } catch {
    logError("email_event_emit_failed", { event: input.event });
  }
}

/**
 * True when this event already has a row for the recipient today (UTC),
 * whatever its status. Keeps a scheduled send from repeating if the
 * cron runs twice in the same hour.
 */
export async function emailEventSentToday(event: AutomationEvent, recipient: string, now = new Date()): Promise<boolean> {
  if (isDemoMode()) return false;
  try {
    const supabase = createAdminClient();
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
    const { data } = await supabase
      .from("email_events")
      .select("id")
      .eq("event_name", event)
      .eq("recipient", recipient.trim().toLowerCase())
      .gte("created_at", start)
      .limit(1);
    return Boolean(data?.length);
  } catch {
    return false;
  }
}

export async function scheduleEsignReminders(recipient: string, merchantId: string) {
  await emitEmailEvent({
    event: "merchant.esign_reminder_24h",
    recipient,
    relatedId: merchantId,
  });
  await emitEmailEvent({
    event: "merchant.esign_reminder_72h",
    recipient,
    relatedId: merchantId,
  });
}
