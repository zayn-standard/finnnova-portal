"use client";

import { useMemo, useState } from "react";
import { DEFAULT_PROGRAM_SETTINGS } from "@/config/program";
import {
  calculateProgramFee,
  calculateWeeklyFeeCollection,
} from "@/lib/cost-sheet/calculate";
import {
  minimumWeeklyPayment,
  weeksToCollectFee,
} from "@/lib/cost-sheet/program-payment";
import { formatUsd } from "@/lib/format";
import { Disclaimer, fieldClass } from "@/components/ui";

export function WeeklyExplainer({
  programFeeRate = DEFAULT_PROGRAM_SETTINGS.programFeeRate,
  weeklyFeeCollectionRate = DEFAULT_PROGRAM_SETTINGS.weeklyFeeCollectionRate,
}: {
  programFeeRate?: number;
  weeklyFeeCollectionRate?: number;
}) {
  const [enrolledDebt, setEnrolledDebt] = useState(100000);
  const minimum = minimumWeeklyPayment(enrolledDebt);
  const [weeklyPayment, setWeeklyPayment] = useState(minimum);

  const sheet = useMemo(() => {
    const fee = calculateProgramFee(enrolledDebt, programFeeRate);
    const feeShare = calculateWeeklyFeeCollection(
      weeklyPayment,
      weeklyFeeCollectionRate,
    );
    return {
      fee,
      feeShare,
      remainder: Math.round((weeklyPayment - feeShare + Number.EPSILON) * 100) / 100,
      minimum,
      weeks: weeksToCollectFee(enrolledDebt, weeklyPayment),
      belowMinimum: weeklyPayment < minimum,
    };
  }, [enrolledDebt, weeklyPayment, minimum, programFeeRate, weeklyFeeCollectionRate]);

  return (
    <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
      <div className="space-y-4">
        <label className="block text-sm">
          <span className="text-muted">Enrolled business debt</span>
          <input
            className={fieldClass}
            type="number"
            min={DEFAULT_PROGRAM_SETTINGS.minimumEnrolledDebt}
            step={1000}
            value={enrolledDebt}
            onChange={(event) => {
              const next = Number(event.target.value) || 0;
              setEnrolledDebt(next);
              setWeeklyPayment(minimumWeeklyPayment(next));
            }}
          />
        </label>
        <label className="block text-sm">
          <span className="text-muted">Program weekly payment to illustrate</span>
          <input
            className={fieldClass}
            type="number"
            min={1}
            step="0.01"
            value={weeklyPayment}
            onChange={(event) => setWeeklyPayment(Number(event.target.value) || 0)}
          />
        </label>
        <p className="text-sm text-muted">
          The default weekly figure is rounded up to the cent so 26 weeks of the
          33% fee share covers the program fee. For $100,000 enrolled, that
          minimum is {formatUsd(minimumWeeklyPayment(100000))}. A lower payment
          needs a written admin exception. This explainer uses the same fee math
          as the cost sheet.
        </p>
      </div>
      <dl className="grid gap-3 sm:grid-cols-2">
        <div className="border-t border-line py-3">
          <dt className="text-xs tracking-wide text-muted uppercase">Program fee</dt>
          <dd className="mt-1 text-2xl font-semibold text-ink">
            {formatUsd(sheet.fee)}
            <span className="mt-1 block text-xs font-normal text-muted">22% of enrolled debt</span>
          </dd>
        </div>
        <div className="border-t border-line py-3">
          <dt className="text-xs tracking-wide text-muted uppercase">Weekly minimum</dt>
          <dd className="mt-1 text-2xl font-semibold text-ink">{formatUsd(sheet.minimum)}</dd>
        </div>
        <div className="border-t border-line py-3">
          <dt className="text-xs tracking-wide text-muted uppercase">Fee share of each cleared payment</dt>
          <dd className="mt-1 text-2xl font-semibold text-ink">
            {formatUsd(sheet.feeShare)}
            <span className="mt-1 block text-xs font-normal text-muted">{Math.round(weeklyFeeCollectionRate * 100)}% of the weekly payment</span>
          </dd>
        </div>
        <div className="border-t border-line py-3">
          <dt className="text-xs tracking-wide text-muted uppercase">Remainder after the fee share</dt>
          <dd className="mt-1 text-2xl font-semibold text-ink">{formatUsd(sheet.remainder)}</dd>
        </div>
        <div className="border-t border-line py-3 sm:col-span-2">
          <dt className="text-xs tracking-wide text-muted uppercase">Illustrative weeks to collect the program fee</dt>
          <dd className="mt-1 text-2xl font-semibold text-ink">
            {sheet.weeks ?? "not available"}
            {sheet.belowMinimum ? (
              <span className="mt-2 block text-sm font-normal text-danger">
                This weekly amount is below the configured minimum.
              </span>
            ) : null}
          </dd>
        </div>
      </dl>
      <div className="mt-4">
        <Disclaimer />
      </div>
    </div>
  );
}
