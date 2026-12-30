import { DEFAULT_PROGRAM_SETTINGS } from "@/config/program";

export const DEFAULT_MINIMUM_WEEKLY_PER_100K = 2564;
export const FEE_COLLECTION_WEEKS = 26;

function ceilMoney(value: number): number {
  return Math.ceil(value * 100 - 1e-6) / 100;
}

function dollarsToCents(amount: number): number {
  return Math.round((Number(amount) + Number.EPSILON) * 100);
}

export function weeksToCollectFee(
  enrolledDebt: number,
  weeklyPayment: number,
  feeCollectionRate: number = DEFAULT_PROGRAM_SETTINGS.weeklyFeeCollectionRate,
  feeRate: number = DEFAULT_PROGRAM_SETTINGS.programFeeRate,
): number | null {
  if (weeklyPayment <= 0) {
    return null;
  }
  const feeCents = Math.round((enrolledDebt * feeRate + Number.EPSILON) * 100);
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

export function minimumWeeklyPaymentToClearFee(options: {
  enrolledDebt: number;
  feeRate?: number;
  collectionRate?: number;
  weeks?: number;
}): { exact: number; roundedUp: number } {
  const feeRate = options.feeRate ?? DEFAULT_PROGRAM_SETTINGS.programFeeRate;
  const collectionRate = options.collectionRate ?? DEFAULT_PROGRAM_SETTINGS.weeklyFeeCollectionRate;
  const weeks = options.weeks ?? FEE_COLLECTION_WEEKS;
  const feeCents = Math.round(
    (dollarsToCents(options.enrolledDebt) * feeRate + Number.EPSILON),
  );
  if (feeCents <= 0 || collectionRate <= 0 || weeks <= 0) {
    return { exact: 0, roundedUp: 0 };
  }

  const exact = feeCents / 100 / (weeks * collectionRate);
  let weeklyCents = Math.ceil(feeCents / (weeks * collectionRate) - 1e-6);
  let weekly = weeklyCents / 100;
  while ((weeksToCollectFee(options.enrolledDebt, weekly, collectionRate, feeRate) ?? weeks + 1) > weeks) {
    weeklyCents += 1;
    weekly = weeklyCents / 100;
    if (weeklyCents > feeCents) {
      break;
    }
  }
  return { exact, roundedUp: weekly };
}

export function minimumWeeklyPayment(
  enrolledDebt: number,
  per100k: number = DEFAULT_MINIMUM_WEEKLY_PER_100K,
  feeRate: number = DEFAULT_PROGRAM_SETTINGS.programFeeRate,
  collectionRate: number = DEFAULT_PROGRAM_SETTINGS.weeklyFeeCollectionRate,
): number {
  const clearance = minimumWeeklyPaymentToClearFee({
    enrolledDebt,
    feeRate,
    collectionRate,
  });
  const configured = ceilMoney((enrolledDebt / 100000) * per100k);
  return Math.max(clearance.roundedUp, configured);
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
