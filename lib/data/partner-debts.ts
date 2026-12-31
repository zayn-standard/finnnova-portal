import { randomUUID } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { isDemoMode } from "@/lib/supabase/env";
import { logError } from "@/lib/logging";
import {
  promotedDebtType,
  weeklyPaymentFrom,
  type PartnerDebtEntry,
  type PartnerDebtInput,
} from "@/lib/partners/debt-schedule";

/**
 * Partner debt schedule rows. Hosted mode reads and writes with the admin
 * client, so every caller checks ownership first (see isoOwnsMerchant).
 * Promotion is the only path from here into merchant_debts.
 */

const DEMO_MERCHANT = "33333333-3333-4333-8333-333333333333";
const DEMO_ISO = "11111111-1111-4111-8111-111111111111";

const DEMO_KEY = "__finnovaPartnerDebts";

// Kept on globalThis so the demo page and its API routes share one list in dev.
function getDemoEntries(): PartnerDebtEntry[] {
  const holder = globalThis as typeof globalThis & { [DEMO_KEY]?: PartnerDebtEntry[] };
  if (holder[DEMO_KEY]) return holder[DEMO_KEY];
  holder[DEMO_KEY] = [
    {
      id: "7d1e5b2a-0c3f-4a8e-9b61-5f2c8e4d7a10",
      merchantId: DEMO_MERCHANT,
      isoId: DEMO_ISO,
      funderName: "Sample Funding Co",
      originalAmount: 60000,
      payoffAmount: 42000,
      paymentAmount: 450,
      paymentFrequency: "daily",
      secured: false,
      zeroBalanceLetter: false,
      createdAt: new Date(Date.now() - 2 * 86_400_000).toISOString(),
      promotedAt: null,
    },
  ];
  return holder[DEMO_KEY];
}

type Row = {
  id: string;
  merchant_id: string;
  iso_id: string;
  funder_name: string;
  original_amount: number | string | null;
  payoff_amount: number | string;
  payment_amount: number | string;
  payment_frequency: PartnerDebtEntry["paymentFrequency"];
  secured: boolean;
  zero_balance_letter: boolean;
  created_at: string;
  promoted_at: string | null;
};

const SELECT =
  "id, merchant_id, iso_id, funder_name, original_amount, payoff_amount, payment_amount, payment_frequency, secured, zero_balance_letter, created_at, promoted_at";

function fromRow(row: Row): PartnerDebtEntry {
  return {
    id: String(row.id),
    merchantId: String(row.merchant_id),
    isoId: String(row.iso_id),
    funderName: String(row.funder_name),
    originalAmount: row.original_amount == null ? null : Number(row.original_amount),
    payoffAmount: Number(row.payoff_amount),
    paymentAmount: Number(row.payment_amount),
    paymentFrequency: row.payment_frequency,
    secured: Boolean(row.secured),
    zeroBalanceLetter: Boolean(row.zero_balance_letter),
    createdAt: String(row.created_at),
    promotedAt: row.promoted_at ? String(row.promoted_at) : null,
  };
}

/** Every row on one deal, oldest first. */
export async function loadPartnerDebts(merchantId: string): Promise<PartnerDebtEntry[]> {
  if (isDemoMode()) {
    return getDemoEntries().filter((entry) => entry.merchantId === merchantId);
  }
  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("partner_debt_entries")
      .select(SELECT)
      .eq("merchant_id", merchantId)
      .order("created_at", { ascending: true });
    if (error) {
      logError("partner_debts_load_failed");
      return [];
    }
    return ((data ?? []) as unknown as Row[]).map(fromRow);
  } catch {
    logError("partner_debts_load_failed");
    return [];
  }
}

/** Partner adds one funder to their own deal. Ownership is checked by the caller. */
export async function addPartnerDebt(options: {
  merchantId: string;
  isoId: string;
  createdBy: string;
  input: PartnerDebtInput;
}): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  if (isDemoMode()) {
    const entry: PartnerDebtEntry = {
      id: randomUUID(),
      merchantId: options.merchantId,
      isoId: options.isoId,
      ...options.input,
      createdAt: new Date().toISOString(),
      promotedAt: null,
    };
    getDemoEntries().push(entry);
    return { ok: true, id: entry.id };
  }
  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("partner_debt_entries")
      .insert({
        merchant_id: options.merchantId,
        iso_id: options.isoId,
        funder_name: options.input.funderName,
        original_amount: options.input.originalAmount,
        payoff_amount: options.input.payoffAmount,
        payment_amount: options.input.paymentAmount,
        payment_frequency: options.input.paymentFrequency,
        secured: options.input.secured,
        zero_balance_letter: options.input.zeroBalanceLetter,
        created_by: options.createdBy,
      })
      .select("id")
      .single();
    if (error || !data) {
      logError("partner_debt_insert_failed");
      return { ok: false, error: "The funder could not be saved." };
    }
    return { ok: true, id: String(data.id) };
  } catch {
    logError("partner_debt_insert_failed");
    return { ok: false, error: "The funder could not be saved." };
  }
}

/** Partner removes a row they added, only while FinNova has not taken it. */
export async function removePartnerDebt(options: {
  entryId: string;
  merchantId: string;
  isoId: string;
}): Promise<{ ok: true } | { ok: false; error: string; status: number }> {
  if (isDemoMode()) {
    const entries = getDemoEntries();
    const index = entries.findIndex(
      (entry) => entry.id === options.entryId && entry.merchantId === options.merchantId && entry.isoId === options.isoId,
    );
    if (index === -1) return { ok: false, error: "That funder was not found.", status: 404 };
    if (entries[index].promotedAt) return { ok: false, error: "FinNova already took this funder into the file. Message us to change it.", status: 409 };
    entries.splice(index, 1);
    return { ok: true };
  }
  try {
    const admin = createAdminClient();
    const { data: row } = await admin
      .from("partner_debt_entries")
      .select("id, promoted_at")
      .eq("id", options.entryId)
      .eq("merchant_id", options.merchantId)
      .eq("iso_id", options.isoId)
      .maybeSingle();
    if (!row) return { ok: false, error: "That funder was not found.", status: 404 };
    if (row.promoted_at) return { ok: false, error: "FinNova already took this funder into the file. Message us to change it.", status: 409 };
    const { error } = await admin.from("partner_debt_entries").delete().eq("id", options.entryId).is("promoted_at", null);
    if (error) {
      logError("partner_debt_delete_failed");
      return { ok: false, error: "The funder could not be removed.", status: 400 };
    }
    return { ok: true };
  } catch {
    logError("partner_debt_delete_failed");
    return { ok: false, error: "The funder could not be removed.", status: 400 };
  }
}

/**
 * Staff copy one partner row into merchant_debts. The payoff becomes the
 * current balance, the payment is normalised to weekly, and the row is
 * marked as taken so the partner sees it and cannot remove it.
 */
export async function promotePartnerDebt(options: {
  entryId: string;
  actorId: string;
}): Promise<{ ok: true; merchantId: string; debtId: string } | { ok: false; error: string; status: number }> {
  if (isDemoMode()) {
    const entry = getDemoEntries().find((item) => item.id === options.entryId);
    if (!entry) return { ok: false, error: "That funder was not found.", status: 404 };
    if (entry.promotedAt) return { ok: false, error: "Already in the file.", status: 409 };
    entry.promotedAt = new Date().toISOString();
    return { ok: true, merchantId: entry.merchantId, debtId: `demo-${entry.id}` };
  }
  try {
    const admin = createAdminClient();
    const { data: row } = await admin.from("partner_debt_entries").select(SELECT).eq("id", options.entryId).maybeSingle();
    if (!row) return { ok: false, error: "That funder was not found.", status: 404 };
    const entry = fromRow(row as unknown as Row);
    if (entry.promotedAt) return { ok: false, error: "Already in the file.", status: 409 };

    const { data: debt, error: debtError } = await admin
      .from("merchant_debts")
      .insert({
        merchant_id: entry.merchantId,
        debt_type: promotedDebtType(entry),
        funder_name: entry.funderName,
        current_balance: entry.payoffAmount,
        original_balance: entry.originalAmount ?? entry.payoffAmount,
        original_amount: entry.originalAmount,
        weekly_payment: weeklyPaymentFrom(entry.paymentAmount, entry.paymentFrequency),
        secured: entry.secured,
        status: "enrolled",
      })
      .select("id")
      .single();
    if (debtError || !debt) {
      logError("partner_debt_promote_insert_failed");
      return { ok: false, error: "The debt could not be added to the file.", status: 400 };
    }
    const { error: markError } = await admin
      .from("partner_debt_entries")
      .update({ promoted_debt_id: debt.id, promoted_at: new Date().toISOString(), promoted_by: options.actorId })
      .eq("id", entry.id)
      .is("promoted_at", null);
    if (markError) {
      logError("partner_debt_promote_mark_failed");
    }
    return { ok: true, merchantId: entry.merchantId, debtId: String(debt.id) };
  } catch {
    logError("partner_debt_promote_failed");
    return { ok: false, error: "The debt could not be added to the file.", status: 400 };
  }
}
