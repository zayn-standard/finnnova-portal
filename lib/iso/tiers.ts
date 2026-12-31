import { DEFAULT_ISO_TIERS } from "@/config/program";

export type IsoTierDefinition = {
  code: string;
  commissionRate: number;
  foundingSlotLimit: number | null;
  levelUpThreshold: number | null;
  activeEnrollmentThreshold?: number | null;
  isActive: boolean;
};

export type IsoTierAssignment = {
  tierCode: string;
  commissionRate: number;
};

export type IsoLevelUpRule = {
  code: string;
  commissionRate: number;
  activeEnrollmentThreshold: number;
  displayName?: string;
};

export const DEFAULT_LEVEL_UP_RULES: IsoLevelUpRule[] = [
  { code: "level_up", commissionRate: 0.25, activeEnrollmentThreshold: 10, displayName: "Elite" },
  { code: "level_up_max", commissionRate: 0.3, activeEnrollmentThreshold: 20, displayName: "Legend" },
];

export const DEFAULT_ISO_LEVEL_NAMES: Record<string, string> = {
  standard: "Rookie",
  starting_offer: "Partner",
  founding: "Partner",
  level_up: "Elite",
  level_up_max: "Legend",
};

export function isoLevelName(tierCode: string, names: Record<string, string> = DEFAULT_ISO_LEVEL_NAMES): string {
  return names[tierCode] ?? tierCode;
}

export function assignIsoTier(
  _existingIsoCount?: number,
  _tiers?: readonly IsoTierDefinition[],
  negotiatedStartingRate: number = DEFAULT_ISO_TIERS.startingOffer.commissionRate,
): IsoTierAssignment {
  return {
    tierCode: "starting_offer",
    commissionRate: negotiatedStartingRate,
  };
}

export function countActiveEnrollments(
  merchants: Array<{ enrollmentStatus: string; paying: boolean }>,
): number {
  return merchants.filter(
    (merchant) => merchant.enrollmentStatus === "active" && merchant.paying,
  ).length;
}

export function evaluateIsoLevelUp(options: {
  startingRate: number;
  currentRate: number;
  currentTier: string;
  activeEnrollmentCount: number;
  trainingCompleted: boolean;
  trainingGateEnabled: boolean;
  graceDays: number;
  tierHeldUntil: string | null;
  now?: Date;
  rules?: readonly IsoLevelUpRule[];
}): {
  tierCode: string;
  commissionRate: number;
  nextThreshold: number | null;
  progressLabel: string;
  held: boolean;
  startHold: boolean;
  changed: boolean;
} {
  const rules = [...(options.rules ?? DEFAULT_LEVEL_UP_RULES)].sort(
    (a, b) => a.activeEnrollmentThreshold - b.activeEnrollmentThreshold,
  );
  const trainingOk = !options.trainingGateEnabled || options.trainingCompleted;
  const startingRate = Math.min(options.startingRate, 0.3);
  let targetRate = startingRate;
  // At the base rate the ISO keeps the base tier it was given (founding,
  // standard, starting_offer); the ladder only renames it when a rule is met.
  let targetTier =
    options.currentRate === startingRate && options.currentTier ? options.currentTier : "starting_offer";
  if (trainingOk) {
    for (const rule of rules) {
      if (options.activeEnrollmentCount >= rule.activeEnrollmentThreshold) {
        targetRate = Math.max(targetRate, rule.commissionRate);
        targetTier = rule.code;
      }
    }
  }

  const nextRule = rules.find(
    (rule) => options.activeEnrollmentCount < rule.activeEnrollmentThreshold,
  );
  const progressLabel = nextRule
    ? `${options.activeEnrollmentCount} of ${nextRule.activeEnrollmentThreshold} active to ${nextRule.displayName ?? isoLevelName(nextRule.code)}`
    : `${options.activeEnrollmentCount} active. This is the current maximum tier.`;

  const now = options.now ?? new Date();
  const droppedBelowCurrentTier = options.currentRate > targetRate;
  const holdStillOpen =
    options.tierHeldUntil != null &&
    new Date(options.tierHeldUntil).getTime() > now.getTime();
  const startHold =
    droppedBelowCurrentTier &&
    options.graceDays > 0 &&
    (options.tierHeldUntil == null || holdStillOpen);

  if (droppedBelowCurrentTier && (holdStillOpen || startHold)) {
    return {
      tierCode: options.currentTier,
      commissionRate: Math.min(options.currentRate, 0.3),
      nextThreshold: nextRule?.activeEnrollmentThreshold ?? null,
      progressLabel,
      held: true,
      startHold: options.tierHeldUntil == null,
      changed: false,
    };
  }

  return {
    tierCode: targetTier,
    commissionRate: Math.min(targetRate, 0.3),
    nextThreshold: nextRule?.activeEnrollmentThreshold ?? null,
    progressLabel,
    held: false,
    startHold: false,
    changed:
      targetRate !== options.currentRate || targetTier !== options.currentTier,
  };
}

export function holdUntilIso(now: Date, graceDays: number): string {
  const until = new Date(now.getTime());
  until.setUTCDate(until.getUTCDate() + graceDays);
  return until.toISOString();
}

export function isReferralLinkActive(iso: {
  agreementOnFile: boolean;
  status?: string | null;
}): boolean {
  return iso.agreementOnFile && (iso.status ?? "active") === "active";
}

export function generateReferralCode(length = 8): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
}
