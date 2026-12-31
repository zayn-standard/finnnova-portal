import { createAdminClient } from "@/lib/supabase/admin";
import { isDemoMode } from "@/lib/supabase/env";
import { logError } from "@/lib/logging";
import { dealStageFromRow } from "@/lib/data/iso-deals";
import { dealChecklist, type ChecklistItem } from "@/lib/iso/deal-checklist";
import {
  CALL_LIST_ORDER,
  callReason,
  isDueToday,
  scheduleAfter,
  segmentFor,
  type ContactKind,
  type ContactOutcome,
  type PartnerSegment,
} from "@/lib/partners/cadence";

/**
 * The team desk: every partner with where they stand, one partner in full,
 * today's call list per manager, and the scoreboard.
 *
 * Hosted mode reads and writes with the admin client; the pages and the API
 * route check the caller's role first. Demo mode keeps a small in-memory
 * desk that resets when the server restarts.
 */

export type ManagerOption = { id: string; displayName: string; profileId: string | null; active: boolean; bookingUrl: string | null };

export type PartnerDeskPartner = {
  id: string;
  legalName: string;
  displayName: string | null;
  email: string;
  phone: string | null;
  status: string;
  referralCode: string;
  tierCode: string;
  commissionRate: number;
  agreementOnFile: boolean;
  w9OnFile: boolean;
  achOnFile: boolean;
  signupSource: string | null;
  createdAt: string | null;
  firstDealAt: string | null;
  lastDealAt: string | null;
  dealsSent: number;
  enrolled: number;
  managerId: string | null;
  managerName: string | null;
  lastContactAt: string | null;
  lastKind: ContactKind | null;
  lastOutcome: ContactOutcome | null;
  nextContactAt: string | null;
  noAnswerStreak: number;
  unresponsiveAt: string | null;
  segment: PartnerSegment;
};

export type PartnerContactEntry = {
  id: string;
  kind: ContactKind;
  outcome: ContactOutcome | null;
  note: string | null;
  occurredAt: string;
  nextContactAt: string | null;
  actorName: string | null;
};

export type PartnerDeskDeal = {
  id: string;
  businessName: string;
  stage: string;
  createdAt: string | null;
  updatedAt: string | null;
  isoEstimatedDebt: number | null;
  checklist: ChecklistItem[];
};

export type PartnerDetail = PartnerDeskPartner & {
  profileId: string | null;
  dbaName: string | null;
  companyState: string | null;
  website: string | null;
  signupSourceDetail: string | null;
  deals: PartnerDeskDeal[];
  contacts: PartnerContactEntry[];
};

export type CallListItem = PartnerDeskPartner & { reason: string };

export type ScoreboardRow = {
  managerId: string;
  managerName: string;
  /** YYYY-MM */
  month: string;
  partnersAssigned: number;
  callsLogged: number;
  conversations: number;
  dealsSent: number;
  enrolled: number;
};

export type DeskActor = { userId: string | null; fullName: string | null };

export const SIGNUP_SOURCE_LABELS: Record<string, string> = {
  ad: "Saw an ad",
  partner_referral: "Referred by a partner",
  finnova_staff: "Spoke with FinNova",
  other: "Other",
};

const ENROLLED_STATUSES = new Set(["active", "completed"]);

function monthKey(value: string | null | undefined): string | null {
  if (!value) return null;
  return value.slice(0, 7);
}

/** The last six months, newest first, as YYYY-MM. */
export function recentMonths(now: Date = new Date(), count = 6): string[] {
  const months: string[] = [];
  const cursor = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  for (let index = 0; index < count; index += 1) {
    months.push(`${cursor.getUTCFullYear()}-${String(cursor.getUTCMonth() + 1).padStart(2, "0")}`);
    cursor.setUTCMonth(cursor.getUTCMonth() - 1);
  }
  return months;
}

const MONTH_LABEL = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

export function monthLabel(month: string): string {
  const [year, mm] = month.split("-").map(Number);
  if (!year || !mm) return month;
  return MONTH_LABEL.format(new Date(Date.UTC(year, mm - 1, 1)));
}

// ---------------------------------------------------------------------------
// Pure helpers shared by demo and hosted paths
// ---------------------------------------------------------------------------

type RawIso = {
  id: string;
  legal_name: string;
  display_name: string | null;
  email: string;
  phone: string | null;
  status: string | null;
  referral_code: string;
  tier_code: string;
  commission_rate: number | string | null;
  agreement_on_file: boolean | null;
  w9_on_file: boolean | null;
  ach_on_file: boolean | null;
  signup_source: string | null;
  signup_source_detail?: string | null;
  created_at: string | null;
  first_deal_at: string | null;
  manager_id: string | null;
  last_contact_at: string | null;
  next_contact_at: string | null;
  no_answer_streak: number | null;
  unresponsive_at: string | null;
  profile_id?: string | null;
  dba_name?: string | null;
  company_state?: string | null;
  website?: string | null;
};

type RawMerchant = {
  id: string;
  iso_id: string | null;
  legal_business_name: string;
  status: string | null;
  enrollment_status: string | null;
  created_at: string | null;
  updated_at: string | null;
  enrolled_at: string | null;
  iso_estimated_debt: number | string | null;
};

type RawContact = {
  id: string;
  iso_id: string;
  manager_id: string | null;
  actor_profile_id: string | null;
  kind: string;
  outcome: string | null;
  note: string | null;
  occurred_at: string;
  next_contact_at: string | null;
};

function buildPartnerRow(
  iso: RawIso,
  merchants: RawMerchant[],
  managers: Map<string, ManagerOption>,
  lastContact: RawContact | undefined,
  now: Date,
): PartnerDeskPartner {
  const mine = merchants.filter((merchant) => merchant.iso_id === iso.id);
  const lastDealAt = mine.reduce<string | null>((latest, merchant) => {
    if (!merchant.created_at) return latest;
    return !latest || merchant.created_at > latest ? merchant.created_at : latest;
  }, null);
  const firstDealAt = iso.first_deal_at ?? mine.reduce<string | null>((earliest, merchant) => {
    if (!merchant.created_at) return earliest;
    return !earliest || merchant.created_at < earliest ? merchant.created_at : earliest;
  }, null);
  const segment = segmentFor({ createdAt: iso.created_at, firstDealAt, lastDealAt, unresponsiveAt: iso.unresponsive_at }, now);
  return {
    id: iso.id,
    legalName: iso.legal_name,
    displayName: iso.display_name ?? null,
    email: iso.email,
    phone: iso.phone ?? null,
    status: iso.status ?? "pending",
    referralCode: iso.referral_code,
    tierCode: iso.tier_code,
    commissionRate: Number(iso.commission_rate ?? 0),
    agreementOnFile: Boolean(iso.agreement_on_file),
    w9OnFile: Boolean(iso.w9_on_file),
    achOnFile: Boolean(iso.ach_on_file),
    signupSource: iso.signup_source ?? null,
    createdAt: iso.created_at,
    firstDealAt,
    lastDealAt,
    dealsSent: mine.length,
    enrolled: mine.filter((merchant) => ENROLLED_STATUSES.has(merchant.enrollment_status ?? "") || Boolean(merchant.enrolled_at)).length,
    managerId: iso.manager_id ?? null,
    managerName: iso.manager_id ? (managers.get(iso.manager_id)?.displayName ?? null) : null,
    lastContactAt: iso.last_contact_at ?? lastContact?.occurred_at ?? null,
    lastKind: (lastContact?.kind as ContactKind | undefined) ?? null,
    lastOutcome: (lastContact?.outcome as ContactOutcome | null | undefined) ?? null,
    nextContactAt: iso.next_contact_at ?? null,
    noAnswerStreak: Number(iso.no_answer_streak ?? 0),
    unresponsiveAt: iso.unresponsive_at ?? null,
    segment,
  };
}

function latestContactByIso(contacts: RawContact[]): Map<string, RawContact> {
  const map = new Map<string, RawContact>();
  for (const contact of contacts) {
    // Only calls, texts and emails count as contact. Notes, edits and reassignments do not.
    if (!["call", "text", "email"].includes(contact.kind)) continue;
    const current = map.get(contact.iso_id);
    if (!current || contact.occurred_at > current.occurred_at) map.set(contact.iso_id, contact);
  }
  return map;
}

export function buildCallList(partners: PartnerDeskPartner[], managerId: string | null, now: Date = new Date()): CallListItem[] {
  return partners
    .filter((partner) => (managerId ? partner.managerId === managerId : true))
    .filter((partner) => isDueToday({ status: partner.status, segment: partner.segment, nextContactAt: partner.nextContactAt, lastDealAt: partner.lastDealAt }, now))
    .map((partner) => ({ ...partner, reason: callReason(partner.segment, partner.nextContactAt, now) }))
    .sort((a, b) => {
      const order = CALL_LIST_ORDER[a.segment] - CALL_LIST_ORDER[b.segment];
      if (order !== 0) return order;
      return (a.nextContactAt ?? "").localeCompare(b.nextContactAt ?? "");
    });
}

export function buildScoreboard(
  managers: ManagerOption[],
  isos: Array<{ id: string; manager_id: string | null; created_at: string | null }>,
  merchants: Array<{ iso_id: string | null; created_at: string | null; enrolled_at: string | null; enrollment_status: string | null }>,
  contacts: Array<{ manager_id: string | null; kind: string; outcome: string | null; occurred_at: string }>,
  months: string[],
): ScoreboardRow[] {
  const managerOfIso = new Map(isos.map((iso) => [iso.id, iso.manager_id]));
  const rows: ScoreboardRow[] = [];
  for (const manager of managers) {
    for (const month of months) {
      const partnersAssigned = isos.filter((iso) => iso.manager_id === manager.id && monthKey(iso.created_at) === month).length;
      const monthContacts = contacts.filter(
        (contact) => contact.manager_id === manager.id && ["call", "text", "email"].includes(contact.kind) && monthKey(contact.occurred_at) === month,
      );
      const conversations = monthContacts.filter((contact) => contact.outcome === "answered" || contact.outcome === "booked").length;
      const theirs = merchants.filter((merchant) => merchant.iso_id && managerOfIso.get(merchant.iso_id) === manager.id);
      const dealsSent = theirs.filter((merchant) => monthKey(merchant.created_at) === month).length;
      const enrolled = theirs.filter(
        (merchant) => monthKey(merchant.enrolled_at) === month || (!merchant.enrolled_at && ENROLLED_STATUSES.has(merchant.enrollment_status ?? "") && monthKey(merchant.created_at) === month),
      ).length;
      rows.push({
        managerId: manager.id,
        managerName: manager.displayName,
        month,
        partnersAssigned,
        callsLogged: monthContacts.length,
        conversations,
        dealsSent,
        enrolled,
      });
    }
  }
  return rows;
}

// ---------------------------------------------------------------------------
// Demo desk
// ---------------------------------------------------------------------------

const DEMO_ISO_ID = "11111111-1111-4111-8111-111111111111";
const DEMO_MANAGER_ID = "99999999-9999-4999-8999-999999999999";
const DEMO_STAFF_USER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const DEMO_ISO_USER = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

type DemoDesk = { isos: RawIso[]; merchants: RawMerchant[]; contacts: RawContact[]; managers: ManagerOption[]; documents: Array<{ merchant_id: string; document_type: string }> };

let demoDesk: DemoDesk | null = null;

function getDemoDesk(): DemoDesk {
  if (demoDesk) return demoDesk;
  demoDesk = {
    managers: [
      { id: DEMO_MANAGER_ID, displayName: "Kiana Reyes", profileId: DEMO_STAFF_USER, active: true, bookingUrl: "https://calendly.com/example/kiana" },
      { id: "99999999-9999-4999-8999-999999999998", displayName: "Marcus Hale", profileId: null, active: true, bookingUrl: null },
    ],
    isos: [
      {
        id: DEMO_ISO_ID,
        legal_name: "Founding ISO",
        display_name: "Founding Desk",
        email: "iso-founding@example.com",
        phone: "3055550111",
        status: "active",
        referral_code: "FOUNDING1",
        tier_code: "founding",
        commission_rate: 0.2,
        agreement_on_file: true,
        w9_on_file: true,
        ach_on_file: true,
        signup_source: "finnova_staff",
        created_at: daysAgo(95),
        first_deal_at: daysAgo(60),
        manager_id: DEMO_MANAGER_ID,
        last_contact_at: daysAgo(9),
        next_contact_at: daysAgo(-12),
        no_answer_streak: 0,
        unresponsive_at: null,
        profile_id: DEMO_ISO_USER,
        dba_name: "Founding Desk",
        company_state: "FL",
        website: "https://example.com",
      },
      {
        id: "11111111-1111-4111-8111-222222222222",
        legal_name: "Coastal Capital Partners LLC",
        display_name: null,
        email: "deals@coastal.example.com",
        phone: "9545550142",
        status: "active",
        referral_code: "COASTAL7",
        tier_code: "founding",
        commission_rate: 0.2,
        agreement_on_file: true,
        w9_on_file: false,
        ach_on_file: false,
        signup_source: "ad",
        created_at: daysAgo(3),
        first_deal_at: null,
        manager_id: DEMO_MANAGER_ID,
        last_contact_at: null,
        next_contact_at: null,
        no_answer_streak: 0,
        unresponsive_at: null,
        profile_id: null,
        dba_name: null,
        company_state: "FL",
        website: null,
      },
      {
        id: "11111111-1111-4111-8111-333333333333",
        legal_name: "Tristate Funding Group Inc",
        display_name: "Tristate",
        email: "ops@tristate.example.com",
        phone: "2015550177",
        status: "active",
        referral_code: "TRISTATE",
        tier_code: "founding",
        commission_rate: 0.2,
        agreement_on_file: true,
        w9_on_file: true,
        ach_on_file: true,
        signup_source: "partner_referral",
        created_at: daysAgo(41),
        first_deal_at: null,
        manager_id: DEMO_MANAGER_ID,
        last_contact_at: daysAgo(2),
        next_contact_at: daysAgo(0),
        no_answer_streak: 2,
        unresponsive_at: null,
        profile_id: null,
        dba_name: null,
        company_state: "NY",
        website: null,
      },
      {
        id: "11111111-1111-4111-8111-444444444444",
        legal_name: "Bayline Advisors LLC",
        display_name: null,
        email: "team@bayline.example.com",
        phone: "8135550199",
        status: "active",
        referral_code: "BAYLINE",
        tier_code: "standard",
        commission_rate: 0.15,
        agreement_on_file: true,
        w9_on_file: true,
        ach_on_file: true,
        signup_source: "other",
        created_at: daysAgo(140),
        first_deal_at: daysAgo(120),
        manager_id: "99999999-9999-4999-8999-999999999998",
        last_contact_at: daysAgo(35),
        next_contact_at: daysAgo(5),
        no_answer_streak: 0,
        unresponsive_at: null,
        profile_id: null,
        dba_name: null,
        company_state: "FL",
        website: null,
      },
    ],
    merchants: [
      { id: "33333333-3333-4333-8333-333333333333", iso_id: DEMO_ISO_ID, legal_business_name: "Harbor Demo LLC", status: "qualified", enrollment_status: "enrolling", created_at: daysAgo(20), updated_at: daysAgo(2), enrolled_at: null, iso_estimated_debt: 140000 },
      { id: "44444444-4444-4444-8444-444444444444", iso_id: DEMO_ISO_ID, legal_business_name: "Active Demo LLC", status: "qualified", enrollment_status: "active", created_at: daysAgo(60), updated_at: daysAgo(7), enrolled_at: daysAgo(50), iso_estimated_debt: 92000 },
      { id: "55555555-5555-4555-8555-555555555551", iso_id: "11111111-1111-4111-8111-444444444444", legal_business_name: "Gulfside Tile Co", status: "qualified", enrollment_status: "active", created_at: daysAgo(120), updated_at: daysAgo(40), enrolled_at: daysAgo(110), iso_estimated_debt: 75000 },
      { id: "55555555-5555-4555-8555-555555555552", iso_id: "11111111-1111-4111-8111-444444444444", legal_business_name: "Palmetto Auto Glass", status: "declined", enrollment_status: "started", created_at: daysAgo(45), updated_at: daysAgo(44), enrolled_at: null, iso_estimated_debt: 38000 },
    ],
    documents: [
      { merchant_id: "33333333-3333-4333-8333-333333333333", document_type: "bank_statements" },
      { merchant_id: "44444444-4444-4444-8444-444444444444", document_type: "bank_statements" },
      { merchant_id: "44444444-4444-4444-8444-444444444444", document_type: "debt_schedule" },
      { merchant_id: "44444444-4444-4444-8444-444444444444", document_type: "funding_contracts" },
    ],
    contacts: [
      { id: "c-1", iso_id: DEMO_ISO_ID, manager_id: DEMO_MANAGER_ID, actor_profile_id: DEMO_STAFF_USER, kind: "call", outcome: "answered", note: "Walked through the Harbor file. They have two more in the pipeline.", occurred_at: daysAgo(9), next_contact_at: daysAgo(-12) },
      { id: "c-2", iso_id: "11111111-1111-4111-8111-333333333333", manager_id: DEMO_MANAGER_ID, actor_profile_id: DEMO_STAFF_USER, kind: "call", outcome: "no_answer", note: null, occurred_at: daysAgo(4), next_contact_at: daysAgo(2) },
      { id: "c-3", iso_id: "11111111-1111-4111-8111-333333333333", manager_id: DEMO_MANAGER_ID, actor_profile_id: DEMO_STAFF_USER, kind: "call", outcome: "voicemail", note: "Left a message about the intro call.", occurred_at: daysAgo(2), next_contact_at: daysAgo(0) },
      { id: "c-4", iso_id: "11111111-1111-4111-8111-444444444444", manager_id: "99999999-9999-4999-8999-999999999998", actor_profile_id: null, kind: "call", outcome: "answered", note: "Slow month on their side. Will send the next file when it clears underwriting.", occurred_at: daysAgo(35), next_contact_at: daysAgo(5) },
    ],
  };
  return demoDesk;
}

const DEMO_ACTOR_NAMES: Record<string, string> = { [DEMO_STAFF_USER]: "Kiana Reyes", "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa": "Zayn Lakhani" };

// ---------------------------------------------------------------------------
// Loaders
// ---------------------------------------------------------------------------

const ISO_SELECT =
  "id, legal_name, display_name, email, phone, status, referral_code, tier_code, commission_rate, agreement_on_file, w9_on_file, ach_on_file, signup_source, signup_source_detail, created_at, first_deal_at, manager_id, last_contact_at, next_contact_at, no_answer_streak, unresponsive_at, profile_id, dba_name, company_state, website";
const MERCHANT_SELECT = "id, iso_id, legal_business_name, status, enrollment_status, created_at, updated_at, enrolled_at, iso_estimated_debt";
const CONTACT_SELECT = "id, iso_id, manager_id, actor_profile_id, kind, outcome, note, occurred_at, next_contact_at";

async function loadManagersHosted(): Promise<ManagerOption[]> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("partner_managers")
    .select("id, display_name, profile_id, active, booking_url")
    .order("rotation_order", { ascending: true });
  if (error) throw error;
  return (data ?? []).map((row) => ({
    id: String(row.id),
    displayName: String(row.display_name ?? ""),
    profileId: row.profile_id ? String(row.profile_id) : null,
    active: Boolean(row.active),
    bookingUrl: row.booking_url ? String(row.booking_url) : null,
  }));
}

export async function listDeskManagers(): Promise<ManagerOption[]> {
  if (isDemoMode()) return getDemoDesk().managers;
  try {
    return await loadManagersHosted();
  } catch {
    logError("desk_managers_load_failed");
    return [];
  }
}

/** The manager row that belongs to this signed-in person, if they are one. */
export async function managerForProfile(profileId: string | null): Promise<ManagerOption | null> {
  if (!profileId) return null;
  const managers = await listDeskManagers();
  return managers.find((manager) => manager.profileId === profileId) ?? null;
}

export async function loadPartnerDesk(now: Date = new Date()): Promise<{ partners: PartnerDeskPartner[]; managers: ManagerOption[] }> {
  if (isDemoMode()) {
    const desk = getDemoDesk();
    const managers = new Map(desk.managers.map((manager) => [manager.id, manager]));
    const latest = latestContactByIso(desk.contacts);
    const partners = desk.isos.map((iso) => buildPartnerRow(iso, desk.merchants, managers, latest.get(iso.id), now));
    return { partners, managers: desk.managers };
  }
  try {
    const admin = createAdminClient();
    const [managerList, isoResult, merchantResult, contactResult] = await Promise.all([
      loadManagersHosted(),
      admin.from("isos").select(ISO_SELECT).order("created_at", { ascending: false }).limit(2000),
      admin.from("merchants").select(MERCHANT_SELECT).not("iso_id", "is", null).limit(5000),
      admin.from("partner_contacts").select(CONTACT_SELECT).in("kind", ["call", "text", "email"]).order("occurred_at", { ascending: false }).limit(5000),
    ]);
    if (isoResult.error) throw isoResult.error;
    if (merchantResult.error) throw merchantResult.error;
    if (contactResult.error) throw contactResult.error;
    const managers = new Map(managerList.map((manager) => [manager.id, manager]));
    const latest = latestContactByIso((contactResult.data ?? []) as RawContact[]);
    const partners = ((isoResult.data ?? []) as RawIso[]).map((iso) =>
      buildPartnerRow(iso, (merchantResult.data ?? []) as RawMerchant[], managers, latest.get(iso.id), now),
    );
    return { partners, managers: managerList };
  } catch {
    logError("partner_desk_load_failed");
    return { partners: [], managers: [] };
  }
}

async function actorNames(ids: string[]): Promise<Map<string, string>> {
  const unique = Array.from(new Set(ids.filter(Boolean)));
  if (unique.length === 0) return new Map();
  const admin = createAdminClient();
  const { data } = await admin.from("profiles").select("id, full_name").in("id", unique);
  return new Map((data ?? []).map((row) => [String(row.id), String(row.full_name ?? "")]));
}

function mapContact(contact: RawContact, names: Map<string, string>): PartnerContactEntry {
  return {
    id: contact.id,
    kind: contact.kind as ContactKind,
    outcome: (contact.outcome as ContactOutcome | null) ?? null,
    note: contact.note ?? null,
    occurredAt: contact.occurred_at,
    nextContactAt: contact.next_contact_at ?? null,
    actorName: contact.actor_profile_id ? (names.get(contact.actor_profile_id) ?? null) : null,
  };
}

export async function loadPartnerDetail(isoId: string, now: Date = new Date()): Promise<PartnerDetail | null> {
  if (isDemoMode()) {
    const desk = getDemoDesk();
    const iso = desk.isos.find((row) => row.id === isoId);
    if (!iso) return null;
    const managers = new Map(desk.managers.map((manager) => [manager.id, manager]));
    const contacts = desk.contacts.filter((contact) => contact.iso_id === isoId).sort((a, b) => b.occurred_at.localeCompare(a.occurred_at));
    const latest = latestContactByIso(contacts);
    const base = buildPartnerRow(iso, desk.merchants, managers, latest.get(iso.id), now);
    const names = new Map(Object.entries(DEMO_ACTOR_NAMES));
    return {
      ...base,
      profileId: iso.profile_id ?? null,
      dbaName: iso.dba_name ?? null,
      companyState: iso.company_state ?? null,
      website: iso.website ?? null,
      signupSourceDetail: iso.signup_source_detail ?? null,
      deals: desk.merchants
        .filter((merchant) => merchant.iso_id === isoId)
        .sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""))
        .map((merchant) => ({
          id: merchant.id,
          businessName: merchant.legal_business_name,
          stage: dealStageFromRow(merchant.status, merchant.enrollment_status),
          createdAt: merchant.created_at,
          updatedAt: merchant.updated_at,
          isoEstimatedDebt: merchant.iso_estimated_debt == null ? null : Number(merchant.iso_estimated_debt),
          checklist: dealChecklist({
            merchantStatus: merchant.status,
            documentTypes: desk.documents.filter((doc) => doc.merchant_id === merchant.id).map((doc) => doc.document_type),
          }),
        })),
      contacts: contacts.map((contact) => mapContact(contact, names)),
    };
  }
  try {
    const admin = createAdminClient();
    const [managerList, isoResult, merchantResult, contactResult] = await Promise.all([
      loadManagersHosted(),
      admin.from("isos").select(ISO_SELECT).eq("id", isoId).maybeSingle(),
      admin.from("merchants").select(MERCHANT_SELECT).eq("iso_id", isoId).order("created_at", { ascending: false }),
      admin.from("partner_contacts").select(CONTACT_SELECT).eq("iso_id", isoId).order("occurred_at", { ascending: false }).limit(100),
    ]);
    if (isoResult.error) throw isoResult.error;
    if (!isoResult.data) return null;
    if (merchantResult.error) throw merchantResult.error;
    if (contactResult.error) throw contactResult.error;
    const iso = isoResult.data as RawIso;
    const merchants = (merchantResult.data ?? []) as RawMerchant[];
    const contacts = (contactResult.data ?? []) as RawContact[];
    const merchantIds = merchants.map((merchant) => merchant.id);
    const { data: documents } = merchantIds.length
      ? await admin.from("documents").select("merchant_id, document_type").in("merchant_id", merchantIds)
      : { data: [] as Array<{ merchant_id: string; document_type: string }> };
    const managers = new Map(managerList.map((manager) => [manager.id, manager]));
    const latest = latestContactByIso(contacts);
    const base = buildPartnerRow(iso, merchants, managers, latest.get(iso.id), now);
    const names = await actorNames(contacts.map((contact) => contact.actor_profile_id ?? ""));
    return {
      ...base,
      profileId: iso.profile_id ?? null,
      dbaName: iso.dba_name ?? null,
      companyState: iso.company_state ?? null,
      website: iso.website ?? null,
      signupSourceDetail: iso.signup_source_detail ?? null,
      deals: merchants.map((merchant) => ({
        id: merchant.id,
        businessName: merchant.legal_business_name,
        stage: dealStageFromRow(merchant.status, merchant.enrollment_status),
        createdAt: merchant.created_at,
        updatedAt: merchant.updated_at,
        isoEstimatedDebt: merchant.iso_estimated_debt == null ? null : Number(merchant.iso_estimated_debt),
        checklist: dealChecklist({
          merchantStatus: merchant.status,
          documentTypes: ((documents ?? []) as Array<{ merchant_id: string; document_type: string }>)
            .filter((doc) => doc.merchant_id === merchant.id)
            .map((doc) => doc.document_type),
        }),
      })),
      contacts: contacts.map((contact) => mapContact(contact, names)),
    };
  } catch {
    logError("partner_detail_load_failed");
    return null;
  }
}

export async function loadCallList(managerId: string | null, now: Date = new Date()): Promise<{ items: CallListItem[]; managers: ManagerOption[] }> {
  const { partners, managers } = await loadPartnerDesk(now);
  return { items: buildCallList(partners, managerId, now), managers };
}

export async function loadScoreboard(now: Date = new Date()): Promise<{ rows: ScoreboardRow[]; months: string[]; managers: ManagerOption[] }> {
  const months = recentMonths(now);
  if (isDemoMode()) {
    const desk = getDemoDesk();
    return { rows: buildScoreboard(desk.managers, desk.isos, desk.merchants, desk.contacts, months), months, managers: desk.managers };
  }
  try {
    const admin = createAdminClient();
    const since = `${months[months.length - 1]}-01T00:00:00.000Z`;
    const [managers, isoResult, merchantResult, contactResult] = await Promise.all([
      loadManagersHosted(),
      admin.from("isos").select("id, manager_id, created_at").limit(5000),
      admin.from("merchants").select("iso_id, created_at, enrolled_at, enrollment_status").not("iso_id", "is", null).gte("created_at", since).limit(10000),
      admin.from("partner_contacts").select("manager_id, kind, outcome, occurred_at").gte("occurred_at", since).limit(20000),
    ]);
    if (isoResult.error) throw isoResult.error;
    if (merchantResult.error) throw merchantResult.error;
    if (contactResult.error) throw contactResult.error;
    return {
      rows: buildScoreboard(
        managers,
        (isoResult.data ?? []) as Array<{ id: string; manager_id: string | null; created_at: string | null }>,
        (merchantResult.data ?? []) as Array<{ iso_id: string | null; created_at: string | null; enrolled_at: string | null; enrollment_status: string | null }>,
        (contactResult.data ?? []) as Array<{ manager_id: string | null; kind: string; outcome: string | null; occurred_at: string }>,
        months,
      ),
      months,
      managers,
    };
  } catch {
    logError("scoreboard_load_failed");
    return { rows: [], months, managers: [] };
  }
}

// ---------------------------------------------------------------------------
// Writers
// ---------------------------------------------------------------------------

export type LogContactResult = { ok: true; summary: string } | { ok: false; error: string };

/** Record a call, text, email or note and move the partner's next touch. */
export async function logPartnerContact(options: {
  isoId: string;
  actor: DeskActor;
  kind: Exclude<ContactKind, "edit" | "reassign">;
  outcome: ContactOutcome | null;
  note: string | null;
  now?: Date;
}): Promise<LogContactResult> {
  const now = options.now ?? new Date();
  const isContact = options.kind !== "note";
  const detail = await loadPartnerDetail(options.isoId, now);
  if (!detail) return { ok: false, error: "That partner was not found." };
  const schedule = isContact && options.outcome ? scheduleAfter({ outcome: options.outcome, segment: detail.segment, noAnswerStreak: detail.noAnswerStreak }, now) : null;
  const entry: RawContact = {
    id: `c-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    iso_id: options.isoId,
    manager_id: detail.managerId,
    actor_profile_id: options.actor.userId,
    kind: options.kind,
    outcome: isContact ? options.outcome : null,
    note: options.note,
    occurred_at: now.toISOString(),
    next_contact_at: schedule?.nextContactAt ?? null,
  };
  if (isDemoMode()) {
    const desk = getDemoDesk();
    desk.contacts.unshift(entry);
    const iso = desk.isos.find((row) => row.id === options.isoId);
    if (iso && schedule) {
      iso.last_contact_at = entry.occurred_at;
      iso.next_contact_at = schedule.nextContactAt;
      iso.no_answer_streak = schedule.noAnswerStreak;
      iso.unresponsive_at = schedule.unresponsiveAt;
    }
    return { ok: true, summary: schedule?.summary ?? "Note saved." };
  }
  try {
    const admin = createAdminClient();
    const { error } = await admin.from("partner_contacts").insert({
      iso_id: entry.iso_id,
      manager_id: entry.manager_id,
      actor_profile_id: entry.actor_profile_id,
      kind: entry.kind,
      outcome: entry.outcome,
      note: entry.note,
      occurred_at: entry.occurred_at,
      next_contact_at: entry.next_contact_at,
    });
    if (error) throw error;
    if (schedule) {
      const { error: isoError } = await admin
        .from("isos")
        .update({
          last_contact_at: entry.occurred_at,
          next_contact_at: schedule.nextContactAt,
          no_answer_streak: schedule.noAnswerStreak,
          unresponsive_at: schedule.unresponsiveAt,
        })
        .eq("id", options.isoId);
      if (isoError) throw isoError;
    }
    return { ok: true, summary: schedule?.summary ?? "Note saved." };
  } catch {
    logError("partner_contact_log_failed");
    return { ok: false, error: "That could not be saved. Try again." };
  }
}

export type ContactInfoResult = { ok: true; emailChanged: boolean; phoneChanged: boolean } | { ok: false; error: string };

/**
 * Change a partner's phone or email. An email change also moves their login
 * (auth user and profile) so they sign in with the new address. Every change
 * is written to the contact log and the audit log.
 */
export async function updatePartnerContactInfo(options: {
  isoId: string;
  actor: DeskActor;
  phone?: string | null;
  email?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}): Promise<ContactInfoResult> {
  const detail = await loadPartnerDetail(options.isoId);
  if (!detail) return { ok: false, error: "That partner was not found." };
  const nextPhone = options.phone?.trim() || null;
  const nextEmail = options.email?.trim().toLowerCase() || null;
  const phoneChanged = nextPhone != null && nextPhone !== (detail.phone ?? null);
  const emailChanged = nextEmail != null && nextEmail !== detail.email.toLowerCase();
  if (!phoneChanged && !emailChanged) return { ok: true, emailChanged: false, phoneChanged: false };
  const changes: string[] = [];
  if (phoneChanged) changes.push(`Phone changed to ${nextPhone}.`);
  if (emailChanged) changes.push(`Email changed to ${nextEmail}. Their login uses the new address.`);
  const note = changes.join(" ");
  const now = new Date().toISOString();
  if (isDemoMode()) {
    const desk = getDemoDesk();
    const iso = desk.isos.find((row) => row.id === options.isoId);
    if (!iso) return { ok: false, error: "That partner was not found." };
    if (phoneChanged) iso.phone = nextPhone;
    if (emailChanged && nextEmail) iso.email = nextEmail;
    desk.contacts.unshift({ id: `c-${Date.now()}`, iso_id: iso.id, manager_id: iso.manager_id, actor_profile_id: options.actor.userId, kind: "edit", outcome: null, note, occurred_at: now, next_contact_at: null });
    return { ok: true, emailChanged, phoneChanged };
  }
  try {
    const admin = createAdminClient();
    if (emailChanged && nextEmail) {
      const { data: clash } = await admin.from("isos").select("id").ilike("email", nextEmail).neq("id", options.isoId).maybeSingle();
      if (clash) return { ok: false, error: "Another partner already uses that email." };
      if (detail.profileId) {
        const { error: authError } = await admin.auth.admin.updateUserById(detail.profileId, { email: nextEmail, email_confirm: true });
        if (authError) throw authError;
        const { error: profileError } = await admin.from("profiles").update({ email: nextEmail, updated_at: now }).eq("id", detail.profileId);
        if (profileError) throw profileError;
      }
    }
    const update: Record<string, unknown> = { updated_at: now };
    if (phoneChanged) update.phone = nextPhone;
    if (emailChanged && nextEmail) {
      update.email = nextEmail;
      update.email_normalized = nextEmail;
    }
    const { error } = await admin.from("isos").update(update).eq("id", options.isoId);
    if (error) throw error;
    await admin.from("partner_contacts").insert({
      iso_id: options.isoId,
      manager_id: detail.managerId,
      actor_profile_id: options.actor.userId,
      kind: "edit",
      note,
      occurred_at: now,
    });
    await admin.from("audit_logs").insert({
      actor_id: options.actor.userId,
      actor_role: "staff",
      action: "iso.contact_info_changed",
      table_name: "isos",
      record_id: options.isoId,
      ip_address: options.ipAddress ?? null,
      user_agent: options.userAgent ?? null,
      old_data: { phone: phoneChanged ? detail.phone : undefined, email: emailChanged ? detail.email : undefined },
      new_data: { phone: phoneChanged ? nextPhone : undefined, email: emailChanged ? nextEmail : undefined },
      metadata: { loginEmailSynced: emailChanged && Boolean(detail.profileId) },
    });
    return { ok: true, emailChanged, phoneChanged };
  } catch {
    logError("partner_contact_info_update_failed");
    return { ok: false, error: "The change could not be saved. Nothing was updated." };
  }
}

export type ReassignResult = { ok: true; fromName: string | null; toName: string } | { ok: false; error: string };

/** Move a partner to another manager. The partner keeps everything else. */
export async function reassignPartner(options: {
  isoId: string;
  managerId: string;
  actor: DeskActor;
  ipAddress?: string | null;
  userAgent?: string | null;
}): Promise<ReassignResult> {
  const [detail, managers] = await Promise.all([loadPartnerDetail(options.isoId), listDeskManagers()]);
  if (!detail) return { ok: false, error: "That partner was not found." };
  const target = managers.find((manager) => manager.id === options.managerId);
  if (!target) return { ok: false, error: "Choose a manager from the list." };
  if (!target.active) return { ok: false, error: "That manager is paused. Resume them first." };
  if (detail.managerId === target.id) return { ok: true, fromName: detail.managerName, toName: target.displayName };
  const note = `Moved from ${detail.managerName ?? "unassigned"} to ${target.displayName}.`;
  const now = new Date().toISOString();
  if (isDemoMode()) {
    const desk = getDemoDesk();
    const iso = desk.isos.find((row) => row.id === options.isoId);
    if (!iso) return { ok: false, error: "That partner was not found." };
    iso.manager_id = target.id;
    desk.contacts.unshift({ id: `c-${Date.now()}`, iso_id: iso.id, manager_id: target.id, actor_profile_id: options.actor.userId, kind: "reassign", outcome: null, note, occurred_at: now, next_contact_at: null });
    return { ok: true, fromName: detail.managerName, toName: target.displayName };
  }
  try {
    const admin = createAdminClient();
    const { error } = await admin.from("isos").update({ manager_id: target.id, updated_at: now }).eq("id", options.isoId);
    if (error) throw error;
    await admin.from("partner_contacts").insert({
      iso_id: options.isoId,
      manager_id: target.id,
      actor_profile_id: options.actor.userId,
      kind: "reassign",
      note,
      occurred_at: now,
    });
    await admin.from("audit_logs").insert({
      actor_id: options.actor.userId,
      actor_role: "staff",
      action: "iso.manager_reassigned",
      table_name: "isos",
      record_id: options.isoId,
      ip_address: options.ipAddress ?? null,
      user_agent: options.userAgent ?? null,
      old_data: { manager_id: detail.managerId },
      new_data: { manager_id: target.id },
      metadata: {},
    });
    return { ok: true, fromName: detail.managerName, toName: target.displayName };
  } catch {
    logError("partner_reassign_failed");
    return { ok: false, error: "The move could not be saved." };
  }
}
