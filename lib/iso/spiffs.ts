/**
 * ISO cash spiffs: pure rules, no I/O.
 *
 * A spiff is earned when enough referred files enroll and stay active
 * inside one calendar month. Awards are reviewed by an admin before
 * anything is paid, so the portal always says "under review" until then.
 */

export type IsoSpiffRule = {
  code: string;
  name: string;
  description: string;
  metric: "enrolled_files_month";
  threshold: number;
  amount: number;
  isActive: boolean;
};

export type IsoSpiffAwardStatus = "earned" | "approved" | "paid" | "voided";

export type IsoSpiffAward = {
  id: string;
  ruleCode: string;
  periodMonth: string;
  qualifyingCount: number;
  amount: number;
  status: IsoSpiffAwardStatus;
  earnedAt: string;
  paidAt: string | null;
  animationSeen: boolean;
};

export type EnrolledFile = {
  enrollmentStatus: string;
  enrolledAt: string | null;
};

export const DEFAULT_SPIFF_RULES: IsoSpiffRule[] = [
  {
    code: "monthly_10",
    name: "Ten in a month",
    description: "Ten referred files enroll and stay active inside one calendar month.",
    metric: "enrolled_files_month",
    threshold: 10,
    amount: 1000,
    isActive: true,
  },
];

/** First day of the month that holds `date`, as YYYY-MM-DD in UTC. */
export function monthKey(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-01`;
}

export function monthLabel(periodMonth: string): string {
  const date = new Date(`${periodMonth}T00:00:00.000Z`);
  return date.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
}

/** Files that enrolled inside the month and are still active. */
export function countEnrolledInMonth(files: readonly EnrolledFile[], periodMonth: string): number {
  return files.filter(
    (file) =>
      file.enrollmentStatus === "active" &&
      file.enrolledAt != null &&
      monthKey(new Date(file.enrolledAt)) === periodMonth,
  ).length;
}

export function spiffProgress(rule: IsoSpiffRule, enrolledThisMonth: number) {
  const remaining = Math.max(0, rule.threshold - enrolledThisMonth);
  return {
    remaining,
    reached: remaining === 0,
    percent: Math.min(100, Math.round((enrolledThisMonth / rule.threshold) * 100)),
  };
}

/** Rules that are met this month and have no award row yet. */
export function newlyEarnedSpiffs(
  rules: readonly IsoSpiffRule[],
  enrolledThisMonth: number,
  awardedRuleCodes: readonly string[],
): IsoSpiffRule[] {
  const awarded = new Set(awardedRuleCodes);
  return rules.filter(
    (rule) =>
      rule.isActive &&
      rule.metric === "enrolled_files_month" &&
      enrolledThisMonth >= rule.threshold &&
      !awarded.has(rule.code),
  );
}

export function spiffStatusLabel(status: IsoSpiffAwardStatus): string {
  if (status === "earned") return "Earned. Under review.";
  if (status === "approved") return "Approved. Pays with the next statement.";
  if (status === "paid") return "Paid";
  return "Voided";
}

const DAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
export type DayKey = (typeof DAY_KEYS)[number];

export function dayKey(date: Date): DayKey {
  return DAY_KEYS[date.getUTCDay()];
}

/**
 * The partner mail runs once a day inside the hourly cron. Monday is the
 * weekly summary; the other listed days are the short reminder.
 */
export function scheduledIsoMail(
  now: Date,
  settings: { days: readonly string[]; hourUtc: number },
): "weekly_summary" | "nudge" | null {
  if (now.getUTCHours() !== settings.hourUtc) return null;
  const today = dayKey(now);
  if (!settings.days.includes(today)) return null;
  return today === "mon" ? "weekly_summary" : "nudge";
}

export function parseNudgeDays(value: unknown): DayKey[] {
  if (!Array.isArray(value)) return ["mon", "wed", "fri", "sat", "sun"];
  const valid = value.filter((item): item is DayKey => (DAY_KEYS as readonly string[]).includes(String(item)));
  return valid.length ? valid : ["mon", "wed", "fri", "sat", "sun"];
}

export function parseNudgeHour(value: unknown): number {
  const hour = Number(value);
  return Number.isInteger(hour) && hour >= 0 && hour <= 23 ? hour : 14;
}

export type IsoMailFacts = {
  displayName: string;
  enrolledThisMonth: number;
  spiffRule: IsoSpiffRule | null;
  spiffEarnedThisMonth: boolean;
  activeFiles: number;
  nextTierThreshold: number | null;
  nextTierName: string | null;
  openFiles: number;
  referralUrl: string | null;
  dashboardUrl: string;
};

export type IsoMailContent = {
  subject: string;
  heading: string;
  lines: string[];
  ctaLabel: string;
  ctaUrl: string;
};

function money(value: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value);
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

function spiffLine(facts: IsoMailFacts): string | null {
  const rule = facts.spiffRule;
  if (!rule) return null;
  if (facts.spiffEarnedThisMonth) {
    return `The ${money(rule.amount)} spiff for this month is earned and under review.`;
  }
  const { remaining } = spiffProgress(rule, facts.enrolledThisMonth);
  if (facts.enrolledThisMonth === 0) {
    return `${rule.threshold} enrolled files this month pays a ${money(rule.amount)} spiff. None are in yet.`;
  }
  return `${plural(facts.enrolledThisMonth, "file has", "files have")} enrolled this month. ${plural(remaining, "more pays", "more pay")} the ${money(rule.amount)} spiff.`;
}

function tierLine(facts: IsoMailFacts): string | null {
  if (facts.nextTierThreshold == null || !facts.nextTierName) return null;
  const remaining = Math.max(0, facts.nextTierThreshold - facts.activeFiles);
  if (remaining === 0) return null;
  return `${plural(facts.activeFiles, "active file", "active files")}. ${plural(remaining, "more moves", "more move")} you to ${facts.nextTierName}.`;
}

function openFilesLine(facts: IsoMailFacts): string | null {
  if (facts.openFiles === 0) return null;
  return `${plural(facts.openFiles, "submitted file is", "submitted files are")} not enrolled yet. A call from you usually moves them.`;
}

/**
 * The short reminder. The opening line changes by weekday so the five
 * emails a week do not read as the same message.
 */
export function buildIsoNudge(facts: IsoMailFacts, day: DayKey): IsoMailContent {
  const openers: Record<DayKey, string> = {
    mon: "Monday. Here is where the month stands.",
    tue: "Quick check on the month.",
    wed: "Midweek check. Here is where the month stands.",
    thu: "Quick check on the month.",
    fri: "Friday. Files submitted today are usually reviewed before Monday.",
    sat: "Weekend note. Owners answer the phone on Saturdays more than you would think.",
    sun: "Sunday. Tomorrow's files start with today's list.",
  };
  const lines = [openers[day], spiffLine(facts), tierLine(facts), openFilesLine(facts)].filter(
    (line): line is string => Boolean(line),
  );
  if (facts.referralUrl) {
    lines.push(`Your referral link: ${facts.referralUrl}`);
  }
  return {
    subject: facts.spiffRule && !facts.spiffEarnedThisMonth
      ? `${facts.enrolledThisMonth} of ${facts.spiffRule.threshold} toward this month's spiff`
      : "Where your month stands",
    heading: `${facts.displayName}, here is the month so far`,
    lines,
    ctaLabel: "Open the partner dashboard",
    ctaUrl: facts.dashboardUrl,
  };
}

export type IsoWeekFacts = IsoMailFacts & {
  weekLabel: string;
  submittedLastWeek: number;
  enrolledLastWeek: number;
  commissionPostedLastWeek: number;
  leaderboardRank: number | null;
};

/** The Monday summary of the week that just closed. */
export function buildIsoWeeklySummary(facts: IsoWeekFacts): IsoMailContent {
  const lines = [
    `Week of ${facts.weekLabel}: ${plural(facts.submittedLastWeek, "file submitted", "files submitted")}, ${plural(facts.enrolledLastWeek, "file enrolled", "files enrolled")}, ${money(facts.commissionPostedLastWeek)} in commission posted.`,
    spiffLine(facts),
    tierLine(facts),
    openFilesLine(facts),
    facts.leaderboardRank != null ? `You are number ${facts.leaderboardRank} on the partner leaderboard.` : null,
    "Commissions are paid only on cleared merchant payments. Spiffs are paid after admin review.",
  ].filter((line): line is string => Boolean(line));
  if (facts.referralUrl) {
    lines.push(`Your referral link: ${facts.referralUrl}`);
  }
  return {
    subject: `Your week with FinNova: ${facts.submittedLastWeek} submitted, ${facts.enrolledLastWeek} enrolled`,
    heading: `${facts.displayName}, your week in numbers`,
    lines,
    ctaLabel: "Open the partner dashboard",
    ctaUrl: facts.dashboardUrl,
  };
}

export function buildSpiffEarnedEmail(facts: {
  displayName: string;
  rule: IsoSpiffRule;
  periodMonth: string;
  qualifyingCount: number;
  dashboardUrl: string;
}): IsoMailContent {
  return {
    subject: `You earned the ${money(facts.rule.amount)} spiff for ${monthLabel(facts.periodMonth)}`,
    heading: `${facts.displayName}, the ${money(facts.rule.amount)} spiff is yours`,
    lines: [
      `${plural(facts.qualifyingCount, "referred file", "referred files")} enrolled in ${monthLabel(facts.periodMonth)}. That meets the ${facts.rule.name} spiff.`,
      "An admin reviews each spiff, then it pays with your next statement. The dashboard shows the status.",
    ],
    ctaLabel: "See it on the dashboard",
    ctaUrl: facts.dashboardUrl,
  };
}
