import {
  loadCitadelTiers,
  loadProgramSettings,
  loadRestrictedStateCodes,
  loadStateProgramRules,
} from "@/lib/data/config";
import type { DealCalculatorSettings } from "@/lib/deal-calculator/calculate";
import { DEFAULT_PROGRAM_SETTINGS } from "@/config/program";

export async function loadDealCalculatorContext() {
  const [settings, restrictedStateCodes, stateRules, addOnTiers] = await Promise.all([
    loadProgramSettings(),
    loadRestrictedStateCodes(),
    loadStateProgramRules(),
    loadCitadelTiers(),
  ]);

  const calculatorSettings: DealCalculatorSettings = {
    programFeeRate: settings.programFeeRate,
    weeklyFeeCollectionRate: settings.weeklyFeeCollectionRate,
    minimumEnrolledDebt: settings.minimumEnrolledDebt,
    minimumWeeklyPaymentPer100k:
      settings.minimumWeeklyPaymentPer100k ?? DEFAULT_PROGRAM_SETTINGS.minimumWeeklyPaymentPer100k,
    restrictedStateCodes,
  };

  return {
    settings: calculatorSettings,
    stateRules: stateRules.map((rule) => ({
      stateCode: rule.stateCode,
      status: rule.status,
      feeCollectionEnabled: rule.feeCollectionEnabled,
    })),
    addOnTiers: addOnTiers.map((tier) => ({
      code: tier.code,
      label: tier.label.replace(/\bCitadel\b/gi, "Optional add-on"),
      enrollmentFee: tier.enrollmentFee,
      monthlyFee: tier.monthlyFee,
      pendingLawsuit: tier.pendingLawsuit,
    })),
  };
}
