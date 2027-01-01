import { describe, expect, it } from "vitest";
import {
  MAX_ATTEMPTS,
  applyDisposition,
  buildQueue,
  formatPhone,
  insideCallWindow,
  isDue,
  normalizePhoneDigits,
  phoneViews,
  toE164,
  type LeadPhone,
  type QueueCandidate,
} from "@/lib/leads/model";

const NOW = new Date("2027-01-04T15:00:00Z"); // 10am New York, 7am Los Angeles

function phone(number: string, flags: string[] = [], bad = false): LeadPhone {
  return { number, label: "owner", source: "skip_trace", flags, bad };
}

describe("phone helpers", () => {
  it("normalizes spellings of one number", () => {
    expect(normalizePhoneDigits("(704) 600-5737")).toBe("7046005737");
    expect(normalizePhoneDigits("+1 704 600 5737")).toBe("7046005737");
    expect(toE164("704.600.5737")).toBe("+17046005737");
    expect(toE164("12345")).toBeNull();
    expect(formatPhone("+17046005737")).toBe("(704) 600-5737");
  });

  it("blocks DNC, bad, litigator and do-not-contact numbers", () => {
    const views = phoneViews(
      [phone("+17040000001"), phone("+17040000002", ["mobile", "dnc"]), phone("+17040000003", [], true), phone("+17040000004")],
      { tcpaLitigator: false, blockedDigits: new Set(["7040000004"]) },
    );
    expect(views.map((view) => view.callable)).toEqual([true, false, false, false]);
    expect(views[1].blockedReason).toMatch(/do-not-call/i);
    expect(phoneViews([phone("+17040000001")], { tcpaLitigator: true })[0].callable).toBe(false);
  });
});

describe("applyDisposition", () => {
  const lead = { status: "new" as const, attempts: 0, callableCount: 2 };

  it("schedules a retry and counts the attempt on no answer", () => {
    const effect = applyDisposition(lead, "no_answer", { now: NOW });
    expect(effect.status).toBe("working");
    expect(effect.attempts).toBe(1);
    expect(effect.nextContactAt?.toISOString()).toBe("2027-01-05T15:00:00.000Z");
  });

  it("drops the lead out of the queue at the attempt cap", () => {
    const effect = applyDisposition({ ...lead, status: "working", attempts: MAX_ATTEMPTS - 1 }, "left_voicemail", { now: NOW });
    expect(effect.status).toBe("no_contact");
    expect(effect.nextContactAt).toBeNull();
  });

  it("uses the chosen callback time", () => {
    const when = new Date("2027-01-06T18:30:00Z");
    const effect = applyDisposition(lead, "callback_requested", { now: NOW, followUpAt: when });
    expect(effect.status).toBe("callback");
    expect(effect.nextContactAt).toEqual(when);
  });

  it("keeps a bad number in play while other numbers remain", () => {
    expect(applyDisposition(lead, "bad_number", { now: NOW }).status).toBe("working");
    expect(applyDisposition({ ...lead, callableCount: 0 }, "bad_number", { now: NOW }).status).toBe("bad_number");
  });

  it("marks do not call and asks for the block list", () => {
    const effect = applyDisposition(lead, "do_not_call", { now: NOW });
    expect(effect.status).toBe("do_not_call");
    expect(effect.addToDoNotContact).toBe(true);
  });
});

describe("the dial queue", () => {
  const base: QueueCandidate = { id: "", status: "new", attempts: 0, state: "NY", sourceRank: 5, nextContactAt: null, assignedTo: null, callableCount: 1 };

  it("knows what is due", () => {
    expect(isDue(base, NOW)).toBe(true);
    expect(isDue({ ...base, status: "booked" }, NOW)).toBe(false);
    expect(isDue({ ...base, attempts: MAX_ATTEMPTS }, NOW)).toBe(false);
    expect(isDue({ ...base, callableCount: 0 }, NOW)).toBe(false);
    expect(isDue({ ...base, nextContactAt: "2027-01-09T00:00:00Z" }, NOW)).toBe(false);
  });

  it("respects the lead-local calling window", () => {
    expect(insideCallWindow("NY", NOW)).toBe(true);
    expect(insideCallWindow("CA", NOW)).toBe(false);
    const queue = buildQueue([{ ...base, id: "ny" }, { ...base, id: "ca", state: "CA" }], { now: NOW });
    expect(queue.map((lead) => lead.id)).toEqual(["ny"]);
  });

  it("puts due callbacks first, then east to west, then by rank", () => {
    const later = new Date(NOW.getTime() + 6 * 60 * 60 * 1000); // 4pm New York, 1pm Los Angeles
    const queue = buildQueue(
      [
        { ...base, id: "tx-2", state: "TX", sourceRank: 2 },
        { ...base, id: "ca-1", state: "CA", sourceRank: 1 },
        { ...base, id: "ny-9", state: "NY", sourceRank: 9 },
        { ...base, id: "callback", status: "callback", state: "CA", sourceRank: 50, nextContactAt: "2027-01-04T12:00:00Z" },
        { ...base, id: "ny-3", state: "NY", sourceRank: 3 },
      ],
      { now: later },
    );
    expect(queue.map((lead) => lead.id)).toEqual(["callback", "ny-3", "ny-9", "tx-2", "ca-1"]);
  });

  it("shows a rep their own leads and the unassigned pool only", () => {
    const queue = buildQueue(
      [
        { ...base, id: "mine", assignedTo: "rep-a" },
        { ...base, id: "pool" },
        { ...base, id: "theirs", assignedTo: "rep-b" },
      ],
      { now: NOW, repId: "rep-a" },
    );
    expect(queue.map((lead) => lead.id).sort()).toEqual(["mine", "pool"]);
  });
});
