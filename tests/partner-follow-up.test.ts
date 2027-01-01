import { describe, expect, it } from "vitest";
import {
  buildPartnerNeverSent,
  buildPartnerQuiet,
  buildPartnerWelcome,
  callCardLine,
  followUpDue,
  parsePartnerCallCard,
  partnerCopyIsCompliant,
  withinMarketingGap,
  type PartnerMailFacts,
} from "@/lib/partners/follow-up";

const NOW = new Date("2027-01-20T14:00:00.000Z");
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 86_400_000).toISOString();

const facts: PartnerMailFacts = {
  partnerName: "Coastal Capital Partners LLC",
  managerName: "Zayn Lakhani",
  managerEmail: "manager@example.com",
  managerPhone: "(555) 010-0100",
  bookingUrl: "https://calendly.example.com/finnova",
  callCard: { day: "Thursday", time: "2:00 pm ET", link: "https://meet.example.com/x", note: null },
  dashboardUrl: "https://example.com/iso/dashboard",
  dealsUrl: "https://example.com/iso/files",
  dealsSent: 3,
  commissionRate: 0.2,
};

describe("partner follow-up copy", () => {
  it("signs every email as the manager, with a reply line and the call card", () => {
    for (const content of [
      buildPartnerWelcome(0, facts),
      buildPartnerWelcome(2, facts),
      buildPartnerWelcome(5, facts),
      buildPartnerWelcome(10, facts),
      buildPartnerNeverSent(facts),
      buildPartnerQuiet(facts),
    ]) {
      const text = content.lines.join("\n");
      expect(text).toContain("Zayn Lakhani, FinNova Relief");
      expect(text).toContain("Reply to this email");
      expect(text).toContain("Weekly partner call: Thursdays at 2:00 pm ET.");
      expect(partnerCopyIsCompliant(content)).toBe(true);
    }
  });

  it("leaves the call card and the manager out when neither is set", () => {
    const content = buildPartnerWelcome(10, { ...facts, managerName: null, managerPhone: null, bookingUrl: null, callCard: null });
    const text = content.lines.join("\n");
    expect(text).not.toContain("Weekly partner call");
    expect(text).toContain("The FinNova Relief team");
    expect(text).toContain("being assigned");
  });

  it("never promises savings, approvals or income", () => {
    expect(partnerCopyIsCompliant({ subject: "Guaranteed savings", heading: "x", lines: [] })).toBe(false);
    expect(partnerCopyIsCompliant({ subject: "x", heading: "x", lines: ["Tell them they should stop paying the funder."] })).toBe(false);
    expect(partnerCopyIsCompliant({ subject: "x", heading: "x", lines: ["Earn $5,000 a month."] })).toBe(false);
  });
});

describe("partner follow-up timing", () => {
  const base = { status: "active", agreementOnFile: true, createdAt: daysAgo(40), lastSameEventAt: null };

  it("sends the never-sent email weekly, but only after the welcome series is over", () => {
    expect(followUpDue({ ...base, segment: "never_sent", createdAt: daysAgo(9) }, NOW)).toBeNull();
    expect(followUpDue({ ...base, segment: "never_sent" }, NOW)).toBe("partner.never_sent");
    expect(followUpDue({ ...base, segment: "never_sent", lastSameEventAt: daysAgo(3) }, NOW)).toBeNull();
    expect(followUpDue({ ...base, segment: "never_sent", lastSameEventAt: daysAgo(7) }, NOW)).toBe("partner.never_sent");
  });

  it("sends the gone-quiet email every ten days", () => {
    expect(followUpDue({ ...base, segment: "quiet" }, NOW)).toBe("partner.quiet");
    expect(followUpDue({ ...base, segment: "quiet", lastSameEventAt: daysAgo(9) }, NOW)).toBeNull();
    expect(followUpDue({ ...base, segment: "quiet", lastSameEventAt: daysAgo(10) }, NOW)).toBe("partner.quiet");
  });

  it("leaves new, active and unresponsive partners alone, and anyone not fully signed", () => {
    expect(followUpDue({ ...base, segment: "new" }, NOW)).toBeNull();
    expect(followUpDue({ ...base, segment: "active" }, NOW)).toBeNull();
    expect(followUpDue({ ...base, segment: "unresponsive" }, NOW)).toBeNull();
    expect(followUpDue({ ...base, segment: "quiet", agreementOnFile: false }, NOW)).toBeNull();
    expect(followUpDue({ ...base, segment: "quiet", status: "pending" }, NOW)).toBeNull();
  });

  it("keeps three days between marketing emails", () => {
    expect(withinMarketingGap(null, NOW)).toBe(false);
    expect(withinMarketingGap(daysAgo(2), NOW)).toBe(true);
    expect(withinMarketingGap(daysAgo(3), NOW)).toBe(false);
  });
});

describe("weekly call card", () => {
  it("hides until a day and a time are set, and only keeps https links", () => {
    expect(parsePartnerCallCard(null)).toBeNull();
    expect(parsePartnerCallCard({ day: "Thursday" })).toBeNull();
    expect(parsePartnerCallCard({ day: "Thursday", time: "2:00 pm ET", link: "http://x.test" })).toEqual({ day: "Thursday", time: "2:00 pm ET", link: null, note: null });
    expect(callCardLine(parsePartnerCallCard({ day: "Thursday", time: "2:00 pm ET", note: "Bring a file." }))).toBe("Weekly partner call: Thursdays at 2:00 pm ET. Bring a file.");
  });
});

describe("hidden call card", () => {
  it("reads the stored empty object as no card", () => {
    expect(parsePartnerCallCard({})).toBeNull();
  });
});
