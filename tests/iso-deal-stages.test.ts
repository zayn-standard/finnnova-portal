import { describe, expect, it } from "vitest";
import { dealStageFromRow } from "@/lib/data/iso-deals";
import {
  DEFAULT_DECLINE_REASON_TEXT,
  FILE_STAGES,
  OFF_PIPELINE_STAGES,
  PIPELINE_STAGES,
  declineReasonText,
  stageExplainer,
  stageLabel,
  stageRank,
} from "@/lib/iso/stages";

describe("partner deal stages", () => {
  it("places declined between qualified and enrolling, off the pipeline strip", () => {
    const keys = FILE_STAGES.map((stage) => stage.key);
    expect(keys.indexOf("declined")).toBe(keys.indexOf("qualified") + 1);
    expect(keys.indexOf("enrolling")).toBe(keys.indexOf("declined") + 1);
    expect(OFF_PIPELINE_STAGES).toContain("declined");
    expect(PIPELINE_STAGES).toEqual(["started", "qualified", "enrolling", "active"]);
    expect(stageLabel("declined")).toBe("Not a fit");
    expect(stageRank("declined")).toBeGreaterThan(stageRank("qualified"));
  });

  it("explains every stage with an owner for the next step", () => {
    for (const stage of FILE_STAGES) {
      const explainer = stageExplainer(stage.key);
      expect(explainer.missing.length).toBeGreaterThan(0);
      expect(["client", "FinNova", "you", "done"]).toContain(explainer.nextOwner);
    }
    expect(stageExplainer("started").nextOwner).toBe("client");
    expect(stageExplainer("active").nextOwner).toBe("done");
    expect(stageExplainer("something_else").missing).toBe(stageExplainer("started").missing);
  });

  it("turns decline codes into polite sentences and falls back for unknown codes", () => {
    expect(declineReasonText("restricted_state")).toContain("Washington");
    expect(declineReasonText("minimum_debt")).toContain("$50,000");
    expect(declineReasonText("below_minimum")).toBe(declineReasonText("minimum_debt"));
    expect(declineReasonText("ineligible_debt")).toContain("secured or personal");
    expect(declineReasonText("other_program")).toContain("another relief program");
    expect(declineReasonText("prior_decline")).toContain("reviewed before");
    expect(declineReasonText("mystery")).toBe(DEFAULT_DECLINE_REASON_TEXT);
    expect(declineReasonText(null)).toBe(DEFAULT_DECLINE_REASON_TEXT);
  });

  it("computes the partner stage the same way the database view does", () => {
    expect(dealStageFromRow("declined", "active")).toBe("declined");
    expect(dealStageFromRow("started", "qualified")).toBe("started");
    expect(dealStageFromRow("qualified", "qualified")).toBe("qualified");
    expect(dealStageFromRow("qualified_override", "qualified")).toBe("qualified");
    expect(dealStageFromRow("needs_review", "qualified")).toBe("qualified");
    expect(dealStageFromRow("qualified", "enrolling")).toBe("enrolling");
    expect(dealStageFromRow("qualified", "active")).toBe("active");
    expect(dealStageFromRow("qualified", "hold")).toBe("hold");
    expect(dealStageFromRow(null, null)).toBe("started");
  });
});
