import { NextResponse } from "next/server";
import { getPortalSession } from "@/lib/auth/session";
import { writeCreditorImport } from "@/lib/data/portal-writes";

const MAX_CSV_BYTES = 512 * 1024;
const MAX_CSV_ROWS = 2000;
const DEPARTMENTS = new Set([
  "collections",
  "recovery",
  "legal",
  "settlements",
  "iso_broker",
]);

function parseCsv(text: string) {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (lines.length < 2) {
    return { ok: false as const, error: "CSV needs a header and at least one row." };
  }
  const header = lines[0].toLowerCase();
  if (!header.includes("legal_name") && !header.startsWith("legal")) {
    return { ok: false as const, error: "CSV header must include legal_name." };
  }
  if (lines.length - 1 > MAX_CSV_ROWS) {
    return { ok: false as const, error: "CSV has too many rows." };
  }
  const rows = [];
  for (const line of lines.slice(1)) {
    const cells = line.split(",").map((cell) => cell.trim());
    if (cells.length < 2 || !cells[0]) {
      return { ok: false as const, error: "Each CSV row needs a legal name and department." };
    }
    const department = (cells[1] || "").toLowerCase();
    if (!DEPARTMENTS.has(department)) {
      return { ok: false as const, error: "CSV department is not recognized." };
    }
    rows.push({
      legalName: cells[0],
      department,
      phone: cells[2] || "",
      email: cells[3] || "",
      address: cells[4] || "",
      portalUrl: cells[5] || "",
      sourceUrl: cells[6] || "",
    });
  }
  return { ok: true as const, rows };
}

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || !["admin", "negotiator"].includes(session.role)) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const contentType = request.headers.get("content-type") || "";
  let text = "";
  if (contentType.includes("multipart/form-data")) {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ ok: false, error: "A CSV file is required." }, { status: 400 });
    }
    if (file.size > MAX_CSV_BYTES) {
      return NextResponse.json({ ok: false, error: "CSV file is too large." }, { status: 413 });
    }
    text = await file.text();
  } else {
    text = await request.text();
    if (text.length > MAX_CSV_BYTES) {
      return NextResponse.json({ ok: false, error: "CSV file is too large." }, { status: 413 });
    }
  }
  const parsed = parseCsv(text);
  if (!parsed.ok) {
    return NextResponse.json(parsed, { status: 400 });
  }
  const result = await writeCreditorImport(parsed.rows, session.role);
  return NextResponse.json(result);
}
