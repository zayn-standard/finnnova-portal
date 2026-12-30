import { NextResponse } from "next/server";
import { getPortalSession } from "@/lib/auth/session";
import { getPhase2Store } from "@/lib/data/phase2-store";
import { statementCsv, statementPdf } from "@/lib/statements/export";
import { emitEmailEvent } from "@/lib/email/dispatch";

export async function GET(request: Request) {
  const session = await getPortalSession();
  if (!session || !["iso", "admin", "staff"].includes(session.role)) {
    return NextResponse.json({ ok: false }, { status: 403 });
  }
  const store = await getPhase2Store();
  const commissions = store.commissions.filter(
    (entry) => !session.isoId || entry.isoId === session.isoId,
  );
  const format = new URL(request.url).searchParams.get("format") || "csv";
  if (session.email) {
    await emitEmailEvent({
      event: "iso.statement_ready",
      recipient: session.email,
      relatedId: session.isoId,
    });
  }
  if (format === "pdf") {
    const pdf = await statementPdf(commissions, store.merchants);
    return new NextResponse(Buffer.from(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": "attachment; filename=iso-statement.pdf",
      },
    });
  }
  return new NextResponse(statementCsv(commissions, store.merchants), {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": "attachment; filename=iso-statement.csv",
    },
  });
}
