import { redirect } from "next/navigation";
import { EmailAutomationToggle } from "@/components/email-automation-toggle";
import { PortalShell } from "@/components/portal-shell";
import { getPortalSession } from "@/lib/auth/session";
import { AUTOMATION_EVENTS } from "@/lib/email/automations";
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
      description="Every automation starts paused. Sent rows store the template id, not the message body."
      nav={ADMIN_NAV}
      idleMinutes={30}
    >
      {unavailable ? (
        <p className="text-sm text-muted">
          Email automation tables are not on this database yet. Apply the repo migration only after Zayn approves it.
        </p>
      ) : null}
      <section className="mt-6 space-y-3">
        <h2 className="text-xl font-semibold">Automations</h2>
        {automations.map((row) => (
          <div key={row.event_name} className="flex items-center justify-between rounded-2xl bg-card px-4 py-3">
            <p className="text-sm">{row.event_name}</p>
            <EmailAutomationToggle eventName={row.event_name} paused={row.paused} />
          </div>
        ))}
      </section>
      <section className="mt-8">
        <h2 className="text-xl font-semibold">Recent events</h2>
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
