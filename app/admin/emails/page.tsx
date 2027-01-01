import { redirect } from "next/navigation";
import { EmailAutomationToggle } from "@/components/email-automation-toggle";
import { PortalShell } from "@/components/portal-shell";
import { getPortalSession } from "@/lib/auth/session";
import { AUTOMATION_EVENTS, AUTOMATION_LABELS, PARTNER_FOLLOW_UP_EVENTS, configuredEmailMailingAddress, isAutomationEvent } from "@/lib/email/automations";
import { AdminPartnerCallCard } from "@/components/admin-partner-call-card";
import { loadPartnerCallCard } from "@/lib/data/partner-mail";
import { ADMIN_NAV } from "@/lib/portal-nav";
import { createAdminClient } from "@/lib/supabase/admin";
import { isDemoMode } from "@/lib/supabase/env";

export const metadata = { title: "Email automations" };

export default async function AdminEmailsPage() {
  const session = await getPortalSession();
  if (!session || session.role !== "admin") redirect("/login");

  let automations: Array<{ event_name: string; paused: boolean }> = AUTOMATION_EVENTS.map((event) => ({
    event_name: event,
    paused: true,
  }));
  let events: Array<{ id: string; event_name: string; template_id: string; status: string; created_at: string }> = [];
  let scheduled: Array<{ id: string; event_name: string; status: string; send_after: string }> = [];
  let unavailable = isDemoMode();
  const callCard = await loadPartnerCallCard();
  const mailingAddress = configuredEmailMailingAddress();

  if (!isDemoMode()) {
    try {
      const supabase = createAdminClient();
      const automationResult = await supabase.from("email_automations").select("event_name, paused");
      const eventResult = await supabase
        .from("email_events")
        .select("id, event_name, template_id, status, created_at")
        .order("created_at", { ascending: false })
        .limit(40);
      const scheduledResult = await supabase
        .from("scheduled_emails")
        .select("id, event_name, status, send_after")
        .order("send_after", { ascending: true })
        .limit(40);
      if (automationResult.error || eventResult.error || scheduledResult.error) {
        unavailable = true;
      } else {
        automations = automationResult.data ?? automations;
        events = eventResult.data ?? [];
        scheduled = scheduledResult.data ?? [];
      }
    } catch {
      unavailable = true;
    }
  }

  return (
    <PortalShell
      eyebrow="Admin"
      title="Email automations"
      description="Every automation starts paused. A row shows why an email did not go out. Sent rows store the template id, not the message body."
      nav={ADMIN_NAV}
      idleMinutes={30}
    >
      {unavailable ? (
        <p className="text-sm text-muted">
          The email automation tables are not on this database yet, so nothing here can send.
        </p>
      ) : null}
      <section className="mt-6 space-y-3">
        <h2 className="text-xl font-semibold">Partner follow-ups</h2>
        <p className="text-sm text-muted">
          From FinNova, signed by the partner&apos;s manager, replies to the manager. Each one checks the mailing address, the unsubscribe
          list, the team skip and the three-day gap before it sends. The welcome series stops the moment a partner sends a deal.
        </p>
        {mailingAddress ? null : (
          <p className="rounded-2xl border border-coin/50 bg-amber-50 px-4 py-3 text-sm text-ink">
            No mailing address is set, so none of these send even when switched on. Set NEXT_PUBLIC_FINNOVA_MAILING_ADDRESS in Vercel to a business
            mailing address, never a home address.
          </p>
        )}
        {automations
          .filter((row) => isAutomationEvent(row.event_name) && PARTNER_FOLLOW_UP_EVENTS.includes(row.event_name))
          .map((row) => (
            <div key={row.event_name} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-card px-4 py-3">
              <div>
                <p className="text-sm font-medium text-ink">{isAutomationEvent(row.event_name) ? AUTOMATION_LABELS[row.event_name] : row.event_name}</p>
                <a
                  href={`/api/admin/email-preview?event=${encodeURIComponent(row.event_name)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-emerald hover:underline"
                >
                  Preview
                </a>
              </div>
              <EmailAutomationToggle eventName={row.event_name} paused={row.paused} />
            </div>
          ))}
      </section>
      <section className="mt-8 rounded-3xl border border-line bg-card p-5">
        <h2 className="text-xl font-semibold">Weekly partner call</h2>
        <div className="mt-3">
          <AdminPartnerCallCard card={callCard} />
        </div>
      </section>
      <section className="mt-8 space-y-3">
        <h2 className="text-xl font-semibold">Everything else</h2>
        {automations
          .filter((row) => !(isAutomationEvent(row.event_name) && PARTNER_FOLLOW_UP_EVENTS.includes(row.event_name)))
          .map((row) => (
            <div key={row.event_name} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-card px-4 py-3">
              <div>
                <p className="text-sm font-medium text-ink">{isAutomationEvent(row.event_name) ? AUTOMATION_LABELS[row.event_name] : row.event_name}</p>
                <p className="text-xs text-muted">{row.event_name}</p>
              </div>
              <EmailAutomationToggle eventName={row.event_name} paused={row.paused} />
            </div>
          ))}
      </section>
      <section className="mt-8">
        <h2 className="text-xl font-semibold">Recent events</h2>
        {events.length === 0 ? <p className="mt-3 text-sm text-muted">No email has been sent or skipped yet.</p> : null}
        <ul className="mt-3 space-y-2 text-sm">
          {events.map((row) => (
            <li key={row.id}>
              {row.event_name} · {row.template_id} · {row.status}
            </li>
          ))}
        </ul>
      </section>
      <section className="mt-8">
        <h2 className="text-xl font-semibold">Scheduled</h2>
        {scheduled.length === 0 ? <p className="mt-3 text-sm text-muted">Nothing is waiting to send.</p> : null}
        <ul className="mt-3 space-y-2 text-sm">
          {scheduled.map((row) => (
            <li key={row.id}>
              {row.event_name} · {row.status} · {row.send_after}
            </li>
          ))}
        </ul>
      </section>
    </PortalShell>
  );
}
