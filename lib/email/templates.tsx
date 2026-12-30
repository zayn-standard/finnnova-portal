import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Text,
} from "react-email";

export type EmailTemplateKey =
  | "magic_link"
  | "onboarding_invite"
  | "step_reminder"
  | "disclosure_copy"
  | "esign_ready"
  | "enrollment_confirmed"
  | "missed_payment"
  | "iso_referral"
  | "iso_statement_ready"
  | "iso_level_up"
  | "iso_badge_unlocked"
  | "iso_agreement_copy"
  | "iso_agreement_signed"
  | "iso_email_confirm"
  | "esign_request"
  | "esign_reminder"
  | "esign_completed"
  | "esign_declined"
  | "esign_voided"
  | "esign_sender_signed"
  | "lead_booking_received";

const SUBJECTS: Record<EmailTemplateKey, string> = {
  magic_link: "Your FinNova Relief login link",
  onboarding_invite: "Continue your FinNova Relief enrollment",
  step_reminder: "A FinNova Relief enrollment step is waiting",
  disclosure_copy: "Copy of your FinNova Relief disclosure",
  esign_ready: "Your FinNova Relief enrollment packet is ready",
  enrollment_confirmed: "Your FinNova Relief enrollment is confirmed",
  missed_payment: "A FinNova Relief weekly payment was missed",
  iso_referral: "A merchant started from your FinNova Relief referral link",
  iso_statement_ready: "Your monthly FinNova Relief ISO statement is ready",
  iso_level_up: "Your FinNova Relief ISO level changed",
  iso_badge_unlocked: "You earned a FinNova Relief ISO badge",
  iso_agreement_copy: "Your signed FinNova Relief ISO agreement",
  iso_agreement_signed: "An ISO signed the FinNova Relief partner agreement",
  iso_email_confirm: "Confirm your FinNova Relief partner email",
  esign_request: "A document from FinNova Relief is ready for your signature",
  esign_reminder: "Reminder: a FinNova Relief document is waiting for your signature",
  esign_completed: "Your FinNova Relief document is fully signed",
  esign_declined: "A signer declined a FinNova Relief document",
  esign_voided: "A FinNova Relief document was voided",
  esign_sender_signed: "A signer completed a FinNova Relief document",
  lead_booking_received: "New review call request on finnnovarelief.com",
};

export function subjectForTemplate(template: EmailTemplateKey): string {
  return SUBJECTS[template];
}

export function PortalEmail({
  preview,
  heading,
  body,
}: {
  preview: string;
  heading: string;
  body: string;
}) {
  return (
    <Html lang="en">
      <Head />
      <Preview>{preview}</Preview>
      <Body style={{ backgroundColor: "#f6f3ee", fontFamily: "Georgia, serif" }}>
        <Container style={{ padding: "24px", backgroundColor: "#ffffff" }}>
          <Heading style={{ color: "#0c2340" }}>{heading}</Heading>
          <Text style={{ color: "#1a2332", whiteSpace: "pre-wrap" }}>{body}</Text>
          <Text style={{ color: "#5c6778", fontSize: "12px" }}>
            FinNova LLC d/b/a Finnova Relief · finnnovarelief.com
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
