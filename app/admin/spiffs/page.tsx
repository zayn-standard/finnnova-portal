import { redirect } from "next/navigation";
import { SpiffReviewActions, SpiffRuleForm } from "@/components/admin-spiff-forms";
import { PortalShell } from "@/components/portal-shell";
import { getPortalSession } from "@/lib/auth/session";
import { listSpiffAwardsForAdmin } from "@/lib/data/iso-spiffs";
import { formatUsd } from "@/lib/format";
import { monthLabel, spiffStatusLabel } from "@/lib/iso/spiffs";
import { ADMIN_NAV } from "@/lib/portal-nav";

export const metadata = { title: "ISO spiffs" };

export default async function AdminSpiffsPage() {
  const session = await getPortalSession();
  if (!session || session.role !== "admin") redirect("/login");
  const { rules, awards } = await listSpiffAwardsForAdmin();
  const open = awards.filter((award) => award.status === "earned" || award.status === "approved");
  const closed = awards.filter((award) => award.status === "paid" || award.status === "voided");

  return (
    <PortalShell
      eyebrow="Admin"
      title="ISO spiffs"
      description="A spiff is earned when an ISO's referred files enroll in volume inside one calendar month. Each one is reviewed here before it pays. Every change is audit-logged. Commission math is unchanged."
      nav={ADMIN_NAV}
      idleMinutes={30}
    >
      <section className="rounded-2xl border border-line bg-card p-5">
        <h2 className="text-xl font-semibold">Rules</h2>
        <p className="mt-1 text-sm text-muted">
          A rule counts files that enrolled this calendar month and are still active. Changing a rule affects future months only.
        </p>
        <div className="mt-4 space-y-4">
          {rules.map((rule) => (
            <SpiffRuleForm
              key={rule.code}
              code={rule.code}
              name={rule.name}
              threshold={rule.threshold}
              amount={rule.amount}
              isActive={rule.isActive}
            />
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-card p-5">
        <h2 className="text-xl font-semibold">Waiting on you</h2>
        {open.length === 0 ? <p className="mt-2 text-sm text-muted">No spiffs are waiting for review.</p> : null}
        <ul className="mt-3 divide-y divide-line">
          {open.map((award) => (
            <li key={award.id} className="py-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-medium text-ink">
                  {award.isoName} · {monthLabel(award.periodMonth)}
                </p>
                <p className="text-sm text-muted">
                  {formatUsd(award.amount)} · {award.qualifyingCount} files · {spiffStatusLabel(award.status)}
                </p>
              </div>
              <p className="text-sm text-muted">{award.ruleName}</p>
              <SpiffReviewActions awardId={award.id} status={award.status} />
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl border border-line bg-card p-5">
        <h2 className="text-xl font-semibold">Paid and voided</h2>
        {closed.length === 0 ? <p className="mt-2 text-sm text-muted">Nothing here yet.</p> : null}
        <ul className="mt-3 space-y-2 text-sm">
          {closed.map((award) => (
            <li key={award.id} className="flex flex-wrap justify-between gap-2">
              <span>
                {award.isoName} · {monthLabel(award.periodMonth)}
              </span>
              <span className="text-muted">
                {formatUsd(award.amount)} · {spiffStatusLabel(award.status)}
                {award.paidAt ? ` · ${award.paidAt.slice(0, 10)}` : ""}
                {award.notes ? ` · ${award.notes}` : ""}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </PortalShell>
  );
}
