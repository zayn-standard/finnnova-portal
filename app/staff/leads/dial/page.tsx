import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { loadDialQueue, loadLead } from "@/lib/data/leads";
import { callingEnabled } from "@/lib/calls/telnyx";
import { PortalShell } from "@/components/portal-shell";
import { ADMIN_NAV, STAFF_NAV } from "@/lib/portal-nav";
import { LeadDialer } from "@/components/lead-dialer";

export const metadata = { title: "Dialer" };
export const dynamic = "force-dynamic";

/**
 * The power dialer: the rep's due leads, east to west, one at a time. A
 * ?lead= parameter puts that lead first so a card's Dial button lands here.
 */
export default async function DialPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await getPortalSession();
  if (!session || !["admin", "staff", "team_lead"].includes(session.role)) {
    redirect("/login");
  }
  const params = await searchParams;
  const pinned = Array.isArray(params.lead) ? params.lead[0] : params.lead;
  const queue = await loadDialQueue({ repId: session.role === "admin" ? null : session.userId, honorWindow: true });
  if (pinned) {
    const loaded = await loadLead(pinned);
    if (loaded && loaded.lead.callableCount > 0) {
      const rest = queue.filter((lead) => lead.id !== pinned);
      queue.splice(0, queue.length, loaded.lead, ...rest);
    }
  }
  const enabled = callingEnabled();

  return (
    <PortalShell
      eyebrow="Leads"
      title="Dialer"
      description={enabled ? "Calls go out from the FinNova number in your browser. Keep your headset on." : "Work the queue and log every call. Browser calling turns on once the phone service is connected."}
      nav={session.role === "admin" ? ADMIN_NAV : STAFF_NAV}
      brand={session.role === "admin" ? "Admin desk" : "Staff desk"}
      badge={{ label: "In queue", value: String(queue.length), note: "8am to 9pm where they are" }}
      action={{ href: "/staff/leads", label: "Lead desk" }}
      idleMinutes={120}
      wide
    >
      <LeadDialer queue={queue} callingEnabled={enabled} repName={session.fullName} />
    </PortalShell>
  );
}
