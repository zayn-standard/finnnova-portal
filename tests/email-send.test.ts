import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const appendEmailLog = vi.fn();
const insert = vi.fn(async () => ({ error: null }));
const rpc = vi.fn(async () => ({ data: false, error: null }));
const resendSend = vi.fn(async () => ({ data: { id: "msg_1" }, error: null }));

vi.mock("@/lib/data/phase2-store", () => ({ appendEmailLog: (...args: unknown[]) => appendEmailLog(...args) }));
vi.mock("@/lib/supabase/env", () => ({ isDemoMode: () => false }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({ rpc, from: () => ({ insert }) }),
}));
vi.mock("resend", () => ({ Resend: class { emails = { send: resendSend }; } }));

describe("sendPortalEmail in production mode", () => {
  beforeEach(() => {
    appendEmailLog.mockReset();
    insert.mockClear();
    resendSend.mockClear();
    // Simulate Vercel's read-only filesystem: any write to the demo store throws.
    appendEmailLog.mockRejectedValue(Object.assign(new Error("EROFS: read-only file system"), { code: "EROFS" }));
  });
  afterEach(() => {
    delete process.env.RESEND_API_KEY;
    delete process.env.RESEND_FROM_EMAIL;
  });

  it("never touches the on-disk demo store and never throws when no Resend key is set", async () => {
    const { sendPortalEmail } = await import("@/lib/email/send");
    const result = await sendPortalEmail({ to: "iso@example.com", template: "iso_agreement_copy", body: "Signed." });
    expect(result.status).toBe("logged_demo");
    expect(appendEmailLog).not.toHaveBeenCalled();
    expect(insert).toHaveBeenCalledTimes(1);
  });

  it("sends through Resend and logs to the database, never to disk", async () => {
    process.env.RESEND_API_KEY = "re_test";
    process.env.RESEND_FROM_EMAIL = "FinNova Relief <hello@mail.finnnovarelief.com>";
    const { sendPortalEmail } = await import("@/lib/email/send");
    const result = await sendPortalEmail({ to: "iso@example.com", template: "iso_agreement_copy", body: "Signed." });
    expect(result).toEqual({ status: "sent", providerMessageId: "msg_1" });
    expect(resendSend).toHaveBeenCalledTimes(1);
    expect(appendEmailLog).not.toHaveBeenCalled();
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ template_key: "iso_agreement_copy", status: "sent" }));
  });

  it("still resolves when the database log insert fails", async () => {
    process.env.RESEND_API_KEY = "re_test";
    process.env.RESEND_FROM_EMAIL = "FinNova Relief <hello@mail.finnnovarelief.com>";
    insert.mockRejectedValueOnce(new Error("db down"));
    const { sendPortalEmail } = await import("@/lib/email/send");
    await expect(
      sendPortalEmail({ to: "iso@example.com", template: "iso_agreement_signed", body: "x" }),
    ).resolves.toEqual({ status: "sent", providerMessageId: "msg_1" });
  });
});
