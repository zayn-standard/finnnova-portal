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
  | "iso_badge_unlocked";

const SUBJECTS: Record<EmailTemplateKey, string> = {
  magic_link: "Your FinNova portal login link",
  onboarding_invite: "Continue your FinNova enrollment",
  step_reminder: "A FinNova enrollment step is waiting",
  disclosure_copy: "Copy of your FinNova disclosures",
  esign_ready: "Your FinNova enrollment packet is ready",
  enrollment_confirmed: "Your FinNova enrollment is confirmed",
  missed_payment: "A FinNova weekly payment was missed",
  iso_referral: "A merchant started from your FinNova referral link",
  iso_statement_ready: "Your monthly FinNova ISO statement is ready",
  iso_level_up: "Your FinNova ISO level changed",
  iso_badge_unlocked: "You unlocked a FinNova ISO badge",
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
