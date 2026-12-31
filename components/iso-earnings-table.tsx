import type { EarningsRow } from "@/lib/data/iso-earnings";
import { earningsMonthLabel } from "@/lib/data/iso-earnings";
import { formatUsd } from "@/lib/format";

const STAGE_LABELS: Record<string, string> = {
  started: "Started",
  qualified: "Qualified",
  declined: "Declined",
  enrolling: "Enrolling",
  active: "Active",
  hold: "On hold",
  cancelled: "Cancelled",
  completed: "Completed",
};

function stageLabel(stage: string): string {
  return STAGE_LABELS[stage] ?? stage.charAt(0).toUpperCase() + stage.slice(1);
}

/** Per-deal earnings: what was collected, the partner's share, what paid, and the estimate still to come. */
export function IsoEarningsTable({ rows }: { rows: EarningsRow[] }) {
  return (
    <section className="min-w-0 rounded-3xl border border-line bg-card p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-xl font-semibold tracking-tight text-ink">By deal</h2>
        <p className="text-xs text-muted">Highest share first</p>
      </div>
      {rows.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
          Your first deal shows here once a client payment clears.
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead>
              <tr className="text-xs tracking-[0.12em] text-muted uppercase">
                <th className="py-2 font-semibold">Deal</th>
                <th className="font-semibold">Stage</th>
                <th className="text-right font-semibold">Fees collected</th>
                <th className="text-right font-semibold">Your share</th>
                <th className="text-right font-semibold">Paid</th>
                <th className="text-right font-semibold">
                  <span className="inline-flex items-center gap-1.5">
                    Still to come
                    <span className="rounded-full bg-cream px-1.5 py-0.5 text-[10px] font-semibold tracking-normal text-muted normal-case">
                      Estimate
                    </span>
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.merchantId} className="border-t border-line">
                  <td className="py-2.5 font-semibold text-ink">{row.name}</td>
                  <td className="text-muted">{stageLabel(row.stage)}</td>
                  <td className="text-right tabular-nums">{formatUsd(row.feesCollected)}</td>
                  <td className="text-right font-semibold tabular-nums text-ink">{formatUsd(row.share)}</td>
                  <td className="text-right tabular-nums">{formatUsd(row.paid)}</td>
                  <td className="text-right tabular-nums text-muted">
                    {row.upcomingEstimate == null ? "Not yet known" : formatUsd(row.upcomingEstimate)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-4 text-xs text-muted">
        Estimates assume the plan runs to completion. Pay is on program fees actually collected.
      </p>
    </section>
  );
}

/** Monthly statement downloads, newest month first, plus an all-time row. */
export function IsoStatementsList({ months }: { months: Array<{ month: string; share: number }> }) {
  return (
    <section className="rounded-3xl border border-line bg-card p-6">
      <h2 className="text-xl font-semibold tracking-tight text-ink">Monthly statements</h2>
      <p className="mt-1 text-sm text-muted">Download a month or everything so far. CSV for your books, PDF to file.</p>
      {months.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
          Your first statement appears after the first cleared payment.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-line text-sm">
          {months.map((entry) => (
            <li key={entry.month} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
              <p className="text-ink">
                <span className="font-semibold">{earningsMonthLabel(entry.month)}</span>
                <span className="text-muted"> · {formatUsd(entry.share)} share</span>
              </p>
              <StatementLinks query={`month=${entry.month}&`} />
            </li>
          ))}
          <li className="flex flex-wrap items-center justify-between gap-3 py-2.5">
            <p className="font-semibold text-ink">All time</p>
            <StatementLinks query="" />
          </li>
        </ul>
      )}
    </section>
  );
}

function StatementLinks({ query }: { query: string }) {
  return (
    <span className="flex gap-3 text-sm">
      <a href={`/api/iso/statement?${query}format=csv`} className="font-semibold text-emerald hover:underline">
        CSV
      </a>
      <a href={`/api/iso/statement?${query}format=pdf`} className="font-semibold text-emerald hover:underline">
        PDF
      </a>
    </span>
  );
}
