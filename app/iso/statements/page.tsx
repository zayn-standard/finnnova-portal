import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { getPhase2Store } from "@/lib/data/phase2-store";
import { statementRows } from "@/lib/statements/export";
import { buildMonthlyStatement } from "@/lib/commissions/accrual";
import { formatPercent, formatUsd } from "@/lib/format";

export const metadata = { title: "ISO statement" };

export default async function IsoStatementPage() {
  const session = await getPortalSession();
  if (!session || !["iso", "admin", "staff"].includes(session.role)) {
    redirect("/login");
  }
  const store = await getPhase2Store();
  const commissions = store.commissions.filter(
    (entry) => !session.isoId || entry.isoId === session.isoId,
  );
  const rows = statementRows(commissions, store.merchants);
  const paid = store.payouts
    .filter((payout) => !session.isoId || payout.isoId === session.isoId)
    .reduce((sum, payout) => sum + payout.amount, 0);
  const totals = buildMonthlyStatement({
    lines: rows,
    adjustments: 0,
    paidAmount: paid,
  });

  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      <p className="text-sm tracking-[0.18em] text-gold uppercase">December 2026</p>
      <h1 className="mt-2 font-serif text-4xl text-navy">Monthly ISO commission statement</h1>
      <table className="mt-8 w-full text-left text-sm">
        <thead>
          <tr className="text-muted">
            <th className="py-2">Merchant</th>
            <th>Fees collected</th>
            <th>Rate</th>
            <th>Commission</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.merchantLabel} className="border-t border-line">
              <td className="py-2">{row.merchantLabel}</td>
              <td>{formatUsd(row.feesCollected)}</td>
              <td>{formatPercent(row.commissionRate)}</td>
              <td>{formatUsd(row.commissionAmount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <dl className="mt-6 grid gap-3 md:grid-cols-2">
        <div>Adjustments {formatUsd(totals.adjustments)}</div>
        <div>Paid {formatUsd(totals.paidAmount)}</div>
        <div>Net due {formatUsd(totals.netDue)}</div>
      </dl>
      <div className="mt-6 flex gap-4 text-sm">
        <a href="/api/iso/statement?format=csv" className="text-navy underline">
          Export CSV
        </a>
        <a href="/api/iso/statement?format=pdf" className="text-navy underline">
          Export PDF
        </a>
      </div>
    </main>
  );
}
