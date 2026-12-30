import { ComplianceNote } from "@/components/compliance-note";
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
    <section className="border border-line bg-card p-5 md:p-6">
      <h2 className="text-xl font-semibold text-ink">Plan and cost sheet</h2>
      <p className="mt-2 text-sm text-muted">
        This sheet shows the 22% program fee, the weekly collection split, and the{" "}
        {publicCopy ? "optional add-on price" : "optional Citadel price"}. It does not show projected savings or settlement
        percentages. You may cancel within 5 business days of signing for a full refund.
      </p>
      <ComplianceNote className="mt-3" />
      <dl className="mt-5 grid gap-0 border-y border-line md:grid-cols-2">
        <div className="border-b border-line py-3 md:pr-6">
          <dt className="text-xs tracking-wide text-muted uppercase">Enrolled debt</dt>
          <dd className="mt-1 text-xl text-ink">{formatUsd(sheet.enrolledDebt)}</dd>
        </div>
        <div className="border-b border-line py-3">
          <dt className="text-xs tracking-wide text-muted uppercase">
            Program fee ({formatPercent(sheet.programFeeRate)} of enrolled debt)
          </dt>
          <dd className="mt-1 text-xl text-ink">{formatUsd(sheet.programFeeAmount)}</dd>
        </div>
        <div className="border-b border-line py-3 md:border-b-0 md:pr-6">
          <dt className="text-xs tracking-wide text-muted uppercase">
            Program weekly payment
          </dt>
          <dd className="mt-1 text-xl text-ink">{formatUsd(sheet.weeklyPaymentTotal)}</dd>
        </div>
        <div className="py-3">
          <dt className="text-xs tracking-wide text-muted uppercase">
            Weekly split ({formatPercent(sheet.weeklyFeeCollectionRate)} of each
            cleared weekly payment toward the fee)
          </dt>
          <dd className="mt-1 text-xl text-ink">
            {formatUsd(sheet.weeklyFeeCollection)}
            <span className="ml-2 text-sm font-normal text-muted">
              fee · {formatUsd(sheet.weeklyRemainder)} remainder
            </span>
          </dd>
        </div>
      </dl>
      <p className="mt-4 text-sm text-muted">
        Minimum weekly payment {formatUsd(paymentCheck.minimumWeeklyPayment)} ·
        weeks to collect the fee {paymentCheck.weeksToCollect ?? "not available"}.
        {paymentCheck.belowMinimum
          ? " This payment is below the configured floor and needs a written admin exception."
          : ""}
      </p>
      <div className="mt-6 border-t border-line pt-4">
        <h3 className="text-lg font-semibold text-ink">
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
