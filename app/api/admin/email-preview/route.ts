import { NextResponse } from "next/server";
import { render } from "react-email";
import { getPortalSession } from "@/lib/auth/session";
import { AUTOMATIONS, isAutomationEvent } from "@/lib/email/automations";
import { AutomationEmail } from "@/lib/email/automation-templates";
import { loadPartnerCallCard } from "@/lib/data/partner-mail";
import { SITE_URL } from "@/lib/marketing/site";
import {
  buildPartnerNeverSent,
  buildPartnerQuiet,
  buildPartnerWelcome,
  type PartnerMailFacts,
} from "@/lib/partners/follow-up";

/**
 * Admin preview of one automation email, rendered with sample names.
 * Nothing is sent and nothing is recorded. The sample is marked as such.
 */
export async function GET(request: Request) {
  const session = await getPortalSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const event = new URL(request.url).searchParams.get("event") ?? "";
  if (!isAutomationEvent(event)) {
    return NextResponse.json({ ok: false, error: "Unknown email." }, { status: 404 });
  }
  const definition = AUTOMATIONS[event];
  const callCard = await loadPartnerCallCard();
  const facts: PartnerMailFacts = {
    partnerName: "Sample Partner LLC",
    managerName: session.fullName || "Your manager",
    managerEmail: session.email,
    managerPhone: null,
    bookingUrl: null,
    callCard,
    dashboardUrl: `${SITE_URL}/iso/dashboard`,
    dealsUrl: `${SITE_URL}/iso/files`,
    dealsSent: 2,
    commissionRate: 0.2,
  };
  const content =
    event === "partner.welcome_0"
      ? buildPartnerWelcome(0, facts)
      : event === "partner.welcome_2"
        ? buildPartnerWelcome(2, facts)
        : event === "partner.welcome_5"
          ? buildPartnerWelcome(5, facts)
          : event === "partner.welcome_10"
            ? buildPartnerWelcome(10, facts)
            : event === "partner.never_sent"
              ? buildPartnerNeverSent(facts)
              : event === "partner.quiet"
                ? buildPartnerQuiet(facts)
                : null;
  const html = await render(
    AutomationEmail({
      templateId: definition.templateId,
      unsubscribeUrl: definition.commercial ? `${SITE_URL}/unsubscribe` : null,
      content,
    }),
  );
  const banner =
    '<div style="background:#fff7d6;color:#5c4a00;font:14px Georgia,serif;padding:10px 16px;border-bottom:1px solid #e6d79a">Preview with sample names. Nothing was sent.</div>';
  return new NextResponse(banner + html, {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" },
  });
}
