import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { hashSigningToken, looksLikeSigningToken, newSigningToken, sha256Hex } from "@/lib/esign/tokens";
import { allSignersSigned, canSignNow, signersInTurn, signingDateStamp } from "@/lib/esign/rules";
import { appendCompletionCertificate, pdfPageCount, stampSignerFields } from "@/lib/esign/pdf";

const base = { envelope_id: "e", token_hash: null, token_expires_at: null, sent_at: null, viewed_at: null, signed_at: null, declined_at: null, decline_reason: null, consent_electronic: false, signature_kind: null, signature_name: null, signature_image_path: null, ip_address: null, user_agent: null, reminder_count: 0, last_reminded_at: null, created_at: "" };
const signer = (id: string, order: number, status: "pending" | "sent" | "viewed" | "signed" | "declined" = "sent", role: "signer" | "cc" = "signer") => ({ ...base, id, name: id, email: `${id}@example.com`, role, signing_order: order, status });

describe("signing tokens", () => {
  it("are long, url-safe, and only stored hashed", () => {
    const t = newSigningToken();
    expect(looksLikeSigningToken(t)).toBe(true);
    expect(hashSigningToken(t)).toHaveLength(64);
    expect(hashSigningToken(t)).not.toContain(t);
    expect(looksLikeSigningToken("short")).toBe(false);
  });
});

describe("signing order", () => {
  it("only the lowest unsigned order is in turn", () => {
    const list = [signer("a", 1, "signed"), signer("b", 2), signer("c", 2), signer("d", 3), signer("cc", 1, "pending", "cc")];
    expect(signersInTurn(list).map((s) => s.id)).toEqual(["b", "c"]);
    expect(allSignersSigned(list)).toBe(false);
  });
  it("is complete only when every signer (not cc) signed", () => {
    expect(allSignersSigned([signer("a", 1, "signed"), signer("cc", 1, "pending", "cc")])).toBe(true);
    expect(allSignersSigned([signer("cc", 1, "pending", "cc")])).toBe(false);
  });
  it("gates a signer by envelope state, turn, and link expiry", () => {
    const env = { status: "sent" as const, expires_at: null };
    const all = [signer("a", 1), signer("b", 2)];
    expect(canSignNow(env, all[0], all)).toEqual({ ok: true });
    expect(canSignNow(env, all[1], all)).toEqual({ ok: false, reason: "not_your_turn" });
    expect(canSignNow({ status: "voided", expires_at: null }, all[0], all)).toEqual({ ok: false, reason: "voided" });
    expect(canSignNow({ status: "sent", expires_at: "2000-01-01T00:00:00Z" }, all[0], all)).toEqual({ ok: false, reason: "expired" });
    expect(canSignNow(env, { ...all[0], token_expires_at: "2000-01-01T00:00:00Z" }, all)).toEqual({ ok: false, reason: "link_expired" });
    expect(canSignNow(env, signer("cc", 1, "sent", "cc"), all)).toEqual({ ok: false, reason: "cc_only" });
  });
  it("stamps dates in Eastern time", () => {
    expect(signingDateStamp(new Date("2026-12-31T03:30:00Z"))).toBe("12/30/2026");
  });
});

describe("pdf stamping", () => {
  it("stamps a signature, date, initials and checkbox and appends a certificate", async () => {
    const doc = await PDFDocument.create();
    doc.addPage([612, 792]);
    doc.addPage([612, 792]);
    const source = await doc.save();
    expect(await pdfPageCount(source)).toBe(2);
    const stamped = await stampSignerFields(source, {
      signerName: "Jordan Merchant",
      signerEmail: "jordan@example.com",
      signedAt: new Date("2026-12-30T15:00:00Z"),
      dateStamp: "12/30/2026",
      signatureKind: "typed",
      signatureImagePng: null,
      envelopeId: "0123456789abcdef",
      fields: [
        { kind: "signature", page: 2, x: 0.1, y: 0.8, width: 0.35, height: 0.06, value: "" },
        { kind: "date", page: 2, x: 0.6, y: 0.8, width: 0.2, height: 0.04, value: "" },
        { kind: "initials", page: 1, x: 0.8, y: 0.9, width: 0.08, height: 0.04, value: "" },
        { kind: "checkbox", page: 1, x: 0.1, y: 0.5, width: 0.02, height: 0.02, value: "true" },
        { kind: "text", page: 1, x: 0.1, y: 0.3, width: 0.3, height: 0.03, value: "Owner" },
      ],
    });
    expect(stamped.byteLength).toBeGreaterThan(source.byteLength);
    expect(await pdfPageCount(stamped)).toBe(2);
    const final = await appendCompletionCertificate(stamped, {
      envelopeId: "0123456789abcdef",
      title: "Enrollment agreement",
      sourceSha256: sha256Hex(source),
      pageCount: 2,
      sentAt: "Dec 30, 2026",
      completedAt: "Dec 30, 2026",
      signers: [{ name: "Jordan Merchant", email: "jordan@example.com", status: "signed", signatureKind: "typed", consent: true, viewedAt: "x", signedAt: "y", ipAddress: "203.0.113.9", userAgent: "Mozilla/5.0" }],
      events: Array.from({ length: 80 }, (_, i) => ({ at: `t${i}`, event: "viewed", who: "Jordan Merchant", ip: "203.0.113.9" })),
    });
    expect(await pdfPageCount(final)).toBeGreaterThanOrEqual(4);
    expect(sha256Hex(final)).not.toBe(sha256Hex(source));
  });
});
