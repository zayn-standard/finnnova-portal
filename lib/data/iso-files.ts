import { getPhase2Store } from "@/lib/data/phase2-store";
import { loadIsoMerchantSummaries } from "@/lib/data/supabase-portal";
import { isDemoMode } from "@/lib/supabase/env";
import type { FloorFile, FloorStats } from "@/components/iso-floor";

/** The partner's merchant files, shaped the same in demo and hosted mode. */
export async function loadIsoFiles(isoId: string | null): Promise<FloorFile[]> {
  if (isDemoMode()) {
    const store = await getPhase2Store();
    return store.merchants
      .filter((merchant) => !isoId || merchant.isoId === isoId)
      .map((merchant) => ({
        id: merchant.id,
        name: merchant.legalName,
        stage: merchant.enrollmentStatus,
        enrolledDebt: merchant.enrolledDebt,
        programFee: merchant.programFee,
      }));
  }
  const rows = await loadIsoMerchantSummaries();
  return rows.map((row) => ({
    id: row.id,
    name: row.business_name,
    stage: row.stage,
    enrolledDebt: Number(row.enrolled_debt || 0),
    programFee: row.program_fee == null ? null : Number(row.program_fee),
  }));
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

export function floorStats(files: FloorFile[], money: { earned: number; pending: number }): FloorStats {
  return {
    submitted: files.length,
    active: files.filter((file) => file.stage === "active").length,
    earned: money.earned,
    pending: money.pending,
  };
}
