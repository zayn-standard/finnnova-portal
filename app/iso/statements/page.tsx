import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { getPhase2Store } from "@/lib/data/phase2-store";
import { statementRows } from "@/lib/statements/export";
import { buildMonthlyStatement } from "@/lib/commissions/accrual";
import { formatPercent, formatUsd } from "@/lib/format";
import { PortalShell } from "@/components/portal-shell";
import { ISO_NAV } from "@/lib/portal-nav";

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
    <PortalShell eyebrow="December 2026" title="Monthly ISO commission statement" nav={ISO_NAV}>
      <div className="overflow-x-auto">
      <table className="w-full min-w-[32rem] text-left text-sm">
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
      </div>
      <dl className="mt-6 grid gap-3 md:grid-cols-2">
        <div>
          <dt>Adjustments</dt>
          <dd>{formatUsd(totals.adjustments)}</dd>
        </div>
        <div>
          <dt>Paid</dt>
          <dd>{formatUsd(totals.paidAmount)}</dd>
        </div>
        <div>
          <dt>Net due</dt>
          <dd>{formatUsd(totals.netDue)}</dd>
        </div>
      </dl>
      <div className="mt-6 flex gap-4 text-sm">
        <a href="/api/iso/statement?format=csv" className="text-navy underline">
          Export CSV
        </a>
        <a href="/api/iso/statement?format=pdf" className="text-navy underline">
          Export PDF
        </a>
      </div>
    </PortalShell>
  );
}
