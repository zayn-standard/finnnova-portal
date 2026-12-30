import { describe, expect, it } from "vitest";
import {
  ACTIVE_DISCLOSURE_BODY,
  ACTIVE_DISCLOSURE_TITLE,
  ACTIVE_DISCLOSURE_VERSION,
  MAILING_ADDRESS_TOKEN,
  renderDisclosureBody,
} from "@/lib/enrollment/disclosures";

describe("enrollment disclosure v1.0", () => {
  it("keeps the approved title, version, and mailing-address token", () => {
    expect(ACTIVE_DISCLOSURE_VERSION).toBe("v1.0");
    expect(ACTIVE_DISCLOSURE_TITLE).toBe("FinNova Relief Program Disclosure");
    expect(ACTIVE_DISCLOSURE_BODY).toContain(MAILING_ADDRESS_TOKEN);
    expect(ACTIVE_DISCLOSURE_BODY).toContain("Results vary.");
    expect(ACTIVE_DISCLOSURE_BODY).toContain("not a lender and not a law firm");
    expect(ACTIVE_DISCLOSURE_BODY).toContain("22%");
    expect(ACTIVE_DISCLOSURE_BODY).toContain("33%");
    expect(ACTIVE_DISCLOSURE_BODY).toContain("5 business days");
    expect(ACTIVE_DISCLOSURE_BODY).toContain("Washington, New Jersey, or Pennsylvania");
    expect(ACTIVE_DISCLOSURE_BODY).not.toMatch(/DRAFT|placeholder|pending attorney/i);
  });

  it("renders the mailing address and refuses to show the token", () => {
    expect(renderDisclosureBody(ACTIVE_DISCLOSURE_BODY, null)).toBeNull();
    const rendered = renderDisclosureBody(ACTIVE_DISCLOSURE_BODY, "Business mailing address on file");
    expect(rendered).toContain("Business mailing address on file");
    expect(rendered).not.toContain(MAILING_ADDRESS_TOKEN);
  });
});
