import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

function wrap(text: string, width: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > width) {
      if (current) lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export async function buildSignedAgreementPdf(options: {
  rendered: string;
  typedName: string;
  signedAt: string;
  sha256: string;
  ipAddress: string | null;
  userAgent: string | null;
  version: string;
}): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.TimesRoman);
  const bold = await pdf.embedFont(StandardFonts.TimesRomanBold);
  const lines = options.rendered.split("\n").flatMap((line) => wrap(line || " ", 92));
  let page = pdf.addPage([612, 792]);
  let y = 752;
  for (const line of lines) {
    if (y < 48) {
      page = pdf.addPage([612, 792]);
      y = 752;
    }
    page.drawText(line.slice(0, 110), { x: 40, y, size: 9, font, color: rgb(0.1, 0.12, 0.16) });
    y -= 12;
  }

  const cert = pdf.addPage([612, 792]);
  cert.drawText("Electronic signature certificate", { x: 48, y: 720, size: 18, font: bold });
  const certLines = [
    `Agreement version: ${options.version}`,
    `Typed legal name: ${options.typedName}`,
    `Signed at: ${options.signedAt}`,
    `SHA-256 of rendered agreement: ${options.sha256}`,
    `IP address: ${options.ipAddress ?? "not recorded"}`,
    `User agent: ${(options.userAgent ?? "not recorded").slice(0, 90)}`,
    "The signer consented to electronic records and signed by typing their full legal name.",
  ];
  certLines.forEach((line, index) => {
    cert.drawText(line, { x: 48, y: 680 - index * 22, size: 11, font });
  });
  return pdf.save();
}

export async function buildW9Pdf(options: {
  legalName: string;
  businessName: string;
  entityType: string;
  address: string;
  tinKind: string;
  tinLast4: string;
  typedSignature: string;
  signedAt: string;
}): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([612, 792]);
  const font = await pdf.embedFont(StandardFonts.TimesRoman);
  const bold = await pdf.embedFont(StandardFonts.TimesRomanBold);
  page.drawText("Form W-9", { x: 48, y: 730, size: 20, font: bold });
  page.drawText("Request for Taxpayer Identification Number and Certification", {
    x: 48,
    y: 706,
    size: 11,
    font,
  });
  const rows = [
    `Name: ${options.legalName}`,
    `Business name: ${options.businessName || "None"}`,
    `Federal tax classification: ${options.entityType}`,
    `Address: ${options.address}`,
    `TIN type: ${options.tinKind.toUpperCase()}`,
    `TIN: *****${options.tinLast4}`,
    `Certification signature: ${options.typedSignature}`,
    `Signed at: ${options.signedAt}`,
    "Under penalties of perjury, the signer certifies that the TIN provided is correct,",
    "the signer is not subject to backup withholding, and the signer is a U.S. person.",
  ];
  rows.forEach((line, index) => {
    page.drawText(line, { x: 48, y: 660 - index * 22, size: 12, font });
  });
  return pdf.save();
}
