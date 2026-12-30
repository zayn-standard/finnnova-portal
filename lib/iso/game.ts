export type IsoBadgeRule = {
  code: string;
  name: string;
  description: string;
  ruleType: string;
  threshold: number | null;
  rewardText: string | null;
};

export type IsoGameStats = {
  referralCount: number;
  enrollmentCount: number;
  enrolledDebt: number;
  activeEnrollmentCount: number;
  trainingCompleted: boolean;
  cancellationsInWindow: number;
  weeklyStreak: number;
};

export const DEFAULT_ISO_BADGES: IsoBadgeRule[] = [
  { code: "first_referral", name: "First referral", description: "First merchant started from this ISO.", ruleType: "first_referral", threshold: 1, rewardText: "Listed on the ISO activity board" },
  { code: "first_enrollment", name: "First enrollment", description: "First referred merchant became active and paying.", ruleType: "first_enrollment", threshold: 1, rewardText: "Priority document review" },
  { code: "enrolled_100k", name: "$100K enrolled", description: "Enrolled debt reached the configured amount.", ruleType: "enrolled_debt", threshold: 100000, rewardText: "Partner spotlight" },
  { code: "enrolled_500k", name: "$500K enrolled", description: "Enrolled debt reached the configured amount.", ruleType: "enrolled_debt", threshold: 500000, rewardText: "Priority onboarding" },
  { code: "enrolled_1m", name: "$1M enrolled", description: "Enrolled debt reached the configured amount.", ruleType: "enrolled_debt", threshold: 1000000, rewardText: "Swag pack" },
  { code: "training_certified", name: "Training certified", description: "Product training quiz completed.", ruleType: "training", threshold: 1, rewardText: "Level-up gate cleared" },
  { code: "active_5", name: "5 active", description: "Five active paying enrollments.", ruleType: "active_count", threshold: 5, rewardText: "Challenge entry" },
  { code: "active_10", name: "10 active", description: "Ten active paying enrollments.", ruleType: "active_count", threshold: 10, rewardText: "Elite track" },
  { code: "active_25", name: "25 active", description: "Twenty-five active paying enrollments.", ruleType: "active_count", threshold: 25, rewardText: "Legend track" },
  { code: "zero_cancel_90", name: "Clean quarter", description: "No cancellations in the configured window.", ruleType: "zero_cancellations", threshold: 90, rewardText: "Retention badge" },
];

export function badgeUnlocked(rule: IsoBadgeRule, stats: IsoGameStats): boolean {
  const threshold = rule.threshold ?? 1;
  if (rule.ruleType === "first_referral") return stats.referralCount >= threshold;
  if (rule.ruleType === "first_enrollment") return stats.enrollmentCount >= threshold;
  if (rule.ruleType === "enrolled_debt") return stats.enrolledDebt >= threshold;
  if (rule.ruleType === "training") return stats.trainingCompleted;
  if (rule.ruleType === "active_count") return stats.activeEnrollmentCount >= threshold;
  if (rule.ruleType === "zero_cancellations") {
    return stats.enrollmentCount > 0 && stats.cancellationsInWindow === 0;
  }
  return false;
}

export function newlyUnlockedBadges(
  rules: readonly IsoBadgeRule[],
  stats: IsoGameStats,
  alreadyAwarded: readonly string[],
): IsoBadgeRule[] {
  const awarded = new Set(alreadyAwarded);
  return rules.filter((rule) => !awarded.has(rule.code) && badgeUnlocked(rule, stats));
}

export function nextMilestoneTeasers(
  rules: readonly IsoBadgeRule[],
  stats: IsoGameStats,
  awarded: readonly string[],
): Array<{ code: string; name: string; remainingLabel: string }> {
  const owned = new Set(awarded);
  return rules
    .filter((rule) => !owned.has(rule.code) && !badgeUnlocked(rule, stats))
    .slice(0, 3)
    .map((rule) => {
      const threshold = rule.threshold ?? 1;
      if (rule.ruleType === "enrolled_debt") {
        return {
          code: rule.code,
          name: rule.name,
          remainingLabel: `${Math.max(0, threshold - stats.enrolledDebt).toLocaleString("en-US")} enrolled debt to go`,
        };
      }
      if (rule.ruleType === "active_count") {
        return {
          code: rule.code,
          name: rule.name,
          remainingLabel: `${Math.max(0, threshold - stats.activeEnrollmentCount)} active files remaining`,
        };
      }
      return { code: rule.code, name: rule.name, remainingLabel: rule.description };
    });
}

export function weekStartMonday(date: Date): string {
  const copy = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = copy.getUTCDay();
  const diff = day === 0 ? 6 : day - 1;
  copy.setUTCDate(copy.getUTCDate() - diff);
  return copy.toISOString().slice(0, 10);
}

export function consecutiveWeekStreak(weekStarts: readonly string[], currentWeek: string): number {
  const weeks = new Set(weekStarts);
  let streak = 0;
  let cursor = currentWeek;
  while (weeks.has(cursor)) {
    streak += 1;
    const date = new Date(`${cursor}T00:00:00.000Z`);
    date.setUTCDate(date.getUTCDate() - 7);
    cursor = date.toISOString().slice(0, 10);
  }
  return streak;
}

export function pickPerkIndex(perkCount: number, randomValue: number): number {
  if (perkCount <= 0) return -1;
  const clamped = Math.min(0.999999, Math.max(0, randomValue));
  return Math.floor(clamped * perkCount);
}
