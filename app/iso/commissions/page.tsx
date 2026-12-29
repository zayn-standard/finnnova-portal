import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { getPhase2Store } from "@/lib/data/phase2-store";
import { formatPercent, formatUsd } from "@/lib/format";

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

  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      <p className="text-sm tracking-[0.18em] text-gold uppercase">ISO commissions</p>
      <h1 className="mt-2 font-serif text-4xl text-navy">Earned, pending, and paid</h1>
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <div className="rounded-sm border border-line bg-card p-4">
          <p className="text-xs text-muted uppercase">Earned</p>
          <p className="mt-1 text-2xl text-navy">{formatUsd(earned)}</p>
        </div>
        <div className="rounded-sm border border-line bg-card p-4">
          <p className="text-xs text-muted uppercase">Pending payout</p>
          <p className="mt-1 text-2xl text-navy">{formatUsd(Math.max(0, earned - paid))}</p>
        </div>
        <div className="rounded-sm border border-line bg-card p-4">
          <p className="text-xs text-muted uppercase">Paid</p>
          <p className="mt-1 text-2xl text-navy">{formatUsd(paid)}</p>
        </div>
      </div>
      <table className="mt-8 w-full text-left text-sm">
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
    </main>
  );
}
