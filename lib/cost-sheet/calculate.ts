import {
  DEFAULT_CITADEL_TIERS,
  DEFAULT_PROGRAM_SETTINGS,
  type CitadelTierCode,
} from "@/config/program";

export type DebtLike = {
  currentBalance: number;
  weeklyPayment: number;
};

export type ProgramSettings = {
  programFeeRate: number;
  weeklyFeeCollectionRate: number;
  minimumEnrolledDebt: number;
  minimumWeeklyPaymentPer100k?: number;
  cancellationWindowBusinessDays?: number;
  feeCollectionMethod?: "weekly_share" | "post_settlement";
  staffIdleMinutes?: number;
};

export type CitadelTier = {
  code: string;
  label: string;
  enrollmentFee: number;
  monthlyFee: number;
  pendingLawsuit: boolean;
};

export type CitadelSelection = {
  selected: boolean;
  tierCode?: string | null;
};

export type CostSheet = {
  enrolledDebt: number;
  weeklyPaymentTotal: number;
  programFeeRate: number;
  programFeeAmount: number;
  weeklyFeeCollectionRate: number;
  weeklyFeeCollection: number;
  weeklyRemainder: number;
  citadelSelected: boolean;
  citadelTierCode: string | null;
  citadelEnrollmentFee: number | null;
  citadelMonthlyFee: number | null;
};

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function sumEnrolledDebt(debts: readonly DebtLike[]): number {
  return roundMoney(
    debts.reduce((total, debt) => total + Number(debt.currentBalance || 0), 0),
  );
}

export function sumWeeklyPayments(debts: readonly DebtLike[]): number {
  return roundMoney(
    debts.reduce((total, debt) => total + Number(debt.weeklyPayment || 0), 0),
  );
}

export function calculateProgramFee(
  enrolledDebt: number,
  programFeeRate: number = DEFAULT_PROGRAM_SETTINGS.programFeeRate,
): number {
  return roundMoney(enrolledDebt * programFeeRate);
}

export function calculateWeeklyFeeCollection(
  weeklyPaymentTotal: number,
  weeklyFeeCollectionRate: number = DEFAULT_PROGRAM_SETTINGS.weeklyFeeCollectionRate,
): number {
  return roundMoney(weeklyPaymentTotal * weeklyFeeCollectionRate);
}

export function resolveCitadelTier(
  selection: CitadelSelection,
  tiers: readonly CitadelTier[] = DEFAULT_CITADEL_TIERS,
): CitadelTier | null {
  if (!selection.selected) {
    return null;
  }
  const code = (selection.tierCode || "standard") as CitadelTierCode | string;
  return tiers.find((tier) => tier.code === code) ?? null;
}

export function buildCostSheet(
  debts: readonly DebtLike[],
  citadel: CitadelSelection = { selected: false },
  settings: ProgramSettings = DEFAULT_PROGRAM_SETTINGS,
  citadelTiers: readonly CitadelTier[] = DEFAULT_CITADEL_TIERS,
): CostSheet {
  const enrolledDebt = sumEnrolledDebt(debts);
  const weeklyPaymentTotal = sumWeeklyPayments(debts);
  const programFeeAmount = calculateProgramFee(
    enrolledDebt,
    settings.programFeeRate,
  );
  const weeklyFeeCollection = calculateWeeklyFeeCollection(
    weeklyPaymentTotal,
    settings.weeklyFeeCollectionRate,
  );
  const weeklyRemainder = roundMoney(weeklyPaymentTotal - weeklyFeeCollection);
  const citadelTier = resolveCitadelTier(citadel, citadelTiers);

  return {
    enrolledDebt,
    weeklyPaymentTotal,
    programFeeRate: settings.programFeeRate,
    programFeeAmount,
    weeklyFeeCollectionRate: settings.weeklyFeeCollectionRate,
    weeklyFeeCollection,
    weeklyRemainder,
    citadelSelected: Boolean(citadelTier),
    citadelTierCode: citadelTier?.code ?? null,
    citadelEnrollmentFee: citadelTier?.enrollmentFee ?? null,
    citadelMonthlyFee: citadelTier?.monthlyFee ?? null,
  };
}
