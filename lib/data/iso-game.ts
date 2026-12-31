import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import {
  DEFAULT_ISO_BADGES,
  consecutiveWeekStreak,
  newlyUnlockedBadges,
  nextMilestoneTeasers,
  pickPerkIndex,
  weekStartMonday,
  type IsoBadgeRule,
  type IsoGameStats,
} from "@/lib/iso/game";
import { DEFAULT_ISO_LEVEL_NAMES, isoLevelName } from "@/lib/iso/tiers";
import { getPhase2Store } from "@/lib/data/phase2-store";
import { loadIsoProgress } from "@/lib/data/iso-progress";
import { sendPortalEmail } from "@/lib/email/send";
import { isDemoMode } from "@/lib/supabase/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { logError } from "@/lib/logging";

const DATA_DIR = path.join(process.cwd(), ".data");
const STORE_PATH = path.join(DATA_DIR, "iso-game-store.json");

export type IsoGameSnapshot = {
  isoId: string;
  displayName: string;
  levelName: string;
  tierCode: string;
  commissionRate: number;
  activeEnrollmentCount: number;
  progressLabel: string;
  nextThreshold: number | null;
  earnedCommission: number;
  streak: number;
  soundDefault: boolean;
  badges: Array<IsoBadgeRule & { awarded: boolean; awardedAt: string | null }>;
  teasers: Array<{ code: string; name: string; remainingLabel: string }>;
  notifications: Array<{ id: string; kind: string; title: string; body: string; createdAt: string; animationSeen: boolean }>;
  pendingLevelUp: { title: string; body: string; levelName: string } | null;
  wheel: { milestoneCode: string; milestoneName: string; available: boolean; lastPerk: string | null };
  perks: Array<{ code: string; name: string; description: string }>;
  challenges: Array<{
    id: string;
    title: string;
    description: string | null;
    metric: string;
    target: number;
    rewardText: string | null;
    endsAt: string;
    progress: number;
  }>;
  leaderboardMonth: Array<{ displayName: string; enrolledDebt: number; activeEnrollments: number }>;
  leaderboardAllTime: Array<{ displayName: string; enrolledDebt: number; activeEnrollments: number }>;
};

type DemoGameStore = {
  awards: Array<{ isoId: string; badgeCode: string; awardedAt: string; reason: string; source: string }>;
  notifications: Array<{
    id: string;
    isoId: string;
    kind: string;
    title: string;
    body: string;
    createdAt: string;
    readAt: string | null;
    animationSeenAt: string | null;
  }>;
  spins: Array<{ isoId: string; milestoneCode: string; perkCode: string; perkName: string; perkDescription: string; spunAt: string }>;
  challenges: IsoGameSnapshot["challenges"];
  badges: IsoBadgeRule[];
  perks: Array<{ code: string; name: string; description: string }>;
  levels: Record<string, { displayName: string; commissionRate: number; threshold: number | null }>;
  audit: Array<{ action: string; recordId: string; at: string; reason: string }>;
};

function seedDemoGame(): DemoGameStore {
  const ends = new Date();
  ends.setUTCMonth(ends.getUTCMonth() + 1, 0);
  ends.setUTCHours(23, 59, 59, 0);
  const seeded: DemoGameStore = {
    awards: [],
    notifications: [],
    spins: [],
    challenges: [
      {
        id: "challenge-demo",
        title: "December enrollment push",
        description: "Reach the configured active-enrollment target before the month ends.",
        metric: "active_enrollments",
        target: 3,
        rewardText: "Priority onboarding",
        endsAt: ends.toISOString(),
        progress: 0,
      },
    ],
    badges: DEFAULT_ISO_BADGES,
    perks: [
      { code: "priority_onboarding", name: "Priority onboarding", description: "Text perk only. No cash payout." },
      { code: "swag", name: "Swag", description: "Text perk only. Admin fulfills the item." },
      { code: "featured_partner", name: "Featured partner", description: "Text perk only. Display name may be featured." },
    ],
    levels: {
      standard: { displayName: "Rookie", commissionRate: 0.15, threshold: 0 },
      starting_offer: { displayName: "Partner", commissionRate: 0.2, threshold: 0 },
      level_up: { displayName: "Elite", commissionRate: 0.25, threshold: 10 },
      level_up_max: { displayName: "Legend", commissionRate: 0.3, threshold: 20 },
    },
    audit: [],
  };
  seeded.notifications.push({
    id: "level-up-demo",
    isoId: "11111111-1111-4111-8111-111111111111",
    kind: "level_up",
    title: "Level up: Partner",
    body: "Your ISO level is now Partner. Commission changes apply going forward only.",
    createdAt: new Date().toISOString(),
    readAt: null,
    animationSeenAt: null,
  });
  return seeded;
}

async function readDemoGame(): Promise<DemoGameStore> {
  try {
    return JSON.parse(await readFile(STORE_PATH, "utf8")) as DemoGameStore;
  } catch {
    const seeded = seedDemoGame();
    await writeDemoGame(seeded);
    return seeded;
  }
}

async function writeDemoGame(store: DemoGameStore) {
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(STORE_PATH, JSON.stringify(store, null, 2), "utf8");
}

async function demoStats(isoId: string): Promise<{ stats: IsoGameStats; displayName: string; earned: number; progressLabel: string; tierCode: string; commissionRate: number; active: number }> {
  const store = await getPhase2Store();
  const profile = store.isoProfiles.find((iso) => iso.id === isoId) ?? store.isoProfiles[0];
  const merchants = store.merchants.filter((merchant) => merchant.isoId === (profile?.id ?? isoId));
  const active = merchants.filter((merchant) => merchant.enrollmentStatus === "active");
  const cancelled = merchants.filter((merchant) => merchant.enrollmentStatus === "cancelled").length;
  const weeks = merchants.length ? [weekStartMonday(new Date())] : [];
  const progress = await loadIsoProgress(profile?.id ?? isoId);
  return {
    displayName: profile?.legalName ?? "ISO",
    earned: store.commissions
      .filter((entry) => entry.isoId === (profile?.id ?? isoId))
      .reduce((sum, entry) => sum + entry.amount, 0),
    progressLabel: progress?.progressLabel ?? "",
    tierCode: profile?.tierCode ?? "starting_offer",
    commissionRate: profile?.commissionRate ?? 0.2,
    active: profile?.activeEnrollmentCount ?? active.length,
    stats: {
      referralCount: merchants.length,
      enrollmentCount: active.length,
      enrolledDebt: active.reduce((sum, merchant) => sum + merchant.enrolledDebt, 0),
      activeEnrollmentCount: profile?.activeEnrollmentCount ?? active.length,
      trainingCompleted: Boolean(profile?.trainingCompleted),
      cancellationsInWindow: cancelled,
      weeklyStreak: consecutiveWeekStreak(weeks, weekStartMonday(new Date())),
    },
  };
}

async function syncDemo(isoId: string): Promise<DemoGameStore> {
  const game = await readDemoGame();
  const { stats, displayName } = await demoStats(isoId);
  const awarded = game.awards.filter((award) => award.isoId === isoId).map((award) => award.badgeCode);
  const unlocked = newlyUnlockedBadges(game.badges, stats, awarded);
  for (const badge of unlocked) {
    game.awards.push({
      isoId,
      badgeCode: badge.code,
      awardedAt: new Date().toISOString(),
      reason: "Automatic badge from ISO stats.",
      source: "automatic",
    });
    game.notifications.push({
      id: randomUUID(),
      isoId,
      kind: "badge",
      title: `Badge earned: ${badge.name}`,
      body: badge.rewardText ?? badge.description,
      createdAt: new Date().toISOString(),
      readAt: null,
      animationSeenAt: null,
    });
    game.audit.push({
      action: "iso.badge_awarded",
      recordId: isoId,
      at: new Date().toISOString(),
      reason: badge.code,
    });
    await sendPortalEmail({
      to: "iso-founding@example.com",
      template: "iso_badge_unlocked",
      body: `${displayName} earned ${badge.name}.`,
    });
  }
  await writeDemoGame(game);
  return game;
}

export async function loadIsoGame(isoId: string | null): Promise<IsoGameSnapshot | null> {
  if (!isoId && !isDemoMode()) return null;
  if (isDemoMode()) {
    const store = await getPhase2Store();
    const profile = store.isoProfiles.find((iso) => !isoId || iso.id === isoId) ?? store.isoProfiles[0];
    if (!profile) return null;
    const game = await syncDemo(profile.id);
    const computed = await demoStats(profile.id);
    const awarded = new Set(game.awards.filter((award) => award.isoId === profile.id).map((award) => award.badgeCode));
    const notifications = game.notifications.filter((item) => item.isoId === profile.id);
    const pending = notifications.find((item) => item.kind === "level_up" && !item.animationSeenAt) ?? null;
    const spin = game.spins.find((item) => item.isoId === profile.id && item.milestoneCode === "first_enrollment_spin");
    const wheelAvailable = computed.stats.enrollmentCount >= 1 && !spin;
    return {
      isoId: profile.id,
      displayName: computed.displayName,
      levelName: game.levels[profile.tierCode]?.displayName ?? isoLevelName(profile.tierCode),
      tierCode: profile.tierCode,
      commissionRate: profile.commissionRate,
      activeEnrollmentCount: computed.active,
      progressLabel: computed.progressLabel,
      nextThreshold: profile.activeEnrollmentCount < 10 ? 10 : profile.activeEnrollmentCount < 20 ? 20 : null,
      earnedCommission: computed.earned,
      streak: computed.stats.weeklyStreak,
      soundDefault: false,
      badges: game.badges.map((badge) => ({
        ...badge,
        awarded: awarded.has(badge.code),
        awardedAt: game.awards.find((award) => award.isoId === profile.id && award.badgeCode === badge.code)?.awardedAt ?? null,
      })),
      teasers: nextMilestoneTeasers(game.badges, computed.stats, [...awarded]),
      notifications: notifications.map((item) => ({
        id: item.id,
        kind: item.kind,
        title: item.title,
        body: item.body,
        createdAt: item.createdAt,
        animationSeen: Boolean(item.animationSeenAt),
      })),
      pendingLevelUp: pending
        ? { title: pending.title, body: pending.body, levelName: game.levels[profile.tierCode]?.displayName ?? "Partner" }
        : null,
      wheel: {
        milestoneCode: "first_enrollment_spin",
        milestoneName: "First enrollment spin",
        available: wheelAvailable,
        lastPerk: spin?.perkName ?? null,
      },
      perks: game.perks,
      challenges: game.challenges.map((challenge) => ({
        ...challenge,
        progress: challenge.metric === "active_enrollments" ? computed.stats.activeEnrollmentCount : computed.stats.enrolledDebt,
      })),
      leaderboardMonth: [
        { displayName: computed.displayName, enrolledDebt: computed.stats.enrolledDebt, activeEnrollments: computed.stats.activeEnrollmentCount },
        { displayName: "Northline Partners", enrolledDebt: 0, activeEnrollments: 0 },
      ],
      leaderboardAllTime: [
        { displayName: computed.displayName, enrolledDebt: computed.stats.enrolledDebt, activeEnrollments: computed.stats.activeEnrollmentCount },
        { displayName: "Northline Partners", enrolledDebt: 120000, activeEnrollments: 2 },
      ],
    };
  }

  try {
    const supabase = createAdminClient();
    const progress = await loadIsoProgress(isoId);
    if (!progress || !isoId) return null;
    const { data: iso } = await supabase.from("isos").select("display_name, legal_name, email").eq("id", isoId).maybeSingle();
    const { data: badgeRows } = await supabase.from("iso_badge_definitions").select("*").eq("is_active", true).order("sort_order");
    const { data: awards } = await supabase.from("iso_badge_awards").select("badge_code, awarded_at").eq("iso_id", isoId);
    const badges: IsoBadgeRule[] = (badgeRows ?? []).map((row) => ({
      code: row.code,
      name: row.name,
      description: row.description,
      ruleType: row.rule_type,
      threshold: row.threshold == null ? null : Number(row.threshold),
      rewardText: row.reward_text,
    }));
    const { data: merchants } = await supabase
      .from("merchants")
      .select("id, enrollment_status, updated_at")
      .eq("iso_id", isoId);
    const merchantIds = (merchants ?? []).map((merchant) => merchant.id);
    const { data: debts } = merchantIds.length
      ? await supabase.from("merchant_debts").select("merchant_id, current_balance").in("merchant_id", merchantIds)
      : { data: [] };
    const activeIds = new Set((merchants ?? []).filter((merchant) => merchant.enrollment_status === "active").map((merchant) => merchant.id));
    const enrolledDebt = (debts ?? [])
      .filter((debt) => activeIds.has(debt.merchant_id))
      .reduce((sum, debt) => sum + Number(debt.current_balance ?? 0), 0);
    const stats: IsoGameStats = {
      referralCount: merchants?.length ?? 0,
      enrollmentCount: activeIds.size,
      enrolledDebt,
      activeEnrollmentCount: progress.activeEnrollmentCount,
      trainingCompleted: progress.trainingCompleted,
      cancellationsInWindow: (merchants ?? []).filter((merchant) => merchant.enrollment_status === "cancelled").length,
      weeklyStreak: 0,
    };
    const awardedCodes = (awards ?? []).map((award) => award.badge_code);
    for (const badge of newlyUnlockedBadges(badges.length ? badges : DEFAULT_ISO_BADGES, stats, awardedCodes)) {
      await supabase.from("iso_badge_awards").insert({
        iso_id: isoId,
        badge_code: badge.code,
        reason: "Automatic badge from ISO stats.",
        source: "automatic",
      });
      await supabase.from("iso_notifications").insert({
        iso_id: isoId,
        kind: "badge",
        title: `Badge earned: ${badge.name}`,
        body: badge.rewardText ?? badge.description,
      });
      await supabase.from("audit_logs").insert({
        action: "iso.badge_awarded",
        table_name: "iso_badge_awards",
        record_id: isoId,
        metadata: { badge: badge.code, source: "automatic" },
      });
      if (iso?.email) {
        await sendPortalEmail({
          to: iso.email,
          template: "iso_badge_unlocked",
          body: `You earned ${badge.name}.`,
        });
      }
      awardedCodes.push(badge.code);
    }
    const { data: levels } = await supabase.from("iso_tier_definitions").select("code, display_name, active_enrollment_threshold");
    const levelName =
      levels?.find((level) => level.code === progress.tierCode)?.display_name ??
      isoLevelName(progress.tierCode, DEFAULT_ISO_LEVEL_NAMES);
    const next = (levels ?? [])
      .filter((level) => Number(level.active_enrollment_threshold ?? 0) > progress.activeEnrollmentCount)
      .sort((a, b) => Number(a.active_enrollment_threshold) - Number(b.active_enrollment_threshold))[0];
    const { data: notes } = await supabase
      .from("iso_notifications")
      .select("id, kind, title, body, created_at, animation_seen_at")
      .eq("iso_id", isoId)
      .order("created_at", { ascending: false });
    const pending = (notes ?? []).find((note) => note.kind === "level_up" && !note.animation_seen_at);
    const { data: perks } = await supabase.from("iso_perks").select("code, name, description").eq("is_active", true);
    const { data: spins } = await supabase.from("iso_wheel_spins").select("milestone_code, perk_name").eq("iso_id", isoId);
    const { data: milestones } = await supabase.from("iso_wheel_milestones").select("*").eq("is_active", true);
    const openMilestone = (milestones ?? []).find((milestone) => {
      const already = (spins ?? []).some((spin) => spin.milestone_code === milestone.code);
      if (already) return false;
      if (milestone.rule_type === "first_enrollment") return stats.enrollmentCount >= Number(milestone.threshold ?? 1);
      if (milestone.rule_type === "active_count") return stats.activeEnrollmentCount >= Number(milestone.threshold ?? 0);
      return false;
    });
    const { data: challenges } = await supabase.from("iso_challenges").select("*").order("ends_at");
    const { data: commissions } = await supabase.from("commission_ledger").select("amount").eq("iso_id", isoId);
    const monthBoard = await supabase.rpc("iso_public_leaderboard", { period: "month" });
    const allBoard = await supabase.rpc("iso_public_leaderboard", { period: "all_time" });
    return {
      isoId,
      displayName: iso?.display_name || iso?.legal_name || progress.legalName,
      levelName: String(levelName),
      tierCode: progress.tierCode,
      commissionRate: progress.commissionRate,
      activeEnrollmentCount: progress.activeEnrollmentCount,
      progressLabel: progress.progressLabel,
      nextThreshold: next ? Number(next.active_enrollment_threshold) : null,
      earnedCommission: (commissions ?? []).reduce((sum, row) => sum + Number(row.amount ?? 0), 0),
      streak: stats.weeklyStreak,
      soundDefault: false,
      badges: (badges.length ? badges : DEFAULT_ISO_BADGES).map((badge) => ({
        ...badge,
        awarded: awardedCodes.includes(badge.code),
        awardedAt: awards?.find((award) => award.badge_code === badge.code)?.awarded_at ?? null,
      })),
      teasers: nextMilestoneTeasers(badges.length ? badges : DEFAULT_ISO_BADGES, stats, awardedCodes),
      notifications: (notes ?? []).map((note) => ({
        id: note.id,
        kind: note.kind,
        title: note.title,
        body: note.body,
        createdAt: note.created_at,
        animationSeen: Boolean(note.animation_seen_at),
      })),
      pendingLevelUp: pending
        ? { title: pending.title, body: pending.body, levelName: String(levelName) }
        : null,
      wheel: {
        milestoneCode: openMilestone?.code ?? milestones?.[0]?.code ?? "first_enrollment_spin",
        milestoneName: openMilestone?.name ?? "Milestone spin",
        available: Boolean(openMilestone),
        lastPerk: spins?.[0]?.perk_name ?? null,
      },
      perks: (perks ?? []).map((perk) => ({ code: perk.code, name: perk.name, description: perk.description })),
      challenges: (challenges ?? []).map((challenge) => ({
        id: challenge.id,
        title: challenge.title,
        description: challenge.description,
        metric: challenge.metric,
        target: Number(challenge.target),
        rewardText: challenge.reward_text,
        endsAt: challenge.ends_at,
        progress: challenge.metric === "active_enrollments" ? stats.activeEnrollmentCount : stats.enrolledDebt,
      })),
      leaderboardMonth: (monthBoard.data ?? []).map((row: { display_name: string; enrolled_debt: number; active_enrollments: number }) => ({
        displayName: row.display_name,
        enrolledDebt: Number(row.enrolled_debt),
        activeEnrollments: Number(row.active_enrollments),
      })),
      leaderboardAllTime: (allBoard.data ?? []).map((row: { display_name: string; enrolled_debt: number; active_enrollments: number }) => ({
        displayName: row.display_name,
        enrolledDebt: Number(row.enrolled_debt),
        activeEnrollments: Number(row.active_enrollments),
      })),
    };
  } catch {
    logError("iso_game_load_failed");
    return null;
  }
}

export async function spinIsoWheel(isoId: string, randomValue = Math.random()) {
  const snapshot = await loadIsoGame(isoId);
  if (!snapshot?.wheel.available) {
    return { ok: false as const, error: "No milestone spin is available." };
  }
  const index = pickPerkIndex(snapshot.perks.length, randomValue);
  const perk = snapshot.perks[index];
  if (!perk) {
    return { ok: false as const, error: "No perks are configured." };
  }
  if (isDemoMode()) {
    const game = await readDemoGame();
    game.spins.push({
      isoId,
      milestoneCode: snapshot.wheel.milestoneCode,
      perkCode: perk.code,
      perkName: perk.name,
      perkDescription: perk.description,
      spunAt: new Date().toISOString(),
    });
    game.audit.push({
      action: "iso.wheel_spin",
      recordId: isoId,
      at: new Date().toISOString(),
      reason: perk.code,
    });
    await writeDemoGame(game);
    return { ok: true as const, perk };
  }
  const supabase = createAdminClient();
  const { error } = await supabase.from("iso_wheel_spins").insert({
    iso_id: isoId,
    milestone_code: snapshot.wheel.milestoneCode,
    perk_code: perk.code,
    perk_name: perk.name,
    perk_description: perk.description,
  });
  if (error) {
    return { ok: false as const, error: "Spin could not be saved." };
  }
  await supabase.from("audit_logs").insert({
    action: "iso.wheel_spin",
    table_name: "iso_wheel_spins",
    record_id: isoId,
    metadata: { perk: perk.code, cash: false },
  });
  return { ok: true as const, perk };
}

export async function markIsoAnimationSeen(isoId: string) {
  if (isDemoMode()) {
    const game = await readDemoGame();
    for (const note of game.notifications) {
      if (note.isoId === isoId && note.kind === "level_up" && !note.animationSeenAt) {
        note.animationSeenAt = new Date().toISOString();
      }
    }
    await writeDemoGame(game);
    return;
  }
  const supabase = createAdminClient();
  await supabase
    .from("iso_notifications")
    .update({ animation_seen_at: new Date().toISOString(), read_at: new Date().toISOString() })
    .eq("iso_id", isoId)
    .eq("kind", "level_up")
    .is("animation_seen_at", null);
}

export async function awardIsoBadge(options: {
  isoId: string;
  badgeCode: string;
  reason: string;
  actorId: string;
}) {
  if (!options.reason.trim()) {
    return { ok: false as const, error: "A written reason is required." };
  }
  if (isDemoMode()) {
    const game = await readDemoGame();
    if (game.awards.some((award) => award.isoId === options.isoId && award.badgeCode === options.badgeCode)) {
      return { ok: false as const, error: "Badge already awarded." };
    }
    const badge = game.badges.find((item) => item.code === options.badgeCode);
    game.awards.push({
      isoId: options.isoId,
      badgeCode: options.badgeCode,
      awardedAt: new Date().toISOString(),
      reason: options.reason,
      source: "manual",
    });
    game.notifications.push({
      id: randomUUID(),
      isoId: options.isoId,
      kind: "badge",
      title: `Badge earned: ${badge?.name ?? options.badgeCode}`,
      body: options.reason,
      createdAt: new Date().toISOString(),
      readAt: null,
      animationSeenAt: null,
    });
    game.audit.push({
      action: "iso.badge_awarded",
      recordId: options.isoId,
      at: new Date().toISOString(),
      reason: options.reason,
    });
    await writeDemoGame(game);
    return { ok: true as const };
  }
  const supabase = createAdminClient();
  const { error } = await supabase.from("iso_badge_awards").insert({
    iso_id: options.isoId,
    badge_code: options.badgeCode,
    awarded_by: options.actorId,
    reason: options.reason,
    source: "manual",
  });
  if (error) {
    return { ok: false as const, error: "Badge could not be awarded." };
  }
  await supabase.from("audit_logs").insert({
    actor_id: options.actorId,
    actor_role: "admin",
    action: "iso.badge_awarded",
    table_name: "iso_badge_awards",
    record_id: options.isoId,
    metadata: { badge: options.badgeCode, reason: options.reason, source: "manual" },
  });
  return { ok: true as const };
}

export async function createIsoChallenge(options: {
  title: string;
  metric: "enrolled_debt" | "active_enrollments" | "submissions";
  target: number;
  rewardText: string;
  endsAt: string;
  actorId: string;
}) {
  if (isDemoMode()) {
    const game = await readDemoGame();
    game.challenges.push({
      id: randomUUID(),
      title: options.title,
      description: "Admin-created monthly challenge.",
      metric: options.metric,
      target: options.target,
      rewardText: options.rewardText,
      endsAt: options.endsAt,
      progress: 0,
    });
    game.audit.push({
      action: "iso.challenge_created",
      recordId: options.title,
      at: new Date().toISOString(),
      reason: options.rewardText,
    });
    await writeDemoGame(game);
    return { ok: true as const };
  }
  const supabase = createAdminClient();
  const { error } = await supabase.from("iso_challenges").insert({
    title: options.title,
    metric: options.metric,
    target: options.target,
    reward_text: options.rewardText,
    starts_at: new Date().toISOString(),
    ends_at: options.endsAt,
    created_by: options.actorId,
  });
  return error ? { ok: false as const, error: "Challenge could not be saved." } : { ok: true as const };
}

export async function updateIsoLevelName(code: string, displayName: string, commissionRate: number, threshold: number | null) {
  if (isDemoMode()) {
    const game = await readDemoGame();
    game.levels[code] = { displayName, commissionRate, threshold };
    await writeDemoGame(game);
    return { ok: true as const };
  }
  const supabase = createAdminClient();
  const { error } = await supabase
    .from("iso_tier_definitions")
    .update({
      display_name: displayName,
      commission_rate: commissionRate,
      ...(threshold != null ? { active_enrollment_threshold: threshold, level_up_threshold: threshold } : {}),
    })
    .eq("code", code);
  return error ? { ok: false as const, error: "Level could not be saved." } : { ok: true as const };
}

export async function updateIsoPerk(code: string, name: string, description: string) {
  if (isDemoMode()) {
    const game = await readDemoGame();
    const perk = game.perks.find((item) => item.code === code);
    if (perk) {
      perk.name = name;
      perk.description = description;
    }
    await writeDemoGame(game);
    return { ok: true as const };
  }
  const supabase = createAdminClient();
  const { error } = await supabase.from("iso_perks").update({ name, description }).eq("code", code);
  return error ? { ok: false as const, error: "Perk could not be saved." } : { ok: true as const };
}

export async function listAdminIsoGame() {
  if (isDemoMode()) {
    const game = await readDemoGame();
    const store = await getPhase2Store();
    return {
      isos: store.isoProfiles.map((iso) => ({
        id: iso.id,
        displayName: iso.legalName,
        tierCode: iso.tierCode as string,
        levelName: game.levels[iso.tierCode]?.displayName ?? isoLevelName(iso.tierCode),
        commissionRate: iso.commissionRate,
        activeEnrollmentCount: iso.activeEnrollmentCount,
      })),
      badges: game.badges,
      perks: game.perks,
      levels: game.levels,
      challenges: game.challenges,
    };
  }
  const supabase = createAdminClient();
  const { data: isos } = await supabase
    .from("isos")
    .select("id, display_name, legal_name, tier_code, commission_rate, active_enrollment_count");
  const { data: levels } = await supabase.from("iso_tier_definitions").select("code, display_name, commission_rate, active_enrollment_threshold");
  const { data: badges } = await supabase.from("iso_badge_definitions").select("*").order("sort_order");
  const { data: perks } = await supabase.from("iso_perks").select("code, name, description");
  const { data: challenges } = await supabase.from("iso_challenges").select("*").order("ends_at");
  const levelMap = Object.fromEntries((levels ?? []).map((level) => [level.code, level]));
  return {
    isos: (isos ?? []).map((iso) => ({
      id: iso.id,
      displayName: iso.display_name || iso.legal_name,
      tierCode: String(iso.tier_code),
      levelName: levelMap[iso.tier_code]?.display_name ?? iso.tier_code,
      commissionRate: Number(iso.commission_rate),
      activeEnrollmentCount: Number(iso.active_enrollment_count ?? 0),
    })),
    badges: (badges ?? []).map((badge) => ({
      code: badge.code,
      name: badge.name,
      description: badge.description,
      ruleType: badge.rule_type,
      threshold: badge.threshold == null ? null : Number(badge.threshold),
      rewardText: badge.reward_text,
    })),
    perks: perks ?? [],
    levels: Object.fromEntries(
      (levels ?? []).map((level) => [
        level.code,
        {
          displayName: level.display_name ?? level.code,
          commissionRate: Number(level.commission_rate),
          threshold: level.active_enrollment_threshold == null ? null : Number(level.active_enrollment_threshold),
        },
      ]),
    ),
    challenges: (challenges ?? []).map((challenge) => ({
      id: challenge.id,
      title: challenge.title,
      description: challenge.description,
      metric: challenge.metric,
      target: Number(challenge.target),
      rewardText: challenge.reward_text,
      endsAt: challenge.ends_at,
      progress: 0,
    })),
  };
}

export async function notifyIsoLevelUp(isoId: string, levelName: string, email: string | null) {
  const title = `Level up: ${levelName}`;
  const body = `Your ISO level is now ${levelName}. Commission changes apply going forward only.`;
  if (isDemoMode()) {
    const game = await readDemoGame();
    game.notifications.push({
      id: randomUUID(),
      isoId,
      kind: "level_up",
      title,
      body,
      createdAt: new Date().toISOString(),
      readAt: null,
      animationSeenAt: null,
    });
    await writeDemoGame(game);
  } else {
    const supabase = createAdminClient();
    await supabase.from("iso_notifications").insert({ iso_id: isoId, kind: "level_up", title, body });
  }
  if (email) {
    await sendPortalEmail({ to: email, template: "iso_level_up", body });
  }
}
