import { redirect } from "next/navigation";
import { PortalShell } from "@/components/portal-shell";
import { getPortalSession } from "@/lib/auth/session";
import { ADMIN_NAV, STAFF_NAV } from "@/lib/portal-nav";
import { createAdminClient } from "@/lib/supabase/admin";
import { isDemoMode } from "@/lib/supabase/env";
import { SITE_URL } from "@/lib/marketing/site";

export const metadata = { title: "Leads" };

type LeadRow = {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  business_name: string | null;
  preferred_times: string;
  notes: string | null;
  call_consent: boolean;
  text_consent: boolean;
  created_at: string;
};

function formatWhen(value: string): string {
  return new Date(value).toLocaleString("en-US", {
    timeZone: "America/New_York",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default async function AdminLeadsPage() {
  const session = await getPortalSession();
  if (!session || !["admin", "staff"].includes(session.role)) redirect("/login");

  let leads: LeadRow[] = [];
  let unavailable = isDemoMode();
  if (!isDemoMode()) {
    try {
      const supabase = createAdminClient();
      const result = await supabase
        .from("booking_requests")
        .select("id, full_name, email, phone, business_name, preferred_times, notes, call_consent, text_consent, created_at")
        .order("created_at", { ascending: false })
        .limit(200);
      if (result.error) unavailable = true;
      else leads = (result.data ?? []) as LeadRow[];
    } catch {
      unavailable = true;
    }
  }

  const bookingLink = `${SITE_URL}/book`;

  return (
    <PortalShell
      eyebrow={session.role === "admin" ? "Admin" : "Staff"}
      title="Leads"
      description="Every review call request from the public booking link, newest first. Each one also goes to the team inbox addresses."
      nav={session.role === "admin" ? ADMIN_NAV : STAFF_NAV}
      idleMinutes={30}
    >
      <section className="mt-6 rounded-2xl border border-line bg-card p-5">
        <p className="text-xs font-semibold tracking-[0.16em] text-emerald uppercase">Booking link</p>
        <p className="mt-2 font-mono text-sm break-all text-ink">{bookingLink}</p>
        <p className="mt-2 text-sm text-muted">
          Add <span className="font-mono">?src=</span> and a short tag to tell links apart, for example{" "}
          <span className="font-mono">{bookingLink}?src=jana</span>. The tag shows up on the alert email and in the notes below.
        </p>
      </section>

      {unavailable ? (
        <p className="mt-6 text-sm text-muted">Lead requests are not available in this environment.</p>
      ) : leads.length === 0 ? (
        <p className="mt-6 text-sm text-muted">No review call requests yet.</p>
      ) : (
        <ul className="mt-6 space-y-3">
          {leads.map((lead) => (
            <li key={lead.id} className="rounded-2xl border border-line bg-card p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-semibold text-ink">
                  {lead.full_name}
                  {lead.business_name ? <span className="font-normal text-muted"> · {lead.business_name}</span> : null}
                </p>
                <p className="text-xs text-muted">{formatWhen(lead.created_at)} ET</p>
              </div>
              <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-muted">Email</dt>
                  <dd><a className="text-emerald underline" href={`mailto:${lead.email}`}>{lead.email}</a></dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Phone</dt>
                  <dd>{lead.phone ? <a className="text-emerald underline" href={`tel:${lead.phone}`}>{lead.phone}</a> : "Not given"}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-muted">Preferred times</dt>
                  <dd className="whitespace-pre-wrap">{lead.preferred_times}</dd>
                </div>
                {lead.notes ? (
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-muted">Notes</dt>
                    <dd className="whitespace-pre-wrap">{lead.notes}</dd>
                  </div>
                ) : null}
                <div className="sm:col-span-2 text-xs text-muted">
                  OK to call: {lead.call_consent ? "Yes" : "No"} · OK to text: {lead.text_consent ? "Yes" : "No"}
                </div>
              </dl>
            </li>
          ))}
        </ul>
      )}
    </PortalShell>
  );
}
