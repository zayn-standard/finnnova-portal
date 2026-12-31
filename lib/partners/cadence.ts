/**
 * How the team desk sorts partners and decides who to call today.
 *
 * Pure functions, no database: the pages and the API route feed them rows and
 * act on what comes back. Every number lives here so it can be read in one
 * place and tested.
 */

export type PartnerSegment = "new" | "never_sent" | "active" | "quiet" | "unresponsive";

export const SEGMENT_LABELS: Record<PartnerSegment, string> = {
  new: "New",
  never_sent: "Never sent",
  active: "Active",
  quiet: "Gone quiet",
  unresponsive: "Unresponsive",
};

export const SEGMENT_ORDER: PartnerSegment[] = ["new", "never_sent", "active", "quiet", "unresponsive"];

/** A partner counts as new for this long after signing up without sending a deal. */
export const NEW_WINDOW_DAYS = 14;
/** A partner who has sent deals goes quiet after this long without one. */
export const QUIET_AFTER_DAYS = 30;
/** A partner who sent a deal this recently is busy; leave them off the call list. */
export const RECENT_DEAL_SKIP_DAYS = 14;
/** This many unanswered attempts in a row marks a partner unresponsive. */
export const NO_ANSWER_LIMIT = 5;
/** Try again this soon after no answer or voicemail. */
export const NO_ANSWER_RETRY_DAYS = 2;
/** Check back this much later after "not interested". */
export const NOT_INTERESTED_SNOOZE_DAYS = 90;

/** After a real conversation, the next touch by segment. */
export const FOLLOW_UP_DAYS: Record<PartnerSegment, number> = {
  new: 14,
  never_sent: 14,
  active: 21,
  quiet: 30,
  unresponsive: 30,
};

export const CONTACT_OUTCOMES = ["answered", "no_answer", "voicemail", "booked", "not_interested"] as const;
export type ContactOutcome = (typeof CONTACT_OUTCOMES)[number];

export const OUTCOME_LABELS: Record<ContactOutcome, string> = {
  answered: "Answered",
  no_answer: "No answer",
  voicemail: "Left voicemail",
  booked: "Booked a call",
  not_interested: "Not interested",
};

export const CONTACT_KINDS = ["call", "text", "email", "note", "edit", "reassign"] as const;
export type ContactKind = (typeof CONTACT_KINDS)[number];

export const KIND_LABELS: Record<ContactKind, string> = {
  call: "Call",
  text: "Text",
  email: "Email",
  note: "Note",
  edit: "Edit",
  reassign: "Reassigned",
};

export function isContactOutcome(value: unknown): value is ContactOutcome {
  return typeof value === "string" && (CONTACT_OUTCOMES as readonly string[]).includes(value);
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

export function daysBetween(from: string | Date | null | undefined, to: Date): number | null {
  if (!from) return null;
  const start = typeof from === "string" ? new Date(from) : from;
  if (Number.isNaN(start.getTime())) return null;
  return Math.floor((to.getTime() - start.getTime()) / DAY_MS);
}

export type SegmentInput = {
  createdAt: string | null;
  firstDealAt: string | null;
  lastDealAt: string | null;
  unresponsiveAt: string | null;
};

/** Which list a partner sits in today. */
export function segmentFor(input: SegmentInput, now: Date = new Date()): PartnerSegment {
  if (input.unresponsiveAt) return "unresponsive";
  if (!input.firstDealAt) {
    const age = daysBetween(input.createdAt, now);
    return age != null && age <= NEW_WINDOW_DAYS ? "new" : "never_sent";
  }
  const sinceDeal = daysBetween(input.lastDealAt ?? input.firstDealAt, now);
  return sinceDeal != null && sinceDeal <= QUIET_AFTER_DAYS ? "active" : "quiet";
}

export type ScheduleInput = {
  outcome: ContactOutcome;
  segment: PartnerSegment;
  noAnswerStreak: number;
};

export type ScheduleResult = {
  nextContactAt: string;
  noAnswerStreak: number;
  unresponsiveAt: string | null;
  /** One sentence for the person who just logged the call. */
  summary: string;
};

/** What happens after a call is logged: when to call again, and whether the streak tips into unresponsive. */
export function scheduleAfter(input: ScheduleInput, now: Date = new Date()): ScheduleResult {
  if (input.outcome === "no_answer" || input.outcome === "voicemail") {
    const streak = input.noAnswerStreak + 1;
    if (streak >= NO_ANSWER_LIMIT) {
      const next = addDays(now, FOLLOW_UP_DAYS.unresponsive);
      return {
        nextContactAt: next.toISOString(),
        noAnswerStreak: streak,
        unresponsiveAt: now.toISOString(),
        summary: `${streak} tries with no answer. Marked unresponsive; off the daily list until ${shortDate(next)}.`,
      };
    }
    const next = addDays(now, NO_ANSWER_RETRY_DAYS);
    return {
      nextContactAt: next.toISOString(),
      noAnswerStreak: streak,
      unresponsiveAt: null,
      summary: `Try again ${shortDate(next)}. ${NO_ANSWER_LIMIT - streak} more ${NO_ANSWER_LIMIT - streak === 1 ? "try" : "tries"} before unresponsive.`,
    };
  }
  if (input.outcome === "not_interested") {
    const next = addDays(now, NOT_INTERESTED_SNOOZE_DAYS);
    return {
      nextContactAt: next.toISOString(),
      noAnswerStreak: 0,
      unresponsiveAt: null,
      summary: `Noted. Back on the list ${shortDate(next)}.`,
    };
  }
  const days = FOLLOW_UP_DAYS[input.segment];
  const next = addDays(now, days);
  return {
    nextContactAt: next.toISOString(),
    noAnswerStreak: 0,
    unresponsiveAt: null,
    summary: `Next touch ${shortDate(next)} (${days} days).`,
  };
}

export type DueInput = {
  status: string | null;
  segment: PartnerSegment;
  nextContactAt: string | null;
  lastDealAt: string | null;
};

/** Whether a partner belongs on today's call list. */
export function isDueToday(input: DueInput, now: Date = new Date()): boolean {
  if (input.status === "suspended") return false;
  if (input.segment === "unresponsive") return false;
  const sinceDeal = daysBetween(input.lastDealAt, now);
  if (sinceDeal != null && sinceDeal < RECENT_DEAL_SKIP_DAYS) return false;
  if (!input.nextContactAt) return true;
  const next = new Date(input.nextContactAt);
  if (Number.isNaN(next.getTime())) return true;
  return next.getTime() <= endOfDay(now).getTime();
}

/** Why this partner is on the list, in the manager's words. */
export function callReason(segment: PartnerSegment, nextContactAt: string | null, now: Date = new Date()): string {
  if (!nextContactAt) {
    if (segment === "new") return "New partner. First call.";
    if (segment === "never_sent") return "Signed up, never sent a deal.";
    if (segment === "quiet") return `No deal in ${QUIET_AFTER_DAYS} days.`;
    return "Check in.";
  }
  const overdue = daysBetween(nextContactAt, now);
  if (overdue != null && overdue >= 1) return `Follow-up was due ${overdue} ${overdue === 1 ? "day" : "days"} ago.`;
  if (segment === "quiet") return `Follow-up due. No deal in ${QUIET_AFTER_DAYS} days.`;
  return "Follow-up due today.";
}

/** Order for the daily list: new partners first, then the ones who never sent, then quiet, then active. */
export const CALL_LIST_ORDER: Record<PartnerSegment, number> = {
  new: 0,
  never_sent: 1,
  quiet: 2,
  active: 3,
  unresponsive: 4,
};

export function endOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setUTCHours(23, 59, 59, 999);
  return copy;
}

const SHORT = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

export function shortDate(value: string | Date | null | undefined): string {
  if (!value) return "";
  const date = typeof value === "string" ? new Date(value) : value;
  return Number.isNaN(date.getTime()) ? "" : SHORT.format(date);
}

/** "today", "3 days ago", "in 5 days", or a date far out. */
export function relativeDays(value: string | null | undefined, now: Date = new Date()): string {
  if (!value) return "Never";
  const days = daysBetween(value, now);
  if (days == null) return "";
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days === -1) return "Tomorrow";
  if (days > 1 && days <= 60) return `${days} days ago`;
  if (days < -1 && days >= -60) return `In ${-days} days`;
  return shortDate(value);
}

/** relativeDays for the middle of a sentence: "never", "today", "3 days ago", or a date left as is. */
export function relativeDaysInline(value: string | null | undefined, now: Date = new Date()): string {
  const text = relativeDays(value, now);
  return /^(Never|Today|Yesterday|Tomorrow|In \d+ days|\d+ days ago)$/.test(text) ? text.toLowerCase() : text;
}

/** What the partner needs next, from where they stand. Plain words for the list and the page header. */
export function nextStepFor(partner: {
  status: string;
  segment: PartnerSegment;
  agreementOnFile: boolean;
  w9OnFile: boolean;
  achOnFile: boolean;
}): string {
  if (partner.status === "suspended") return "Suspended";
  if (!partner.agreementOnFile) return "Sign the agreement";
  if (partner.segment === "new") return "Welcome call";
  if (partner.segment === "never_sent") return "Get the first deal";
  if (partner.segment === "quiet") return "Re-engage";
  if (partner.segment === "unresponsive") return "Parked";
  if (!partner.w9OnFile || !partner.achOnFile) return "Finish payout setup";
  return "Keep the deals coming";
}
