import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { DealQuote } from "@/lib/deal-calculator/calculate";

function money(amount: number) {
  return `$${amount.toFixed(2)}`;
}

export async function renderDealQuotePdf(quote: DealQuote, audience: "staff" | "merchant") {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  let page = pdf.addPage([612, 792]);
  let y = 748;

  const write = (text: string, size = 11, useBold = false) => {
    if (y < 48) {
      page = pdf.addPage([612, 792]);
      y = 748;
    }
    page.drawText(text, {
      x: 48,
      y,
      size,
      font: useBold ? bold : font,
      color: rgb(0.06, 0.09, 0.13),
    });
    y -= size + 8;
  };

  write("FinNova Relief cost sheet", 18, true);
  write("Amounts are rounded half-up to the cent.", 10);
  write("Results vary. This is not a loan and not a law firm.", 10);
  write("No settlement or savings outcome is guaranteed.", 10);
  write("Not available in WA, NJ, or PA.", 10);
  write(`Enrolled debt: ${money(quote.enrolledDebt)}`, 12, true);
  write(`Program fee: ${money(quote.programFeeAmount)} at ${(quote.programFeeRate * 100).toFixed(0)}%`);
  write(`Weekly payment: ${money(quote.weeklyPayment)}`);
  write(`Fee from each cleared payment: ${money(quote.weeklyFeeShare)}`);
  write(`Amount after the fee each week: ${money(quote.weeklyRemainderAfterFee)}`);
  write(`Weeks to collect the fee: ${quote.weeksToCollectFee ?? "not available"}`);
  write(`Minimum weekly payment, rounded up to clear the fee in 26 weeks: ${money(quote.minimumWeeklyPayment)}`);
  if (audience === "staff") {
    write(`ISO commission per payment: ${money(quote.isoCommissionPerPayment)}`);
    write(`ISO commission per month: ${money(quote.isoCommissionPerMonth)}`);
    write(`FinNova Relief net on the fee: ${money(quote.finnovaNetTotal)}`);
  }
  write(
    quote.addOnSelected
      ? `Add-on pass-through: ${money(quote.addOnEnrollmentFee)} + ${money(quote.addOnMonthlyFee)} monthly. FinNova Relief earns $0.00.`
      : "Add-on pass-through: none.",
  );
  y -= 8;
  write("Week  Payment  Fee  After fee  Fee left", 10, true);
  for (const row of quote.schedule) {
    write(
      `${String(row.week).padStart(2, " ")}  ${money(row.payment)}  ${money(row.feeCollected)}  ${money(row.remainderAfterFee)}  ${money(row.feeRemaining)}${row.partialFeePayment ? "  partial" : ""}`,
      10,
    );
  }

  return pdf.save();
}
