import { NextResponse } from "next/server";
import { getPortalSession } from "@/lib/auth/session";
import { loadIsoFiles, loadIsoMoney } from "@/lib/data/iso-files";
import { loadIsoOnboarding } from "@/lib/data/iso-onboarding";
import { buildEarningsRows, entriesForMonth, MONTH_PATTERN } from "@/lib/data/iso-earnings";
import { statementCsv, statementFilename, statementPdf } from "@/lib/statements/export";

// Downloading your own statement must not queue mail. The monthly
// "statement ready" email is Phase 3 work and is sent from a scheduled job, not from here.
export async function GET(request: Request) {
  const session = await getPortalSession();
  if (!session || !["iso", "admin", "staff"].includes(session.role)) {
    return NextResponse.json({ ok: false }, { status: 403 });
  }
  const params = new URL(request.url).searchParams;
  const format = params.get("format") === "pdf" ? "pdf" : "csv";
  const month = params.get("month");
  if (month && !MONTH_PATTERN.test(month)) {
    return NextResponse.json({ ok: false, error: "Choose a month as YYYY-MM." }, { status: 400 });
  }

  const [money, files, iso] = await Promise.all([
    loadIsoMoney(session.isoId),
    loadIsoFiles(session.isoId),
    loadIsoOnboarding(session.isoId),
  ]);
  const entries = month ? entriesForMonth(money.entries, month) : money.entries;
  // The partner's rate only drives estimates and the fallback rate on a row with no ledger entry;
  // the statement itself reads the rate from each posted entry.
  const rows = buildEarningsRows(entries, files, iso?.commissionRate ?? null);
  const filename = statementFilename(month, format);

  if (format === "pdf") {
    const pdf = await statementPdf(rows, { month, partnerName: iso?.legalName ?? "" });
    return new NextResponse(Buffer.from(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename=${filename}`,
      },
    });
  }
  return new NextResponse(statementCsv(rows), {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": `attachment; filename=${filename}`,
    },
  });
}
