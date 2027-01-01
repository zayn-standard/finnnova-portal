/**
 * Turn a lead-list CSV into lead rows. The format is the "by importance"
 * sheet the lead provider sends: one business per row with the scoring, the
 * debt picture, and every phone and email found for it.
 *
 * Only relative imports here so scripts can load it with plain Node.
 */
import { csvToRecords } from "./csv";
import { normalizePhoneDigits, type LeadEmail, type LeadPhone } from "./model";

export type LeadImportRow = {
  sourceKey: string;
  sourceBatch: string;
  sourceRank: number | null;
  tier: string | null;
  score: number | null;
  legalName: string;
  dbaName: string | null;
  ownerName: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  industry: string | null;
  website: string | null;
  phones: LeadPhone[];
  emails: LeadEmail[];
  avgMonthlyRevenue: number | null;
  activePositions: number | null;
  weeklyDebtService: number | null;
  estBalanceTotal: number | null;
  totalFunded: number | null;
  positions: string | null;
  distressSignals: string | null;
  fit: string | null;
  fitNotes: string | null;
  bouncingPayments: boolean | null;
  tcpaLitigator: boolean;
  reviewNote: string | null;
};

export type LeadImportResult = {
  rows: LeadImportRow[];
  skipped: { row: number; reason: string }[];
};

/** Columns the sheet must carry; everything else is optional. */
export const REQUIRED_COLUMNS = ["Merchant (legal name)", "State"] as const;

function text(value: string | undefined): string | null {
  const trimmed = (value ?? "").trim();
  return trimmed.length > 0 ? trimmed : null;
}

function clip(value: string | null, max: number): string | null {
  if (value === null) return null;
  return value.length > max ? value.slice(0, max) : value;
}

function money(value: string | undefined): number | null {
  const cleaned = (value ?? "").replace(/[$,\s]/g, "");
  if (!cleaned) return null;
  const parsed = Number.parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

function integer(value: string | undefined): number | null {
  const parsed = Number.parseInt((value ?? "").replace(/[^\d-]/g, ""), 10);
  return Number.isFinite(parsed) ? parsed : null;
}

function yesNo(value: string | undefined): boolean | null {
  const lower = (value ?? "").trim().toLowerCase();
  if (lower === "yes" || lower === "true") return true;
  if (lower === "no" || lower === "false") return false;
  return null;
}

function normalizeWebsite(value: string | undefined): string | null {
  const raw = text(value);
  if (!raw) return null;
  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  return clip(withScheme, 300);
}

function flagsFrom(value: string | undefined): string[] {
  return (value ?? "")
    .split(/[\s,/]+/)
    .map((flag) => flag.trim().toLowerCase())
    .filter(Boolean);
}

function addPhone(list: LeadPhone[], seen: Set<string>, raw: string | undefined, label: LeadPhone["label"], source: LeadPhone["source"], flags: string[] = []) {
  const digits = normalizePhoneDigits(raw);
  if (digits.length !== 10 || seen.has(digits)) return;
  seen.add(digits);
  list.push({ number: `+1${digits}`, label, source, flags, bad: false });
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function addEmail(list: LeadEmail[], seen: Set<string>, raw: string | undefined, label: LeadEmail["label"], source: LeadEmail["source"]) {
  const address = (raw ?? "").trim().toLowerCase();
  if (!EMAIL_RE.test(address) || seen.has(address)) return;
  seen.add(address);
  list.push({ address, label, source });
}

function slug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

/**
 * Map one sheet row. The source key is stable across re-imports of the same
 * drop, so re-uploading a corrected sheet updates rows instead of doubling
 * them.
 */
export function mapLeadRow(record: Record<string, string>, batch: string): LeadImportRow | { reason: string } {
  const legalName = text(record["Merchant (legal name)"]);
  if (!legalName) return { reason: "No legal name" };
  const rank = integer(record["Importance Rank"]);
  const stateRaw = (text(record["State"]) ?? "").toUpperCase();
  const state = /^[A-Z]{2}$/.test(stateRaw) ? stateRaw : null;
  const skipStatus = (record["Skip Trace Status"] ?? "").toLowerCase();
  const tcpaLitigator = skipStatus.includes("tcpa litigator") || (record["TCPA Litigator Flag"] ?? "").trim().toLowerCase() === "yes";

  const phones: LeadPhone[] = [];
  const seenPhones = new Set<string>();
  addPhone(phones, seenPhones, record["Phone (app)"], "app", "app");
  addPhone(phones, seenPhones, record["Phone (web)"], "business", "web");
  addPhone(phones, seenPhones, record["Owner Phone (skip trace)"], "owner", "skip_trace", flagsFrom(record["Owner Phone Flags (skip trace)"]));
  addPhone(phones, seenPhones, record["Owner Phone 2 (skip trace)"], "owner2", "skip_trace", flagsFrom(record["Owner Phone 2 Flags (skip trace)"]));

  const emails: LeadEmail[] = [];
  const seenEmails = new Set<string>();
  addEmail(emails, seenEmails, record["Email (app)"], "app", "app");
  addEmail(emails, seenEmails, record["Owner Email (skip trace)"], "owner", "skip_trace");
  addEmail(emails, seenEmails, record["Email (web, named person)"], "owner", "web");
  addEmail(emails, seenEmails, record["Email (web, named person) 2"], "owner", "web");
  addEmail(emails, seenEmails, record["Email (web)"], "business", "web");
  addEmail(emails, seenEmails, record["Email (web) 2"], "business", "web");

  const keyPart = rank !== null ? String(rank) : slug(legalName);
  return {
    sourceKey: `list:${slug(batch)}:${keyPart}`,
    sourceBatch: batch,
    sourceRank: rank,
    tier: clip(text(record["Tier"]), 12),
    score: money(record["Score"]),
    legalName: clip(legalName, 200) ?? legalName,
    dbaName: clip(text(record["DBA"]), 200),
    ownerName: clip(text(record["Owner"]), 200),
    city: clip(text(record["City"]), 100),
    state,
    zip: clip(text(record["ZIP"]), 10),
    industry: clip(text(record["Industry"]), 120),
    website: normalizeWebsite(record["Website"]),
    phones,
    emails,
    avgMonthlyRevenue: money(record["Avg True Monthly Revenue"]),
    activePositions: integer(record["Active Positions"]),
    weeklyDebtService: money(record["Weekly Debt Service"]),
    estBalanceTotal: money(record["Est. Balance Total (listed)"]),
    totalFunded: money(record["Total Funded (listed)"]),
    positions: clip(text(record["Positions (funder: payment)"]), 4000),
    distressSignals: clip(text(record["Distress Signals"]), 4000),
    fit: clip(text(record["Consolidation Fit"]), 40),
    fitNotes: clip(text(record["Fit Notes"]), 4000),
    bouncingPayments: yesNo(record["Any Bouncing Payments"]),
    tcpaLitigator,
    reviewNote: clip([text(record["Needs Review"]), text(record["Skip Trace Note"])].filter(Boolean).join(" · ") || null, 1000),
  } satisfies LeadImportRow & { sourceKey: string };
}

/** Parse a whole sheet. Rows without a legal name are reported, not imported. */
export function importLeadSheet(csvText: string, batch: string): LeadImportResult | { error: string } {
  const table = csvToRecords(csvText);
  const missing = REQUIRED_COLUMNS.filter((column) => !table.header.includes(column));
  if (missing.length > 0) {
    return { error: `The sheet is missing the ${missing.join(" and ")} column${missing.length === 1 ? "" : "s"}.` };
  }
  const rows: LeadImportRow[] = [];
  const skipped: { row: number; reason: string }[] = [];
  table.rows.forEach((record, index) => {
    const mapped = mapLeadRow(record, batch);
    if ("reason" in mapped) skipped.push({ row: index + 2, reason: mapped.reason });
    else rows.push(mapped);
  });
  return { rows, skipped };
}

export type ParsedPosition = { funder: string; payment: number | null; cadence: "weekly" | "daily" | "monthly" | null };

/** "Funder A: $8750.0 weekly | Funder B: $6557.82 weekly" into rows for the debt schedule. */
export function parsePositions(value: string | null | undefined): ParsedPosition[] {
  if (!value) return [];
  return value
    .split("|")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const match = part.match(/^(.*?):\s*\$?([\d,]+(?:\.\d+)?)\s*(weekly|daily|monthly)?/i);
      if (!match) return { funder: part.slice(0, 200), payment: null, cadence: null };
      const cadence = (match[3] ?? "").toLowerCase();
      return {
        funder: match[1].trim().slice(0, 200),
        payment: money(match[2]),
        cadence: cadence === "weekly" || cadence === "daily" || cadence === "monthly" ? cadence : null,
      };
    });
}
