import { createAdminClient } from "@/lib/supabase/admin";
import { isDemoMode } from "@/lib/supabase/env";
import { logError } from "@/lib/logging";
import { saveQualificationDraft } from "@/lib/data/qualification";
import { parsePositions, type LeadImportRow } from "@/lib/leads/import";
import {
  applyDisposition,
  buildQueue,
  callablePhones,
  normalizePhoneDigits,
  phoneViews,
  type Disposition,
  type LeadEmail,
  type LeadPhone,
  type LeadPhoneView,
  type LeadStatus,
} from "@/lib/leads/model";

/**
 * Lead desk reads and writes. Every function works in demo mode against an
 * in-memory desk so previews render without a database.
 */

export type LeadRecord = {
  id: string;
  source: "list" | "website" | "manual";
  sourceBatch: string | null;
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
  status: LeadStatus;
  assignedTo: string | null;
  assignedToName: string | null;
  attempts: number;
  lastOutcome: Disposition | null;
  lastContactAt: string | null;
  nextContactAt: string | null;
  merchantId: string | null;
  qualificationResumeCode: string | null;
  bookingRequestId: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
};

/** A lead with its numbers already checked against every block list. */
export type LeadSummary = LeadRecord & { phoneViews: LeadPhoneView[]; callableCount: number };

export type LeadEventRecord = {
  id: string;
  kind: "call" | "note" | "status" | "assign" | "import" | "file";
  outcome: Disposition | null;
  phone: string | null;
  durationSeconds: number | null;
  note: string | null;
  occurredAt: string;
  actorName: string | null;
};

export type RepOption = { id: string; name: string };

export type Actor = { userId: string; fullName: string };

type RawLead = {
  id: string;
  source: string;
  source_batch: string | null;
  source_rank: number | null;
  tier: string | null;
  score: number | string | null;
  legal_name: string;
  dba_name: string | null;
  owner_name: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  industry: string | null;
  website: string | null;
  phones: unknown;
  emails: unknown;
  avg_monthly_revenue: number | string | null;
  active_positions: number | null;
  weekly_debt_service: number | string | null;
  est_balance_total: number | string | null;
  total_funded: number | string | null;
  positions: string | null;
  distress_signals: string | null;
  fit: string | null;
  fit_notes: string | null;
  bouncing_payments: boolean | null;
  tcpa_litigator: boolean;
  review_note: string | null;
  status: string;
  assigned_to: string | null;
  attempts: number;
  last_outcome: string | null;
  last_contact_at: string | null;
  next_contact_at: string | null;
  merchant_id: string | null;
  qualification_resume_code: string | null;
  booking_request_id: string | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

type RawEvent = {
  id: string;
  lead_id: string;
  actor_profile_id: string | null;
  kind: string;
  outcome: string | null;
  phone: string | null;
  duration_seconds: number | null;
  note: string | null;
  occurred_at: string;
};

const LEAD_COLUMNS =
  "id, source, source_batch, source_rank, tier, score, legal_name, dba_name, owner_name, city, state, zip, industry, website, phones, emails, avg_monthly_revenue, active_positions, weekly_debt_service, est_balance_total, total_funded, positions, distress_signals, fit, fit_notes, bouncing_payments, tcpa_litigator, review_note, status, assigned_to, attempts, last_outcome, last_contact_at, next_contact_at, merchant_id, qualification_resume_code, booking_request_id, notes, created_by, created_at, updated_at";

function num(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const parsed = typeof value === "number" ? value : Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function phonesFrom(value: unknown): LeadPhone[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((entry) => {
      const item = (entry ?? {}) as Record<string, unknown>;
      const number = typeof item.number === "string" ? item.number : "";
      if (!number) return null;
      return {
        number,
        label: (typeof item.label === "string" ? item.label : "owner") as LeadPhone["label"],
        source: (typeof item.source === "string" ? item.source : "manual") as LeadPhone["source"],
        flags: Array.isArray(item.flags) ? item.flags.map(String) : [],
        bad: item.bad === true,
      } satisfies LeadPhone;
    })
    .filter((phone): phone is LeadPhone => phone !== null);
}

function emailsFrom(value: unknown): LeadEmail[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((entry) => {
      const item = (entry ?? {}) as Record<string, unknown>;
      const address = typeof item.address === "string" ? item.address : "";
      if (!address) return null;
      return {
        address,
        label: (typeof item.label === "string" ? item.label : "owner") as LeadEmail["label"],
        source: (typeof item.source === "string" ? item.source : "manual") as LeadEmail["source"],
      } satisfies LeadEmail;
    })
    .filter((email): email is LeadEmail => email !== null);
}

function mapLead(row: RawLead, names: Map<string, string>): LeadRecord {
  return {
    id: row.id,
    source: (row.source as LeadRecord["source"]) ?? "manual",
    sourceBatch: row.source_batch,
    sourceRank: row.source_rank,
    tier: row.tier,
    score: num(row.score),
    legalName: row.legal_name,
    dbaName: row.dba_name,
    ownerName: row.owner_name,
    city: row.city,
    state: row.state,
    zip: row.zip,
    industry: row.industry,
    website: row.website,
    phones: phonesFrom(row.phones),
    emails: emailsFrom(row.emails),
    avgMonthlyRevenue: num(row.avg_monthly_revenue),
    activePositions: row.active_positions,
    weeklyDebtService: num(row.weekly_debt_service),
    estBalanceTotal: num(row.est_balance_total),
    totalFunded: num(row.total_funded),
    positions: row.positions,
    distressSignals: row.distress_signals,
    fit: row.fit,
    fitNotes: row.fit_notes,
    bouncingPayments: row.bouncing_payments,
    tcpaLitigator: Boolean(row.tcpa_litigator),
    reviewNote: row.review_note,
    status: row.status as LeadStatus,
    assignedTo: row.assigned_to,
    assignedToName: row.assigned_to ? (names.get(row.assigned_to) ?? null) : null,
    attempts: row.attempts ?? 0,
    lastOutcome: (row.last_outcome as Disposition | null) ?? null,
    lastContactAt: row.last_contact_at,
    nextContactAt: row.next_contact_at,
    merchantId: row.merchant_id,
    qualificationResumeCode: row.qualification_resume_code,
    bookingRequestId: row.booking_request_id,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function summarize(lead: LeadRecord, blockedDigits: ReadonlySet<string>): LeadSummary {
  const views = phoneViews(lead.phones, { tcpaLitigator: lead.tcpaLitigator, blockedDigits });
  return { ...lead, phoneViews: views, callableCount: callablePhones(views).length };
}

function mapEvent(row: RawEvent, names: Map<string, string>): LeadEventRecord {
  return {
    id: row.id,
    kind: row.kind as LeadEventRecord["kind"],
    outcome: (row.outcome as Disposition | null) ?? null,
    phone: row.phone,
    durationSeconds: row.duration_seconds,
    note: row.note,
    occurredAt: row.occurred_at,
    actorName: row.actor_profile_id ? (names.get(row.actor_profile_id) ?? null) : null,
  };
}

async function profileNames(ids: string[]): Promise<Map<string, string>> {
  const unique = Array.from(new Set(ids.filter(Boolean)));
  if (unique.length === 0) return new Map();
  if (isDemoMode()) return new Map(getDemoDesk().reps.map((rep) => [rep.id, rep.name]));
  const admin = createAdminClient();
  const { data } = await admin.from("profiles").select("id, full_name").in("id", unique);
  return new Map((data ?? []).map((row) => [String(row.id), String(row.full_name ?? "")]));
}

/** Phone numbers on FinNova's own do-not-contact list, as bare digits. */
async function blockedPhoneDigits(): Promise<Set<string>> {
  if (isDemoMode()) return new Set(getDemoDesk().blockedDigits);
  const admin = createAdminClient();
  const { data } = await admin.from("do_not_contact").select("phone").not("phone", "is", null);
  return new Set((data ?? []).map((row) => normalizePhoneDigits(String(row.phone ?? ""))).filter((digits) => digits.length === 10));
}

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

export async function listReps(): Promise<RepOption[]> {
  if (isDemoMode()) return getDemoDesk().reps;
  const admin = createAdminClient();
  const { data } = await admin.from("profiles").select("id, full_name, role").in("role", ["admin", "staff", "team_lead"]).order("full_name");
  return (data ?? []).map((row) => ({ id: String(row.id), name: String(row.full_name ?? "Team member") }));
}

export async function loadLeads(): Promise<LeadSummary[]> {
  if (isDemoMode()) {
    const desk = getDemoDesk();
    const names = new Map(desk.reps.map((rep) => [rep.id, rep.name]));
    const blocked = new Set(desk.blockedDigits);
    return desk.leads.map((row) => summarize(mapLead(row, names), blocked));
  }
  const admin = createAdminClient();
  const [{ data, error }, blocked] = await Promise.all([
    admin.from("leads").select(LEAD_COLUMNS).order("source_rank", { ascending: true, nullsFirst: false }).order("created_at", { ascending: false }).limit(2000),
    blockedPhoneDigits(),
  ]);
  if (error) {
    logError("leads_load_failed", { message: error.message });
    return [];
  }
  const rows = (data ?? []) as unknown as RawLead[];
  const names = await profileNames(rows.map((row) => row.assigned_to ?? ""));
  return rows.map((row) => summarize(mapLead(row, names), blocked));
}

export async function loadLead(id: string): Promise<{ lead: LeadSummary; events: LeadEventRecord[] } | null> {
  if (isDemoMode()) {
    const desk = getDemoDesk();
    const row = desk.leads.find((lead) => lead.id === id);
    if (!row) return null;
    const names = new Map(desk.reps.map((rep) => [rep.id, rep.name]));
    const events = desk.events.filter((event) => event.lead_id === id).sort((a, b) => b.occurred_at.localeCompare(a.occurred_at));
    return { lead: summarize(mapLead(row, names), new Set(desk.blockedDigits)), events: events.map((event) => mapEvent(event, names)) };
  }
  const admin = createAdminClient();
  const [{ data: row }, { data: eventRows }, blocked] = await Promise.all([
    admin.from("leads").select(LEAD_COLUMNS).eq("id", id).maybeSingle(),
    admin.from("lead_events").select("id, lead_id, actor_profile_id, kind, outcome, phone, duration_seconds, note, occurred_at").eq("lead_id", id).order("occurred_at", { ascending: false }).limit(200),
    blockedPhoneDigits(),
  ]);
  if (!row) return null;
  const lead = row as unknown as RawLead;
  const events = (eventRows ?? []) as unknown as RawEvent[];
  const names = await profileNames([lead.assigned_to ?? "", ...events.map((event) => event.actor_profile_id ?? "")]);
  return { lead: summarize(mapLead(lead, names), blocked), events: events.map((event) => mapEvent(event, names)) };
}

/** The leads a rep can dial right now, in order. */
export async function loadDialQueue(options: { repId: string | null; honorWindow: boolean }): Promise<LeadSummary[]> {
  const leads = await loadLeads();
  return buildQueue(leads, { repId: options.repId, honorWindow: options.honorWindow });
}

// ---------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------

type WriteResult = { ok: true; message: string } | { ok: false; error: string };

async function insertEvent(event: Omit<RawEvent, "id" | "occurred_at"> & { occurred_at?: string }): Promise<void> {
  if (isDemoMode()) {
    getDemoDesk().events.push({ ...event, id: crypto.randomUUID(), occurred_at: event.occurred_at ?? new Date().toISOString() });
    return;
  }
  const admin = createAdminClient();
  const { error } = await admin.from("lead_events").insert(event);
  if (error) logError("lead_event_insert_failed", { message: error.message });
}

async function fetchRawLead(id: string): Promise<RawLead | null> {
  if (isDemoMode()) return getDemoDesk().leads.find((lead) => lead.id === id) ?? null;
  const admin = createAdminClient();
  const { data } = await admin.from("leads").select(LEAD_COLUMNS).eq("id", id).maybeSingle();
  return (data as unknown as RawLead | null) ?? null;
}

async function updateRawLead(id: string, patch: Partial<RawLead>): Promise<string | null> {
  const now = new Date().toISOString();
  if (isDemoMode()) {
    const desk = getDemoDesk();
    const index = desk.leads.findIndex((lead) => lead.id === id);
    if (index < 0) return "That lead is gone.";
    desk.leads[index] = { ...desk.leads[index], ...patch, updated_at: now };
    return null;
  }
  const admin = createAdminClient();
  const { error } = await admin.from("leads").update({ ...patch, updated_at: now }).eq("id", id);
  if (error) {
    logError("lead_update_failed", { message: error.message });
    return "The lead could not be saved.";
  }
  return null;
}

export async function logLeadCall(input: {
  leadId: string;
  actor: Actor;
  disposition: Disposition;
  phone: string | null;
  note: string | null;
  durationSeconds: number | null;
  callId: string | null;
  followUpAt: Date | null;
}): Promise<WriteResult & { status?: LeadStatus }> {
  const raw = await fetchRawLead(input.leadId);
  if (!raw) return { ok: false, error: "That lead is gone." };
  const blocked = await blockedPhoneDigits();
  const lead = mapLead(raw, new Map());

  let phones = lead.phones;
  const calledDigits = normalizePhoneDigits(input.phone);
  if (input.disposition === "bad_number") {
    phones = phones.map((phone) => (normalizePhoneDigits(phone.number) === calledDigits ? { ...phone, bad: true } : phone));
  }
  const callable = callablePhones(phoneViews(phones, { tcpaLitigator: lead.tcpaLitigator, blockedDigits: blocked })).length;
  const effect = applyDisposition(
    { status: lead.status, attempts: lead.attempts, callableCount: callable },
    input.disposition,
    { followUpAt: input.followUpAt },
  );
  const now = new Date().toISOString();

  const saveError = await updateRawLead(lead.id, {
    phones: phones as unknown,
    status: effect.status,
    attempts: effect.attempts,
    last_outcome: input.disposition,
    last_contact_at: now,
    next_contact_at: effect.nextContactAt ? effect.nextContactAt.toISOString() : null,
  });
  if (saveError) return { ok: false, error: saveError };

  await insertEvent({
    lead_id: lead.id,
    actor_profile_id: input.actor.userId,
    kind: "call",
    outcome: input.disposition,
    phone: input.phone,
    duration_seconds: input.durationSeconds,
    note: input.note,
  });

  if (effect.addToDoNotContact && !isDemoMode()) {
    const admin = createAdminClient();
    const rows: Array<{ phone: string | null; email: string | null; reason: string }> = [
      ...lead.phones.map((phone) => ({ phone: phone.number, email: null, reason: "lead_requested" })),
      ...lead.emails.map((email) => ({ phone: null, email: email.address, reason: "lead_requested" })),
    ];
    for (const row of rows) {
      const { error } = await admin.from("do_not_contact").insert(row);
      if (error && !/duplicate|unique/i.test(error.message)) logError("lead_dnc_insert_failed", { message: error.message });
    }
  }
  return { ok: true, message: effect.summary, status: effect.status };
}

export async function addLeadNote(input: { leadId: string; actor: Actor; note: string }): Promise<WriteResult> {
  const raw = await fetchRawLead(input.leadId);
  if (!raw) return { ok: false, error: "That lead is gone." };
  await insertEvent({ lead_id: input.leadId, actor_profile_id: input.actor.userId, kind: "note", outcome: null, phone: null, duration_seconds: null, note: input.note });
  const touch = await updateRawLead(input.leadId, {});
  return touch ? { ok: false, error: touch } : { ok: true, message: "Note saved." };
}

export async function setLeadStatus(input: { leadId: string; actor: Actor; status: LeadStatus; note: string | null }): Promise<WriteResult> {
  const raw = await fetchRawLead(input.leadId);
  if (!raw) return { ok: false, error: "That lead is gone." };
  const patch: Partial<RawLead> = { status: input.status };
  if (["not_interested", "no_contact", "bad_number", "do_not_call", "in_file"].includes(input.status)) patch.next_contact_at = null;
  const saveError = await updateRawLead(input.leadId, patch);
  if (saveError) return { ok: false, error: saveError };
  await insertEvent({ lead_id: input.leadId, actor_profile_id: input.actor.userId, kind: "status", outcome: null, phone: null, duration_seconds: null, note: input.note ?? `Status set to ${input.status.replace(/_/g, " ")}.` });
  return { ok: true, message: "Status updated." };
}

export async function assignLead(input: { leadId: string; actor: Actor; repId: string | null }): Promise<WriteResult> {
  const raw = await fetchRawLead(input.leadId);
  if (!raw) return { ok: false, error: "That lead is gone." };
  const names = await profileNames(input.repId ? [input.repId] : []);
  const saveError = await updateRawLead(input.leadId, { assigned_to: input.repId });
  if (saveError) return { ok: false, error: saveError };
  const who = input.repId ? (names.get(input.repId) ?? "a rep") : "nobody";
  await insertEvent({ lead_id: input.leadId, actor_profile_id: input.actor.userId, kind: "assign", outcome: null, phone: null, duration_seconds: null, note: `Assigned to ${who}.` });
  return { ok: true, message: input.repId ? `Assigned to ${who}.` : "Back in the pool." };
}

export async function createLead(input: {
  actor: Actor;
  legalName: string;
  ownerName: string | null;
  phone: string | null;
  email: string | null;
  state: string | null;
  city: string | null;
  notes: string | null;
}): Promise<WriteResult & { leadId?: string }> {
  const phones: LeadPhone[] = [];
  const digits = normalizePhoneDigits(input.phone);
  if (digits.length === 10) phones.push({ number: `+1${digits}`, label: "owner", source: "manual", flags: [], bad: false });
  const emails: LeadEmail[] = input.email ? [{ address: input.email.toLowerCase(), label: "owner", source: "manual" }] : [];
  const now = new Date().toISOString();
  const row = {
    source: "manual",
    legal_name: input.legalName,
    owner_name: input.ownerName,
    city: input.city,
    state: input.state,
    phones,
    emails,
    status: "new",
    notes: input.notes,
    created_by: input.actor.userId,
    assigned_to: input.actor.userId,
  };
  let id: string;
  if (isDemoMode()) {
    id = crypto.randomUUID();
    getDemoDesk().leads.unshift({ ...emptyRaw(id, now), ...row, phones: phones as unknown, emails: emails as unknown });
  } else {
    const admin = createAdminClient();
    const { data, error } = await admin.from("leads").insert(row).select("id").single();
    if (error || !data) {
      logError("lead_create_failed", { message: error?.message ?? "no row" });
      return { ok: false, error: "The lead could not be saved." };
    }
    id = String(data.id);
  }
  await insertEvent({ lead_id: id, actor_profile_id: input.actor.userId, kind: "note", outcome: null, phone: null, duration_seconds: null, note: "Added by hand." });
  return { ok: true, message: "Lead added.", leadId: id };
}

/** Opens a merchant file for the lead: a prefilled intake draft the rep finishes with the owner. */
export async function startLeadFile(input: { leadId: string; actor: Actor }): Promise<WriteResult & { resumeCode?: string }> {
  if (isDemoMode()) return { ok: false, error: "Starting a file needs the live database." };
  const raw = await fetchRawLead(input.leadId);
  if (!raw) return { ok: false, error: "That lead is gone." };
  const lead = mapLead(raw, new Map());
  if (lead.qualificationResumeCode) return { ok: true, message: "File already started.", resumeCode: lead.qualificationResumeCode };

  const blocked = await blockedPhoneDigits();
  const firstPhone = callablePhones(phoneViews(lead.phones, { tcpaLitigator: lead.tcpaLitigator, blockedDigits: blocked }))[0]?.number ?? "";
  const firstEmail = lead.emails[0]?.address ?? "";
  const [ownerFirst, ...ownerRest] = (lead.ownerName ?? "").trim().split(/\s+/);
  const values = {
    legalBusinessName: lead.legalName,
    dbaName: lead.dbaName ?? "",
    businessPhone: normalizePhoneDigits(firstPhone),
    businessEmail: firstEmail,
    industry: lead.industry ?? "",
    monthlyRevenue: lead.avgMonthlyRevenue !== null ? String(Math.round(lead.avgMonthlyRevenue)) : "",
    businessAddress: { line1: "", line2: "", city: lead.city ?? "", state: lead.state ?? "", zip: lead.zip ?? "" },
    ownerFirstName: ownerFirst ?? "",
    ownerLastName: ownerRest.join(" "),
    ownerEmail: firstEmail,
    ownerPhone: normalizePhoneDigits(firstPhone),
    debts: parsePositions(lead.positions).map((position) => ({
      debtType: "mca",
      funderName: position.funder,
      currentBalance: "",
      weeklyPayment: position.payment !== null ? String(position.cadence === "daily" ? Math.round(position.payment * 5) : position.payment) : "",
      relatedEntityName: "",
    })),
  };
  try {
    const { resumeCode } = await saveQualificationDraft({ values, emailNormalized: firstEmail || null, referralCode: null, isoId: null });
    const saveError = await updateRawLead(lead.id, { qualification_resume_code: resumeCode, status: lead.status === "in_file" ? "in_file" : "file_started" });
    if (saveError) return { ok: false, error: saveError };
    await insertEvent({ lead_id: lead.id, actor_profile_id: input.actor.userId, kind: "file", outcome: null, phone: null, duration_seconds: null, note: "Intake file started from this lead." });
    return { ok: true, message: "File started.", resumeCode };
  } catch (error) {
    logError("lead_start_file_failed", { message: error instanceof Error ? error.message : "unknown" });
    return { ok: false, error: "The file could not be started." };
  }
}

/** Upsert a parsed sheet. Re-importing the same drop updates rows in place and keeps their call history. */
export async function importLeads(rows: LeadImportRow[], actor: Actor): Promise<{ ok: true; inserted: number; updated: number } | { ok: false; error: string }> {
  if (rows.length === 0) return { ok: true, inserted: 0, updated: 0 };
  if (isDemoMode()) return { ok: false, error: "Importing needs the live database." };
  const admin = createAdminClient();
  const keys = rows.map((row) => row.sourceKey);
  const { data: existing } = await admin.from("leads").select("id, source_key, phones").in("source_key", keys);
  const existingByKey = new Map((existing ?? []).map((row) => [String(row.source_key), row]));

  let inserted = 0;
  let updated = 0;
  for (const row of rows) {
    const current = existingByKey.get(row.sourceKey);
    const base = {
      source: "list",
      source_key: row.sourceKey,
      source_batch: row.sourceBatch,
      source_rank: row.sourceRank,
      tier: row.tier,
      score: row.score,
      legal_name: row.legalName,
      dba_name: row.dbaName,
      owner_name: row.ownerName,
      city: row.city,
      state: row.state,
      zip: row.zip,
      industry: row.industry,
      website: row.website,
      emails: row.emails,
      avg_monthly_revenue: row.avgMonthlyRevenue,
      active_positions: row.activePositions,
      weekly_debt_service: row.weeklyDebtService,
      est_balance_total: row.estBalanceTotal,
      total_funded: row.totalFunded,
      positions: row.positions,
      distress_signals: row.distressSignals,
      fit: row.fit,
      fit_notes: row.fitNotes,
      bouncing_payments: row.bouncingPayments,
      tcpa_litigator: row.tcpaLitigator,
      review_note: row.reviewNote,
    };
    if (current) {
      // Keep the "bad" marks reps already made on numbers that are still on the sheet.
      const known = phonesFrom(current.phones);
      const phones = row.phones.map((phone) => ({ ...phone, bad: known.find((entry) => normalizePhoneDigits(entry.number) === normalizePhoneDigits(phone.number))?.bad ?? false }));
      const { error } = await admin.from("leads").update({ ...base, phones, updated_at: new Date().toISOString() }).eq("id", current.id);
      if (error) {
        logError("lead_import_update_failed", { message: error.message });
        return { ok: false, error: `Row for ${row.legalName} could not be updated.` };
      }
      updated += 1;
    } else {
      const { data, error } = await admin.from("leads").insert({ ...base, phones: row.phones, status: "new", created_by: actor.userId }).select("id").single();
      if (error || !data) {
        logError("lead_import_insert_failed", { message: error?.message ?? "no row" });
        return { ok: false, error: `Row for ${row.legalName} could not be saved.` };
      }
      await insertEvent({ lead_id: String(data.id), actor_profile_id: actor.userId, kind: "import", outcome: null, phone: null, duration_seconds: null, note: `Imported from ${row.sourceBatch}.` });
      inserted += 1;
    }
  }
  return { ok: true, inserted, updated };
}

/** Called by the public booking route so a review-call request shows up on the desk. */
export async function createLeadFromBooking(input: {
  bookingRequestId: string;
  fullName: string;
  email: string;
  phone: string | null;
  businessName: string | null;
  preferredTimes: string;
  notes: string | null;
}): Promise<void> {
  if (isDemoMode()) return;
  const admin = createAdminClient();
  const digits = normalizePhoneDigits(input.phone);
  const phones: LeadPhone[] = digits.length === 10 ? [{ number: `+1${digits}`, label: "owner", source: "website", flags: [], bad: false }] : [];
  const { error } = await admin.from("leads").upsert(
    {
      source: "website",
      source_key: `booking:${input.bookingRequestId}`,
      legal_name: input.businessName || input.fullName,
      owner_name: input.fullName,
      phones,
      emails: [{ address: input.email.toLowerCase(), label: "owner", source: "website" }],
      status: "new",
      notes: [`Preferred times: ${input.preferredTimes}`, input.notes].filter(Boolean).join("\n"),
      booking_request_id: input.bookingRequestId,
    },
    { onConflict: "source_key" },
  );
  if (error) logError("lead_from_booking_failed", { message: error.message });
}

// ---------------------------------------------------------------------------
// Demo desk
// ---------------------------------------------------------------------------

const DEMO_ADMIN = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const DEMO_STAFF = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

type DemoDesk = { leads: RawLead[]; events: RawEvent[]; reps: RepOption[]; blockedDigits: string[] };

let demoDesk: DemoDesk | null = null;

const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();

function emptyRaw(id: string, now: string): RawLead {
  return {
    id, source: "manual", source_batch: null, source_rank: null, tier: null, score: null, legal_name: "", dba_name: null, owner_name: null,
    city: null, state: null, zip: null, industry: null, website: null, phones: [], emails: [], avg_monthly_revenue: null, active_positions: null,
    weekly_debt_service: null, est_balance_total: null, total_funded: null, positions: null, distress_signals: null, fit: null, fit_notes: null,
    bouncing_payments: null, tcpa_litigator: false, review_note: null, status: "new", assigned_to: null, attempts: 0, last_outcome: null,
    last_contact_at: null, next_contact_at: null, merchant_id: null, qualification_resume_code: null, booking_request_id: null, notes: null,
    created_by: null, created_at: now, updated_at: now,
  };
}

function getDemoDesk(): DemoDesk {
  if (demoDesk) return demoDesk;
  const now = new Date().toISOString();
  const lead = (id: string, patch: Partial<RawLead>): RawLead => ({ ...emptyRaw(id, now), ...patch });
  demoDesk = {
    reps: [
      { id: DEMO_ADMIN, name: "FinNova Admin" },
      { id: DEMO_STAFF, name: "Kiana" },
    ],
    blockedDigits: ["3055550199"],
    leads: [
      lead("a1000000-0000-4000-8000-000000000001", {
        source: "list", source_batch: "Sample drop", source_rank: 1, tier: "A", score: 97, legal_name: "Harbor Lane Flooring Inc", owner_name: "Dana Whitfield",
        city: "Charlotte", state: "NC", zip: "28277", industry: "Flooring contractor", website: "https://example.com",
        phones: [
          { number: "+17045550101", label: "owner", source: "skip_trace", flags: ["mobile"], bad: false },
          { number: "+17045550102", label: "business", source: "web", flags: [], bad: false },
        ],
        emails: [{ address: "owner@example.com", label: "owner", source: "skip_trace" }],
        avg_monthly_revenue: 513338, active_positions: 8, weekly_debt_service: 48852, est_balance_total: 1511375, total_funded: 537600,
        positions: "Union Funding Source: $8750.0 weekly | Sq Advance LLC: $6557.82 weekly | Fox Funding: $9100 weekly",
        distress_signals: "5 new MCA fundings in about 60 days; weekly debt service above 40 percent of revenue.",
        fit: "strong", fit_notes: "strong", bouncing_payments: false, status: "new", assigned_to: DEMO_STAFF,
      }),
      lead("a1000000-0000-4000-8000-000000000002", {
        source: "list", source_batch: "Sample drop", source_rank: 2, tier: "A", score: 95, legal_name: "Van Ness Motel LLC", owner_name: "Priya Raman",
        city: "San Francisco", state: "CA", industry: "Lodging",
        phones: [{ number: "+14155550133", label: "owner", source: "skip_trace", flags: ["mobile"], bad: false }],
        emails: [],
        avg_monthly_revenue: 156983, active_positions: 5, weekly_debt_service: 41515, est_balance_total: 620000, total_funded: 410000,
        positions: "Funder One: $12000 weekly | Funder Two: $9500 weekly", fit: "strong", bouncing_payments: true,
        status: "callback", attempts: 2, last_outcome: "callback_requested", last_contact_at: hoursAgo(26), next_contact_at: hoursAgo(1), assigned_to: DEMO_STAFF,
      }),
      lead("a1000000-0000-4000-8000-000000000003", {
        source: "list", source_batch: "Sample drop", source_rank: 3, tier: "B", score: 88, legal_name: "Bluebonnet Diesel Repair LLC", owner_name: "Luis Ortega",
        city: "Austin", state: "TX", industry: "Truck repair",
        phones: [
          { number: "+15125550144", label: "owner", source: "skip_trace", flags: ["mobile", "dnc"], bad: false },
          { number: "+13055550199", label: "business", source: "web", flags: [], bad: false },
        ],
        emails: [{ address: "shop@example.com", label: "business", source: "web" }],
        avg_monthly_revenue: 98000, active_positions: 4, weekly_debt_service: 18400, est_balance_total: 260000,
        fit: "maybe", bouncing_payments: false, status: "working", attempts: 3, last_outcome: "left_voicemail", last_contact_at: hoursAgo(50), next_contact_at: hoursAgo(2),
      }),
      lead("a1000000-0000-4000-8000-000000000004", {
        source: "website", legal_name: "Pat's Deli", owner_name: "Pat Owner",
        phones: [{ number: "+13055550100", label: "owner", source: "website", flags: [], bad: false }],
        emails: [{ address: "pat@example.com", label: "owner", source: "website" }],
        status: "interested", attempts: 1, last_outcome: "interested", last_contact_at: hoursAgo(5), next_contact_at: hoursAgo(-20),
        notes: "Preferred times: Tue 2pm", assigned_to: DEMO_ADMIN,
      }),
      lead("a1000000-0000-4000-8000-000000000005", {
        source: "list", source_batch: "Sample drop", source_rank: 9, tier: "D", score: 61, legal_name: "Riverside Logistics Corp", owner_name: "Sam Chen",
        city: "Tampa", state: "FL", phones: [{ number: "+18135550177", label: "owner", source: "skip_trace", flags: ["landline"], bad: false }], emails: [],
        status: "not_interested", attempts: 2, last_outcome: "not_interested", last_contact_at: hoursAgo(80), assigned_to: DEMO_STAFF,
      }),
    ],
    events: [
      { id: "e1", lead_id: "a1000000-0000-4000-8000-000000000002", actor_profile_id: DEMO_STAFF, kind: "call", outcome: "no_answer", phone: "+14155550133", duration_seconds: 0, note: null, occurred_at: hoursAgo(50) },
      { id: "e2", lead_id: "a1000000-0000-4000-8000-000000000002", actor_profile_id: DEMO_STAFF, kind: "call", outcome: "callback_requested", phone: "+14155550133", duration_seconds: 140, note: "Owner asked for a call back after 10am her time.", occurred_at: hoursAgo(26) },
      { id: "e3", lead_id: "a1000000-0000-4000-8000-000000000004", actor_profile_id: DEMO_ADMIN, kind: "call", outcome: "interested", phone: "+13055550100", duration_seconds: 420, note: "Wants the program explained to a partner first.", occurred_at: hoursAgo(5) },
    ],
  };
  return demoDesk;
}
