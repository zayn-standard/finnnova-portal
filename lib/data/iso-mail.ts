import {
  buildIsoNudge,
  buildIsoWeeklySummary,
  dayKey,
  monthKey,
  parseNudgeDays,
  parseNudgeHour,
  scheduledIsoMail,
  type IsoMailFacts,
  type IsoSpiffRule,
} from "@/lib/iso/spiffs";
import { weekStartMonday } from "@/lib/iso/game";
import { isoLevelName } from "@/lib/iso/tiers";
import { loadSpiffRules, syncIsoSpiffs } from "@/lib/data/iso-spiffs";
import { emailEventSentToday, emitEmailEvent } from "@/lib/email/dispatch";
import { SITE_URL } from "@/lib/marketing/site";
import { createAdminClient } from "@/lib/supabase/admin";
import { isDemoMode } from "@/lib/supabase/env";
import { logError, logInfo } from "@/lib/logging";

type IsoRow = {
  id: string;
  display_name: string | null;
  legal_name: string;
  email: string;
  referral_code: string;
  tier_code: string;
  active_enrollment_count: number | null;
};

async function loadMailSettings() {
  const supabase = createAdminClient();
  const { data } = await supabase
    .from("program_settings")
    .select("key, value")
    .in("key", ["iso_nudge_days", "iso_nudge_hour_utc"]);
  const map = new Map((data ?? []).map((row) => [row.key, row.value]));
  return { days: parseNudgeDays(map.get("iso_nudge_days")), hourUtc: parseNudgeHour(map.get("iso_nudge_hour_utc")) };
}

async function activeIsos(): Promise<IsoRow[]> {
  const supabase = createAdminClient();
  const { data } = await supabase
    .from("isos")
    .select("id, display_name, legal_name, email, referral_code, tier_code, active_enrollment_count")
    .eq("status", "active")
    .eq("agreement_on_file", true);
  return (data ?? []) as IsoRow[];
}

async function factsFor(iso: IsoRow, rules: IsoSpiffRule[], now: Date): Promise<IsoMailFacts & {
  submittedLastWeek: number;
  enrolledLastWeek: number;
  commissionPostedLastWeek: number;
  leaderboardRank: number | null;
  weekLabel: string;
}> {
  const supabase = createAdminClient();
  const periodMonth = monthKey(now);
  const { data: merchants } = await supabase
    .from("merchants")
    .select("enrollment_status, enrolled_at, created_at")
    .eq("iso_id", iso.id);
  const rows = merchants ?? [];
  const enrolledThisMonth = rows.filter(
    (row) => row.enrollment_status === "active" && row.enrolled_at && monthKey(new Date(row.enrolled_at)) === periodMonth,
  ).length;
  const openFiles = rows.filter((row) => ["qualified", "enrolling"].includes(String(row.enrollment_status))).length;

  const thisWeekStart = new Date(`${weekStartMonday(now)}T00:00:00.000Z`);
  const lastWeekStart = new Date(thisWeekStart.getTime() - 7 * 24 * 60 * 60 * 1000);
  const inLastWeek = (value: string | null) => {
    if (!value) return false;
    const time = new Date(value).getTime();
    return time >= lastWeekStart.getTime() && time < thisWeekStart.getTime();
  };
  const { data: ledger } = await supabase
    .from("commission_ledger")
    .select("commission_amount, entry_type, occurred_at")
    .eq("iso_id", iso.id)
    .gte("occurred_at", lastWeekStart.toISOString())
    .lt("occurred_at", thisWeekStart.toISOString());
  // Reversal rows are stored with a negative commission_amount (see reverseCommission),
  // so a plain sum already subtracts clawbacks once.
  const commissionPostedLastWeek = (ledger ?? []).reduce(
    (sum, row) => sum + Number(row.commission_amount ?? 0),
    0,
  );

  const activeFiles = Number(iso.active_enrollment_count ?? 0);
  const { data: levels } = await supabase
    .from("iso_tier_definitions")
    .select("code, display_name, active_enrollment_threshold")
    .eq("is_active", true);
  const nextLevel = (levels ?? [])
    .filter((level) => Number(level.active_enrollment_threshold ?? 0) > activeFiles)
    .sort((a, b) => Number(a.active_enrollment_threshold) - Number(b.active_enrollment_threshold))[0];

  const displayName = iso.display_name || iso.legal_name;
  const board = await supabase.rpc("iso_public_leaderboard", { period: "month" });
  const rankIndex = (board.data ?? []).findIndex((row: { display_name: string }) => row.display_name === displayName);

  const { data: awards } = await supabase
    .from("iso_spiff_awards")
    .select("rule_code, status")
    .eq("iso_id", iso.id)
    .eq("period_month", periodMonth);
  const spiffRule = rules.find((rule) => rule.isActive) ?? null;

  return {
    displayName,
    enrolledThisMonth,
    spiffRule,
    spiffEarnedThisMonth: Boolean(
      spiffRule && (awards ?? []).some((award) => award.rule_code === spiffRule.code && award.status !== "voided"),
    ),
    activeFiles,
    nextTierThreshold: nextLevel ? Number(nextLevel.active_enrollment_threshold) : null,
    nextTierName: nextLevel ? String(nextLevel.display_name ?? isoLevelName(String(nextLevel.code))) : null,
    openFiles,
    referralUrl: `${SITE_URL}/r/${iso.referral_code}`,
    dashboardUrl: `${SITE_URL}/iso/dashboard`,
    submittedLastWeek: rows.filter((row) => inLastWeek(row.created_at)).length,
    enrolledLastWeek: rows.filter((row) => row.enrollment_status === "active" && inLastWeek(row.enrolled_at)).length,
    commissionPostedLastWeek,
    leaderboardRank: rankIndex >= 0 ? rankIndex + 1 : null,
    weekLabel: lastWeekStart.toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" }),
  };
}

/**
 * Runs inside the hourly cron. Every hour it re-checks spiffs for each
 * active ISO. At the configured hour it sends the day's partner email:
 * the weekly summary on Monday, the short reminder on the other listed
 * days. Each automation can be paused from Admin, Emails.
 */
export async function runIsoHourlyJobs(now = new Date()): Promise<{ spiffsChecked: number; mailed: number }> {
  if (isDemoMode()) return { spiffsChecked: 0, mailed: 0 };
  let spiffsChecked = 0;
  let mailed = 0;
  try {
    const isos = await activeIsos();
    const rules = await loadSpiffRules();
    for (const iso of isos) {
      await syncIsoSpiffs(iso.id, now);
      spiffsChecked += 1;
    }
    const settings = await loadMailSettings();
    const kind = scheduledIsoMail(now, settings);
    if (!kind) return { spiffsChecked, mailed };
    const event = kind === "weekly_summary" ? "iso.weekly_summary" : "iso.nudge";
    for (const iso of isos) {
      if (!iso.email || (await emailEventSentToday(event, iso.email, now))) continue;
      const facts = await factsFor(iso, rules, now);
      const content = kind === "weekly_summary" ? buildIsoWeeklySummary(facts) : buildIsoNudge(facts, dayKey(now));
      await emitEmailEvent({ event, recipient: iso.email, relatedId: iso.id, content });
      mailed += 1;
    }
    logInfo("iso_mail_run", { kind, mailed });
  } catch {
    logError("iso_hourly_jobs_failed");
  }
  return { spiffsChecked, mailed };
}
