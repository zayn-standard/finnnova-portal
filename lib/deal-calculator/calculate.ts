import {
  DEFAULT_CITADEL_TIERS,
  DEFAULT_PROGRAM_SETTINGS,
  DEFAULT_RESTRICTED_STATE_CODES,
} from "@/config/program";
import type { CitadelTier } from "@/lib/cost-sheet/calculate";
import {
  FEE_COLLECTION_WEEKS,
  minimumWeeklyPaymentToClearFee,
} from "@/lib/cost-sheet/program-payment";

export { FEE_COLLECTION_WEEKS };
export const PENDING_FEE_COLLECTION_RATE = 0.5;
export const ISO_CALCULATOR_RATES = [0.15, 0.2, 0.25, 0.3] as const;

export type DealDebtLine = {
  funder: string;
  balance: number;
};

export type DealCalculatorSettings = {
  programFeeRate: number;
  weeklyFeeCollectionRate: number;
  minimumEnrolledDebt: number;
  minimumWeeklyPaymentPer100k: number;
  restrictedStateCodes: readonly string[];
};

export type DealCalculatorInput = {
  debts: readonly DealDebtLine[];
  state: string;
  weeklyPayment?: number | null;
  termWeeks?: number | null;
  isoCommissionRate: number;
  addOnTierCode?: string | null;
  stateStatus?: "approved" | "blocked" | "needs_review" | null;
};

export type RoundingNote = {
  label: string;
  exact: number;
  rounded: number;
};

export type DealScheduleWeek = {
  week: number;
  payment: number;
  feeCollected: number;
  remainderAfterFee: number;
  feeRemaining: number;
  isoCommission: number;
  finnovaNet: number;
  partialFeePayment: boolean;
};

export type DealQuote = {
  enrolledDebt: number;
  programFeeRate: number;
  programFeeAmount: number;
  weeklyPayment: number;
  weeklyPaymentSource: "weekly" | "term";
  termWeeks: number | null;
  weeklyFeeCollectionRate: number;
  weeklyFeeShare: number;
  weeklyRemainderAfterFee: number;
  weeksToCollectFee: number | null;
  within26Weeks: boolean;
  minimumWeeklyPayment: number;
  isoCommissionRate: number;
  isoCommissionPerPayment: number;
  isoCommissionPerMonth: number;
  finnovaNetPerPayment: number;
  finnovaNetTotal: number;
  addOnSelected: boolean;
  addOnLabel: string | null;
  addOnEnrollmentFee: number;
  addOnMonthlyFee: number;
  addOnFinNovaEarnings: 0;
  schedule: DealScheduleWeek[];
  rounding: RoundingNote[];
  flags: {
    belowMinimumDebt: boolean;
    blockedState: boolean;
    stateNeedsReview: boolean;
    feeBeyond26Weeks: boolean;
    belowWeeklyMinimum: boolean;
  };
};

export function dollarsToCents(amount: number): number {
  return Math.round((Number(amount) + Number.EPSILON) * 100);
}

export function centsToDollars(cents: number): number {
  return Math.round(cents) / 100;
}

function roundRatioToCents(cents: number, rate: number): { exact: number; rounded: number } {
  const exact = cents * rate;
  return { exact, rounded: Math.round(exact + Number.EPSILON) };
}

export function defaultDealSettings(): DealCalculatorSettings {
  return {
    programFeeRate: DEFAULT_PROGRAM_SETTINGS.programFeeRate,
    weeklyFeeCollectionRate: DEFAULT_PROGRAM_SETTINGS.weeklyFeeCollectionRate,
    minimumEnrolledDebt: DEFAULT_PROGRAM_SETTINGS.minimumEnrolledDebt,
    minimumWeeklyPaymentPer100k: DEFAULT_PROGRAM_SETTINGS.minimumWeeklyPaymentPer100k,
    restrictedStateCodes: DEFAULT_RESTRICTED_STATE_CODES,
  };
}

export function calculateDealQuote(
  input: DealCalculatorInput,
  settings: DealCalculatorSettings = defaultDealSettings(),
  addOnTiers: readonly CitadelTier[] = DEFAULT_CITADEL_TIERS,
): DealQuote {
  const enrolledCents = input.debts.reduce(
    (total, debt) => total + Math.max(0, dollarsToCents(debt.balance || 0)),
    0,
  );
  const fee = roundRatioToCents(enrolledCents, settings.programFeeRate);
  const clearance = minimumWeeklyPaymentToClearFee({
    enrolledDebt: centsToDollars(enrolledCents),
    feeRate: settings.programFeeRate,
    collectionRate: settings.weeklyFeeCollectionRate,
  });
  const configuredMinimumCents = Math.ceil(
    (enrolledCents * settings.minimumWeeklyPaymentPer100k) / 100000 - 1e-6,
  );
  const minimum = {
    exact: clearance.exact,
    rounded: Math.max(dollarsToCents(clearance.roundedUp), configuredMinimumCents),
  };

  const termWeeks =
    input.termWeeks && input.termWeeks > 0 ? Math.round(input.termWeeks) : null;
  const weeklyFromTerm =
    termWeeks && enrolledCents > 0
      ? Math.round(enrolledCents / termWeeks + Number.EPSILON)
      : 0;
  const weeklyCents =
    input.weeklyPayment && input.weeklyPayment > 0
      ? dollarsToCents(input.weeklyPayment)
      : weeklyFromTerm;
  const weeklyPaymentSource: "weekly" | "term" =
    input.weeklyPayment && input.weeklyPayment > 0 ? "weekly" : "term";

  const share = roundRatioToCents(weeklyCents, settings.weeklyFeeCollectionRate);
  const isoRate = Math.min(Math.max(input.isoCommissionRate, 0), 0.3);

  const schedule: DealScheduleWeek[] = [];
  let remaining = fee.rounded;
  let week = 0;
  while (remaining > 0 && weeklyCents > 0 && week < 520) {
    week += 1;
    const collected = Math.min(share.rounded, remaining);
    const remainder = weeklyCents - collected;
    const commission = roundRatioToCents(collected, isoRate).rounded;
    remaining -= collected;
    schedule.push({
      week,
      payment: centsToDollars(weeklyCents),
      feeCollected: centsToDollars(collected),
      remainderAfterFee: centsToDollars(remainder),
      feeRemaining: centsToDollars(remaining),
      isoCommission: centsToDollars(commission),
      finnovaNet: centsToDollars(collected - commission),
      partialFeePayment: collected < share.rounded,
    });
  }

  const weeksToCollectFee = weeklyCents > 0 && fee.rounded > 0 ? schedule.length : null;
  const monthRows = schedule.slice(0, 4);
  const monthCommission = monthRows.reduce(
    (total, row) => total + dollarsToCents(row.isoCommission),
    0,
  );
  const totalCommission = schedule.reduce(
    (total, row) => total + dollarsToCents(row.isoCommission),
    0,
  );
  const firstFull = schedule.find((row) => !row.partialFeePayment) ?? schedule[0];
  const addOn = input.addOnTierCode
    ? addOnTiers.find((tier) => tier.code === input.addOnTierCode) ?? null
    : null;
  const state = input.state.trim().toUpperCase();
  const blocked =
    settings.restrictedStateCodes.map((code) => code.toUpperCase()).includes(state) ||
    input.stateStatus === "blocked";

  return {
    enrolledDebt: centsToDollars(enrolledCents),
    programFeeRate: settings.programFeeRate,
    programFeeAmount: centsToDollars(fee.rounded),
    weeklyPayment: centsToDollars(weeklyCents),
    weeklyPaymentSource,
    termWeeks,
    weeklyFeeCollectionRate: settings.weeklyFeeCollectionRate,
    weeklyFeeShare: centsToDollars(share.rounded),
    weeklyRemainderAfterFee: centsToDollars(Math.max(0, weeklyCents - share.rounded)),
    weeksToCollectFee,
    within26Weeks: weeksToCollectFee != null && weeksToCollectFee <= FEE_COLLECTION_WEEKS,
    minimumWeeklyPayment: centsToDollars(minimum.rounded),
    isoCommissionRate: isoRate,
    isoCommissionPerPayment: firstFull ? firstFull.isoCommission : 0,
    isoCommissionPerMonth: centsToDollars(monthCommission),
    finnovaNetPerPayment: firstFull ? firstFull.finnovaNet : 0,
    finnovaNetTotal: centsToDollars(fee.rounded - totalCommission),
    addOnSelected: Boolean(addOn),
    addOnLabel: addOn ? addOn.label.replace(/\bCitadel\b/gi, "Optional add-on") : null,
    addOnEnrollmentFee: addOn?.enrollmentFee ?? 0,
    addOnMonthlyFee: addOn?.monthlyFee ?? 0,
    addOnFinNovaEarnings: 0,
    schedule,
    rounding: [
      {
        label: "Program fee",
        exact: fee.exact / 100,
        rounded: centsToDollars(fee.rounded),
      },
      {
        label: "Fee share of each cleared payment",
        exact: share.exact / 100,
        rounded: centsToDollars(share.rounded),
      },
      {
        label: "Minimum weekly payment",
        exact: minimum.exact / 100,
        rounded: centsToDollars(minimum.rounded),
      },
    ],
    flags: {
      belowMinimumDebt: enrolledCents < dollarsToCents(settings.minimumEnrolledDebt),
      blockedState: blocked,
      stateNeedsReview: input.stateStatus === "needs_review",
      feeBeyond26Weeks: weeksToCollectFee == null || weeksToCollectFee > FEE_COLLECTION_WEEKS,
      belowWeeklyMinimum: weeklyCents < minimum.rounded,
    },
  };
}
