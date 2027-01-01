/**
 * Lead desk rules: statuses, call dispositions, what each disposition does to
 * the lead, and how the dial queue is ordered. No database access here, so
 * the rules are unit tested on their own.
 *
 * Only relative imports, so scripts can load this file with plain Node.
 */

export const LEAD_STATUSES = [
  "new",
  "working",
  "callback",
  "interested",
  "booked",
  "file_started",
  "in_file",
  "not_interested",
  "no_contact",
  "bad_number",
  "do_not_call",
] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const STATUS_LABELS: Record<LeadStatus, string> = {
  new: "New",
  working: "Working",
  callback: "Callback",
  interested: "Interested",
  booked: "Booked",
  file_started: "File started",
  in_file: "In file",
  not_interested: "Not interested",
  no_contact: "No contact",
  bad_number: "Bad number",
  do_not_call: "Do not call",
};

/** Statuses a rep can still dial. */
export const OPEN_STATUSES: readonly LeadStatus[] = ["new", "working", "callback", "interested"];
/** Statuses that are done with the phone, one way or the other. */
export const CLOSED_STATUSES: readonly LeadStatus[] = ["not_interested", "no_contact", "bad_number", "do_not_call"];

export const DISPOSITIONS = [
  "no_answer",
  "left_voicemail",
  "callback_requested",
  "spoke",
  "interested",
  "booked",
  "not_interested",
  "bad_number",
  "do_not_call",
] as const;
export type Disposition = (typeof DISPOSITIONS)[number];

export const DISPOSITION_LABELS: Record<Disposition, string> = {
  no_answer: "No answer",
  left_voicemail: "Left voicemail",
  callback_requested: "Callback requested",
  spoke: "Spoke, no decision",
  interested: "Interested",
  booked: "Booked a call",
  not_interested: "Not interested",
  bad_number: "Bad number",
  do_not_call: "Do not call",
};

/** After this many tries with no conversation the lead leaves the queue. */
export const MAX_ATTEMPTS = 6;
/** Lead-local calling window, 24-hour clock, start inclusive and end exclusive. */
export const CALL_WINDOW = { start: 8, end: 21 } as const;

export type LeadPhone = {
  number: string;
  label: "business" | "owner" | "owner2" | "app";
  source: "list" | "web" | "app" | "skip_trace" | "website" | "manual";
  flags: string[];
  bad: boolean;
};

export type LeadEmail = {
  address: string;
  label: "business" | "owner" | "app";
  source: "list" | "web" | "app" | "skip_trace" | "website" | "manual";
};

export type LeadPhoneView = LeadPhone & {
  /** False when a number cannot be dialed: marked bad, flagged DNC, or on the do-not-contact list. */
  callable: boolean;
  /** Why it cannot be dialed, for the card. */
  blockedReason: string | null;
};

// ---------------------------------------------------------------------------
// Phone numbers
// ---------------------------------------------------------------------------

/** Digits only, with a leading 1 dropped so two spellings of one number match. */
export function normalizePhoneDigits(value: string | null | undefined): string {
  const digits = (value ?? "").replace(/\D/g, "");
  return digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
}

/** E.164 for a US number, or null when it does not look like one. */
export function toE164(value: string | null | undefined): string | null {
  const digits = normalizePhoneDigits(value);
  return digits.length === 10 ? `+1${digits}` : null;
}

export function formatPhone(value: string | null | undefined): string {
  const digits = normalizePhoneDigits(value);
  return digits.length === 10 ? `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}` : (value ?? "");
}

export function phoneHasDnc(phone: Pick<LeadPhone, "flags">): boolean {
  return phone.flags.some((flag) => flag.toLowerCase() === "dnc");
}

/**
 * Which numbers a rep may dial. A number is out when it was marked bad, when
 * the skip trace flagged it DNC, when the whole lead is a TCPA litigator, or
 * when it sits on FinNova's own do-not-contact list.
 */
export function phoneViews(
  phones: readonly LeadPhone[],
  options: { tcpaLitigator: boolean; blockedDigits?: ReadonlySet<string> },
): LeadPhoneView[] {
  return phones.map((phone) => {
    let blockedReason: string | null = null;
    if (options.tcpaLitigator) blockedReason = "TCPA litigator on file";
    else if (phone.bad) blockedReason = "Marked bad";
    else if (phoneHasDnc(phone)) blockedReason = "On a do-not-call list";
    else if (options.blockedDigits?.has(normalizePhoneDigits(phone.number))) blockedReason = "On FinNova's do-not-contact list";
    return { ...phone, callable: blockedReason === null, blockedReason };
  });
}

export function callablePhones(views: readonly LeadPhoneView[]): LeadPhoneView[] {
  return views.filter((phone) => phone.callable);
}

// ---------------------------------------------------------------------------
// Time zones by state, for the calling window and east-to-west ordering
// ---------------------------------------------------------------------------

const STATE_ZONES: Record<string, string> = {
  AL: "America/Chicago", AK: "America/Anchorage", AZ: "America/Phoenix", AR: "America/Chicago",
  CA: "America/Los_Angeles", CO: "America/Denver", CT: "America/New_York", DE: "America/New_York",
  DC: "America/New_York", FL: "America/New_York", GA: "America/New_York", HI: "Pacific/Honolulu",
  ID: "America/Boise", IL: "America/Chicago", IN: "America/Indiana/Indianapolis", IA: "America/Chicago",
  KS: "America/Chicago", KY: "America/New_York", LA: "America/Chicago", ME: "America/New_York",
  MD: "America/New_York", MA: "America/New_York", MI: "America/Detroit", MN: "America/Chicago",
  MS: "America/Chicago", MO: "America/Chicago", MT: "America/Denver", NE: "America/Chicago",
  NV: "America/Los_Angeles", NH: "America/New_York", NJ: "America/New_York", NM: "America/Denver",
  NY: "America/New_York", NC: "America/New_York", ND: "America/Chicago", OH: "America/New_York",
  OK: "America/Chicago", OR: "America/Los_Angeles", PA: "America/New_York", RI: "America/New_York",
  SC: "America/New_York", SD: "America/Chicago", TN: "America/Chicago", TX: "America/Chicago",
  UT: "America/Denver", VT: "America/New_York", VA: "America/New_York", WA: "America/Los_Angeles",
  WV: "America/New_York", WI: "America/Chicago", WY: "America/Denver", PR: "America/Puerto_Rico",
};

export function zoneForState(state: string | null | undefined): string {
  return STATE_ZONES[(state ?? "").toUpperCase()] ?? "America/New_York";
}

/** Hour of the day (0-23) where the lead is. */
export function localHour(state: string | null | undefined, now: Date = new Date()): number {
  const text = new Intl.DateTimeFormat("en-US", { timeZone: zoneForState(state), hour: "numeric", hour12: false }).format(now);
  const hour = Number.parseInt(text, 10);
  return Number.isNaN(hour) ? now.getUTCHours() : hour % 24;
}

export function localTimeLabel(state: string | null | undefined, now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-US", { timeZone: zoneForState(state), hour: "numeric", minute: "2-digit" }).format(now);
}

export function insideCallWindow(state: string | null | undefined, now: Date = new Date()): boolean {
  const hour = localHour(state, now);
  return hour >= CALL_WINDOW.start && hour < CALL_WINDOW.end;
}

/** Minutes ahead of UTC right now; larger means further east. */
export function zoneOffsetMinutes(state: string | null | undefined, now: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zoneForState(state),
    hour12: false,
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? "0");
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour") % 24, get("minute"));
  return Math.round((asUtc - now.getTime()) / 60000);
}

// ---------------------------------------------------------------------------
// What a disposition does to the lead
// ---------------------------------------------------------------------------

export type LeadDispositionInput = {
  status: LeadStatus;
  attempts: number;
  /** Numbers still callable after this call (the bad one already removed). */
  callableCount: number;
};

export type LeadDispositionEffect = {
  status: LeadStatus;
  attempts: number;
  nextContactAt: Date | null;
  /** One line for the rep, in plain words. */
  summary: string;
  /** True when the lead's numbers and emails go on the do-not-contact list. */
  addToDoNotContact: boolean;
};

const DAY = 24 * 60 * 60 * 1000;

function addDays(now: Date, days: number): Date {
  return new Date(now.getTime() + days * DAY);
}

/**
 * The next step after a call. A chosen follow-up time wins over the default
 * spacing; a lead that has hit the attempt cap with no conversation leaves
 * the queue as "no contact".
 */
export function applyDisposition(
  lead: LeadDispositionInput,
  disposition: Disposition,
  options: { now?: Date; followUpAt?: Date | null } = {},
): LeadDispositionEffect {
  const now = options.now ?? new Date();
  const chosen = options.followUpAt ?? null;
  const base = { addToDoNotContact: false };

  switch (disposition) {
    case "no_answer":
    case "left_voicemail": {
      const attempts = lead.attempts + 1;
      if (attempts >= MAX_ATTEMPTS) {
        return { ...base, status: "no_contact", attempts, nextContactAt: null, summary: `No contact after ${attempts} tries. Out of the queue.` };
      }
      const days = disposition === "no_answer" ? 1 : 2;
      const next = chosen ?? addDays(now, days);
      const status: LeadStatus = lead.status === "new" ? "working" : lead.status === "callback" ? "working" : lead.status;
      return { ...base, status, attempts, nextContactAt: next, summary: `Try again ${describeWhen(next, now)}. Attempt ${attempts} of ${MAX_ATTEMPTS}.` };
    }
    case "spoke": {
      const next = chosen ?? addDays(now, 3);
      return { ...base, status: "working", attempts: lead.attempts + 1, nextContactAt: next, summary: `Follow up ${describeWhen(next, now)}.` };
    }
    case "callback_requested": {
      const next = chosen ?? addDays(now, 1);
      return { ...base, status: "callback", attempts: lead.attempts + 1, nextContactAt: next, summary: `Callback set for ${describeWhen(next, now)}.` };
    }
    case "interested": {
      const next = chosen ?? addDays(now, 1);
      return { ...base, status: "interested", attempts: lead.attempts + 1, nextContactAt: next, summary: `Marked interested. Next touch ${describeWhen(next, now)}.` };
    }
    case "booked": {
      const next = chosen ?? addDays(now, 1);
      return { ...base, status: "booked", attempts: lead.attempts + 1, nextContactAt: next, summary: `Booked for ${describeWhen(next, now)}.` };
    }
    case "not_interested":
      return { ...base, status: "not_interested", attempts: lead.attempts + 1, nextContactAt: null, summary: "Closed as not interested." };
    case "bad_number": {
      if (lead.callableCount <= 0) {
        return { ...base, status: "bad_number", attempts: lead.attempts, nextContactAt: null, summary: "No working number left. Out of the queue." };
      }
      return { ...base, status: lead.status === "new" ? "working" : lead.status, attempts: lead.attempts, nextContactAt: now, summary: `Number marked bad. ${lead.callableCount} other ${lead.callableCount === 1 ? "number" : "numbers"} to try.` };
    }
    case "do_not_call":
      return { status: "do_not_call", attempts: lead.attempts + 1, nextContactAt: null, summary: "Marked do not call. Their numbers and emails are now blocked.", addToDoNotContact: true };
  }
}

function describeWhen(when: Date, now: Date): string {
  const days = Math.round((when.getTime() - now.getTime()) / DAY);
  if (days <= 0) return "today";
  if (days === 1) return "tomorrow";
  return `in ${days} days`;
}

// ---------------------------------------------------------------------------
// The dial queue
// ---------------------------------------------------------------------------

export type QueueCandidate = {
  id: string;
  status: LeadStatus;
  attempts: number;
  state: string | null;
  sourceRank: number | null;
  nextContactAt: string | null;
  assignedTo: string | null;
  callableCount: number;
};

export type QueueOptions = {
  now?: Date;
  /** Only this rep's leads plus unassigned ones; null means everyone's. */
  repId?: string | null;
  /** Skip leads outside the 8am to 9pm local window. On by default. */
  honorWindow?: boolean;
};

/** True when the lead can be dialed right now, before ordering. */
export function isDue(lead: QueueCandidate, now: Date = new Date()): boolean {
  if (!OPEN_STATUSES.includes(lead.status)) return false;
  if (lead.attempts >= MAX_ATTEMPTS) return false;
  if (lead.callableCount <= 0) return false;
  if (lead.nextContactAt && new Date(lead.nextContactAt).getTime() > now.getTime()) return false;
  return true;
}

/**
 * Due callbacks first, then east to west so the day starts where it is
 * already morning, then by list rank. A rep's queue holds their own leads and
 * the unassigned pool; it never holds another rep's leads.
 */
export function buildQueue<T extends QueueCandidate>(leads: readonly T[], options: QueueOptions = {}): T[] {
  const now = options.now ?? new Date();
  const honorWindow = options.honorWindow ?? true;
  const repId = options.repId ?? null;
  return leads
    .filter((lead) => isDue(lead, now))
    .filter((lead) => (repId ? lead.assignedTo === null || lead.assignedTo === repId : true))
    .filter((lead) => (honorWindow ? insideCallWindow(lead.state, now) : true))
    .map((lead) => ({ lead, offset: zoneOffsetMinutes(lead.state, now) }))
    .sort((a, b) => {
      const aCallback = a.lead.status === "callback" ? 0 : 1;
      const bCallback = b.lead.status === "callback" ? 0 : 1;
      if (aCallback !== bCallback) return aCallback - bCallback;
      if (aCallback === 0) {
        return (a.lead.nextContactAt ?? "").localeCompare(b.lead.nextContactAt ?? "");
      }
      if (a.offset !== b.offset) return b.offset - a.offset;
      const aRank = a.lead.sourceRank ?? Number.MAX_SAFE_INTEGER;
      const bRank = b.lead.sourceRank ?? Number.MAX_SAFE_INTEGER;
      return aRank - bRank;
    })
    .map((entry) => entry.lead);
}
