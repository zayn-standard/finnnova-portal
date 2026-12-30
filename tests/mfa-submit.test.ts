import { describe, expect, it, vi } from "vitest";
import {
  MFA_CODE_ERROR,
  challengeStaffFactor,
  createMfaSubmitGate,
  mfaPortalPath,
  verifyStaffMfaCode,
  type MfaApi,
} from "@/lib/auth/mfa-submit";

function mockMfa(overrides: Partial<MfaApi> = {}) {
  return {
    challenge: vi.fn<MfaApi["challenge"]>(async () => ({
      data: { id: "challenge-1" },
      error: null,
    })),
    verify: vi.fn<MfaApi["verify"]>(async () => ({ data: { ok: true }, error: null })),
    getAuthenticatorAssuranceLevel: vi.fn<MfaApi["getAuthenticatorAssuranceLevel"]>(async () => ({
      data: { currentLevel: "aal1" },
      error: null,
    })),
    ...overrides,
  };
}

describe("staff MFA submit", () => {
  it("creates one challenge for one verify", async () => {
    const mfa = mockMfa();
    const result = await verifyStaffMfaCode(
      { auth: { mfa, refreshSession: vi.fn(async () => ({})) } },
      { factorId: "factor-1", code: "123456" },
    );
    expect(result).toEqual({ ok: true });
    expect(mfa.challenge).toHaveBeenCalledTimes(1);
  });

  it("does not start a second challenge while the first submit is in flight", async () => {
    const mfa = mockMfa({
      challenge: vi.fn<MfaApi["challenge"]>(
        () =>
          new Promise((resolve) => {
            setTimeout(() => resolve({ data: { id: "challenge-1" }, error: null }), 20);
          }),
      ),
    });
    const gate = createMfaSubmitGate();
    const client = { auth: { mfa, refreshSession: vi.fn(async () => ({})) } };
    const [first, second] = await Promise.all([
      gate.run(() => verifyStaffMfaCode(client, { factorId: "factor-1", code: "123456" })),
      gate.run(() => verifyStaffMfaCode(client, { factorId: "factor-1", code: "123456" })),
    ]);
    expect(first).toEqual({ ok: true });
    expect(second).toEqual({ ok: true });
    expect(mfa.challenge).toHaveBeenCalledTimes(1);
  });

  it("retries a challenge once after a 5xx", async () => {
    const challenge = vi
      .fn()
      .mockResolvedValueOnce({
        data: null,
        error: { status: 504, message: "Unexpected failure, please check server logs" },
      })
      .mockResolvedValueOnce({ data: { id: "challenge-2" }, error: null });
    const result = await challengeStaffFactor({ ...mockMfa(), challenge }, "factor-1");
    expect(result.challengeId).toBe("challenge-2");
    expect(challenge).toHaveBeenCalledTimes(2);
  });

  it("treats an already verified session as success even if a later call fails", async () => {
    const mfa = mockMfa({
      challenge: vi.fn(async () => ({
        data: null,
        error: { status: 500, message: "Unexpected failure, please check server logs" },
      })),
      getAuthenticatorAssuranceLevel: vi
        .fn()
        .mockResolvedValueOnce({ data: { currentLevel: "aal1" }, error: null })
        .mockResolvedValue({ data: { currentLevel: "aal2" }, error: null }),
    });
    const result = await verifyStaffMfaCode(
      { auth: { mfa, refreshSession: vi.fn(async () => ({})) } },
      { factorId: "factor-1", code: "123456" },
    );
    expect(result).toEqual({ ok: true });
  });

  it("hides raw Supabase errors", async () => {
    const mfa = mockMfa({
      verify: vi.fn(async () => ({
        data: null,
        error: { status: 400, message: "Unexpected failure, please check server logs" },
      })),
    });
    const result = await verifyStaffMfaCode(
      { auth: { mfa, refreshSession: vi.fn(async () => ({})) } },
      { factorId: "factor-1", code: "000000" },
    );
    expect(result).toEqual({ ok: false, error: MFA_CODE_ERROR });
  });

  it("sends an already verified admin to the admin portal", () => {
    expect(mfaPortalPath("admin", null)).toBe("/admin");
    expect(mfaPortalPath("admin", "/admin/program")).toBe("/admin/program");
    expect(mfaPortalPath("staff", "/mfa")).toBe("/staff");
  });
});
