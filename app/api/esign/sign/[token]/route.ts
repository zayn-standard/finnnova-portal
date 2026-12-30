import { NextResponse } from "next/server";
import { looksLikeSigningToken } from "@/lib/esign/tokens";
import { signByToken } from "@/lib/esign/service";
import { pngFromDataUrl, signSchema } from "@/lib/esign/validate";
import { getRequestAuditMeta } from "@/lib/request-meta";
import { isDemoMode } from "@/lib/supabase/env";
import { logError } from "@/lib/logging";

export async function POST(request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  if (!looksLikeSigningToken(token)) return NextResponse.json({ ok: false, error: "This signing link is not valid." }, { status: 404 });
  if (isDemoMode()) return NextResponse.json({ ok: false, error: "E-sign needs the live database." }, { status: 400 });
  const parsed = signSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "Check your name and consent, then try again." }, { status: 400 });
  const image = parsed.data.signatureKind === "drawn" ? pngFromDataUrl(parsed.data.signatureImage) : null;
  if (parsed.data.signatureKind === "drawn" && !image) {
    return NextResponse.json({ ok: false, error: "Draw your signature or switch to a typed signature." }, { status: 400 });
  }
  try {
    const result = await signByToken(
      token,
      { consent: parsed.data.consent, typedName: parsed.data.typedName, signatureKind: parsed.data.signatureKind, signatureImagePng: image, textValues: parsed.data.textValues },
      await getRequestAuditMeta(),
    );
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch (error) {
    logError("esign_sign_failed", { message: error instanceof Error ? error.message : "unknown" });
    return NextResponse.json({ ok: false, error: "Your signature could not be recorded. Try again in a minute." }, { status: 500 });
  }
}
