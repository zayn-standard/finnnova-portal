import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import {
  DEFAULT_SPIFF_RULES,
  buildSpiffEarnedEmail,
  countEnrolledInMonth,
  monthKey,
  newlyEarnedSpiffs,
  spiffProgress,
  type IsoSpiffAward,
  type IsoSpiffAwardStatus,
  type IsoSpiffRule,
} from "@/lib/iso/spiffs";
import { getPhase2Store } from "@/lib/data/phase2-store";
import { emitEmailEvent } from "@/lib/email/dispatch";
import { SITE_URL } from "@/lib/marketing/site";
import { isDemoMode } from "@/lib/supabase/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { logError } from "@/lib/logging";

const DATA_DIR = path.join(process.cwd(), ".data");
const STORE_PATH = path.join(DATA_DIR, "iso-spiff-store.json");

export type IsoSpiffSnapshot = {
  periodMonth: string;
  enrolledThisMonth: number;
  rules: Array<IsoSpiffRule & { remaining: number; reached: boolean; percent: number; earnedThisMonth: boolean }>;
  awards: IsoSpiffAward[];
  /** An award the ISO has not yet seen the celebration for. */
  pendingCelebration: IsoSpiffAward | null;
};

type DemoSpiffStore = {
  rules: IsoSpiffRule[];
  awards: Array<IsoSpiffAward & { isoId: string; reviewedBy: string | null; notes: string | null }>;
};

async function readDemo(): Promise<DemoSpiffStore> {
  try {
    return JSON.parse(await readFile(STORE_PATH, "utf8")) as DemoSpiffStore;
  } catch {
    const seeded: DemoSpiffStore = { rules: DEFAULT_SPIFF_RULES.map((rule) => ({ ...rule })), awards: [] };
    await writeDemo(seeded);
    return seeded;
  }
}

async function writeDemo(store: DemoSpiffStore) {
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(STORE_PATH, JSON.stringify(store, null, 2), "utf8");
}

function rowToRule(row: Record<string, unknown>): IsoSpiffRule {
  return {
    code: String(row.code),
    name: String(row.name),
    description: String(row.description),
    metric: "enrolled_files_month",
    threshold: Number(row.threshold),
    amount: Number(row.amount),
    isActive: row.is_active !== false,
  };
}

function rowToAward(row: Record<string, unknown>): IsoSpiffAward {
  return {
    id: String(row.id),
    ruleCode: String(row.rule_code),
    periodMonth: String(row.period_month).slice(0, 10),
    qualifyingCount: Number(row.qualifying_count),
    amount: Number(row.amount),
    status: String(row.status) as IsoSpiffAwardStatus,
    earnedAt: String(row.earned_at),
    paidAt: row.paid_at ? String(row.paid_at) : null,
    animationSeen: Boolean(row.animation_seen_at),
  };
}

export async function loadSpiffRules(): Promise<IsoSpiffRule[]> {
  if (isDemoMode()) return (await readDemo()).rules;
  try {
    const supabase = createAdminClient();
    const { data } = await supabase.from("iso_spiff_rules").select("*").order("sort_order");
    return (data ?? []).map((row) => rowToRule(row as Record<string, unknown>));
  } catch {
    logError("iso_spiff_rules_load_failed");
    return [];
  }
}

/** Enrolled-this-month count for one ISO, from the live merchant rows. */
async function enrolledThisMonthFor(isoId: string, periodMonth: string): Promise<number> {
  if (isDemoMode()) {
    const store = await getPhase2Store();
    return countEnrolledInMonth(
      store.merchants
        .filter((merchant) => merchant.isoId === isoId)
        .map((merchant) => ({
          enrollmentStatus: merchant.enrollmentStatus,
          enrolledAt: merchant.signedAt ?? (merchant.enrollmentStatus === "active" ? new Date().toISOString() : null),
        })),
      periodMonth,
    );
  }
  const supabase = createAdminClient();
  const { data } = await supabase
    .from("merchants")
    .select("enrollment_status, enrolled_at")
    .eq("iso_id", isoId);
  return countEnrolledInMonth(
    (data ?? []).map((row) => ({ enrollmentStatus: String(row.enrollment_status), enrolledAt: row.enrolled_at })),
    periodMonth,
  );
}

/**
 * Detects newly earned spiffs for one ISO this month, records them as
 * "earned" (pending admin review), notifies the ISO, and returns the
 * current snapshot. Safe to call often: the unique key stops duplicates.
 */
export async function syncIsoSpiffs(isoId: string, now = new Date()): Promise<IsoSpiffSnapshot | null> {
  const periodMonth = monthKey(now);
  try {
    const rules = await loadSpiffRules();
    const enrolledThisMonth = await enrolledThisMonthFor(isoId, periodMonth);

    if (isDemoMode()) {
      const store = await readDemo();
      const phase2 = await getPhase2Store();
      const profile = phase2.isoProfiles.find((iso) => iso.id === isoId);
      const mine = store.awards.filter((award) => award.isoId === isoId);
      const thisMonth = mine.filter((award) => award.periodMonth === periodMonth).map((award) => award.ruleCode);
      for (const rule of newlyEarnedSpiffs(rules, enrolledThisMonth, thisMonth)) {
        store.awards.push({
          id: randomUUID(),
          isoId,
          ruleCode: rule.code,
          periodMonth,
          qualifyingCount: enrolledThisMonth,
          amount: rule.amount,
          status: "earned",
          earnedAt: now.toISOString(),
          paidAt: null,
          animationSeen: false,
          reviewedBy: null,
          notes: null,
        });
        await emitEmailEvent({
          event: "iso.spiff_earned",
          recipient: "iso-founding@example.com",
          relatedId: isoId,
          content: buildSpiffEarnedEmail({
            displayName: profile?.legalName ?? "Partner",
            rule,
            periodMonth,
            qualifyingCount: enrolledThisMonth,
            dashboardUrl: `${SITE_URL}/iso/dashboard`,
          }),
        });
      }
      await writeDemo(store);
      return snapshotFrom(rules, enrolledThisMonth, periodMonth, store.awards.filter((award) => award.isoId === isoId));
    }

    const supabase = createAdminClient();
    const { data: awardRows } = await supabase
      .from("iso_spiff_awards")
      .select("*")
      .eq("iso_id", isoId)
      .order("period_month", { ascending: false });
    const awards = (awardRows ?? []).map((row) => rowToAward(row as Record<string, unknown>));
    const thisMonth = awards.filter((award) => award.periodMonth === periodMonth).map((award) => award.ruleCode);
    const earned = newlyEarnedSpiffs(rules, enrolledThisMonth, thisMonth);
    if (earned.length) {
      const { data: iso } = await supabase
        .from("isos")
        .select("display_name, legal_name, email")
        .eq("id", isoId)
        .maybeSingle();
      for (const rule of earned) {
        const { data: inserted, error } = await supabase
          .from("iso_spiff_awards")
          .insert({
            iso_id: isoId,
            rule_code: rule.code,
            period_month: periodMonth,
            qualifying_count: enrolledThisMonth,
            amount: rule.amount,
            status: "earned",
          })
          .select("*")
          .maybeSingle();
        if (error || !inserted) continue;
        awards.unshift(rowToAward(inserted as Record<string, unknown>));
        await supabase.from("iso_notifications").insert({
          iso_id: isoId,
          kind: "spiff",
          title: `Spiff earned: ${rule.name}`,
          body: `${enrolledThisMonth} ${enrolledThisMonth === 1 ? "file" : "files"} enrolled this month. The spiff is under review and pays with your next statement once approved.`,
        });
        await supabase.from("audit_logs").insert({
          action: "iso.spiff_earned",
          table_name: "iso_spiff_awards",
          record_id: String(inserted.id),
          metadata: { iso_id: isoId, rule: rule.code, period_month: periodMonth, qualifying_count: enrolledThisMonth, amount: rule.amount },
        });
        if (iso?.email) {
          await emitEmailEvent({
            event: "iso.spiff_earned",
            recipient: iso.email,
            relatedId: isoId,
            content: buildSpiffEarnedEmail({
              displayName: iso.display_name || iso.legal_name || "Partner",
              rule,
              periodMonth,
              qualifyingCount: enrolledThisMonth,
              dashboardUrl: `${SITE_URL}/iso/dashboard`,
            }),
          });
        }
      }
    }
    return snapshotFrom(rules, enrolledThisMonth, periodMonth, awards);
  } catch {
    logError("iso_spiff_sync_failed");
    return null;
  }
}

function snapshotFrom(
  rules: IsoSpiffRule[],
  enrolledThisMonth: number,
  periodMonth: string,
  awards: IsoSpiffAward[],
): IsoSpiffSnapshot {
  const active = rules.filter((rule) => rule.isActive);
  return {
    periodMonth,
    enrolledThisMonth,
    rules: active.map((rule) => ({
      ...rule,
      ...spiffProgress(rule, enrolledThisMonth),
      earnedThisMonth: awards.some(
        (award) => award.ruleCode === rule.code && award.periodMonth === periodMonth && award.status !== "voided",
      ),
    })),
    awards: awards.filter((award) => award.status !== "voided"),
    pendingCelebration: awards.find((award) => !award.animationSeen && award.status !== "voided") ?? null,
  };
}

export async function markIsoSpiffSeen(isoId: string) {
  if (isDemoMode()) {
    const store = await readDemo();
    for (const award of store.awards) {
      if (award.isoId === isoId) award.animationSeen = true;
    }
    await writeDemo(store);
    return;
  }
  const supabase = createAdminClient();
  await supabase
    .from("iso_spiff_awards")
    .update({ animation_seen_at: new Date().toISOString() })
    .eq("iso_id", isoId)
    .is("animation_seen_at", null);
}

export type AdminSpiffAward = IsoSpiffAward & {
  isoId: string;
  isoName: string;
  ruleName: string;
  notes: string | null;
};

export async function listSpiffAwardsForAdmin(): Promise<{ rules: IsoSpiffRule[]; awards: AdminSpiffAward[] }> {
  const rules = await loadSpiffRules();
  const ruleName = (code: string) => rules.find((rule) => rule.code === code)?.name ?? code;
  if (isDemoMode()) {
    const store = await readDemo();
    const phase2 = await getPhase2Store();
    return {
      rules,
      awards: store.awards.map((award) => ({
        ...award,
        isoName: phase2.isoProfiles.find((iso) => iso.id === award.isoId)?.legalName ?? "ISO",
        ruleName: ruleName(award.ruleCode),
      })),
    };
  }
  try {
    const supabase = createAdminClient();
    const { data: rows } = await supabase
      .from("iso_spiff_awards")
      .select("*, isos ( display_name, legal_name )")
      .order("earned_at", { ascending: false })
      .limit(200);
    return {
      rules,
      awards: (rows ?? []).map((row) => {
        const record = row as Record<string, unknown> & { isos?: { display_name: string | null; legal_name: string } | null };
        return {
          ...rowToAward(record),
          isoId: String(record.iso_id),
          isoName: record.isos?.display_name || record.isos?.legal_name || "ISO",
          ruleName: ruleName(String(record.rule_code)),
          notes: record.notes ? String(record.notes) : null,
        };
      }),
    };
  } catch {
    logError("iso_spiff_admin_list_failed");
    return { rules, awards: [] };
  }
}

const TRANSITIONS: Record<string, IsoSpiffAwardStatus[]> = {
  approve: ["earned"],
  pay: ["approved"],
  void: ["earned", "approved"],
};

export async function reviewSpiffAward(options: {
  awardId: string;
  action: "approve" | "pay" | "void";
  notes: string;
  payoutReference?: string | null;
  actorId: string;
}) {
  const nextStatus: IsoSpiffAwardStatus = options.action === "approve" ? "approved" : options.action === "pay" ? "paid" : "voided";
  if (options.action === "void" && !options.notes.trim()) {
    return { ok: false as const, error: "A written reason is required to void a spiff." };
  }
  if (isDemoMode()) {
    const store = await readDemo();
    const award = store.awards.find((item) => item.id === options.awardId);
    if (!award) return { ok: false as const, error: "Spiff not found." };
    if (!TRANSITIONS[options.action].includes(award.status)) {
      return { ok: false as const, error: `A ${award.status} spiff cannot be ${nextStatus}.` };
    }
    award.status = nextStatus;
    award.reviewedBy = options.actorId;
    award.notes = options.notes || award.notes;
    if (nextStatus === "paid") award.paidAt = new Date().toISOString();
    await writeDemo(store);
    return { ok: true as const };
  }
  const supabase = createAdminClient();
  const { data: current } = await supabase.from("iso_spiff_awards").select("id, iso_id, status, amount").eq("id", options.awardId).maybeSingle();
  if (!current) return { ok: false as const, error: "Spiff not found." };
  if (!TRANSITIONS[options.action].includes(current.status as IsoSpiffAwardStatus)) {
    return { ok: false as const, error: `A ${current.status} spiff cannot be ${nextStatus}.` };
  }
  const now = new Date().toISOString();
  const { error } = await supabase
    .from("iso_spiff_awards")
    .update({
      status: nextStatus,
      reviewed_by: options.actorId,
      reviewed_at: now,
      ...(nextStatus === "paid" ? { paid_at: now, payout_reference: options.payoutReference ?? null } : {}),
      ...(options.notes.trim() ? { notes: options.notes.trim() } : {}),
    })
    .eq("id", options.awardId);
  if (error) return { ok: false as const, error: "The spiff could not be updated." };
  await supabase.from("audit_logs").insert({
    actor_id: options.actorId,
    actor_role: "admin",
    action: `iso.spiff_${nextStatus}`,
    table_name: "iso_spiff_awards",
    record_id: options.awardId,
    old_data: { status: current.status },
    new_data: { status: nextStatus },
    metadata: { iso_id: current.iso_id, amount: current.amount, notes: options.notes.trim() || null, payout_reference: options.payoutReference ?? null },
  });
  if (nextStatus !== "voided") {
    await supabase.from("iso_notifications").insert({
      iso_id: current.iso_id,
      kind: "spiff",
      title: nextStatus === "paid" ? "Spiff paid" : "Spiff approved",
      body:
        nextStatus === "paid"
          ? "Your spiff was paid. It appears on your statement."
          : "Your spiff was approved and pays with your next statement.",
    });
  }
  return { ok: true as const };
}

export async function updateSpiffRule(options: {
  code: string;
  name: string;
  threshold: number;
  amount: number;
  isActive: boolean;
  actorId: string;
}) {
  if (isDemoMode()) {
    const store = await readDemo();
    const rule = store.rules.find((item) => item.code === options.code);
    if (!rule) return { ok: false as const, error: "Rule not found." };
    Object.assign(rule, { name: options.name, threshold: options.threshold, amount: options.amount, isActive: options.isActive });
    await writeDemo(store);
    return { ok: true as const };
  }
  const supabase = createAdminClient();
  const { error } = await supabase
    .from("iso_spiff_rules")
    .update({ name: options.name, threshold: options.threshold, amount: options.amount, is_active: options.isActive, updated_at: new Date().toISOString() })
    .eq("code", options.code);
  if (error) return { ok: false as const, error: "The rule could not be saved." };
  await supabase.from("audit_logs").insert({
    actor_id: options.actorId,
    actor_role: "admin",
    action: "iso.spiff_rule_updated",
    table_name: "iso_spiff_rules",
    record_id: options.code,
    new_data: { name: options.name, threshold: options.threshold, amount: options.amount, is_active: options.isActive },
  });
  return { ok: true as const };
}
