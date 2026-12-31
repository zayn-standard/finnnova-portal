import { describe, expect, it } from "vitest";
import {
  PARTNER_DEAL_DUPLICATE_WINDOW_MS,
  looksLikeDuplicate,
  normalizePhoneDigits,
  type ExistingMerchantRow,
} from "@/lib/iso/partner-deals";

const NOW = Date.parse("2026-12-31T12:00:00.000Z");
const OLD = new Date(NOW - 2 * 60 * 60 * 1000).toISOString();
const FRESH = new Date(NOW - 2 * 60 * 1000).toISOString();

function row(overrides: Partial<ExistingMerchantRow> & { id: string }): ExistingMerchantRow {
  return {
    iso_id: null,
    legal_business_name: "Existing Co",
    business_email_normalized: null,
    owner_email_normalized: null,
    business_phone: null,
    owner_phone: null,
    created_at: OLD,
    ...overrides,
  };
}

describe("normalizePhoneDigits", () => {
  it("keeps only digits", () => {
    expect(normalizePhoneDigits("(305) 555-0144")).toBe("3055550144");
    expect(normalizePhoneDigits("+1 305.555.0144")).toBe("13055550144");
    expect(normalizePhoneDigits(null)).toBe("");
    expect(normalizePhoneDigits(undefined)).toBe("");
  });
});

describe("looksLikeDuplicate", () => {
  it("matches on business email regardless of case", () => {
    const existing = row({ id: "a", business_email_normalized: "owner@example.com" });
    expect(looksLikeDuplicate({ email: "Owner@Example.com", phone: "" }, [existing], NOW)?.id).toBe("a");
  });

  it("matches on owner email too", () => {
    const existing = row({ id: "b", owner_email_normalized: "owner@example.com" });
    expect(looksLikeDuplicate({ email: "owner@example.com", phone: "" }, [existing], NOW)?.id).toBe("b");
  });

  it("matches on digits-only phone across formatting and either phone column", () => {
    const business = row({ id: "c", business_phone: "305-555-0144" });
    const owner = row({ id: "d", owner_phone: "(305) 555 0144" });
    expect(looksLikeDuplicate({ email: "new@example.com", phone: "3055550144" }, [business], NOW)?.id).toBe("c");
    expect(looksLikeDuplicate({ email: "new@example.com", phone: "+1 (305) 555-0144".slice(3) }, [owner], NOW)?.id).toBe("d");
  });

  it("ignores rows created inside the ten-minute window (those are repeat presses)", () => {
    const fresh = row({ id: "e", business_email_normalized: "owner@example.com", created_at: FRESH });
    expect(looksLikeDuplicate({ email: "owner@example.com", phone: "" }, [fresh], NOW)).toBeNull();
    const boundary = row({
      id: "f",
      business_email_normalized: "owner@example.com",
      created_at: new Date(NOW - PARTNER_DEAL_DUPLICATE_WINDOW_MS - 1).toISOString(),
    });
    expect(looksLikeDuplicate({ email: "owner@example.com", phone: "" }, [boundary], NOW)?.id).toBe("f");
  });

  it("returns the oldest match when several exist", () => {
    const older = row({ id: "old", business_email_normalized: "owner@example.com", created_at: new Date(NOW - 3 * 24 * 60 * 60 * 1000).toISOString() });
    const newer = row({ id: "new", owner_phone: "3055550144" });
    const picked = looksLikeDuplicate({ email: "owner@example.com", phone: "305 555 0144" }, [newer, older], NOW);
    expect(picked?.id).toBe("old");
  });

  it("does not match on empty email or short phone fragments", () => {
    const blankEmail = row({ id: "g", business_email_normalized: "" });
    const shortPhone = row({ id: "h", business_phone: "555" });
    expect(looksLikeDuplicate({ email: "", phone: "555" }, [blankEmail, shortPhone], NOW)).toBeNull();
  });

  it("returns null when nothing matches", () => {
    const other = row({ id: "i", business_email_normalized: "someone@else.com", business_phone: "7865550100" });
    expect(looksLikeDuplicate({ email: "owner@example.com", phone: "3055550144" }, [other], NOW)).toBeNull();
  });
});
