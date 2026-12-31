import { describe, expect, it } from "vitest";
import { buildCallList, buildScoreboard, recentMonths, type ManagerOption, type PartnerDeskPartner } from "@/lib/data/partner-desk";

const NOW = new Date("2026-12-31T15:00:00.000Z");
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 86_400_000).toISOString();

function partner(overrides: Partial<PartnerDeskPartner>): PartnerDeskPartner {
  return {
    id: "p",
    legalName: "Partner",
    displayName: null,
    email: "p@example.com",
    phone: null,
    status: "active",
    referralCode: "P1",
    tierCode: "founding",
    commissionRate: 0.2,
    agreementOnFile: true,
    w9OnFile: true,
    achOnFile: true,
    signupSource: null,
    createdAt: daysAgo(100),
    firstDealAt: null,
    lastDealAt: null,
    dealsSent: 0,
    enrolled: 0,
    managerId: "m1",
    managerName: "A",
    lastContactAt: null,
    lastKind: null,
    lastOutcome: null,
    nextContactAt: null,
    noAnswerStreak: 0,
    unresponsiveAt: null,
    segment: "never_sent",
    ...overrides,
  };
}

describe("the call list", () => {
  it("orders new partners first and filters by manager", () => {
    const list = buildCallList(
      [
        partner({ id: "quiet", segment: "quiet", firstDealAt: daysAgo(90), lastDealAt: daysAgo(40), nextContactAt: daysAgo(1) }),
        partner({ id: "new", segment: "new", createdAt: daysAgo(2) }),
        partner({ id: "busy", segment: "active", firstDealAt: daysAgo(30), lastDealAt: daysAgo(3), nextContactAt: daysAgo(1) }),
        partner({ id: "other", segment: "new", createdAt: daysAgo(1), managerId: "m2" }),
      ],
      "m1",
      NOW,
    );
    expect(list.map((item) => item.id)).toEqual(["new", "quiet"]);
    expect(list[0].reason).toBe("New partner. First call.");
  });
});

describe("the scoreboard", () => {
  const managers: ManagerOption[] = [
    { id: "m1", displayName: "A", profileId: null, active: true, bookingUrl: null },
    { id: "m2", displayName: "B", profileId: null, active: true, bookingUrl: null },
  ];
  it("counts partners, calls, conversations, deals and enrollments per manager per month", () => {
    const months = recentMonths(NOW, 2);
    expect(months).toEqual(["2026-12", "2026-11"]);
    const rows = buildScoreboard(
      managers,
      [
        { id: "p1", manager_id: "m1", created_at: "2026-12-05T00:00:00.000Z" },
        { id: "p2", manager_id: "m1", created_at: "2026-11-05T00:00:00.000Z" },
        { id: "p3", manager_id: "m2", created_at: "2026-12-20T00:00:00.000Z" },
      ],
      [
        { iso_id: "p1", created_at: "2026-12-10T00:00:00.000Z", enrolled_at: "2026-12-20T00:00:00.000Z", enrollment_status: "active" },
        { iso_id: "p2", created_at: "2026-11-10T00:00:00.000Z", enrolled_at: null, enrollment_status: "enrolling" },
        { iso_id: "p3", created_at: "2026-12-21T00:00:00.000Z", enrolled_at: null, enrollment_status: "started" },
      ],
      [
        { manager_id: "m1", kind: "call", outcome: "answered", occurred_at: "2026-12-02T00:00:00.000Z" },
        { manager_id: "m1", kind: "call", outcome: "no_answer", occurred_at: "2026-12-03T00:00:00.000Z" },
        { manager_id: "m1", kind: "note", outcome: null, occurred_at: "2026-12-03T00:00:00.000Z" },
        { manager_id: "m2", kind: "email", outcome: "booked", occurred_at: "2026-12-22T00:00:00.000Z" },
      ],
      months,
    );
    const a = rows.find((row) => row.managerId === "m1" && row.month === "2026-12");
    expect(a).toMatchObject({ partnersAssigned: 1, callsLogged: 2, conversations: 1, dealsSent: 1, enrolled: 1 });
    const aNov = rows.find((row) => row.managerId === "m1" && row.month === "2026-11");
    expect(aNov).toMatchObject({ partnersAssigned: 1, callsLogged: 0, dealsSent: 1, enrolled: 0 });
    const b = rows.find((row) => row.managerId === "m2" && row.month === "2026-12");
    expect(b).toMatchObject({ partnersAssigned: 1, callsLogged: 1, conversations: 1, dealsSent: 1, enrolled: 0 });
  });
});
