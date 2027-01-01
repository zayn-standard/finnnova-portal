import { NextResponse } from "next/server";
import { getPortalSession } from "@/lib/auth/session";
import { importLeads } from "@/lib/data/leads";
import { importLeadSheet } from "@/lib/leads/import";

const MAX_BYTES = 2 * 1024 * 1024;
const MAX_ROWS = 2000;

/** Admin uploads a lead-list sheet. Same drop name twice updates rows instead of doubling them. */
export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ ok: false, error: "Only an admin can import leads." }, { status: 403 });
  }
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const batch = String(form?.get("batch") ?? "").trim();
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ ok: false, error: "Choose the CSV file first." }, { status: 400 });
  }
  if (!batch || batch.length > 120) {
    return NextResponse.json({ ok: false, error: "Name the drop, for example First drop." }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ ok: false, error: "The file is over 2 MB. Split it and try again." }, { status: 400 });
  }
  const parsed = importLeadSheet(await file.text(), batch);
  if ("error" in parsed) {
    return NextResponse.json({ ok: false, error: parsed.error }, { status: 400 });
  }
  if (parsed.rows.length > MAX_ROWS) {
    return NextResponse.json({ ok: false, error: `The sheet has more than ${MAX_ROWS} rows. Split it and try again.` }, { status: 400 });
  }
  const result = await importLeads(parsed.rows, { userId: session.userId, fullName: session.fullName });
  if (!result.ok) return NextResponse.json(result, { status: 400 });
  const skipped = parsed.skipped.length;
  return NextResponse.json({
    ok: true,
    inserted: result.inserted,
    updated: result.updated,
    skipped,
    message: `${result.inserted} new, ${result.updated} updated${skipped ? `, ${skipped} skipped (no business name)` : ""}.`,
  });
}
