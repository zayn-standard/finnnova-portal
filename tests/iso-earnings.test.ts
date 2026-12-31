import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import type { Phase2Commission } from "@/lib/data/phase2-store";
import {
  buildEarningsRows,
  earningsMonthLabel,
  entriesForMonth,
  monthsWithActivity,
  totalShare,
} from "@/lib/data/iso-earnings";
import { statementCsv, statementFilename, statementPdf, statementTotals } from "@/lib/statements/export";

const ISO = "11111111-1111-4111-8111-111111111111";
const ACTIVE = "44444444-4444-4444-8444-444444444444";
const ENROLLING = "55555555-5555-4555-8555-555555555555";

function entry(overrides: Partial<Phase2Commission> & Pick<Phase2Commission, "id" | "merchantId" | "amount">): Phase2Commission {
  return {
    isoId: ISO,
    paymentId: null,
    feeCollected: 396,
    rate: 0.2,
    entryType: "accrual",
    status: "earned",
    occurredAt: "2026-12-08T15:00:00.000Z",
    ...overrides,
  };
}

const files = [
  { id: ACTIVE, name: "Active Demo LLC", stage: "active", programFee: 17600 },
  { id: ENROLLING, name: "Enrolling Demo LLC", stage: "enrolling", programFee: null },
];

const entries: Phase2Commission[] = [
  entry({ id: "c1", merchantId: ACTIVE, amount: 79.2, status: "paid", occurredAt: "2026-11-24T15:00:00.000Z" }),
  entry({ id: "c2", merchantId: ACTIVE, amount: 79.2, occurredAt: "2026-12-01T15:00:00.000Z" }),
  entry({ id: "c3", merchantId: ACTIVE, amount: 79.2, occurredAt: "2026-12-08T15:00:00.000Z" }),
  entry({ id: "c4", merchantId: ACTIVE, amount: -79.2, entryType: "reversal", occurredAt: "2026-12-09T15:00:00.000Z" }),
  entry({ id: "c5", merchantId: ENROLLING, amount: 50, feeCollected: 250, occurredAt: "2026-10-02T15:00:00.000Z" }),
];

describe("buildEarningsRows", () => {
  it("nets accruals, reversals and paid amounts per deal", () => {
    const rows = buildEarningsRows(entries, files, 0.2);
    const active = rows.find((row) => row.merchantId === ACTIVE);
    expect(active).toBeDefined();
    expect(active?.name).toBe("Active Demo LLC");
    expect(active?.stage).toBe("active");
    // three payments of 396 collected, one returned
    expect(active?.feesCollected).toBe(792);
    expect(active?.share).toBe(158.4);
    expect(active?.paid).toBe(79.2);
    expect(active?.owed).toBe(79.2);
    // (17600 - 792) * 0.2
    expect(active?.upcomingEstimate).toBe(3361.6);
    expect(active?.rate).toBe(0.2);
  });

  it("sorts by share, highest first", () => {
    const rows = buildEarningsRows(entries, files, 0.2);
    expect(rows.map((row) => row.merchantId)).toEqual([ACTIVE, ENROLLING]);
  });

  it("leaves the estimate null when the program fee is unknown", () => {
    const rows = buildEarningsRows(entries, files, 0.2);
    const enrolling = rows.find((row) => row.merchantId === ENROLLING);
    expect(enrolling?.upcomingEstimate).toBeNull();
    expect(enrolling?.share).toBe(50);
    expect(enrolling?.owed).toBe(50);
  });

  it("leaves the estimate null when the rate is unknown", () => {
    const rows = buildEarningsRows(entries, files, null);
    expect(rows.every((row) => row.upcomingEstimate === null)).toBe(true);
  });

  it("never reports a negative owed amount", () => {
    const rows = buildEarningsRows(
      [
        entry({ id: "p1", merchantId: ACTIVE, amount: 79.2, status: "paid" }),
        entry({ id: "r1", merchantId: ACTIVE, amount: -79.2, entryType: "reversal" }),
      ],
      files,
      0.2,
    );
    expect(rows[0].share).toBe(0);
    expect(rows[0].owed).toBe(0);
  });

  it("falls back to a plain label when the deal is not in the partner's files", () => {
    const rows = buildEarningsRows([entry({ id: "x", merchantId: "unknown-id", amount: 10 })], files, 0.2);
    expect(rows[0].name).toBe("Deal");
    expect(rows[0].upcomingEstimate).toBeNull();
  });
});

describe("monthly statements", () => {
  it("lists months with activity, newest first", () => {
    expect(monthsWithActivity(entries)).toEqual(["2026-12", "2026-11", "2026-10"]);
  });

  it("filters entries to one month", () => {
    expect(entriesForMonth(entries, "2026-12").map((row) => row.id)).toEqual(["c2", "c3", "c4"]);
    expect(totalShare(buildEarningsRows(entriesForMonth(entries, "2026-12"), files, 0.2))).toBe(79.2);
  });

  it("labels a month in words", () => {
    expect(earningsMonthLabel("2026-12")).toBe("December 2026");
    expect(earningsMonthLabel("nope")).toBe("nope");
  });

  it("names the download after the period", () => {
    expect(statementFilename("2026-12", "csv")).toBe("finnova-partner-statement-2026-12.csv");
    expect(statementFilename(null, "pdf")).toBe("finnova-partner-statement-all-time.pdf");
  });
});

describe("statement export", () => {
  it("writes deal fee, share and paid rows to CSV", () => {
    const csv = statementCsv(buildEarningsRows(entries, files, 0.2));
    expect(csv.split("\n")[0]).toBe("deal,fees_collected,rate,your_share,paid");
    expect(csv).toContain("Active Demo LLC,792.00,0.2,158.40,79.20");
    expect(csv).toContain("Enrolling Demo LLC,250.00,0.2,50.00,0.00");
  });

  it("quotes deal names that contain commas", () => {
    const csv = statementCsv(buildEarningsRows([entry({ id: "q", merchantId: ACTIVE, amount: 1 })], [{ ...files[0], name: "Smith, Jones LLC" }], 0.2));
    expect(csv).toContain('"Smith, Jones LLC",396.00');
  });

  it("totals the statement", () => {
    const totals = statementTotals(buildEarningsRows(entries, files, 0.2));
    expect(totals.feesCollected).toBe(1042);
    expect(totals.commissionAmount).toBe(208.4);
    expect(totals.paidAmount).toBe(79.2);
    expect(totals.netDue).toBe(129.2);
  });

  it("renders a PDF and adds pages when the table runs long", async () => {
    const many = Array.from({ length: 80 }, (_, index) =>
      entry({ id: `m${index}`, merchantId: `merchant-${index}`, amount: 10 + index }),
    );
    const manyFiles = many.map((row, index) => ({ id: row.merchantId, name: `Deal ${index}`, stage: "active", programFee: 1000 }));
    const bytes = await statementPdf(buildEarningsRows(many, manyFiles, 0.2), {
      month: "2026-12",
      partnerName: "Founding ISO",
      generatedAt: new Date("2026-12-31T00:00:00.000Z"),
    });
    expect(Buffer.from(bytes).subarray(0, 4).toString("latin1")).toBe("%PDF");
    const parsed = await PDFDocument.load(bytes);
    expect(parsed.getPageCount()).toBeGreaterThan(1);
  });
});
