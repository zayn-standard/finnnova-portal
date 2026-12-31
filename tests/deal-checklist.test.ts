import { describe, expect, it } from "vitest";
import { checklistSummary, dealChecklist } from "@/lib/iso/deal-checklist";

describe("the complete-file checklist", () => {
  it("counts the application once the client is past the started stage", () => {
    const started = dealChecklist({ merchantStatus: "started", documentTypes: [] });
    expect(started.find((item) => item.key === "application")?.received).toBe(false);
    const qualified = dealChecklist({ merchantStatus: "qualified", documentTypes: [] });
    expect(qualified.find((item) => item.key === "application")?.received).toBe(true);
  });
  it("matches uploads by document type and ignores unrelated ones", () => {
    const items = dealChecklist({ merchantStatus: "qualified", documentTypes: ["bank_statements", "other"] });
    expect(items.find((item) => item.key === "bank_statements")?.received).toBe(true);
    expect(items.find((item) => item.key === "funding_contracts")?.received).toBe(false);
    expect(items.find((item) => item.key === "debt_schedule")?.received).toBe(false);
  });
  it("summarises what is still missing without blocking anything", () => {
    const summary = checklistSummary(dealChecklist({ merchantStatus: "qualified", documentTypes: ["bank_statements"] }));
    expect(summary.received).toBe(2);
    expect(summary.total).toBe(4);
    expect(summary.complete).toBe(false);
    expect(summary.missing).toEqual(["Funding contracts", "Debt schedule"]);
  });
  it("is complete with all four", () => {
    const summary = checklistSummary(
      dealChecklist({ merchantStatus: "enrolling", documentTypes: ["bank_statements", "funding_contracts", "debt_schedule"] }),
    );
    expect(summary.complete).toBe(true);
    expect(summary.missing).toEqual([]);
  });
});
