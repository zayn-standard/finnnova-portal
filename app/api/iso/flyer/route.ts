import { NextResponse } from "next/server";
import { getPortalSession } from "@/lib/auth/session";
import { loadIsoOnboarding } from "@/lib/data/iso-onboarding";
import { mailingAddressFromEnv } from "@/lib/iso/agreement";
import { buildIsoFlyerPdf } from "@/lib/iso/flyer";
import { resolveToolsPartner } from "@/lib/iso/tools-copy";
import { logError } from "@/lib/logging";

/** The partner's one-page flyer. Admin and staff get a sample with their own name. */
export async function GET() {
  const session = await getPortalSession();
  if (!session || !["iso", "admin", "staff"].includes(session.role)) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const iso = session.role === "iso" ? await loadIsoOnboarding(session.isoId) : null;
  if (session.role === "iso" && !iso) {
    return NextResponse.json({ ok: false, error: "Partner file not found." }, { status: 404 });
  }
  const partner = resolveToolsPartner(iso, { fullName: session.fullName, email: session.email });
  if (!partner.linkActive) {
    return NextResponse.json({ ok: false, error: "Sign the agreement before sharing your link." }, { status: 403 });
  }
  try {
    const pdf = await buildIsoFlyerPdf({
      partnerName: partner.partnerName,
      phone: partner.phone,
      email: partner.email,
      referralUrl: partner.referralUrl,
      mailingAddress: mailingAddressFromEnv(),
    });
    const filename = partner.referralCode ? `finnova-flyer-${partner.referralCode}.pdf` : "finnova-flyer-sample.pdf";
    return new NextResponse(Buffer.from(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename=${filename}`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    logError("iso_flyer_failed");
    return NextResponse.json({ ok: false, error: "The flyer could not be built." }, { status: 500 });
  }
}
