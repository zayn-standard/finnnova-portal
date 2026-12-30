import { PDFDocument, StandardFonts } from "pdf-lib";
import type { Phase2Commission, Phase2Merchant } from "@/lib/data/phase2-store";
import { buildMonthlyStatement } from "@/lib/commissions/accrual";

export function statementRows(
  commissions: Phase2Commission[],
  merchants: Phase2Merchant[],
) {
  const byMerchant = new Map<string, { fees: number; commission: number; rate: number }>();
  for (const entry of commissions) {
    const current = byMerchant.get(entry.merchantId) ?? {
      fees: 0,
      commission: 0,
      rate: entry.rate,
    };
    current.fees += entry.feeCollected * (entry.entryType === "reversal" ? -1 : 1);
    current.commission += entry.amount;
    byMerchant.set(entry.merchantId, current);
  }
  return [...byMerchant.entries()].map(([merchantId, totals]) => ({
    merchantLabel:
      merchants.find((merchant) => merchant.id === merchantId)?.legalName ?? "Merchant",
    feesCollected: totals.fees,
    commissionRate: totals.rate,
    commissionAmount: totals.commission,
  }));
}

export function statementCsv(
  commissions: Phase2Commission[],
  merchants: Phase2Merchant[],
): string {
  const rows = statementRows(commissions, merchants);
  const header = "merchant,fees_collected,rate,commission";
  const lines = rows.map(
    (row) =>
      `${row.merchantLabel},${row.feesCollected.toFixed(2)},${row.commissionRate},${row.commissionAmount.toFixed(2)}`,
  );
  return [header, ...lines].join("\n");
}

export async function statementPdf(
  commissions: Phase2Commission[],
  merchants: Phase2Merchant[],
): Promise<Uint8Array> {
  const rows = statementRows(commissions, merchants);
  const totals = buildMonthlyStatement({
    lines: rows,
    adjustments: 0,
    paidAmount: 0,
  });
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([612, 792]);
  const font = await pdf.embedFont(StandardFonts.TimesRoman);
  let y = 740;
  page.drawText("FinNova Relief ISO monthly commission statement", {
    x: 48,
    y,
    size: 16,
    font,
  });
  y -= 28;
  page.drawText("Operational statement. Not a tax form.", {
    x: 48,
    y,
    size: 10,
    font,
  });
  y -= 24;
  for (const row of rows) {
    page.drawText(
      `${row.merchantLabel}  fees ${row.feesCollected.toFixed(2)}  commission ${row.commissionAmount.toFixed(2)}`,
      { x: 48, y, size: 11, font },
    );
    y -= 18;
  }
  y -= 12;
  page.drawText(`Total commission ${totals.commissionAmount.toFixed(2)}`, {
    x: 48,
    y,
    size: 12,
    font,
  });
  return pdf.save();
}
