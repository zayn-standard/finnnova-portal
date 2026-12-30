import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Link,
  Preview,
  Text,
} from "react-email";
import {
  EMAIL_POSTAL_FOOTER,
  type AutomationTemplateId,
} from "@/lib/email/automations";

const COPY: Record<
  AutomationTemplateId,
  { subject: string; heading: string; body: string }
> = {
  review_call_booked: {
    subject: "Your FinNova review call request",
    heading: "We received your review call request",
    body: "A person will follow up about the preferred times. This is not an enrollment and not an offer to settle any debt.",
  },
  qualification_received: {
    subject: "Your FinNova qualification was received",
    heading: "Qualification received",
    body: "FinNova received the file for review. Qualification is not an offer to settle any debt. Results vary.",
  },
  disclosure_accepted: {
    subject: "Your FinNova disclosures were recorded",
    heading: "Disclosures recorded",
    body: "The short-term working capital disclosures were recorded with the enrollment file. Keep the copy for your records.",
  },
  esign_packet_sent: {
    subject: "Your FinNova enrollment packet is ready",
    heading: "Enrollment packet ready",
    body: "The enrollment packet for the short-term working capital program is ready to review. An optional add-on is included only if it was selected.",
  },
  esign_reminder: {
    subject: "Your FinNova enrollment packet is still unsigned",
    heading: "The enrollment packet is still unsigned",
    body: "The short-term working capital enrollment packet is still waiting for a signature. Signing is optional until you decide to proceed.",
  },
  enrollment_complete: {
    subject: "Your FinNova enrollment is confirmed",
    heading: "Enrollment confirmed",
    body: "Enrollment in the short-term working capital program is confirmed. The first payment is the first scheduled Reliant deposit after signing.",
  },
  first_deposit_cleared: {
    subject: "A FinNova Reliant deposit cleared",
    heading: "First deposit cleared",
    body: "The first Reliant deposit cleared. This notice does not promise a settlement result.",
  },
  cancellation_window_notice: {
    subject: "Your FinNova cancellation window",
    heading: "Cancellation window",
    body: "The cancellation window is five business days after signing, unless the program setting says otherwise. Cancellation instructions are in the disclosure.",
  },
  iso_application_received: {
    subject: "Your FinNova partner inquiry",
    heading: "Partner inquiry received",
    body: "FinNova received the partner inquiry. A person will follow up. Commission terms are in the ISO agreement.",
  },
  iso_approved: {
    subject: "Your FinNova partner account is approved",
    heading: "Partner account approved",
    body: "The partner account is approved. Commissions are paid only on cleared merchant payments.",
  },
  iso_merchant_stage: {
    subject: "A referred FinNova file moved",
    heading: "A referred file moved",
    body: "A referred file moved to a new stage. Open the partner dashboard for the current status.",
  },
  iso_statement_ready: {
    subject: "Your FinNova commission statement is ready",
    heading: "Commission statement ready",
    body: "The monthly commission statement is ready in the partner portal. Commissions are paid only on cleared merchant payments.",
  },
  careers_application_received: {
    subject: "Your FinNova application was received",
    heading: "Application received",
    body: "FinNova received the application. A person will follow up if there is a fit.",
  },
  staff_lead_digest: {
    subject: "FinNova lead digest",
    heading: "Lead and alert digest",
    body: "New review requests, qualifications, and open alerts are waiting in the staff portal.",
  },
  iso_nudge: {
    subject: "Where your month stands",
    heading: "Here is the month so far",
    body: "Enrolled files, spiff progress, and the files still waiting are on the partner dashboard.",
  },
  iso_weekly_summary: {
    subject: "Your week with FinNova",
    heading: "Your week in numbers",
    body: "Files submitted, files enrolled, and commission posted last week are on the partner dashboard. Commissions are paid only on cleared merchant payments.",
  },
  iso_spiff_earned: {
    subject: "You earned a FinNova spiff",
    heading: "A spiff is yours",
    body: "Enough referred files enrolled this month to earn a spiff. An admin reviews it, then it pays with your next statement.",
  },
};

/** Per-recipient content. When given, it replaces the template's fixed copy. */
export type AutomationContent = {
  subject: string;
  heading: string;
  lines: string[];
  ctaLabel?: string;
  ctaUrl?: string;
};

export function automationSubject(templateId: AutomationTemplateId): string {
  return COPY[templateId].subject;
}

export function AutomationEmail({
  templateId,
  unsubscribeUrl,
  content,
}: {
  templateId: AutomationTemplateId;
  unsubscribeUrl: string | null;
  content?: AutomationContent | null;
}) {
  const copy = COPY[templateId];
  const subject = content?.subject ?? copy.subject;
  const heading = content?.heading ?? copy.heading;
  const lines = content?.lines ?? [copy.body];
  return (
    <Html lang="en">
      <Head />
      <Preview>{subject}</Preview>
      <Body style={{ backgroundColor: "#f6f4ef", fontFamily: "Georgia, serif" }}>
        <Container style={{ padding: "24px", backgroundColor: "#ffffff" }}>
          <Heading style={{ color: "#102033" }}>{heading}</Heading>
          {lines.map((line, index) => (
            <Text key={index} style={{ color: "#1a2332" }}>
              {line}
            </Text>
          ))}
          {content?.ctaUrl ? (
            <Text>
              <Link
                href={content.ctaUrl}
                style={{
                  display: "inline-block",
                  backgroundColor: "#0c6b56",
                  color: "#ffffff",
                  padding: "10px 18px",
                  borderRadius: "999px",
                  textDecoration: "none",
                  fontWeight: 600,
                }}
              >
                {content.ctaLabel ?? "Open the dashboard"}
              </Link>
            </Text>
          ) : null}
          <Text style={{ color: "#5c6778", fontSize: "12px" }}>{EMAIL_POSTAL_FOOTER}</Text>
          {unsubscribeUrl ? (
            <Text style={{ color: "#5c6778", fontSize: "12px" }}>
              <Link href={unsubscribeUrl}>Unsubscribe</Link>
            </Text>
          ) : null}
        </Container>
      </Body>
    </Html>
  );
}

export function automationCopyIsCompliant(templateId: AutomationTemplateId): boolean {
  const text = `${COPY[templateId].subject} ${COPY[templateId].heading} ${COPY[templateId].body}`.toLowerCase();
  return (
    !text.includes("mca") &&
    !text.includes("citadel") &&
    !text.includes("you will save") &&
    !text.includes("guaranteed")
  );
}
