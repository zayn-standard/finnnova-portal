import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { getPhase2Store } from "@/lib/data/phase2-store";
import { formatPercent, formatUsd } from "@/lib/format";
import { PortalShell } from "@/components/portal-shell";
import { ISO_NAV } from "@/lib/portal-nav";
import { syncIsoSpiffs } from "@/lib/data/iso-spiffs";
import { monthLabel, spiffStatusLabel } from "@/lib/iso/spiffs";

export const metadata = { title: "ISO commissions" };

export default async function IsoCommissionsPage() {
  const session = await getPortalSession();
  if (!session || !["iso", "admin", "staff"].includes(session.role)) {
    redirect("/login");
  }
  const store = await getPhase2Store();
  const entries = store.commissions.filter(
    (entry) => !session.isoId || entry.isoId === session.isoId,
  );
  const earned = entries.reduce((sum, entry) => sum + entry.amount, 0);
  const paid = store.payouts
    .filter((payout) => !session.isoId || payout.isoId === session.isoId)
    .reduce((sum, payout) => sum + payout.amount, 0);
  const spiffs = session.isoId ? await syncIsoSpiffs(session.isoId) : null;

  return (
    <PortalShell eyebrow="ISO commissions" title="Commission totals" nav={ISO_NAV}>
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-line bg-card p-4">
          <p className="text-xs text-muted uppercase">Earned</p>
          <p className="mt-1 text-2xl text-navy">{formatUsd(earned)}</p>
        </div>
        <div className="rounded-2xl border border-line bg-card p-4">
          <p className="text-xs text-muted uppercase">Unpaid</p>
          <p className="mt-1 text-2xl text-navy">{formatUsd(Math.max(0, earned - paid))}</p>
        </div>
        <div className="rounded-2xl border border-line bg-card p-4">
          <p className="text-xs text-muted uppercase">Paid</p>
          <p className="mt-1 text-2xl text-navy">{formatUsd(paid)}</p>
        </div>
      </div>
      <div className="overflow-x-auto">
      <table className="w-full min-w-[36rem] text-left text-sm">
        <thead>
          <tr className="text-muted">
            <th className="py-2">Date</th>
            <th>Fee collected</th>
            <th>Rate</th>
            <th>Commission</th>
            <th>Type</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => (
            <tr key={entry.id} className="border-t border-line">
              <td className="py-2">{entry.occurredAt.slice(0, 10)}</td>
              <td>{formatUsd(entry.feeCollected)}</td>
              <td>{formatPercent(entry.rate)}</td>
              <td>{formatUsd(entry.amount)}</td>
              <td>{entry.entryType}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      <section className="mt-8 rounded-2xl border border-line bg-card p-5">
        <h2 className="text-xl font-semibold">Spiffs</h2>
        <p className="mt-1 text-sm text-muted">
          Cash bonuses for enrolled files in a calendar month. Separate from commission. Each one is reviewed before it pays.
        </p>
        {!spiffs || spiffs.awards.length === 0 ? (
          <p className="mt-3 text-sm text-muted">No spiffs yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line text-sm">
            {spiffs.awards.map((award) => (
              <li key={award.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span>{monthLabel(award.periodMonth)} · {award.qualifyingCount} files</span>
                <span className="text-muted">
                  {formatUsd(award.amount)} · {spiffStatusLabel(award.status)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </PortalShell>
  );
}
