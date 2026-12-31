import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import QRCode from "qrcode";
import { FLYER_COPY } from "@/lib/iso/tools-copy";

export type FlyerInput = {
  partnerName: string;
  phone: string | null;
  email: string;
  referralUrl: string;
  mailingAddress: string | null;
};

const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;
const MARGIN = 54;
const INK = rgb(0.09, 0.12, 0.14);
const MUTED = rgb(0.38, 0.42, 0.45);
const FELT = rgb(0.06, 0.29, 0.22);
const COIN = rgb(0.89, 0.74, 0.37);

function wrapToWidth(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawParagraph(
  page: PDFPage,
  text: string,
  options: { x: number; y: number; font: PDFFont; size: number; maxWidth: number; color?: ReturnType<typeof rgb>; leading?: number },
): number {
  const leading = options.leading ?? options.size * 1.35;
  let y = options.y;
  for (const line of wrapToWidth(text, options.font, options.size, options.maxWidth)) {
    page.drawText(line, { x: options.x, y, size: options.size, font: options.font, color: options.color ?? INK });
    y -= leading;
  }
  return y;
}

/** One letter-size page: header, headline, three bullets, partner contact, link plus QR, footer. */
export async function buildIsoFlyerPdf(input: FlyerInput): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${FLYER_COPY.brand} flyer`);
  const page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const contentWidth = PAGE_WIDTH - MARGIN * 2;

  // Header band.
  page.drawRectangle({ x: 0, y: PAGE_HEIGHT - 96, width: PAGE_WIDTH, height: 96, color: FELT });
  page.drawText(FLYER_COPY.brand, { x: MARGIN, y: PAGE_HEIGHT - 58, size: 24, font: bold, color: rgb(1, 1, 1) });
  page.drawRectangle({ x: MARGIN, y: PAGE_HEIGHT - 74, width: 64, height: 3, color: COIN });

  // Headline.
  let y = PAGE_HEIGHT - 150;
  y = drawParagraph(page, FLYER_COPY.headline, { x: MARGIN, y, font: bold, size: 26, maxWidth: contentWidth, leading: 32 });

  // Bullets.
  y -= 18;
  for (const bullet of FLYER_COPY.bullets) {
    page.drawCircle({ x: MARGIN + 5, y: y + 4, size: 3.2, color: FELT });
    y = drawParagraph(page, bullet, { x: MARGIN + 18, y, font: regular, size: 13, maxWidth: contentWidth - 18, leading: 18 });
    y -= 10;
  }

  // Partner block with QR on the right.
  const blockTop = y - 18;
  const blockHeight = 170;
  page.drawRectangle({
    x: MARGIN,
    y: blockTop - blockHeight,
    width: contentWidth,
    height: blockHeight,
    color: rgb(0.965, 0.955, 0.93),
    borderColor: rgb(0.88, 0.86, 0.82),
    borderWidth: 1,
  });
  const qrSize = 126;
  const qrX = MARGIN + contentWidth - qrSize - 22;
  const qrY = blockTop - blockHeight + (blockHeight - qrSize) / 2;
  const qrPng = await QRCode.toBuffer(input.referralUrl, { type: "png", margin: 1, width: 384 });
  const qrImage = await pdf.embedPng(qrPng);
  page.drawImage(qrImage, { x: qrX, y: qrY, width: qrSize, height: qrSize });

  const textX = MARGIN + 22;
  const textWidth = qrX - textX - 22;
  let ty = blockTop - 34;
  ty = drawParagraph(page, FLYER_COPY.talkTo(input.partnerName), { x: textX, y: ty, font: bold, size: 17, maxWidth: textWidth, leading: 21 });
  ty -= 4;
  if (input.phone) {
    ty = drawParagraph(page, input.phone, { x: textX, y: ty, font: regular, size: 13, maxWidth: textWidth, leading: 18 });
  }
  if (input.email) {
    ty = drawParagraph(page, input.email, { x: textX, y: ty, font: regular, size: 13, maxWidth: textWidth, leading: 18 });
  }
  ty -= 10;
  ty = drawParagraph(page, FLYER_COPY.scan, { x: textX, y: ty, font: regular, size: 11, maxWidth: textWidth, color: MUTED, leading: 15 });
  drawParagraph(page, input.referralUrl, { x: textX, y: ty, font: bold, size: 12, maxWidth: textWidth, color: FELT, leading: 16 });

  // Footer.
  const footerLines = wrapToWidth(FLYER_COPY.footer, regular, 9, contentWidth);
  if (input.mailingAddress) footerLines.push(input.mailingAddress);
  let fy = MARGIN - 6 + (footerLines.length - 1) * 12;
  for (const line of footerLines) {
    page.drawText(line, { x: MARGIN, y: fy, size: 9, font: regular, color: MUTED });
    fy -= 12;
  }

  return pdf.save();
}
