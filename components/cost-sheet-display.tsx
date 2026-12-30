import { formatPercent, formatUsd } from "@/lib/format";
import type { CostSheet } from "@/lib/cost-sheet/calculate";
import { evaluateProgramPayment } from "@/lib/cost-sheet/program-payment";

export function CostSheetDisplay({
  sheet,
  publicCopy = false,
}: {
  sheet: CostSheet;
  publicCopy?: boolean;
}) {
  const paymentCheck = evaluateProgramPayment({
    enrolledDebt: sheet.enrolledDebt,
    programWeeklyPayment: sheet.weeklyPaymentTotal,
  });
  return (
    <section className="rounded-2xl border border-line bg-card p-6 shadow-sm">
      <h2 className="font-semibold text-2xl text-navy">Plan and cost sheet</h2>
      <p className="mt-2 text-sm text-muted">
        This sheet shows the program fee, the weekly collection split, and the{" "}
        {publicCopy ? "optional add-on price" : "optional Citadel price"}. It does not show projected savings or settlement
        percentages.
      </p>
      <dl className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl bg-cream p-4">
          <dt className="text-xs tracking-wide text-muted uppercase">Enrolled debt</dt>
          <dd className="mt-1 text-xl text-navy">{formatUsd(sheet.enrolledDebt)}</dd>
        </div>
        <div className="rounded-2xl bg-cream p-4">
          <dt className="text-xs tracking-wide text-muted uppercase">
            Program fee ({formatPercent(sheet.programFeeRate)} of enrolled debt)
          </dt>
          <dd className="mt-1 text-xl text-navy">{formatUsd(sheet.programFeeAmount)}</dd>
        </div>
        <div className="rounded-2xl bg-cream p-4">
          <dt className="text-xs tracking-wide text-muted uppercase">
            Program weekly payment
          </dt>
          <dd className="mt-1 text-xl text-navy">{formatUsd(sheet.weeklyPaymentTotal)}</dd>
        </div>
        <div className="rounded-2xl bg-cream p-4">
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
      <p className="mt-4 text-sm text-muted">
        Minimum weekly payment {formatUsd(paymentCheck.minimumWeeklyPayment)} ·
        weeks to collect the fee {paymentCheck.weeksToCollect ?? "n/a"}.
        {paymentCheck.belowMinimum
          ? " This payment is below the configured floor and needs a written admin exception."
          : ""}
      </p>
      <div className="mt-6 border-t border-line pt-4">
        <h3 className="font-semibold text-lg text-navy">
          {publicCopy ? "Optional add-on" : "Citadel Business Legal Plan"}
        </h3>
        {sheet.citadelSelected ? (
          <p className="mt-2 text-ink">
            Enrollment {formatUsd(sheet.citadelEnrollmentFee ?? 0)} · monthly{" "}
            {formatUsd(sheet.citadelMonthlyFee ?? 0)}.{" "}
            {publicCopy
              ? "Add-on fees are paid to the add-on provider."
              : "Citadel fees are paid to Citadel."}
          </p>
        ) : (
          <p className="mt-2 text-muted">
            {publicCopy ? "Add-on not selected." : "Citadel plan not selected."}
          </p>
        )}
      </div>
    </section>
  );
}
