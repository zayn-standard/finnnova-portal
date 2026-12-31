import { DEFAULT_PROGRAM_SETTINGS } from "@/config/program";
import { calculateProgramFee, calculateWeeklyFeeCollection } from "@/lib/cost-sheet/calculate";
import { minimumWeeklyPayment, weeksToCollectFee } from "@/lib/cost-sheet/program-payment";

/**
 * Chart data for the public site. Everything here is derived from the live
 * program settings or from arithmetic on terms that the chart labels as an
 * example. Nothing is a result, a savings claim, or a client's figures.
 */

export type WeeklySplitPoint = {
  week: number;
  payment: number;
  toFee: number;
  toSavings: number;
  cumulativeFee: number;
  cumulativeSavings: number;
};

export type WeeklySplitSeries = {
  enrolledDebt: number;
  programFee: number;
  weeklyPayment: number;
  feeShareWeekly: number;
  weeksToCollectFee: number | null;
  points: WeeklySplitPoint[];
};

export const WEEKLY_SPLIT_WEEKS = 52;
export const WEEKLY_SPLIT_MIN_DEBT = DEFAULT_PROGRAM_SETTINGS.minimumEnrolledDebt;
export const WEEKLY_SPLIT_MAX_DEBT = 1_000_000;
export const WEEKLY_SPLIT_STEP = 10_000;

function cents(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Week-by-week split of the program weekly payment: while the program fee is
 * being collected, the configured share of each cleared payment goes to the
 * fee and the rest is set aside; once the fee is collected, the whole payment
 * is set aside. Uses the same functions as the cost sheet.
 */
export function weeklySplitSeries(
  enrolledDebt: number,
  options: {
    programFeeRate?: number;
    weeklyFeeCollectionRate?: number;
    weeks?: number;
  } = {},
): WeeklySplitSeries {
  const feeRate = options.programFeeRate ?? DEFAULT_PROGRAM_SETTINGS.programFeeRate;
  const shareRate = options.weeklyFeeCollectionRate ?? DEFAULT_PROGRAM_SETTINGS.weeklyFeeCollectionRate;
  const weeks = options.weeks ?? WEEKLY_SPLIT_WEEKS;
  const programFee = calculateProgramFee(enrolledDebt, feeRate);
  const weeklyPayment = minimumWeeklyPayment(enrolledDebt, undefined, feeRate, shareRate);
  const feeShareWeekly = calculateWeeklyFeeCollection(weeklyPayment, shareRate);

  const points: WeeklySplitPoint[] = [];
  let cumulativeFee = 0;
  let cumulativeSavings = 0;
  for (let week = 1; week <= weeks; week += 1) {
    const remainingFee = cents(programFee - cumulativeFee);
    const toFee = remainingFee > 0 ? Math.min(feeShareWeekly, remainingFee) : 0;
    const toSavings = cents(weeklyPayment - toFee);
    cumulativeFee = cents(cumulativeFee + toFee);
    cumulativeSavings = cents(cumulativeSavings + toSavings);
    points.push({ week, payment: weeklyPayment, toFee: cents(toFee), toSavings, cumulativeFee, cumulativeSavings });
  }

  return {
    enrolledDebt,
    programFee,
    weeklyPayment,
    feeShareWeekly,
    weeksToCollectFee: weeksToCollectFee(enrolledDebt, weeklyPayment, shareRate, feeRate),
    points,
  };
}

/**
 * Example merchant cash advance terms used to show how stacking compounds a
 * weekly drain. These are illustrations of factor-rate arithmetic, not any
 * client's numbers, and the chart says so.
 */
export type ExampleAdvance = {
  label: string;
  advance: number;
  factor: number;
  termWeeks: number;
};

export const STACKING_EXAMPLE = {
  weeklyDeposits: 20_000,
  advances: [
    { label: "First advance", advance: 60_000, factor: 1.35, termWeeks: 40 },
    { label: "Second advance", advance: 40_000, factor: 1.4, termWeeks: 30 },
    { label: "Third advance", advance: 25_000, factor: 1.45, termWeeks: 20 },
  ] as readonly ExampleAdvance[],
} as const;

export function weeklyDebit(advance: ExampleAdvance): number {
  return cents((advance.advance * advance.factor) / advance.termWeeks);
}

export function stackingSteps(example: typeof STACKING_EXAMPLE = STACKING_EXAMPLE) {
  const steps: Array<{ count: number; debits: number[]; total: number; shareOfDeposits: number; leftForBusiness: number }> = [];
  for (let count = 1; count <= example.advances.length; count += 1) {
    const debits = example.advances.slice(0, count).map(weeklyDebit);
    const total = cents(debits.reduce((sum, value) => sum + value, 0));
    steps.push({
      count,
      debits,
      total,
      shareOfDeposits: total / example.weeklyDeposits,
      leftForBusiness: cents(example.weeklyDeposits - total),
    });
  }
  return steps;
}

/** Facts about the program that the site states as numbers. */
export type ProgramFact = { value: number; suffix: string; label: string; detail: string };

export const PROGRAM_FACTS: ProgramFact[] = [
  { value: 22, suffix: "%", label: "Program fee", detail: "of enrolled debt, written on the cost sheet before anything is signed." },
  { value: 33, suffix: "%", label: "Of each weekly payment", detail: "goes toward the fee while it is being collected. The rest is set aside." },
  { value: 26, suffix: " weeks", label: "To collect the fee", detail: "at the weekly minimum. After that, every dollar is set aside." },
  { value: 5, suffix: " business days", label: "To cancel", detail: "after signing, for a full refund of program fees." },
] as const;

export const WEEKLY_DEBITS_MIN = 500;
export const WEEKLY_DEBITS_MAX = 60_000;
export const WEEKLY_DEBITS_STEP = 250;

export type PaymentComparison = {
  enrolledDebt: number;
  weeklyDebits: number;
  weeklyPayment: number;
  difference: number;
};

/**
 * The home-page comparison: what the visitor says their debits pull each
 * week, next to the program weekly minimum for the debt they pick. The
 * program figure is the same minimum the cost sheet uses. The debit figure is
 * the visitor's own input. Nothing here is a savings or settlement claim.
 */
export function paymentComparison(
  enrolledDebt: number,
  weeklyDebits: number,
  options: { programFeeRate?: number; weeklyFeeCollectionRate?: number } = {},
): PaymentComparison {
  const feeRate = options.programFeeRate ?? DEFAULT_PROGRAM_SETTINGS.programFeeRate;
  const shareRate = options.weeklyFeeCollectionRate ?? DEFAULT_PROGRAM_SETTINGS.weeklyFeeCollectionRate;
  const weeklyPayment = minimumWeeklyPayment(enrolledDebt, undefined, feeRate, shareRate);
  return { enrolledDebt, weeklyDebits, weeklyPayment, difference: cents(weeklyDebits - weeklyPayment) };
}

/** Home-page facts. Program terms only; fee mechanics live on How it works and Fees and risks. */
export const HOME_FACTS: ProgramFact[] = [
  { value: 1, suffix: " payment", label: "A week, not a day", detail: "One scheduled weekly payment into a Reliant account you own, in place of daily pulls." },
  { value: 15, suffix: " minutes", label: "To find out if you fit", detail: "One call. We look at the debits, the balances, and the state, and tell you straight." },
  { value: 50, suffix: "K", label: "Minimum enrolled debt", detail: "Unsecured business debt of $50,000 or more. Below that, the file does not fit." },
  { value: 5, suffix: " business days", label: "To change your mind", detail: "Cancel after signing for a full refund of program fees. Every fee and term is on your cost sheet first." },
];
