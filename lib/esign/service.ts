import { randomUUID } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { logError } from "@/lib/logging";
import { sendPortalEmail } from "@/lib/email/send";
import { hashSigningToken, newSigningToken, sha256Hex } from "@/lib/esign/tokens";
import { appendCompletionCertificate, pdfPageCount, stampSignerFields, type StampField } from "@/lib/esign/pdf";
import {
  allSignersSigned,
  canSignNow,
  defaultExpiry,
  isEnvelopeExpired,
  signersInTurn,
  signingDateStamp,
  signingTimestamp,
  type SigningGate,
} from "@/lib/esign/rules";
import type {
  EsignEnvelopeRow,
  EsignEventRow,
  EsignFieldInput,
  EsignFieldRow,
  EsignSignerInput,
  EsignSignerRow,
} from "@/lib/esign/types";

export const ESIGN_BUCKET = "esign-documents";
const NOTIFY_EMAIL = () => process.env.ESIGN_NOTIFY_EMAIL?.trim() || "zayn@finnnovarelief.com";

type Meta = { ipAddress: string | null; userAgent: string | null };
type Actor = { id: string | null; role: string | null };

export function siteOrigin(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://finnnovarelief.com").replace(/\/$/, "");
}

export function signingLink(token: string): string {
  return `${siteOrigin()}/sign/${token}`;
}

export type EnvelopeBundle = {
  envelope: EsignEnvelopeRow;
  signers: EsignSignerRow[];
  fields: EsignFieldRow[];
  events: EsignEventRow[];
};

async function logEvent(
  admin: ReturnType<typeof createAdminClient>,
  input: { envelopeId: string; signerId?: string | null; event: string; actor?: Actor; meta?: Meta; metadata?: Record<string, unknown> },
) {
  const { error } = await admin.from("esign_events").insert({
    envelope_id: input.envelopeId,
    signer_id: input.signerId ?? null,
    event: input.event,
    actor_id: input.actor?.id ?? null,
    actor_role: input.actor?.role ?? null,
    ip_address: input.meta?.ipAddress ?? null,
    user_agent: input.meta?.userAgent ?? null,
    metadata: input.metadata ?? {},
  });
  if (error) logError("esign_event_failed", { event: input.event });
}

async function downloadBytes(admin: ReturnType<typeof createAdminClient>, path: string): Promise<Uint8Array> {
  const { data, error } = await admin.storage.from(ESIGN_BUCKET).download(path);
  if (error || !data) throw new Error(`esign_download_failed:${path}`);
  return new Uint8Array(await data.arrayBuffer());
}

async function uploadBytes(admin: ReturnType<typeof createAdminClient>, path: string, bytes: Uint8Array, contentType: string) {
  const { error } = await admin.storage.from(ESIGN_BUCKET).upload(path, bytes, { contentType, upsert: true });
  if (error) throw new Error(`esign_upload_failed:${path}`);
}

export async function loadEnvelope(id: string): Promise<EnvelopeBundle | null> {
  const admin = createAdminClient();
  const { data: envelope } = await admin.from("esign_envelopes").select("*").eq("id", id).maybeSingle();
  if (!envelope) return null;
  const [signers, fields, events] = await Promise.all([
    admin.from("esign_signers").select("*").eq("envelope_id", id).order("signing_order").order("created_at"),
    admin.from("esign_fields").select("*").eq("envelope_id", id).order("page").order("y"),
    admin.from("esign_events").select("*").eq("envelope_id", id).order("occurred_at"),
  ]);
  return {
    envelope: envelope as EsignEnvelopeRow,
    signers: (signers.data ?? []) as EsignSignerRow[],
    fields: (fields.data ?? []) as EsignFieldRow[],
    events: (events.data ?? []) as EsignEventRow[],
  };
}

export async function listEnvelopes(filter: { merchantId?: string; isoId?: string } = {}): Promise<Array<EsignEnvelopeRow & { signers: Pick<EsignSignerRow, "id" | "name" | "email" | "role" | "status">[] }>> {
  const admin = createAdminClient();
  let query = admin.from("esign_envelopes").select("*, signers:esign_signers(id, name, email, role, status)").order("created_at", { ascending: false }).limit(200);
  if (filter.merchantId) query = query.eq("merchant_id", filter.merchantId);
  if (filter.isoId) query = query.eq("iso_id", filter.isoId);
  const { data } = await query;
  return (data ?? []) as Array<EsignEnvelopeRow & { signers: Pick<EsignSignerRow, "id" | "name" | "email" | "role" | "status">[] }>;
}

export async function createEnvelope(input: {
  title: string;
  documentType: string;
  merchantId: string | null;
  isoId: string | null;
  message: string | null;
  expiresDays: number;
  pdf: Uint8Array;
  signers: EsignSignerInput[];
  fields: EsignFieldInput[];
  actor: Actor;
  meta: Meta;
}): Promise<{ id: string }> {
  const admin = createAdminClient();
  const id = randomUUID();
  const pageCount = await pdfPageCount(input.pdf);
  const sourcePath = `${id}/source.pdf`;
  await uploadBytes(admin, sourcePath, input.pdf, "application/pdf");
  await uploadBytes(admin, `${id}/working.pdf`, input.pdf, "application/pdf");
  const { error } = await admin.from("esign_envelopes").insert({
    id,
    title: input.title,
    document_type: input.documentType,
    merchant_id: input.merchantId,
    iso_id: input.isoId,
    created_by: input.actor.id,
    status: "draft",
    message: input.message,
    source_path: sourcePath,
    source_sha256: sha256Hex(input.pdf),
    source_page_count: pageCount,
    expires_at: defaultExpiry(new Date(), input.expiresDays).toISOString(),
  });
  if (error) throw new Error(`esign_envelope_insert_failed:${error.message}`);

  const signerRows = input.signers.map((s) => ({
    id: randomUUID(),
    envelope_id: id,
    name: s.name,
    email: s.email.toLowerCase(),
    role: s.role,
    signing_order: s.role === "cc" ? 999 : s.signingOrder,
  }));
  const { error: signerError } = await admin.from("esign_signers").insert(signerRows);
  if (signerError) throw new Error(`esign_signer_insert_failed:${signerError.message}`);

  const fieldRows = input.fields.map((f) => ({
    envelope_id: id,
    signer_id: signerRows[f.signerIndex - 1]?.id ?? null,
    kind: f.kind,
    page: Math.min(Math.max(1, f.page), pageCount),
    x: f.x,
    y: f.y,
    width: f.width,
    height: f.height,
    label: f.label ?? null,
    required: f.required ?? true,
  }));
  if (fieldRows.length) {
    const { error: fieldError } = await admin.from("esign_fields").insert(fieldRows);
    if (fieldError) throw new Error(`esign_field_insert_failed:${fieldError.message}`);
  }
  await logEvent(admin, { envelopeId: id, event: "created", actor: input.actor, meta: input.meta, metadata: { pageCount, signers: signerRows.length } });
  return { id };
}

async function issueTokensAndEmail(
  admin: ReturnType<typeof createAdminClient>,
  envelope: EsignEnvelopeRow,
  signers: EsignSignerRow[],
  kind: "request" | "reminder",
  actor: Actor,
) {
  for (const signer of signers) {
    const token = newSigningToken();
    const expires = envelope.expires_at ?? defaultExpiry(new Date()).toISOString();
    await admin
      .from("esign_signers")
      .update({
        token_hash: hashSigningToken(token),
        token_expires_at: expires,
        status: signer.status === "pending" ? "sent" : signer.status,
        sent_at: signer.sent_at ?? new Date().toISOString(),
        ...(kind === "reminder" ? { reminder_count: signer.reminder_count + 1, last_reminded_at: new Date().toISOString() } : {}),
      })
      .eq("id", signer.id);
    const link = signingLink(token);
    const intro = kind === "reminder" ? `A reminder: "${envelope.title}" is still waiting for your signature.` : `"${envelope.title}" is ready for your electronic signature.`;
    const result = await sendPortalEmail({
      to: signer.email,
      template: kind === "reminder" ? "esign_reminder" : "esign_request",
      body: `${signer.name},\n\n${intro}${envelope.message ? `\n\n${envelope.message}` : ""}\n\nReview and sign here:\n${link}\n\nThis link is personal to you. It expires ${new Date(expires).toLocaleDateString("en-US", { timeZone: "America/New_York", month: "long", day: "numeric", year: "numeric" })}. If you did not expect this document, you can ignore this email or decline from the signing page.`,
    });
    await logEvent(admin, { envelopeId: envelope.id, signerId: signer.id, event: kind === "reminder" ? "reminder_sent" : "email_sent", actor, metadata: { to: signer.email, status: result.status } });
  }
}

export async function sendEnvelope(id: string, actor: Actor, meta: Meta): Promise<{ ok: true } | { ok: false; error: string }> {
  const bundle = await loadEnvelope(id);
  if (!bundle) return { ok: false, error: "Envelope not found." };
  if (bundle.envelope.status !== "draft") return { ok: false, error: "Only a draft can be sent." };
  const required = bundle.signers.filter((s) => s.role === "signer");
  if (!required.length) return { ok: false, error: "Add at least one signer." };
  for (const s of required) {
    if (!bundle.fields.some((f) => f.signer_id === s.id && f.kind === "signature")) {
      return { ok: false, error: `${s.name} has no signature field on the document.` };
    }
  }
  const admin = createAdminClient();
  const sentAt = new Date().toISOString();
  await admin.from("esign_envelopes").update({ status: "sent", sent_at: sentAt }).eq("id", id);
  await logEvent(admin, { envelopeId: id, event: "sent", actor, meta });
  const envelope = { ...bundle.envelope, status: "sent" as const, sent_at: sentAt };
  await issueTokensAndEmail(admin, envelope, signersInTurn(bundle.signers) as EsignSignerRow[], "request", actor);
  return { ok: true };
}

export async function remindEnvelope(id: string, actor: Actor, meta: Meta): Promise<{ ok: true; count: number } | { ok: false; error: string }> {
  const bundle = await loadEnvelope(id);
  if (!bundle) return { ok: false, error: "Envelope not found." };
  if (bundle.envelope.status !== "sent") return { ok: false, error: "Only a sent envelope can be reminded." };
  const targets = signersInTurn(bundle.signers) as EsignSignerRow[];
  if (!targets.length) return { ok: false, error: "Nobody is waiting to sign." };
  const admin = createAdminClient();
  await issueTokensAndEmail(admin, bundle.envelope, targets, "reminder", actor);
  await logEvent(admin, { envelopeId: id, event: "reminded", actor, meta, metadata: { count: targets.length } });
  return { ok: true, count: targets.length };
}

export async function voidEnvelope(id: string, reason: string, actor: Actor, meta: Meta): Promise<{ ok: true } | { ok: false; error: string }> {
  const bundle = await loadEnvelope(id);
  if (!bundle) return { ok: false, error: "Envelope not found." };
  if (["completed", "voided"].includes(bundle.envelope.status)) return { ok: false, error: "This envelope can no longer be voided." };
  const admin = createAdminClient();
  await admin.from("esign_envelopes").update({ status: "voided", voided_at: new Date().toISOString(), void_reason: reason }).eq("id", id);
  await logEvent(admin, { envelopeId: id, event: "voided", actor, meta, metadata: { reason } });
  for (const s of bundle.signers.filter((x) => x.status !== "pending")) {
    await sendPortalEmail({ to: s.email, template: "esign_voided", body: `"${bundle.envelope.title}" was voided by the sender and no longer needs your signature.${reason ? `\n\nReason: ${reason}` : ""}` });
  }
  return { ok: true };
}

export type TokenBundle = EnvelopeBundle & { signer: EsignSignerRow; gate: SigningGate };

export async function loadByToken(token: string): Promise<TokenBundle | null> {
  const admin = createAdminClient();
  const { data: signer } = await admin.from("esign_signers").select("*").eq("token_hash", hashSigningToken(token)).maybeSingle();
  if (!signer) return null;
  const bundle = await loadEnvelope(signer.envelope_id);
  if (!bundle) return null;
  if (isEnvelopeExpired(bundle.envelope)) {
    await admin.from("esign_envelopes").update({ status: "expired" }).eq("id", bundle.envelope.id);
    bundle.envelope.status = "expired";
  }
  return { ...bundle, signer: signer as EsignSignerRow, gate: canSignNow(bundle.envelope, signer as EsignSignerRow, bundle.signers) };
}

export async function recordView(bundle: TokenBundle, meta: Meta) {
  const admin = createAdminClient();
  if (bundle.signer.status === "sent") {
    await admin.from("esign_signers").update({ status: "viewed", viewed_at: new Date().toISOString() }).eq("id", bundle.signer.id);
  }
  await logEvent(admin, { envelopeId: bundle.envelope.id, signerId: bundle.signer.id, event: "viewed", actor: { id: null, role: "signer" }, meta });
}

export async function signByToken(
  token: string,
  input: { consent: boolean; typedName: string; signatureKind: "typed" | "drawn"; signatureImagePng: Uint8Array | null; textValues: Record<string, string> },
  meta: Meta,
): Promise<{ ok: true; completed: boolean } | { ok: false; error: string }> {
  const bundle = await loadByToken(token);
  if (!bundle) return { ok: false, error: "This signing link is not valid." };
  if (!bundle.gate.ok) return { ok: false, error: "This document cannot be signed right now." };
  if (!input.consent) return { ok: false, error: "Consent to electronic records is required before signing." };
  const typedName = input.typedName.trim();
  if (typedName.length < 2) return { ok: false, error: "Type your full legal name." };

  const admin = createAdminClient();
  const { envelope, signer } = bundle;
  const now = new Date();
  const dateStamp = signingDateStamp(now);
  const myFields = bundle.fields.filter((f) => f.signer_id === signer.id);
  for (const f of myFields) {
    if (f.required && f.kind === "text" && !(input.textValues[f.id] ?? "").trim()) {
      return { ok: false, error: `Fill in "${f.label ?? "the required field"}" before signing.` };
    }
  }
  let imagePath: string | null = null;
  if (input.signatureKind === "drawn" && input.signatureImagePng) {
    imagePath = `${envelope.id}/signatures/${signer.id}.png`;
    await uploadBytes(admin, imagePath, input.signatureImagePng, "image/png");
  }

  const working = await downloadBytes(admin, `${envelope.id}/working.pdf`);
  const stampFields: StampField[] = myFields.map((f) => ({
    kind: f.kind,
    page: f.page,
    x: Number(f.x),
    y: Number(f.y),
    width: Number(f.width),
    height: Number(f.height),
    value: f.kind === "checkbox" ? (input.textValues[f.id] === "true" ? "true" : "false") : input.textValues[f.id] ?? "",
  }));
  const stamped = await stampSignerFields(working, {
    signerName: typedName,
    signerEmail: signer.email,
    signedAt: now,
    dateStamp,
    signatureKind: input.signatureKind,
    signatureImagePng: input.signatureImagePng,
    envelopeId: envelope.id,
    fields: stampFields,
  });
  await uploadBytes(admin, `${envelope.id}/working.pdf`, stamped, "application/pdf");

  for (const f of myFields) {
    const value = f.kind === "date" ? dateStamp : f.kind === "name" ? typedName : f.kind === "signature" || f.kind === "initials" ? typedName : stampFields.find((s) => s.kind === f.kind && s.page === f.page && s.x === Number(f.x) && s.y === Number(f.y))?.value ?? null;
    await admin.from("esign_fields").update({ value }).eq("id", f.id);
  }
  await admin
    .from("esign_signers")
    .update({
      status: "signed",
      signed_at: now.toISOString(),
      consent_electronic: true,
      signature_kind: input.signatureKind,
      signature_name: typedName,
      signature_image_path: imagePath,
      ip_address: meta.ipAddress,
      user_agent: meta.userAgent,
      token_expires_at: defaultExpiry(now, 365).toISOString(),
    })
    .eq("id", signer.id);
  await logEvent(admin, { envelopeId: envelope.id, signerId: signer.id, event: "consented", actor: { id: null, role: "signer" }, meta });
  await logEvent(admin, { envelopeId: envelope.id, signerId: signer.id, event: "signed", actor: { id: null, role: "signer" }, meta, metadata: { signatureKind: input.signatureKind, typedName } });
  await sendPortalEmail({ to: NOTIFY_EMAIL(), template: "esign_sender_signed", body: `${typedName} (${signer.email}) signed "${envelope.title}".\n\n${siteOrigin()}/admin/esign/${envelope.id}` });

  const refreshed = await loadEnvelope(envelope.id);
  if (!refreshed) return { ok: true, completed: false };
  if (allSignersSigned(refreshed.signers)) {
    await finalizeEnvelope(refreshed, stamped);
    return { ok: true, completed: true };
  }
  const next = (signersInTurn(refreshed.signers) as EsignSignerRow[]).filter((s) => s.status === "pending");
  if (next.length) await issueTokensAndEmail(admin, refreshed.envelope, next, "request", { id: null, role: "system" });
  return { ok: true, completed: false };
}

async function finalizeEnvelope(bundle: EnvelopeBundle, working: Uint8Array) {
  const admin = createAdminClient();
  const completedAt = new Date();
  const finalPdf = await appendCompletionCertificate(working, {
    envelopeId: bundle.envelope.id,
    title: bundle.envelope.title,
    sourceSha256: bundle.envelope.source_sha256,
    pageCount: bundle.envelope.source_page_count,
    sentAt: bundle.envelope.sent_at ? signingTimestamp(new Date(bundle.envelope.sent_at)) : null,
    completedAt: signingTimestamp(completedAt),
    signers: bundle.signers.map((s) => ({
      name: s.signature_name ?? s.name,
      email: s.email,
      status: s.role === "cc" ? "copied" : s.status,
      signatureKind: s.signature_kind,
      consent: s.consent_electronic,
      viewedAt: s.viewed_at ? signingTimestamp(new Date(s.viewed_at)) : null,
      signedAt: s.signed_at ? signingTimestamp(new Date(s.signed_at)) : null,
      ipAddress: s.ip_address,
      userAgent: s.user_agent,
    })),
    events: bundle.events.map((e) => ({
      at: signingTimestamp(new Date(e.occurred_at)),
      event: e.event,
      who: bundle.signers.find((s) => s.id === e.signer_id)?.email ?? e.actor_role ?? "system",
      ip: e.ip_address,
    })),
  });
  const signedPath = `${bundle.envelope.id}/signed.pdf`;
  await uploadBytes(admin, signedPath, finalPdf, "application/pdf");
  await admin
    .from("esign_envelopes")
    .update({ status: "completed", completed_at: completedAt.toISOString(), signed_path: signedPath, signed_sha256: sha256Hex(finalPdf) })
    .eq("id", bundle.envelope.id);
  await logEvent(admin, { envelopeId: bundle.envelope.id, event: "completed", actor: { id: null, role: "system" }, metadata: { signedSha256: sha256Hex(finalPdf) } });

  for (const s of bundle.signers) {
    const token = newSigningToken();
    await admin.from("esign_signers").update({ token_hash: hashSigningToken(token), token_expires_at: defaultExpiry(completedAt, 365).toISOString() }).eq("id", s.id);
    await sendPortalEmail({
      to: s.email,
      template: "esign_completed",
      body: `"${bundle.envelope.title}" is fully signed.\n\nDownload your signed copy, with the certificate of completion, here:\n${signingLink(token)}\n\nKeep this for your records.`,
    });
  }
  await sendPortalEmail({ to: NOTIFY_EMAIL(), template: "esign_completed", body: `"${bundle.envelope.title}" is fully signed and stored.\n\n${siteOrigin()}/admin/esign/${bundle.envelope.id}` });
}

export async function declineByToken(token: string, reason: string, meta: Meta): Promise<{ ok: true } | { ok: false; error: string }> {
  const bundle = await loadByToken(token);
  if (!bundle) return { ok: false, error: "This signing link is not valid." };
  if (!bundle.gate.ok) return { ok: false, error: "This document cannot be declined right now." };
  const admin = createAdminClient();
  const now = new Date().toISOString();
  await admin.from("esign_signers").update({ status: "declined", declined_at: now, decline_reason: reason, ip_address: meta.ipAddress, user_agent: meta.userAgent }).eq("id", bundle.signer.id);
  await admin.from("esign_envelopes").update({ status: "declined" }).eq("id", bundle.envelope.id);
  await logEvent(admin, { envelopeId: bundle.envelope.id, signerId: bundle.signer.id, event: "declined", actor: { id: null, role: "signer" }, meta, metadata: { reason } });
  await sendPortalEmail({ to: NOTIFY_EMAIL(), template: "esign_declined", body: `${bundle.signer.name} (${bundle.signer.email}) declined "${bundle.envelope.title}".${reason ? `\n\nReason: ${reason}` : ""}\n\n${siteOrigin()}/admin/esign/${bundle.envelope.id}` });
  return { ok: true };
}

export async function envelopeDocumentBytes(envelope: EsignEnvelopeRow, kind: "source" | "current" | "signed"): Promise<Uint8Array | null> {
  const admin = createAdminClient();
  const path = kind === "source" ? envelope.source_path : kind === "signed" ? envelope.signed_path : `${envelope.id}/working.pdf`;
  if (!path) return null;
  try {
    return await downloadBytes(admin, path);
  } catch {
    return null;
  }
}

export async function logDownload(envelopeId: string, signerId: string | null, actor: Actor, meta: Meta, kind: string) {
  await logEvent(createAdminClient(), { envelopeId, signerId, event: "downloaded", actor, meta, metadata: { kind } });
}
