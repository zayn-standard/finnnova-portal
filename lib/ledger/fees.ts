import { DEFAULT_PROGRAM_SETTINGS } from "@/config/program";

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export type FeeCollectionInput = {
  paymentAmount: number;
  programFeeAmount: number;
  feeAlreadyCollected: number;
  weeklyFeeCollectionRate?: number;
  feeCollectionEnabled?: boolean;
  feeCollectionMethod?: "weekly_share" | "post_settlement";
};

export type FeeCollectionResult = {
  feeCollected: number;
  settlementCredit: number;
  remainingFee: number;
  gateOff: boolean;
};

export function collectFeeFromClearedPayment(
  input: FeeCollectionInput,
): FeeCollectionResult {
  const remainingBefore = Math.max(
    0,
    roundMoney(input.programFeeAmount - input.feeAlreadyCollected),
  );
  if (input.feeCollectionEnabled === false || input.feeCollectionMethod === "post_settlement") {
    return {
      feeCollected: 0,
      settlementCredit: roundMoney(input.paymentAmount),
      remainingFee: remainingBefore,
      gateOff: input.feeCollectionEnabled === false,
    };
  }
  const rate =
    input.weeklyFeeCollectionRate ??
    DEFAULT_PROGRAM_SETTINGS.weeklyFeeCollectionRate;
  const rawFee = roundMoney(input.paymentAmount * rate);
  const feeCollected = roundMoney(Math.min(rawFee, remainingBefore));
  const settlementCredit = roundMoney(input.paymentAmount - feeCollected);
  const remainingFee = roundMoney(remainingBefore - feeCollected);
  return { feeCollected, settlementCredit, remainingFee, gateOff: false };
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
