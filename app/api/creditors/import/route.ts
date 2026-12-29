import { NextResponse } from "next/server";
import { getPortalSession } from "@/lib/auth/session";
import { writeCreditorImport } from "@/lib/data/portal-writes";

function parseCsv(text: string) {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (lines.length < 2) {
    return [];
  }
  return lines.slice(1).map((line) => {
    const [legalName, department, phone, email, address, portalUrl, sourceUrl] = line
      .split(",")
      .map((cell) => cell.trim());
    return {
      legalName: legalName || "",
      department: department || "",
      phone: phone || "",
      email: email || "",
      address: address || "",
      portalUrl: portalUrl || "",
      sourceUrl: sourceUrl || "",
    };
  });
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
    text = await file.text();
  } else {
    text = await request.text();
  }
  const rows = parseCsv(text);
  if (!rows.length) {
    return NextResponse.json({ ok: false, error: "CSV needs a header and at least one row." }, { status: 400 });
  }
  const result = await writeCreditorImport(rows, session.role);
  return NextResponse.json(result);
}
