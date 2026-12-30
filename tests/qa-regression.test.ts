import { afterEach, describe, expect, it, vi } from "vitest";
import { canAccessDocument, validateDocumentUpload } from "@/lib/documents/access";
import { evaluateIsoLevelUp } from "@/lib/iso/tiers";
import { qualificationFormSchema } from "@/lib/validation/qualification";
import type { PortalSession } from "@/lib/auth/session";
import { listedAdminEmails, listedStaffEmails } from "@/lib/auth/account-link";
import { MockEsignProvider } from "@/lib/esign/provider";
import { MockReliantClient } from "@/lib/reliant/client";
import { outreachUnlocked } from "@/lib/settlements/approval";
import { withinRefundWindow } from "@/lib/compliance/clocks";

const merchantSession: PortalSession = {
  userId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
  email: "merchant@example.com",
  fullName: "Merchant",
  role: "merchant",
  merchantId: "33333333-3333-4333-8333-333333333333",
  isoId: null,
  demo: false,
  aal: "aal1",
};

describe("QA regressions", () => {
  it("rejects phone numbers without 10 digits", () => {
    const result = qualificationFormSchema.shape.businessPhone.safeParse("abcdefghij");
    expect(result.success).toBe(false);
  });

  it("blocks cross-tenant document access", () => {
    expect(
      canAccessDocument(merchantSession, {
        merchantId: "55555555-5555-4555-8555-555555555555",
        isoId: null,
      }),
    ).toBe(false);
    expect(
      canAccessDocument(merchantSession, {
        merchantId: merchantSession.merchantId,
        isoId: null,
      }),
    ).toBe(true);
  });

  it("rejects executable uploads", () => {
    const file = new File(["MZ"], "bad.exe", { type: "application/x-msdownload" });
    expect(validateDocumentUpload(file).ok).toBe(false);
  });

  it("caps ISO commission at 30 percent", () => {
    const result = evaluateIsoLevelUp({
      startingRate: 0.4,
      currentRate: 0.4,
      currentTier: "starting_offer",
      activeEnrollmentCount: 20,
      trainingCompleted: true,
      trainingGateEnabled: true,
      graceDays: 90,
      tierHeldUntil: null,
    });
    expect(result.commissionRate).toBeLessThanOrEqual(0.3);
  });
});

describe("review regressions", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("reads admin bootstrap emails from the environment", () => {
    vi.stubEnv("FINNOVA_ADMIN_EMAILS", " Owner@Example.com, other@example.com ");
    expect(listedAdminEmails()).toEqual(["owner@example.com", "other@example.com"]);
  });

  it("reads staff bootstrap emails and never downgrades a listed admin", () => {
    vi.stubEnv("FINNOVA_ADMIN_EMAILS", "owner@example.com");
    vi.stubEnv("FINNOVA_STAFF_EMAILS", " Ops@Example.com, owner@example.com ,");
    expect(listedStaffEmails()).toEqual(["ops@example.com"]);
  });

  it("keeps mock e-sign and Reliant pending in production without credentials", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("ESIGN_API_KEY", "");
    vi.stubEnv("RELIANT_API_KEY", "");
    const esign = new MockEsignProvider();
    const packet = await esign.createPacket({ merchantId: "merchant-1", includesCitadel: false });
    const signed = await esign.markCompleted(packet.envelopeId);
    expect(signed.status).toBe("pending");
    const reliant = new MockReliantClient();
    const account = await reliant.createAccount({
      merchantId: "merchant-1",
      weeklyAmount: 2500,
      achDay: "Monday",
    });
    const confirmed = await reliant.confirmAccount(account.accountId);
    expect(confirmed.status).toBe("pending");
  });

  it("unlocks outreach after a cleared draft and a closed refund window", () => {
    const signedAt = new Date("2026-12-01T00:00:00.000Z");
    const later = new Date("2026-12-20T00:00:00.000Z");
    expect(withinRefundWindow(signedAt, later)).toBe(false);
    expect(
      outreachUnlocked({
        enrollmentSigned: true,
        firstDraftCleared: true,
        refundWindowClosed: !withinRefundWindow(signedAt, later),
        rule: "cleared_draft_and_window",
      }),
    ).toBe(true);
  });
});

