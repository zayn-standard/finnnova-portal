import { getPhase2Store } from "@/lib/data/phase2-store";
import { loadIsoMerchantSummaries } from "@/lib/data/supabase-portal";
import { isDemoMode } from "@/lib/supabase/env";
import type { FloorFile, FloorStats } from "@/components/iso-floor";

/** Stages that count as "in progress" on Home: sent but not yet enrolled. */
export const IN_PROGRESS_STAGES = ["started", "qualified", "enrolling"] as const;

function text(value: unknown): string | null {
  return value == null || value === "" ? null : String(value);
}

/** The partner's merchant files, shaped the same in demo and hosted mode. */
export async function loadIsoFiles(isoId: string | null): Promise<FloorFile[]> {
  if (isDemoMode()) {
    const store = await getPhase2Store();
    return store.merchants
      .filter((merchant) => !isoId || merchant.isoId === isoId)
      .map((merchant) => {
        const latest = store.statusHistory
          .filter((entry) => entry.merchantId === merchant.id)
          .sort((a, b) => b.changedAt.localeCompare(a.changedAt))[0];
        return {
          id: merchant.id,
          name: merchant.legalName,
          stage: merchant.enrollmentStatus,
          enrolledDebt: merchant.enrolledDebt,
          programFee: merchant.programFee,
          status: merchant.enrollmentStatus,
          createdAt: merchant.signedAt ?? null,
          updatedAt: latest?.changedAt ?? merchant.signedAt ?? null,
          declineReason: null,
        };
      });
  }
  const rows = await loadIsoMerchantSummaries();
  return rows.map((raw) => {
    // The view also exposes created_at, updated_at, status and decline_reason;
    // read them defensively so this works whether or not the select lists them.
    const row = raw as Record<string, unknown>;
    return {
      id: String(row.id),
      name: String(row.business_name ?? ""),
      stage: String(row.stage ?? "started"),
      enrolledDebt: Number(row.enrolled_debt || 0),
      programFee: row.program_fee == null ? null : Number(row.program_fee),
      status: text(row.status),
      createdAt: text(row.created_at),
      updatedAt: text(row.updated_at),
      declineReason: text(row.decline_reason),
    };
  });
}

/** Earned, paid and pending commission totals for one partner. */
export async function loadIsoMoney(isoId: string | null) {
  const store = await getPhase2Store();
  const entries = store.commissions.filter((entry) => !isoId || entry.isoId === isoId);
  const payouts = store.payouts.filter((payout) => !isoId || payout.isoId === isoId);
  const earned = entries.reduce((sum, entry) => sum + entry.amount, 0);
  const paid = payouts.reduce((sum, payout) => sum + payout.amount, 0);
  return { store, entries, payouts, earned, paid, pending: Math.max(0, earned - paid) };
}

/** The four Home numbers plus the older `active` and `pending` fields other callers read. */
export function floorStats(files: FloorFile[], money: { earned: number; pending: number }): FloorStats {
  const enrolled = files.filter((file) => file.stage === "active").length;
  return {
    submitted: files.length,
    inProgress: files.filter((file) => (IN_PROGRESS_STAGES as readonly string[]).includes(file.stage)).length,
    enrolled,
    earned: money.earned,
    pending: money.pending,
    active: enrolled,
  };
}
