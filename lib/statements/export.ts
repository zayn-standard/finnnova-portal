import { PDFDocument, StandardFonts, type PDFFont, type PDFPage } from "pdf-lib";
import { buildMonthlyStatement } from "@/lib/commissions/accrual";
import { earningsMonthLabel, type EarningsRow } from "@/lib/data/iso-earnings";

export type StatementMeta = {
  /** "YYYY-MM" for a monthly statement, null for all time. */
  month: string | null;
  /** The partner's legal name as it appears on their agreement. */
  partnerName: string;
  generatedAt?: Date;
};

export function statementPeriodLabel(month: string | null): string {
  return month ? earningsMonthLabel(month) : "All time";
}

export function statementFilename(month: string | null, format: "csv" | "pdf"): string {
  return `finnova-partner-statement-${month ?? "all-time"}.${format}`;
}

function csvCell(value: string): string {
  return /[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/** Statement totals: fees, share, paid, and what is still owed. */
export function statementTotals(rows: readonly EarningsRow[]) {
  return buildMonthlyStatement({
    lines: rows.map((row) => ({
      merchantLabel: row.name,
      feesCollected: row.feesCollected,
      commissionRate: row.rate,
      commissionAmount: row.share,
    })),
    adjustments: 0,
    paidAmount: rows.reduce((sum, row) => sum + row.paid, 0),
  });
}

export function statementCsv(rows: readonly EarningsRow[]): string {
  const header = "deal,fees_collected,rate,your_share,paid";
  const lines = rows.map((row) =>
    [
      csvCell(row.name),
      row.feesCollected.toFixed(2),
      String(row.rate),
      row.share.toFixed(2),
      row.paid.toFixed(2),
    ].join(","),
  );
  return [header, ...lines].join("\n");
}

const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;
const MARGIN = 48;
const TOP = PAGE_HEIGHT - 52;
const BOTTOM = 72;
const LINE = 18;

const COLUMNS: Array<{ label: string; x: number; align: "left" | "right" }> = [
  { label: "Deal", x: MARGIN, align: "left" },
  { label: "Fees collected", x: 352, align: "right" },
  { label: "Rate", x: 410, align: "right" },
  { label: "Your share", x: 490, align: "right" },
  { label: "Paid", x: PAGE_WIDTH - MARGIN, align: "right" },
];

function money(value: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);
}

function percent(rate: number): string {
  return new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 2 }).format(rate);
}

/** Trim a label so it never runs into the numeric columns. */
function fitText(text: string, font: PDFFont, size: number, maxWidth: number): string {
  if (font.widthOfTextAtSize(text, size) <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 1 && font.widthOfTextAtSize(`${trimmed}...`, size) > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}...`;
}

class Writer {
  page: PDFPage;
  y = TOP;
  constructor(
    private readonly pdf: PDFDocument,
    private readonly font: PDFFont,
    private readonly bold: PDFFont,
  ) {
    this.page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  }

  /** Start a new page when the next line would fall below the bottom margin. */
  ensureRoom(height = LINE) {
    if (this.y - height < BOTTOM) {
      this.page = this.pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
      this.y = TOP;
    }
  }

  text(value: string, options: { x?: number; size?: number; bold?: boolean; align?: "left" | "right" } = {}) {
    const font = options.bold ? this.bold : this.font;
    const size = options.size ?? 11;
    const x = options.x ?? MARGIN;
    const drawX = options.align === "right" ? x - font.widthOfTextAtSize(value, size) : x;
    this.page.drawText(value, { x: drawX, y: this.y, size, font });
  }

  line(height = LINE) {
    this.y -= height;
  }

  rule() {
    this.page.drawLine({
      start: { x: MARGIN, y: this.y + 5 },
      end: { x: PAGE_WIDTH - MARGIN, y: this.y + 5 },
      thickness: 0.5,
    });
  }

  tableRow(cells: string[], options: { bold?: boolean; size?: number } = {}) {
    this.ensureRoom();
    const size = options.size ?? 10;
    const font = options.bold ? this.bold : this.font;
    cells.forEach((cell, index) => {
      const column = COLUMNS[index];
      const value =
        column.align === "left" ? fitText(cell, font, size, COLUMNS[1].x - 110 - MARGIN) : cell;
      this.text(value, { x: column.x, size, bold: options.bold, align: column.align });
    });
    this.line();
  }
}

export async function statementPdf(rows: readonly EarningsRow[], meta: StatementMeta): Promise<Uint8Array> {
  const totals = statementTotals(rows);
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const generated = meta.generatedAt ?? new Date();
  const writer = new Writer(pdf, font, bold);

  writer.text("FinNova Relief partner statement", { size: 18, bold: true });
  writer.line(24);
  writer.text(statementPeriodLabel(meta.month), { size: 12 });
  writer.line(LINE);
  if (meta.partnerName) {
    writer.text(`Partner: ${meta.partnerName}`, { size: 10 });
    writer.line(14);
  }
  writer.text(
    `Generated ${generated.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" })}`,
    { size: 10 },
  );
  writer.line(28);

  writer.tableRow(
    COLUMNS.map((column) => column.label),
    { bold: true, size: 9 },
  );
  writer.rule();
  if (rows.length === 0) {
    writer.ensureRoom();
    writer.text("Nothing posted in this period.", { size: 10 });
    writer.line();
  }
  for (const row of rows) {
    writer.tableRow([row.name, money(row.feesCollected), percent(row.rate), money(row.share), money(row.paid)]);
  }
  writer.ensureRoom(LINE * 2);
  writer.rule();
  writer.line(6);
  writer.tableRow(["Totals", money(totals.feesCollected), "", money(totals.commissionAmount), money(totals.paidAmount)], {
    bold: true,
  });
  writer.ensureRoom();
  writer.text(`Still owed: ${money(Math.max(0, totals.netDue))}`, { size: 10, bold: true });
  writer.line(26);

  writer.ensureRoom();
  writer.text("Operational statement, not a tax form. Pay is on program fees actually collected.", { size: 9 });
  return pdf.save();
}
