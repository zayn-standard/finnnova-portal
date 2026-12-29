/**
 * Local program configuration. Runtime qualification and pricing prefer values
 * loaded from the database (`restricted_states`, `program_settings`,
 * `iso_tier_definitions`, `citadel_plan_tiers`). These defaults match the
 * seed data in supabase/migrations and are used when the database is not
 * available (local demo / tests).
 *
 * Restricted states and the minimum enrolled-debt threshold must not be
 * scattered through application code — import them from here or from the
 * database loader.
 */

export const DEFAULT_RESTRICTED_STATE_CODES = ["WA", "NJ", "PA"] as const;

export const DEFAULT_MINIMUM_ENROLLED_DEBT = 50000;

export const DEFAULT_PROGRAM_SETTINGS = {
  programFeeRate: 0.22,
  weeklyFeeCollectionRate: 0.33,
  minimumEnrolledDebt: DEFAULT_MINIMUM_ENROLLED_DEBT,
  minimumWeeklyPaymentPer100k: 2564,
} as const;

export const DEFAULT_ISO_TIERS = {
  advertised: {
    code: "standard",
    commissionRate: 0.15,
  },
  startingOffer: {
    code: "starting_offer",
    commissionRate: 0.2,
  },
  founding: {
    code: "founding",
    commissionRate: 0.2,
    foundingSlotLimit: null,
  },
  standard: {
    code: "standard",
    commissionRate: 0.15,
    foundingSlotLimit: null,
  },
  levelUp: {
    code: "level_up",
    commissionRate: 0.25,
    levelUpThreshold: 10,
  },
  levelUpMax: {
    code: "level_up_max",
    commissionRate: 0.3,
    levelUpThreshold: 20,
  },
} as const;

export const DEFAULT_CITADEL_TIERS = [
  {
    code: "standard",
    label: "Citadel Business Legal Plan",
    enrollmentFee: 1200,
    monthlyFee: 250,
    pendingLawsuit: false,
  },
  {
    code: "pending_lawsuit_1",
    label: "Citadel — pending lawsuit tier 1",
    enrollmentFee: 2000,
    monthlyFee: 250,
    pendingLawsuit: true,
  },
  {
    code: "pending_lawsuit_2",
    label: "Citadel — pending lawsuit tier 2",
    enrollmentFee: 2500,
    monthlyFee: 300,
    pendingLawsuit: true,
  },
  {
    code: "pending_lawsuit_3",
    label: "Citadel — pending lawsuit tier 3",
    enrollmentFee: 3000,
    monthlyFee: 300,
    pendingLawsuit: true,
  },
] as const;

export type CitadelTierCode = (typeof DEFAULT_CITADEL_TIERS)[number]["code"];
