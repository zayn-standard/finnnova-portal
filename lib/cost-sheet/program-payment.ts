import { DEFAULT_PROGRAM_SETTINGS } from "@/config/program";

export const DEFAULT_MINIMUM_WEEKLY_PER_100K = 2564;

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function minimumWeeklyPayment(
  enrolledDebt: number,
  per100k: number = DEFAULT_MINIMUM_WEEKLY_PER_100K,
): number {
  return roundMoney((enrolledDebt / 100000) * per100k);
}

export function weeksToCollectFee(
  enrolledDebt: number,
  weeklyPayment: number,
  feeCollectionRate: number = DEFAULT_PROGRAM_SETTINGS.weeklyFeeCollectionRate,
): number | null {
  if (weeklyPayment <= 0) {
    return null;
  }
  const feeCents = Math.round(
    (enrolledDebt * DEFAULT_PROGRAM_SETTINGS.programFeeRate + Number.EPSILON) * 100,
  );
  const shareCents = Math.round((weeklyPayment * feeCollectionRate + Number.EPSILON) * 100);
  if (shareCents <= 0 || feeCents <= 0) {
    return null;
  }
  let remaining = feeCents;
  let weeks = 0;
  while (remaining > 0 && weeks < 520) {
    remaining -= Math.min(shareCents, remaining);
    weeks += 1;
  }
  return weeks;
}

export function evaluateProgramPayment(options: {
  enrolledDebt: number;
  programWeeklyPayment: number;
  minimumPer100k?: number;
  exceptionReason?: string | null;
}): {
  minimumWeeklyPayment: number;
  weeksToCollect: number | null;
  belowMinimum: boolean;
  allowed: boolean;
  reason: string | null;
} {
  const minimum = minimumWeeklyPayment(
    options.enrolledDebt,
    options.minimumPer100k ?? DEFAULT_MINIMUM_WEEKLY_PER_100K,
  );
  const belowMinimum = options.programWeeklyPayment < minimum;
  const hasException = Boolean(options.exceptionReason && options.exceptionReason.trim().length >= 12);
  return {
    minimumWeeklyPayment: minimum,
    weeksToCollect: weeksToCollectFee(options.enrolledDebt, options.programWeeklyPayment),
    belowMinimum,
    allowed: !belowMinimum || hasException,
    reason: belowMinimum && !hasException
      ? "Weekly payment is below the configured minimum and needs a written admin exception."
      : null,
  };
}
