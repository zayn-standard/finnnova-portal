import { render } from "react-email";
import { Resend } from "resend";
import {
  AUTOMATIONS,
  EMAIL_FROM,
  configuredEmailMailingAddress,
  type AutomationEvent,
} from "@/lib/email/automations";
import { listedAdminEmails, listedStaffEmails } from "@/lib/auth/account-link";
import { MARKETING_GAP_HOURS } from "@/lib/partners/follow-up";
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
  /** Replies go here instead of the From address. Partner mail uses the manager. */
  replyTo?: string | null;
};

const TEAM_ROLES = new Set(["admin", "staff", "team_lead", "negotiator", "compliance", "attorney"]);

/** Staff and admin never get partner marketing, whatever list they are on. */
async function isTeamAddress(email: string): Promise<boolean> {
  if ([...listedAdminEmails(), ...listedStaffEmails()].map((item) => item.toLowerCase()).includes(email)) return true;
  if (isDemoMode()) return false;
  try {
    const supabase = createAdminClient();
    const { data } = await supabase.from("profiles").select("role").ilike("email", email).limit(5);
    return (data ?? []).some((row) => TEAM_ROLES.has(String(row.role)));
  } catch {
    return false;
  }
}

async function blockedByDoNotContact(email: string): Promise<boolean> {
  if (isDemoMode()) return false;
  try {
    const supabase = createAdminClient();
    const { data } = await supabase.rpc("contact_is_blocked", { target_email: email, target_phone: null });
    return Boolean(data);
  } catch {
    return false;
  }
}

/** The last partner marketing email that actually went to this address. */
async function lastPartnerMarketingSentAt(email: string): Promise<string | null> {
  if (isDemoMode()) return null;
  try {
    const supabase = createAdminClient();
    const events = (Object.values(AUTOMATIONS).filter((item) => item.partnerMarketing) as Array<{ event: string }>).map((item) => item.event);
    const { data } = await supabase
      .from("email_events")
      .select("created_at")
      .eq("recipient", email)
      .eq("status", "sent")
      .in("event_name", events)
      .order("created_at", { ascending: false })
      .limit(1);
    return data?.[0]?.created_at ? String(data[0].created_at) : null;
  } catch {
    return null;
  }
}

/**
 * Why a partner marketing email must not go out right now, or null.
 * Each reason is recorded as the event status so Admin, Emails shows it.
 */
export async function partnerMarketingBlock(event: AutomationEvent, recipient: string, now = new Date()): Promise<string | null> {
  const definition = AUTOMATIONS[event];
  if (!definition.partnerMarketing) return null;
  if (!configuredEmailMailingAddress()) return "no_mailing_address";
  if (!unsubscribeUrl(recipient, SITE_URL)) return "no_unsubscribe_link";
  if (await isTeamAddress(recipient)) return "skipped_team";
  if (await blockedByDoNotContact(recipient)) return "blocked_do_not_contact";
  if (definition.partnerMarketing === "campaign") {
    const last = await lastPartnerMarketingSentAt(recipient);
    if (last && now.getTime() - new Date(last).getTime() < MARKETING_GAP_HOURS * 3_600_000) return "throttled";
  }
  return null;
}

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
  replyTo?: string | null;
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
  const block = await partnerMarketingBlock(input.event, recipient);
  if (block) {
    await recordEvent({
      event: input.event,
      templateId: definition.templateId,
      recipient,
      relatedId: input.relatedId,
      status: block,
    });
    return block;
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
      replyTo: input.replyTo?.trim() || undefined,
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
      replyTo: input.replyTo ?? null,
    });
  } catch {
    logError("email_event_emit_failed", { event: input.event });
  }
}

/** When this event last went to the recipient, whatever its status. */
export async function lastEmailEventAt(event: AutomationEvent, recipient: string): Promise<string | null> {
  if (isDemoMode()) return null;
  try {
    const supabase = createAdminClient();
    const { data } = await supabase
      .from("email_events")
      .select("created_at")
      .eq("event_name", event)
      .eq("recipient", recipient.trim().toLowerCase())
      .order("created_at", { ascending: false })
      .limit(1);
    return data?.[0]?.created_at ? String(data[0].created_at) : null;
  } catch {
    return null;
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
