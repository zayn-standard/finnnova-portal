import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { listReps, loadLead } from "@/lib/data/leads";
import { MAX_ATTEMPTS, formatPhone, localTimeLabel } from "@/lib/leads/model";
import { parsePositions } from "@/lib/leads/import";
import { formatUsd } from "@/lib/format";
import { PortalShell } from "@/components/portal-shell";
import { ADMIN_NAV, STAFF_NAV } from "@/lib/portal-nav";
import { StatusPill } from "@/components/lead-desk";
import { relativeTime } from "@/lib/leads/views";
import { AssignRepSelect, LeadNoteForm, LeadTimeline, LogCallForm, StartFileButton, StatusSelect } from "@/components/lead-card";
import { US_STATES } from "@/config/us-states";

export const metadata = { title: "Lead" };
export const dynamic = "force-dynamic";

export default async function LeadPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getPortalSession();
  if (!session || !["admin", "staff", "team_lead"].includes(session.role)) {
    redirect("/login");
  }
  const { id } = await params;
  const [loaded, reps] = await Promise.all([loadLead(id), listReps()]);
  if (!loaded) notFound();
  const { lead, events } = loaded;
  const stateName = US_STATES.find((state) => state.code === lead.state)?.name ?? lead.state;
  const positions = parsePositions(lead.positions);
  const canDial = lead.callableCount > 0 && !["do_not_call", "not_interested", "in_file"].includes(lead.status);

  return (
    <PortalShell
      eyebrow="Lead"
      title={lead.legalName}
      description={[lead.ownerName, [lead.city, stateName].filter(Boolean).join(", "), lead.industry].filter(Boolean).join(" · ") || "Details still to come."}
      nav={session.role === "admin" ? ADMIN_NAV : STAFF_NAV}
      brand={session.role === "admin" ? "Admin desk" : "Staff desk"}
      badge={{ label: "Attempts", value: `${lead.attempts} of ${MAX_ATTEMPTS}`, note: lead.nextContactAt ? `Next ${relativeTime(lead.nextContactAt).toLowerCase()}` : "No follow-up set" }}
      action={canDial ? { href: `/staff/leads/dial?lead=${encodeURIComponent(lead.id)}`, label: "Dial this lead" } : null}
      idleMinutes={30}
      wide
    >
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <StatusPill status={lead.status} />
        {lead.tier ? <span className="text-muted">Tier <span className="font-semibold text-ink">{lead.tier}</span></span> : null}
        {lead.sourceRank !== null ? <span className="text-muted">List rank <span className="font-semibold text-ink">#{lead.sourceRank}</span></span> : null}
        {lead.state ? <span className="text-muted">Local time <span className="font-semibold text-ink">{localTimeLabel(lead.state)}</span></span> : null}
        <span className="text-muted">Last contact <span className="font-semibold text-ink">{relativeTime(lead.lastContactAt)}</span></span>
        {lead.tcpaLitigator ? <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-800 ring-1 ring-rose-200">TCPA litigator. Do not call.</span> : null}
        <Link href="/staff/leads" className="ml-auto text-xs font-semibold text-emerald hover:underline">
          Back to the desk
        </Link>
      </div>

      <div className="grid min-w-0 gap-5 lg:grid-cols-[1fr_0.9fr]">
        <section className="rounded-3xl border border-line bg-card p-6">
          <h2 className="text-xl font-semibold tracking-tight text-ink">Log a call</h2>
          <p className="mt-1 text-sm text-muted">Pick what happened and the next step schedules itself.</p>
          <div className="mt-4">
            <LogCallForm lead={lead} />
          </div>
          <div className="mt-6">
            <LeadNoteForm leadId={lead.id} />
          </div>
          <h3 className="mt-8 text-sm font-semibold tracking-[0.14em] text-muted uppercase">History</h3>
          <div className="mt-2">
            <LeadTimeline events={events} />
          </div>
        </section>

        <div className="flex min-w-0 flex-col gap-5">
          <section className="rounded-3xl border border-line bg-card p-6">
            <h2 className="text-xl font-semibold tracking-tight text-ink">Reach them</h2>
            {lead.phoneViews.length === 0 ? <p className="mt-3 text-sm text-muted">No phone number on file.</p> : null}
            <ul className="mt-3 space-y-2 text-sm">
              {lead.phoneViews.map((phone) => (
                <li key={phone.number} className="flex flex-wrap items-center gap-2">
                  {phone.callable ? (
                    <a href={`tel:${phone.number}`} className="font-semibold text-ink hover:text-emerald">
                      {formatPhone(phone.number)}
                    </a>
                  ) : (
                    <span className="font-semibold text-muted line-through">{formatPhone(phone.number)}</span>
                  )}
                  <span className="text-xs text-muted">
                    {phone.label} · {phone.source.replace("_", " ")}
                    {phone.flags.length ? ` · ${phone.flags.join(", ")}` : ""}
                  </span>
                  {!phone.callable ? <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-800 ring-1 ring-rose-200">{phone.blockedReason}</span> : null}
                </li>
              ))}
            </ul>
            {lead.emails.length > 0 ? (
              <ul className="mt-4 space-y-1 text-sm">
                {lead.emails.map((email) => (
                  <li key={email.address} className="flex flex-wrap items-center gap-2">
                    <a href={`mailto:${email.address}`} className="break-all text-ink hover:text-emerald">
                      {email.address}
                    </a>
                    <span className="text-xs text-muted">
                      {email.label} · {email.source.replace("_", " ")}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
            {lead.website ? (
              <p className="mt-4 text-sm">
                <a href={lead.website} target="_blank" rel="noopener noreferrer" className="break-all text-emerald hover:underline">
                  {lead.website.replace(/^https?:\/\//, "")}
                </a>
              </p>
            ) : null}
            <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">Rep</dt>
                <dd className="mt-1">
                  <AssignRepSelect lead={lead} reps={reps} />
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">Status</dt>
                <dd className="mt-1">
                  <StatusSelect lead={lead} />
                </dd>
              </div>
            </dl>
            <div className="mt-5 border-t border-line pt-4">
              <p className="text-xs text-muted">When the owner is ready, start the intake file. Their business details are filled in; the owner finishes the rest with you on the phone or on their own.</p>
              <div className="mt-3">
                <StartFileButton lead={lead} />
              </div>
            </div>
          </section>

          <section className="rounded-3xl border border-line bg-card p-6">
            <h2 className="text-xl font-semibold tracking-tight text-ink">The debt picture</h2>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">Monthly revenue</dt>
                <dd className="mt-1 text-ink">{lead.avgMonthlyRevenue !== null ? formatUsd(lead.avgMonthlyRevenue) : "Unknown"}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">Weekly debt service</dt>
                <dd className="mt-1 text-ink">{lead.weeklyDebtService !== null ? formatUsd(lead.weeklyDebtService) : "Unknown"}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">Balance on file</dt>
                <dd className="mt-1 text-ink">{lead.estBalanceTotal !== null ? formatUsd(lead.estBalanceTotal) : "Unknown"}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">Total funded</dt>
                <dd className="mt-1 text-ink">{lead.totalFunded !== null ? formatUsd(lead.totalFunded) : "Unknown"}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">Active positions</dt>
                <dd className="mt-1 text-ink">{lead.activePositions ?? "Unknown"}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">Bouncing payments</dt>
                <dd className="mt-1 text-ink">{lead.bouncingPayments === null ? "Unknown" : lead.bouncingPayments ? "Yes" : "No"}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">Fit</dt>
                <dd className="mt-1 text-ink">{lead.fit ?? "Not scored"}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">Source</dt>
                <dd className="mt-1 text-ink">{lead.source === "website" ? "Website request" : lead.source === "list" ? (lead.sourceBatch ?? "Lead list") : "Added by hand"}</dd>
              </div>
            </dl>
            {positions.length > 0 ? (
              <div className="mt-5">
                <h3 className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">Positions</h3>
                <ul className="mt-2 divide-y divide-line/70 text-sm">
                  {positions.map((position, index) => (
                    <li key={`${position.funder}-${index}`} className="flex items-center justify-between gap-3 py-1.5">
                      <span className="text-ink">{position.funder}</span>
                      <span className="text-muted">{position.payment !== null ? `${formatUsd(position.payment)} ${position.cadence ?? ""}`.trim() : ""}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {lead.distressSignals ? (
              <div className="mt-5">
                <h3 className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">Signals</h3>
                <p className="mt-1 text-sm text-ink">{lead.distressSignals}</p>
              </div>
            ) : null}
            {lead.fitNotes && lead.fitNotes !== lead.fit ? <p className="mt-3 text-sm text-muted">{lead.fitNotes}</p> : null}
            {lead.reviewNote ? <p className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">Check before quoting: {lead.reviewNote}</p> : null}
            {lead.notes ? <p className="mt-3 whitespace-pre-wrap text-sm text-ink">{lead.notes}</p> : null}
          </section>
        </div>
      </div>
    </PortalShell>
  );
}
