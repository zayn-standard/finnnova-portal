function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function accrueCommission(
  feeCollected: number,
  commissionRate: number,
): number {
  return roundMoney(feeCollected * commissionRate);
}

export function reverseCommission(
  originalCommission: number,
): number {
  return roundMoney(-Math.abs(originalCommission));
}

export function resolveCommissionRate(options: {
  currentRate: number;
  levelUpRate: number;
  levelUpThreshold: number | null;
  collectedFeesToDate: number;
}): number {
  if (
    options.levelUpThreshold != null &&
    options.collectedFeesToDate >= options.levelUpThreshold
  ) {
    return options.levelUpRate;
  }
  return options.currentRate;
}

export type StatementLine = {
  merchantLabel: string;
  feesCollected: number;
  commissionRate: number;
  commissionAmount: number;
};

export function buildMonthlyStatement(options: {
  lines: StatementLine[];
  adjustments: number;
  paidAmount: number;
}): {
  feesCollected: number;
  commissionAmount: number;
  adjustments: number;
  paidAmount: number;
  netDue: number;
} {
  const feesCollected = roundMoney(
    options.lines.reduce((sum, line) => sum + line.feesCollected, 0),
  );
  const commissionAmount = roundMoney(
    options.lines.reduce((sum, line) => sum + line.commissionAmount, 0),
  );
  const adjustments = roundMoney(options.adjustments);
  const paidAmount = roundMoney(options.paidAmount);
  return {
    feesCollected,
    commissionAmount,
    adjustments,
    paidAmount,
    netDue: roundMoney(commissionAmount + adjustments - paidAmount),
  };
}
