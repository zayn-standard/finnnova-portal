export const PROGRAM_FEE_RATE = 0.22;
export const WEEKLY_FEE_COLLECTION_RATE = 0.33;

export function isoRateForTier(tier: "standard" | "founding"): number {
  return tier === "founding" ? 0.2 : 0.15;
}

export function illustrateIsoEarnings(options: {
  enrolledDebt: number;
  weeklyPayment: number;
  isoRate: number;
}) {
  const enrolledDebt = Math.max(0, options.enrolledDebt);
  const weeklyPayment = Math.max(0, options.weeklyPayment);
  const programFee = roundMoney(enrolledDebt * PROGRAM_FEE_RATE);
  const weeklyFee = roundMoney(weeklyPayment * WEEKLY_FEE_COLLECTION_RATE);
  const weeklyCommission = roundMoney(weeklyFee * options.isoRate);
  const weeksToCollect = weeklyFee > 0 ? Math.ceil(programFee / weeklyFee) : 0;
  const totalCommission = roundMoney(programFee * options.isoRate);
  return {
    programFee,
    weeklyFee,
    weeklyCommission,
    weeksToCollect,
    totalCommission,
  };
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
