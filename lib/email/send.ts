import { render } from "react-email";
import { Resend } from "resend";
import { logError, logInfo } from "@/lib/logging";
import { isDemoMode } from "@/lib/supabase/env";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  PortalEmail,
  subjectForTemplate,
  type EmailTemplateKey,
} from "@/lib/email/templates";
import { appendEmailLog } from "@/lib/data/phase2-store";
import { EMAIL_FROM } from "@/lib/email/automations";

export async function sendPortalEmail(options: {
  to: string;
  template: EmailTemplateKey;
  body: string;
}): Promise<{ status: string; providerMessageId: string | null }> {
  if (!isDemoMode()) {
    try {
      const gate = createAdminClient();
      const { data: blocked } = await gate.rpc("contact_is_blocked", {
        target_email: options.to,
        target_phone: null,
      });
      if (blocked) {
        await persistEmailLog({
          recipient: options.to,
          template: options.template,
          status: "blocked_do_not_contact",
          providerMessageId: null,
        });
        return { status: "blocked_do_not_contact", providerMessageId: null };
      }
    } catch {
      logError("do_not_contact_check_failed", { template: options.template });
    }
  }

  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM_EMAIL?.trim() || EMAIL_FROM;
  const subject = subjectForTemplate(options.template);
  const html = await render(
    PortalEmail({
      preview: subject,
      heading: subject,
      body: options.body,
    }),
  );

  if (!apiKey || isDemoMode()) {
    await persistEmailLog({
      recipient: options.to,
      template: options.template,
      status: "logged_demo",
      providerMessageId: null,
    });
    logInfo("email_logged_demo", { template: options.template });
    return { status: "logged_demo", providerMessageId: null };
  }

  try {
    const resend = new Resend(apiKey);
    const result = await resend.emails.send({
      from,
      to: options.to,
      subject,
      html,
    });
    const providerMessageId = result.data?.id ?? null;
    await persistEmailLog({
      recipient: options.to,
      template: options.template,
      status: result.error ? "failed" : "sent",
      providerMessageId,
    });
    return {
      status: result.error ? "failed" : "sent",
      providerMessageId,
    };
  } catch {
    logError("email_send_failed", { template: options.template });
    await persistEmailLog({
      recipient: options.to,
      template: options.template,
      status: "failed",
      providerMessageId: null,
    });
    return { status: "failed", providerMessageId: null };
  }
}

async function persistEmailLog(options: {
  recipient: string;
  template: string;
  status: string;
  providerMessageId: string | null;
}) {
  // Email logging must never fail the request that sent the email.
  if (isDemoMode()) {
    try {
      await appendEmailLog(options);
    } catch {
      logError("email_log_persist_failed", { template: options.template });
    }
    return;
  }
  try {
    const supabase = createAdminClient();
    const { error } = await supabase.from("email_logs").insert({
      recipient: options.recipient,
      template_key: options.template,
      status: options.status,
      provider_message_id: options.providerMessageId,
    });
    if (error) {
      logError("email_log_persist_failed", { template: options.template });
    }
  } catch {
    logError("email_log_persist_failed", { template: options.template });
  }
}
