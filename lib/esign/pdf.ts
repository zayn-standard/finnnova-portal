import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { EsignFieldKind } from "@/lib/esign/types";

const INK = rgb(0.06, 0.1, 0.2);
const STAMP = rgb(0.12, 0.37, 0.45);

export async function pdfPageCount(bytes: Uint8Array): Promise<number> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  return doc.getPageCount();
}

export type StampField = {
  kind: EsignFieldKind;
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  value: string;
};

export type StampSignature = {
  signerName: string;
  signerEmail: string;
  signedAt: Date;
  dateStamp: string;
  signatureKind: "typed" | "drawn";
  signatureImagePng: Uint8Array | null;
  envelopeId: string;
  fields: StampField[];
};

function fitSize(font: PDFFont, text: string, boxWidth: number, boxHeight: number, max: number): number {
  const byHeight = Math.min(max, boxHeight * 0.72);
  const widthAtOne = font.widthOfTextAtSize(text, 1) || 1;
  return Math.max(6, Math.min(byHeight, (boxWidth * 0.96) / widthAtOne));
}

function box(page: PDFPage, f: StampField) {
  const { width: pw, height: ph } = page.getSize();
  const w = f.width * pw;
  const h = f.height * ph;
  const x = f.x * pw;
  const yBottom = ph - f.y * ph - h;
  return { x, yBottom, w, h };
}

/**
 * Draws one signer's fields onto the working document and returns the new bytes.
 * Signatures get a cursive-leaning italic face, the signer's name, and a small
 * envelope reference line so each stamp is tied to its audit record.
 */
export async function stampSignerFields(workingPdf: Uint8Array, sig: StampSignature): Promise<Uint8Array> {
  const doc = await PDFDocument.load(workingPdf, { ignoreEncryption: true });
  const italic = await doc.embedFont(StandardFonts.TimesRomanBoldItalic);
  const sans = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  const image = sig.signatureKind === "drawn" && sig.signatureImagePng ? await doc.embedPng(sig.signatureImagePng) : null;

  for (const f of sig.fields) {
    const page = pages[Math.min(Math.max(f.page, 1), pages.length) - 1];
    const { x, yBottom, w, h } = box(page, f);
    if (f.kind === "signature") {
      if (image) {
        const scale = Math.min((w * 0.95) / image.width, (h * 0.78) / image.height);
        page.drawImage(image, { x: x + 2, y: yBottom + h * 0.2, width: image.width * scale, height: image.height * scale });
      } else {
        const size = fitSize(italic, sig.signerName, w, h, 22);
        page.drawText(sig.signerName, { x: x + 3, y: yBottom + h * 0.28, size, font: italic, color: INK });
      }
      page.drawLine({ start: { x, y: yBottom + h * 0.18 }, end: { x: x + w, y: yBottom + h * 0.18 }, thickness: 0.6, color: STAMP });
      const ref = `FinNova e-sign ${sig.envelopeId.slice(0, 8)} · ${sig.dateStamp}`;
      page.drawText(ref, { x, y: Math.max(2, yBottom + h * 0.02), size: Math.max(5, Math.min(6.5, h * 0.16)), font: sans, color: STAMP });
      continue;
    }
    if (f.kind === "initials") {
      const initials = sig.signerName.split(/\s+/).filter(Boolean).map((p) => p[0]!.toUpperCase()).join("");
      const size = fitSize(italic, initials, w, h, 16);
      page.drawText(initials, { x: x + 3, y: yBottom + h * 0.25, size, font: italic, color: INK });
      continue;
    }
    if (f.kind === "checkbox") {
      page.drawRectangle({ x: x + 1, y: yBottom + 1, width: Math.min(w, h) - 2, height: Math.min(w, h) - 2, borderColor: INK, borderWidth: 0.8 });
      if (f.value === "true") {
        const s = Math.min(w, h);
        page.drawText("X", { x: x + s * 0.22, y: yBottom + s * 0.2, size: s * 0.7, font: sans, color: INK });
      }
      continue;
    }
    const text = f.kind === "date" ? sig.dateStamp : f.kind === "name" ? sig.signerName : f.value;
    if (!text) continue;
    const size = fitSize(sans, text, w, h, 11);
    page.drawText(text, { x: x + 2, y: yBottom + (h - size) / 2 + 1, size, font: sans, color: INK });
  }
  return doc.save();
}

export type CertificateSigner = {
  name: string;
  email: string;
  status: string;
  signatureKind: string | null;
  consent: boolean;
  viewedAt: string | null;
  signedAt: string | null;
  ipAddress: string | null;
  userAgent: string | null;
};

export type CertificateEvent = { at: string; event: string; who: string; ip: string | null };

/** Appends the certificate of completion (the per-document signing log). */
export async function appendCompletionCertificate(
  workingPdf: Uint8Array,
  cert: {
    envelopeId: string;
    title: string;
    sourceSha256: string;
    pageCount: number;
    sentAt: string | null;
    completedAt: string;
    signers: CertificateSigner[];
    events: CertificateEvent[];
  },
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(workingPdf, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  let page = doc.addPage([612, 792]);
  let y = 740;
  const line = (text: string, opts: { size?: number; font?: PDFFont; gap?: number; color?: ReturnType<typeof rgb> } = {}) => {
    if (y < 56) {
      page = doc.addPage([612, 792]);
      y = 740;
    }
    const size = opts.size ?? 9.5;
    const f = opts.font ?? font;
    const words = text.split(" ");
    let current = "";
    const maxWidth = 516;
    const flush = () => {
      page.drawText(current, { x: 48, y, size, font: f, color: opts.color ?? INK });
      y -= size + (opts.gap ?? 4);
      current = "";
    };
    for (const word of words) {
      const next = current ? `${current} ${word}` : word;
      if (f.widthOfTextAtSize(next, size) > maxWidth && current) flush();
      current = current ? `${current} ${word}` : word;
      if (y < 56) {
        page = doc.addPage([612, 792]);
        y = 740;
      }
    }
    if (current) flush();
  };

  line("Certificate of completion", { size: 18, font: bold, gap: 10 });
  line("FinNova LLC d/b/a Finnova Relief · in-house electronic signature record", { color: STAMP, gap: 12 });
  line(`Document: ${cert.title}`, { font: bold });
  line(`Envelope ID: ${cert.envelopeId}`);
  line(`Original document SHA-256: ${cert.sourceSha256}`);
  line(`Pages in original: ${cert.pageCount}`);
  line(`Sent: ${cert.sentAt ?? "not recorded"}`);
  line(`Completed: ${cert.completedAt}`, { gap: 12 });

  line("Signers", { size: 12, font: bold, gap: 8 });
  for (const s of cert.signers) {
    line(`${s.name} <${s.email}>`, { font: bold });
    line(`Status: ${s.status} · Signature: ${s.signatureKind ?? "n/a"} · Consented to electronic records: ${s.consent ? "yes" : "no"}`);
    line(`Viewed: ${s.viewedAt ?? "not recorded"} · Signed: ${s.signedAt ?? "not recorded"}`);
    line(`IP address: ${s.ipAddress ?? "not recorded"}`);
    line(`Device: ${(s.userAgent ?? "not recorded").slice(0, 160)}`, { gap: 10 });
  }

  line("Signing log", { size: 12, font: bold, gap: 8 });
  for (const e of cert.events) {
    line(`${e.at} · ${e.event} · ${e.who}${e.ip ? ` · ${e.ip}` : ""}`);
  }
  y -= 8;
  line(
    "Each signer consented to do business electronically under the U.S. ESIGN Act and UETA before signing, and adopted the signature shown as their own. The original document's hash above was computed before any signature was applied; the hash of this completed file is recorded in the signing log kept by FinNova.",
    { size: 8.5, color: STAMP },
  );
  return doc.save();
}
