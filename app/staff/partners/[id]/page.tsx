import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { SIGNUP_SOURCE_LABELS, listDeskManagers, loadPartnerDetail } from "@/lib/data/partner-desk";
import { checklistSummary } from "@/lib/iso/deal-checklist";
import { stageLabel, stageTone } from "@/lib/iso/stages";
import { nextStepFor, relativeDays, relativeDaysInline } from "@/lib/partners/cadence";
import { formatPercent, formatUsd } from "@/lib/format";
import { PortalShell } from "@/components/portal-shell";
import { ADMIN_NAV, STAFF_NAV } from "@/lib/portal-nav";
import { ContactLog, LogContactForm, PartnerContactInfoForm, ReassignPartner, SegmentPill } from "@/components/staff-partners";
import { US_STATES } from "@/config/us-states";

export const metadata = { title: "Partner" };

const DESK_ROLES = ["admin", "staff", "team_lead"];
const LEAD_ROLES = ["admin", "team_lead"];

const LONG_DATE = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
function longDate(value: string | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : LONG_DATE.format(date);
}

function lowerFirst(text: string) {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

export default async function StaffPartnerPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getPortalSession();
  if (!session || !DESK_ROLES.includes(session.role)) {
    redirect("/login");
  }
  const { id } = await params;
  const [partner, managers] = await Promise.all([loadPartnerDetail(id), listDeskManagers()]);
  if (!partner) notFound();
  const canEdit = LEAD_ROLES.includes(session.role);
  const stateName = partner.companyState ? (US_STATES.find((state) => state.code === partner.companyState?.toUpperCase())?.name ?? partner.companyState) : null;
  const setup = [
    { label: "Agreement", done: partner.agreementOnFile },
    { label: "W-9", done: partner.w9OnFile },
    { label: "Payout info", done: partner.achOnFile },
  ];

  return (
    <PortalShell
      eyebrow="Partners"
      title={partner.legalName}
      description={`${nextStepFor(partner)}. Joined ${longDate(partner.createdAt) || "recently"}${partner.signupSource ? `, ${lowerFirst(SIGNUP_SOURCE_LABELS[partner.signupSource] ?? partner.signupSource)}` : ""}.`}
      nav={session.role === "admin" ? ADMIN_NAV : STAFF_NAV}
      brand={session.role === "admin" ? "Admin desk" : "Staff desk"}
      badge={{ label: "Deals sent", value: String(partner.dealsSent), note: `${partner.enrolled} enrolled` }}
      action={{ href: `/staff/partner-messages?iso=${encodeURIComponent(partner.id)}`, label: "Message partner" }}
      idleMinutes={30}
      wide
    >
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <SegmentPill segment={partner.segment} />
        <span className="text-muted">
          Manager <span className="font-semibold text-ink">{partner.managerName ?? "Unassigned"}</span>
        </span>
        <span className="text-muted">
          Last contact <span className="font-semibold text-ink">{relativeDays(partner.lastContactAt)}</span>
        </span>
        <span className="text-muted">
          Next touch <span className="font-semibold text-ink">{relativeDays(partner.nextContactAt)}</span>
        </span>
        {partner.status === "suspended" ? <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-800 ring-1 ring-rose-200">Suspended</span> : null}
      </div>

      <div className="grid min-w-0 gap-5 lg:grid-cols-[1fr_0.9fr]">
        <section className="rounded-3xl border border-line bg-card p-6">
          <h2 className="text-xl font-semibold tracking-tight text-ink">Log a touch</h2>
          <p className="mt-1 text-sm text-muted">Pick what happened and the next call schedules itself.</p>
          <div className="mt-4">
            <LogContactForm isoId={partner.id} />
          </div>
          <h3 className="mt-8 text-sm font-semibold tracking-[0.14em] text-muted uppercase">History</h3>
          <div className="mt-2">
            <ContactLog entries={partner.contacts} />
          </div>
        </section>

        <div className="flex min-w-0 flex-col gap-5">
          <section className="rounded-3xl border border-line bg-card p-6">
            <h2 className="text-xl font-semibold tracking-tight text-ink">Contact</h2>
            <div className="mt-4">
              <PartnerContactInfoForm isoId={partner.id} phone={partner.phone} email={partner.email} canEdit={canEdit} />
            </div>
          </section>

          <section className="rounded-3xl border border-line bg-card p-6">
            <h2 className="text-xl font-semibold tracking-tight text-ink">The company</h2>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">Goes by</dt>
                <dd className="mt-1 text-ink">{partner.displayName ?? partner.dbaName ?? partner.legalName}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">State</dt>
                <dd className="mt-1 text-ink">{stateName ?? "Not provided"}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">Website</dt>
                <dd className="mt-1 break-all text-ink">
                  {partner.website ? (
                    <a href={partner.website} target="_blank" rel="noopener noreferrer" className="text-emerald hover:underline">
                      {partner.website.replace(/^https?:\/\//, "")}
                    </a>
                  ) : (
                    "Not provided"
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">Referral code</dt>
                <dd className="mt-1 font-mono text-ink">{partner.referralCode}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">Level and rate</dt>
                <dd className="mt-1 text-ink">
                  {partner.tierCode} · {formatPercent(partner.commissionRate)}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">How they found us</dt>
                <dd className="mt-1 text-ink">
                  {partner.signupSource ? (SIGNUP_SOURCE_LABELS[partner.signupSource] ?? partner.signupSource) : "Not recorded"}
                  {partner.signupSourceDetail ? <span className="block text-muted">{partner.signupSourceDetail}</span> : null}
                </dd>
              </div>
            </dl>
            <ul className="mt-4 flex flex-wrap gap-2 text-xs">
              {setup.map((item) => (
                <li key={item.label} className={`rounded-full px-2.5 py-1 font-semibold ring-1 ${item.done ? "bg-emerald-50 text-emerald-800 ring-emerald-200" : "bg-amber-50 text-amber-800 ring-amber-200"}`}>
                  {item.label} {item.done ? "on file" : "missing"}
                </li>
              ))}
            </ul>
            {session.role === "admin" ? (
              <p className="mt-4 text-xs text-muted">
                Rates, suspension and the agreement are on{" "}
                <Link href="/admin/isos" className="font-semibold text-emerald hover:underline">
                  Managers and rates
                </Link>
                .
              </p>
            ) : null}
          </section>

          <section className="rounded-3xl border border-line bg-card p-6">
            <h2 className="text-xl font-semibold tracking-tight text-ink">Manager</h2>
            <p className="mt-1 text-sm text-ink">
              {partner.managerName ?? "Nobody yet"}
              {partner.managerName ? <span className="text-muted"> looks after this partner.</span> : <span className="text-muted">. Add a manager and new partners rotate to them.</span>}
            </p>
            <div className="mt-4">
              <ReassignPartner isoId={partner.id} currentManagerId={partner.managerId} managers={managers} canEdit={canEdit} />
            </div>
          </section>
        </div>
      </div>

      <section className="rounded-3xl border border-line bg-card p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-xl font-semibold tracking-tight text-ink">Deals</h2>
          <p className="text-sm text-muted">What is in the file, and what is still missing.</p>
        </div>
        {partner.deals.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">No deals yet. That is the first call.</p>
        ) : (
          <ul className="mt-4 divide-y divide-line text-sm">
            {partner.deals.map((deal) => {
              const summary = checklistSummary(deal.checklist);
              return (
                <li key={deal.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <Link href={`/staff/merchants/${deal.id}`} className="font-semibold text-ink hover:text-emerald hover:underline">
                      {deal.businessName}
                    </Link>
                    <p className="mt-1 text-xs text-muted">
                      Sent {relativeDaysInline(deal.createdAt)}
                      {deal.isoEstimatedDebt != null ? ` · ${formatUsd(deal.isoEstimatedDebt)} entered by the partner` : ""}
                    </p>
                    <p className="mt-1 text-xs">
                      <span className={summary.complete ? "font-semibold text-emerald" : "font-semibold text-amber-800"}>
                        File {summary.received} of {summary.total}
                      </span>
                      {summary.missing.length ? <span className="text-muted"> · missing {summary.missing.join(", ").toLowerCase()}</span> : null}
                    </p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${stageTone(deal.stage)}`}>{stageLabel(deal.stage)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </PortalShell>
  );
}
