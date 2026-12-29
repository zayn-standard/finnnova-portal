import { formatPercent, formatUsd } from "@/lib/format";
import type { CostSheet } from "@/lib/cost-sheet/calculate";

export function CostSheetDisplay({ sheet }: { sheet: CostSheet }) {
  return (
    <section className="rounded-sm border border-line bg-card p-6 shadow-sm">
      <h2 className="font-serif text-2xl text-navy">Plan and cost sheet</h2>
      <p className="mt-2 text-sm text-muted">
        This sheet shows the program fee, the weekly collection split, and the
        optional Citadel price. It does not show projected savings or settlement
        percentages.
      </p>
      <dl className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="rounded-sm bg-cream p-4">
          <dt className="text-xs tracking-wide text-muted uppercase">Enrolled debt</dt>
          <dd className="mt-1 text-xl text-navy">{formatUsd(sheet.enrolledDebt)}</dd>
        </div>
        <div className="rounded-sm bg-cream p-4">
          <dt className="text-xs tracking-wide text-muted uppercase">
            Program fee ({formatPercent(sheet.programFeeRate)} of enrolled debt)
          </dt>
          <dd className="mt-1 text-xl text-navy">{formatUsd(sheet.programFeeAmount)}</dd>
        </div>
        <div className="rounded-sm bg-cream p-4">
          <dt className="text-xs tracking-wide text-muted uppercase">
            Combined weekly debt payments
          </dt>
          <dd className="mt-1 text-xl text-navy">{formatUsd(sheet.weeklyPaymentTotal)}</dd>
        </div>
        <div className="rounded-sm bg-cream p-4">
          <dt className="text-xs tracking-wide text-muted uppercase">
            Weekly split ({formatPercent(sheet.weeklyFeeCollectionRate)} of each
            cleared weekly payment toward the fee)
          </dt>
          <dd className="mt-1 text-xl text-navy">
            {formatUsd(sheet.weeklyFeeCollection)}
            <span className="ml-2 text-sm font-normal text-muted">
              fee · {formatUsd(sheet.weeklyRemainder)} remainder
            </span>
          </dd>
        </div>
      </dl>
      <div className="mt-6 border-t border-line pt-4">
        <h3 className="font-serif text-lg text-navy">Citadel Business Legal Plan</h3>
        {sheet.citadelSelected ? (
          <p className="mt-2 text-ink">
            Enrollment {formatUsd(sheet.citadelEnrollmentFee ?? 0)} · monthly{" "}
            {formatUsd(sheet.citadelMonthlyFee ?? 0)}. Citadel fees are paid to
            Citadel.
          </p>
        ) : (
          <p className="mt-2 text-muted">Citadel plan not selected.</p>
        )}
      </div>
    </section>
  );
}
