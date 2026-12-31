import { describe, expect, it } from "vitest";
import {
  callReason,
  isDueToday,
  NO_ANSWER_LIMIT,
  relativeDays,
  scheduleAfter,
  segmentFor,
} from "@/lib/partners/cadence";

const NOW = new Date("2026-12-31T15:00:00.000Z");
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 86_400_000).toISOString();

describe("partner segments", () => {
  it("a partner who signed up this week and sent nothing is New", () => {
    expect(segmentFor({ createdAt: daysAgo(3), firstDealAt: null, lastDealAt: null, unresponsiveAt: null }, NOW)).toBe("new");
  });
  it("after two weeks without a deal they are Never sent", () => {
    expect(segmentFor({ createdAt: daysAgo(15), firstDealAt: null, lastDealAt: null, unresponsiveAt: null }, NOW)).toBe("never_sent");
  });
  it("a deal in the last 30 days is Active", () => {
    expect(segmentFor({ createdAt: daysAgo(200), firstDealAt: daysAgo(100), lastDealAt: daysAgo(12), unresponsiveAt: null }, NOW)).toBe("active");
  });
  it("no deal for more than 30 days is Gone quiet", () => {
    expect(segmentFor({ createdAt: daysAgo(200), firstDealAt: daysAgo(100), lastDealAt: daysAgo(31), unresponsiveAt: null }, NOW)).toBe("quiet");
  });
  it("unresponsive wins over everything", () => {
    expect(segmentFor({ createdAt: daysAgo(3), firstDealAt: daysAgo(2), lastDealAt: daysAgo(2), unresponsiveAt: daysAgo(1) }, NOW)).toBe("unresponsive");
  });
});

describe("scheduling after a call", () => {
  it("a real conversation with a new partner books the next touch in 14 days", () => {
    const result = scheduleAfter({ outcome: "answered", segment: "new", noAnswerStreak: 3 }, NOW);
    expect(result.nextContactAt).toBe("2027-01-14T15:00:00.000Z");
    expect(result.noAnswerStreak).toBe(0);
    expect(result.unresponsiveAt).toBeNull();
  });
  it("active partners get 21 days, quiet partners 30", () => {
    expect(scheduleAfter({ outcome: "booked", segment: "active", noAnswerStreak: 0 }, NOW).nextContactAt).toBe("2027-01-21T15:00:00.000Z");
    expect(scheduleAfter({ outcome: "answered", segment: "quiet", noAnswerStreak: 0 }, NOW).nextContactAt).toBe("2027-01-30T15:00:00.000Z");
  });
  it("no answer retries in two days and counts the streak", () => {
    const result = scheduleAfter({ outcome: "no_answer", segment: "never_sent", noAnswerStreak: 0 }, NOW);
    expect(result.nextContactAt).toBe("2027-01-02T15:00:00.000Z");
    expect(result.noAnswerStreak).toBe(1);
    expect(result.unresponsiveAt).toBeNull();
  });
  it("the fifth no answer in a row marks the partner unresponsive", () => {
    const result = scheduleAfter({ outcome: "voicemail", segment: "never_sent", noAnswerStreak: NO_ANSWER_LIMIT - 1 }, NOW);
    expect(result.noAnswerStreak).toBe(NO_ANSWER_LIMIT);
    expect(result.unresponsiveAt).toBe(NOW.toISOString());
    expect(result.summary).toContain("unresponsive");
  });
  it("not interested snoozes for 90 days without a streak", () => {
    const result = scheduleAfter({ outcome: "not_interested", segment: "active", noAnswerStreak: 2 }, NOW);
    expect(result.nextContactAt).toBe("2027-03-31T15:00:00.000Z");
    expect(result.noAnswerStreak).toBe(0);
  });
});

describe("the daily call list", () => {
  it("includes a partner with nothing scheduled yet", () => {
    expect(isDueToday({ status: "active", segment: "new", nextContactAt: null, lastDealAt: null }, NOW)).toBe(true);
  });
  it("includes a follow-up due today or overdue, and leaves out one due later", () => {
    expect(isDueToday({ status: "active", segment: "quiet", nextContactAt: daysAgo(2), lastDealAt: daysAgo(40) }, NOW)).toBe(true);
    expect(isDueToday({ status: "active", segment: "quiet", nextContactAt: "2026-12-31T22:00:00.000Z", lastDealAt: daysAgo(40) }, NOW)).toBe(true);
    expect(isDueToday({ status: "active", segment: "quiet", nextContactAt: daysAgo(-3), lastDealAt: daysAgo(40) }, NOW)).toBe(false);
  });
  it("skips a partner who sent a deal in the last 14 days", () => {
    expect(isDueToday({ status: "active", segment: "active", nextContactAt: daysAgo(1), lastDealAt: daysAgo(5) }, NOW)).toBe(false);
    expect(isDueToday({ status: "active", segment: "active", nextContactAt: daysAgo(1), lastDealAt: daysAgo(14) }, NOW)).toBe(true);
  });
  it("skips unresponsive and suspended partners", () => {
    expect(isDueToday({ status: "active", segment: "unresponsive", nextContactAt: null, lastDealAt: null }, NOW)).toBe(false);
    expect(isDueToday({ status: "suspended", segment: "new", nextContactAt: null, lastDealAt: null }, NOW)).toBe(false);
  });
  it("explains why each partner is on the list", () => {
    expect(callReason("new", null, NOW)).toBe("New partner. First call.");
    expect(callReason("never_sent", null, NOW)).toBe("Signed up, never sent a deal.");
    expect(callReason("active", daysAgo(3), NOW)).toBe("Follow-up was due 3 days ago.");
    expect(callReason("quiet", NOW.toISOString(), NOW)).toContain("No deal in 30 days");
  });
  it("reads dates the way a manager says them", () => {
    expect(relativeDays(null, NOW)).toBe("Never");
    expect(relativeDays(NOW.toISOString(), NOW)).toBe("Today");
    expect(relativeDays(daysAgo(1), NOW)).toBe("Yesterday");
    expect(relativeDays(daysAgo(9), NOW)).toBe("9 days ago");
    expect(relativeDays(daysAgo(-4), NOW)).toBe("In 4 days");
  });
});
