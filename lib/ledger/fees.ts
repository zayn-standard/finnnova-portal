import { DEFAULT_PROGRAM_SETTINGS } from "@/config/program";

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export type FeeCollectionInput = {
  paymentAmount: number;
  programFeeAmount: number;
  feeAlreadyCollected: number;
  weeklyFeeCollectionRate?: number;
};

export type FeeCollectionResult = {
  feeCollected: number;
  settlementCredit: number;
  remainingFee: number;
};

export function collectFeeFromClearedPayment(
  input: FeeCollectionInput,
): FeeCollectionResult {
  const rate =
    input.weeklyFeeCollectionRate ??
    DEFAULT_PROGRAM_SETTINGS.weeklyFeeCollectionRate;
  const remainingBefore = Math.max(
    0,
    roundMoney(input.programFeeAmount - input.feeAlreadyCollected),
  );
  const rawFee = roundMoney(input.paymentAmount * rate);
  const feeCollected = roundMoney(Math.min(rawFee, remainingBefore));
  const settlementCredit = roundMoney(input.paymentAmount - feeCollected);
  const remainingFee = roundMoney(remainingBefore - feeCollected);
  return { feeCollected, settlementCredit, remainingFee };
}

export function reverseClearedPayment(options: {
  feeCollected: number;
  settlementCredit: number;
  feeAlreadyCollected: number;
  settlementAvailable: number;
  programFeeAmount: number;
}): {
  feeAlreadyCollected: number;
  settlementAvailable: number;
  remainingFee: number;
} {
  const feeAlreadyCollected = roundMoney(
    Math.max(0, options.feeAlreadyCollected - options.feeCollected),
  );
  const settlementAvailable = roundMoney(
    Math.max(0, options.settlementAvailable - options.settlementCredit),
  );
  return {
    feeAlreadyCollected,
    settlementAvailable,
    remainingFee: roundMoney(options.programFeeAmount - feeAlreadyCollected),
  };
}
