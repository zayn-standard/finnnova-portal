import { describe, expect, it } from "vitest";
import { formatLeadNotification, leadNotifyRecipients, normalizeLeadSource } from "@/lib/leads/notify";

describe("leadNotifyRecipients", () => {
  it("defaults to Zayn and Jana", () => {
    expect(leadNotifyRecipients(undefined)).toEqual(["zayn@finnnovarelief.com", "jana@finnnovarelief.com"]);
    expect(leadNotifyRecipients("")).toEqual(["zayn@finnnovarelief.com", "jana@finnnovarelief.com"]);
  });
  it("parses, lowercases, de-duplicates, and drops junk", () => {
    expect(leadNotifyRecipients("A@x.com, b@y.com; A@X.com not-an-email")).toEqual(["a@x.com", "b@y.com"]);
  });
});

describe("formatLeadNotification", () => {
  it("lists every field and the admin link", () => {
    const body = formatLeadNotification(
      {
        fullName: "Pat Owner",
        email: "pat@example.com",
        phone: "555-0100",
        businessName: "Pat's Deli",
        preferredTimes: "Tue 2pm",
        notes: null,
        callConsent: true,
        textConsent: false,
        source: "jana",
        receivedAt: new Date("2026-12-30T15:00:00Z"),
      },
      "https://finnnovarelief.com",
    );
    expect(body).toContain("Name: Pat Owner");
    expect(body).toContain("Business: Pat's Deli");
    expect(body).toContain("Phone: 555-0100");
    expect(body).toContain("Notes: None");
    expect(body).toContain("OK to call: Yes");
    expect(body).toContain("OK to text: No");
    expect(body).toContain("Source: jana");
    expect(body).toContain("https://finnnovarelief.com/admin/leads");
  });
});

describe("normalizeLeadSource", () => {
  it("accepts short tags and rejects anything else", () => {
    expect(normalizeLeadSource("Jana")).toBe("jana");
    expect(normalizeLeadSource("iso_link-2")).toBe("iso_link-2");
    expect(normalizeLeadSource("<script>")).toBeNull();
    expect(normalizeLeadSource("a".repeat(41))).toBeNull();
    expect(normalizeLeadSource(42)).toBeNull();
  });
});
