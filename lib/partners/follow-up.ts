/**
 * Partner follow-up emails: what each one says, when each is due, and the
 * weekly call card. Pure functions; the loaders and the cron live in
 * lib/data/partner-mail.ts.
 *
 * Every email is from FinNova, signed by the partner's manager, and replies
 * go to the manager. Nothing here promises savings, timelines, approvals or
 * income, and partners are never told to have a client stop paying anyone.
 */
import { foundingWelcomeLines, isFoundingRate } from "@/lib/partners/welcome";
import type { AutomationContent } from "@/lib/email/automation-templates";

export const NEVER_SENT_EVERY_DAYS = 7;
export const QUIET_EVERY_DAYS = 10;
/** The welcome drip covers the first ten days; the weekly email starts after it. */
export const NEVER_SENT_STARTS_AFTER_DAYS = 14;
export const MARKETING_GAP_HOURS = 72;

export type PartnerCallCard = {
  day: string;
  time: string;
  link: string | null;
  note: string | null;
};

/** Reads the program setting. Anything short of a day and a time hides the card. */
export function parsePartnerCallCard(value: unknown): PartnerCallCard | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const day = typeof record.day === "string" ? record.day.trim() : "";
  const time = typeof record.time === "string" ? record.time.trim() : "";
  if (!day || !time) return null;
  const link = typeof record.link === "string" && /^https:\/\//.test(record.link.trim()) ? record.link.trim() : null;
  const note = typeof record.note === "string" && record.note.trim() ? record.note.trim().slice(0, 200) : null;
  return { day, time, link, note };
}

export function callCardLine(card: PartnerCallCard | null): string | null {
  if (!card) return null;
  return `Weekly partner call: ${card.day}s at ${card.time}.${card.note ? ` ${card.note}` : ""}`;
}

export type PartnerMailFacts = {
  partnerName: string;
  managerName: string | null;
  managerEmail: string | null;
  managerPhone: string | null;
  bookingUrl: string | null;
  callCard: PartnerCallCard | null;
  dashboardUrl: string;
  dealsUrl: string;
  dealsSent: number;
  commissionRate: number;
};

function signOff(facts: PartnerMailFacts): string[] {
  const lines: string[] = [];
  const call = callCardLine(facts.callCard);
  if (call) lines.push(call + (facts.callCard?.link ? ` Join: ${facts.callCard.link}` : ""));
  if (facts.managerName) {
    lines.push(`${facts.managerName}, FinNova Relief${facts.managerPhone ? ` · ${facts.managerPhone}` : ""}`);
    lines.push("Reply to this email and it comes straight to me.");
  } else {
    lines.push("The FinNova Relief team");
    lines.push("Reply to this email and a person answers.");
  }
  return lines;
}

function greeting(facts: PartnerMailFacts): string {
  return `Hi ${facts.partnerName},`;
}

export function buildPartnerWelcome(day: 0 | 2 | 5 | 10, facts: PartnerMailFacts): AutomationContent {
  if (day === 0) {
    return {
      subject: "Welcome to FinNova. Here is how to send your first deal",
      heading: "Welcome aboard",
      lines: [
        ...(isFoundingRate(facts.commissionRate)
          ? foundingWelcomeLines(facts.partnerName, facts.commissionRate)
          : [greeting(facts), "Thank you for signing on."]),
        "Your referral link and the deal form are on your partner Home. Send a client who is carrying short-term working capital, and we take it from there.",
        "We are not a lender and not a law firm. Results vary, and nothing is promised to a client before we review the file.",
        facts.bookingUrl ? "When you have a file and want to walk through it, book a call with me." : "When you have a file and want to walk through it, reply here.",
        ...signOff(facts),
      ],
      ctaLabel: "Open your Home",
      ctaUrl: facts.dashboardUrl,
    };
  }
  if (day === 2) {
    return {
      subject: "What a complete file looks like",
      heading: "What to send with a deal",
      lines: [
        greeting(facts),
        "A complete file has four parts: the client's application, the last four months of business bank statements, every funding contract they are paying on, and a debt schedule with each funder, the original amount, the payoff, the payment amount and how often, and whether it is secured.",
        "Missing pieces never hold a deal up. They make the first call faster, so the client hears where they stand sooner.",
        ...signOff(facts),
      ],
      ctaLabel: "Send a deal",
      ctaUrl: facts.dealsUrl,
    };
  }
  if (day === 5) {
    return {
      subject: "Who to send to FinNova",
      heading: "The client who fits",
      lines: [
        greeting(facts),
        "The client who fits is a business paying on short-term working capital it cannot keep up with. We review the file and talk to the owner about their options.",
        "Two things we ask of every partner: never promise a client a result, and never tell a client to stop paying anyone. That stays between the client and FinNova.",
        ...signOff(facts),
      ],
      ctaLabel: "Open your Home",
      ctaUrl: facts.dashboardUrl,
    };
  }
  return {
    subject: facts.managerName ? `${facts.managerName} is your manager at FinNova` : "Your team at FinNova",
    heading: "One person, one number",
    lines: [
      greeting(facts),
      facts.managerName
        ? `I am your manager at FinNova. Any question about a client, a file, or how you get paid comes to me.`
        : "Your manager at FinNova is being assigned. Until then, reply to this email and a person answers.",
      facts.bookingUrl ? `Have a file? Book a call: ${facts.bookingUrl}` : "Have a file? Reply to this email and we set a time.",
      "Commissions are paid only on cleared client payments, as your agreement says.",
      ...signOff(facts),
    ],
    ctaLabel: "Open your Home",
    ctaUrl: facts.dashboardUrl,
  };
}

export function buildPartnerNeverSent(facts: PartnerMailFacts): AutomationContent {
  return {
    subject: "Got a file we should look at?",
    heading: "Still here when you have one",
    lines: [
      greeting(facts),
      "When a client of yours is carrying short-term working capital, the deal form is on your partner Home. It takes two minutes, and the client finishes the rest from your link.",
      facts.bookingUrl ? `If you would rather talk it through first, book a call: ${facts.bookingUrl}` : "If you would rather talk it through first, reply to this email.",
      "We look at every file. Results vary, and we never promise a client an outcome.",
      ...signOff(facts),
    ],
    ctaLabel: "Send a deal",
    ctaUrl: facts.dealsUrl,
  };
}

export function buildPartnerQuiet(facts: PartnerMailFacts): AutomationContent {
  return {
    subject: "Checking in from FinNova",
    heading: "It has been a while",
    lines: [
      greeting(facts),
      `You have sent ${facts.dealsSent} ${facts.dealsSent === 1 ? "deal" : "deals"} so far, and each one is on your Home with where it stands.`,
      "When the next client comes up, the deal form is right there. If something on our side slowed you down, reply and tell me. I would rather hear it.",
      ...signOff(facts),
    ],
    ctaLabel: "See your deals",
    ctaUrl: facts.dealsUrl,
  };
}

export type FollowUpInput = {
  segment: "new" | "never_sent" | "active" | "quiet" | "unresponsive";
  status: string;
  agreementOnFile: boolean;
  createdAt: string | null;
  /** When this partner last got this same email. */
  lastSameEventAt: string | null;
};

function daysSince(value: string | null, now: Date): number | null {
  if (!value) return null;
  const time = new Date(value).getTime();
  if (Number.isNaN(time)) return null;
  return (now.getTime() - time) / 86_400_000;
}

/** Which follow-up, if any, this partner is due for today. */
export function followUpDue(input: FollowUpInput, now: Date = new Date()): "partner.never_sent" | "partner.quiet" | null {
  if (input.status !== "active" || !input.agreementOnFile) return null;
  if (input.segment === "never_sent") {
    const age = daysSince(input.createdAt, now);
    if (age == null || age < NEVER_SENT_STARTS_AFTER_DAYS) return null;
    const since = daysSince(input.lastSameEventAt, now);
    return since == null || since >= NEVER_SENT_EVERY_DAYS ? "partner.never_sent" : null;
  }
  if (input.segment === "quiet") {
    const since = daysSince(input.lastSameEventAt, now);
    return since == null || since >= QUIET_EVERY_DAYS ? "partner.quiet" : null;
  }
  return null;
}

/** Three days between marketing emails to one partner. */
export function withinMarketingGap(lastMarketingAt: string | null, now: Date = new Date()): boolean {
  if (!lastMarketingAt) return false;
  const time = new Date(lastMarketingAt).getTime();
  if (Number.isNaN(time)) return false;
  return now.getTime() - time < MARKETING_GAP_HOURS * 3_600_000;
}

const BANNED = ["mca", "guaranteed", "you will save", "should stop paying", "stop paying your", "approved in", "earn $", "make $"];

/**
 * The copy never promises savings, timelines, approvals or income, and never
 * tells anyone to stop paying a creditor. The rule itself ("we never tell a
 * client to stop paying anyone") is allowed; an instruction to do it is not.
 */
export function partnerCopyIsCompliant(content: AutomationContent): boolean {
  const text = [content.subject, content.heading, ...content.lines].join(" ").toLowerCase();
  return BANNED.every((phrase) => !text.includes(phrase));
}
