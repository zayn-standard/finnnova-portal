import { z } from "zod";

export const signerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.email().trim().max(200),
  role: z.enum(["signer", "cc"]).default("signer"),
  signingOrder: z.number().int().min(1).max(50).default(1),
});

export const fieldSchema = z.object({
  signerIndex: z.number().int().min(1).max(50),
  kind: z.enum(["signature", "initials", "date", "name", "text", "checkbox"]),
  page: z.number().int().min(1).max(500).default(1),
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  width: z.number().min(0.01).max(1).default(0.3),
  height: z.number().min(0.01).max(1).default(0.05),
  label: z.string().trim().max(80).optional(),
  required: z.boolean().optional(),
});

export const createEnvelopeSchema = z.object({
  title: z.string().trim().min(3).max(160),
  documentType: z.string().trim().min(2).max(60).default("agreement"),
  merchantId: z.uuid().nullable().default(null),
  isoId: z.uuid().nullable().default(null),
  message: z.string().trim().max(2000).nullable().default(null),
  expiresDays: z.number().int().min(1).max(120).default(30),
  signers: z.array(signerSchema).min(1).max(50),
  fields: z.array(fieldSchema).max(400).default([]),
});

export const signSchema = z.object({
  consent: z.boolean(),
  typedName: z.string().trim().min(2).max(120),
  signatureKind: z.enum(["typed", "drawn"]).default("typed"),
  /** PNG data URL from the drawing pad. */
  signatureImage: z.string().max(400_000).nullable().default(null),
  textValues: z.record(z.string(), z.string().max(500)).default({}),
});

export const declineSchema = z.object({ reason: z.string().trim().max(500).default("") });
export const voidSchema = z.object({ reason: z.string().trim().max(500).default("") });

export function pngFromDataUrl(dataUrl: string | null): Uint8Array | null {
  if (!dataUrl) return null;
  const match = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) return null;
  const bytes = Buffer.from(match[1], "base64");
  // PNG signature check so only real images are embedded in the PDF.
  if (bytes.length < 8 || bytes[0] !== 0x89 || bytes[1] !== 0x50 || bytes[2] !== 0x4e || bytes[3] !== 0x47) return null;
  return new Uint8Array(bytes);
}
