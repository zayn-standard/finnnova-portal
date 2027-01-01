import { describe, expect, it } from "vitest";
import { csvToRecords, parseCsv } from "@/lib/leads/csv";
import { importLeadSheet, mapLeadRow, parsePositions } from "@/lib/leads/import";

describe("parseCsv", () => {
  it("handles quoted commas, doubled quotes, line breaks in cells and CRLF", () => {
    const rows = parseCsv('a,b,c\r\n"x, y","say ""hi""","line1\nline2"\r\n');
    expect(rows).toEqual([["a", "b", "c"], ["x, y", 'say "hi"', "line1\nline2"]]);
  });
  it("drops blank lines and a BOM", () => {
    const table = csvToRecords("\uFEFFName,State\n\nAcme,TX\n");
    expect(table.header).toEqual(["Name", "State"]);
    expect(table.rows).toEqual([{ Name: "Acme", State: "TX" }]);
  });
});

const HEADER = [
  "Importance Rank", "Tier", "Score", "State", "Merchant (legal name)", "DBA", "City", "ZIP", "Consolidation Fit", "Fit Notes",
  "Avg True Monthly Revenue", "Active Positions", "Weekly Debt Service", "Any Bouncing Payments", "Positions (funder: payment)",
  "Total Funded (listed)", "Est. Balance Total (listed)", "Distress Signals", "Industry", "Owner", "Phone (app)", "Email (app)",
  "Phone (web)", "Website", "Email (web)", "Owner Phone (skip trace)", "Owner Phone Flags (skip trace)", "Owner Phone 2 (skip trace)",
  "Owner Phone 2 Flags (skip trace)", "Owner Email (skip trace)", "Skip Trace Status", "Needs Review",
];

function row(values: Record<string, string>): string {
  return HEADER.map((key) => {
    const value = values[key] ?? "";
    return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
  }).join(",");
}

const SAMPLE = [
  HEADER.join(","),
  row({
    "Importance Rank": "4", Tier: "A", Score: "95", State: "nc", "Merchant (legal name)": "MLS FLOORING INC", City: "Charlotte", ZIP: "28277",
    "Consolidation Fit": "strong", "Avg True Monthly Revenue": "513,338", "Active Positions": "8", "Weekly Debt Service": "48,852",
    "Any Bouncing Payments": "No", "Positions (funder: payment)": "Union Funding Source: $8750.0 weekly | Sq Advance LLC: $6557.82 weekly",
    "Total Funded (listed)": "537,600", "Est. Balance Total (listed)": "1,511,375", Owner: "Mario Sloof", Website: "mlspolishing.com",
    "Owner Phone (skip trace)": "(704) 600-5737", "Owner Phone Flags (skip trace)": "Mobile", "Owner Phone 2 (skip trace)": "704-600-5737",
    "Owner Phone 2 Flags (skip trace)": "Mobile DNC", "Owner Email (skip trace)": "MSloof@Example.com", "Email (web)": "info@example.com",
    "Skip Trace Status": "found - verify (mailing state differs)", "Needs Review": "application NC but statements SC",
  }),
  row({ "Importance Rank": "5", State: "", "Merchant (legal name)": "" }),
  row({ "Importance Rank": "6", State: "TX", "Merchant (legal name)": "Litigious LLC", "Skip Trace Status": "found - TCPA litigator, phones withheld" }),
].join("\n");

describe("importLeadSheet", () => {
  it("maps the by-importance sheet into lead rows", () => {
    const result = importLeadSheet(SAMPLE, "First drop");
    if ("error" in result) throw new Error(result.error);
    expect(result.rows).toHaveLength(2);
    expect(result.skipped).toEqual([{ row: 3, reason: "No legal name" }]);
    const lead = result.rows[0];
    expect(lead.sourceKey).toBe("list:first-drop:4");
    expect(lead.state).toBe("NC");
    expect(lead.avgMonthlyRevenue).toBe(513338);
    expect(lead.estBalanceTotal).toBe(1511375);
    expect(lead.bouncingPayments).toBe(false);
    expect(lead.website).toBe("https://mlspolishing.com");
    // The second skip-trace number is the same number, so it folds into one entry.
    expect(lead.phones).toEqual([{ number: "+17046005737", label: "owner", source: "skip_trace", flags: ["mobile"], bad: false }]);
    expect(lead.emails.map((email) => email.address)).toEqual(["msloof@example.com", "info@example.com"]);
    expect(lead.tcpaLitigator).toBe(false);
    expect(result.rows[1].tcpaLitigator).toBe(true);
  });

  it("refuses a sheet without the required columns", () => {
    expect(importLeadSheet("Name,Phone\nAcme,555", "x")).toEqual({ error: "The sheet is missing the Merchant (legal name) and State columns." });
  });

  it("falls back to the name when there is no rank", () => {
    const mapped = mapLeadRow({ "Merchant (legal name)": "Acme Co.", State: "TX" }, "Drop 2");
    expect("sourceKey" in mapped && mapped.sourceKey).toBe("list:drop-2:acme-co");
  });
});

describe("parsePositions", () => {
  it("splits funders and payments", () => {
    expect(parsePositions("Union Funding Source: $8750.0 weekly | Sq Advance LLC: $6557.82 weekly | Odd entry")).toEqual([
      { funder: "Union Funding Source", payment: 8750, cadence: "weekly" },
      { funder: "Sq Advance LLC", payment: 6557.82, cadence: "weekly" },
      { funder: "Odd entry", payment: null, cadence: null },
    ]);
  });
});
