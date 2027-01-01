import { describe, expect, it } from "vitest";
import { foundingWelcomeLines, isFoundingRate } from "@/lib/partners/welcome";

describe("founding welcome", () => {
  it("applies at the founding rate and not below it", () => {
    expect(isFoundingRate(0.2)).toBe(true);
    expect(isFoundingRate(0.25)).toBe(true);
    expect(isFoundingRate(0.15)).toBe(false);
  });

  it("uses the partner's own rate and first name, with no em dashes", () => {
    const lines = foundingWelcomeLines("Dana Whitfield", 0.2);
    expect(lines[0]).toContain("Dana");
    expect(lines.join(" ")).toContain("20%");
    expect(lines.join(" ")).not.toMatch(/\u2014/);
    expect(lines.at(-1)).toMatch(/get you paid/);
  });
});
