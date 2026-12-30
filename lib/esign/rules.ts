import type { EsignEnvelopeRow, EsignSignerRow } from "@/lib/esign/types";

/** Pure decisions about an envelope, shared by routes and tests. */

export function signersInTurn<T extends Pick<EsignSignerRow, "role" | "signing_order" | "status">>(signers: T[]): T[] {
  const open = signers.filter((s) => s.role === "signer" && s.status !== "signed" && s.status !== "declined");
  if (!open.length) return [];
  const order = Math.min(...open.map((s) => s.signing_order));
  return open.filter((s) => s.signing_order === order);
}

export function allSignersSigned(signers: Pick<EsignSignerRow, "role" | "status">[]) {
  const required = signers.filter((s) => s.role === "signer");
  return required.length > 0 && required.every((s) => s.status === "signed");
}

export function isEnvelopeExpired(envelope: Pick<EsignEnvelopeRow, "expires_at" | "status">, now = new Date()) {
  if (envelope.status !== "sent") return false;
  return Boolean(envelope.expires_at && new Date(envelope.expires_at).getTime() < now.getTime());
}

export type SigningGate =
  | { ok: true }
  | { ok: false; reason: "voided" | "completed" | "declined" | "expired" | "not_sent" | "already_signed" | "not_your_turn" | "cc_only" | "link_expired" };

export function canSignNow(
  envelope: Pick<EsignEnvelopeRow, "status" | "expires_at">,
  signer: Pick<EsignSignerRow, "id" | "role" | "status" | "signing_order" | "token_expires_at">,
  allSigners: Pick<EsignSignerRow, "id" | "role" | "signing_order" | "status">[],
  now = new Date(),
): SigningGate {
  if (envelope.status === "voided") return { ok: false, reason: "voided" };
  if (envelope.status === "completed") return { ok: false, reason: "completed" };
  if (envelope.status === "declined") return { ok: false, reason: "declined" };
  if (envelope.status === "expired" || isEnvelopeExpired(envelope, now)) return { ok: false, reason: "expired" };
  if (envelope.status !== "sent") return { ok: false, reason: "not_sent" };
  if (signer.role === "cc") return { ok: false, reason: "cc_only" };
  if (signer.status === "signed") return { ok: false, reason: "already_signed" };
  if (signer.token_expires_at && new Date(signer.token_expires_at).getTime() < now.getTime()) {
    return { ok: false, reason: "link_expired" };
  }
  const turn = signersInTurn(allSigners);
  if (!turn.some((s) => s.id === signer.id)) return { ok: false, reason: "not_your_turn" };
  return { ok: true };
}

export const SIGNING_GATE_COPY: Record<Exclude<SigningGate, { ok: true }>["reason"], string> = {
  voided: "This document was voided by the sender and can no longer be signed.",
  completed: "This document is already fully signed. A copy was emailed to every party.",
  declined: "This document was declined by a signer, so it is closed.",
  expired: "This document expired before all signatures were collected. Ask the sender to resend it.",
  not_sent: "This document has not been sent for signature yet.",
  already_signed: "You already signed this document. A copy will be emailed when everyone has signed.",
  not_your_turn: "Another signer has to sign before you. You will get an email when it is your turn.",
  cc_only: "You are copied on this document. You will receive the signed copy when it is complete.",
  link_expired: "This signing link expired. Ask the sender to send a new one.",
};

/** The stamp written next to signatures: America/New_York, DocuSign-style. */
export function signingDateStamp(at: Date): string {
  return at.toLocaleDateString("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

export function signingTimestamp(at: Date): string {
  return `${at.toLocaleString("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  })} ET`;
}

export function defaultExpiry(from: Date, days = 30): Date {
  return new Date(from.getTime() + days * 24 * 60 * 60 * 1000);
}
