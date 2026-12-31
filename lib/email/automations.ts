export const EMAIL_FROM = "FinNova Relief <hello@mail.finnnovarelief.com>";

/**
 * Marketing mail needs a street address in the footer. It comes from the
 * NEXT_PUBLIC_FINNOVA_MAILING_ADDRESS env (a business mailing address, never
 * a home address). Until it is set, partner marketing emails do not send and
 * the footer falls back to the legal name, Florida, and the site.
 */
export const EMAIL_POSTAL_FOOTER =
  "FinNova LLC d/b/a Finnova Relief · Florida · finnnovarelief.com";

export function configuredEmailMailingAddress(): string | null {
  const value = process.env.NEXT_PUBLIC_FINNOVA_MAILING_ADDRESS?.trim();
  return value ? value : null;
}

export function emailPostalFooter(): string {
  const address = configuredEmailMailingAddress();
  return address ? `FinNova LLC d/b/a Finnova Relief · ${address} · finnnovarelief.com` : EMAIL_POSTAL_FOOTER;
}

export const AUTOMATION_EVENTS = [
  "merchant.review_call_booked",
  "merchant.qualification_received",
  "merchant.disclosure_accepted",
  "merchant.esign_packet_sent",
  "merchant.esign_reminder_24h",
  "merchant.esign_reminder_72h",
  "merchant.enrollment_complete",
  "merchant.first_deposit_cleared",
  "merchant.cancellation_window_notice",
  "iso.application_received",
  "iso.approved",
  "iso.merchant_stage",
  "iso.statement_ready",
  "careers.application_received",
  "staff.lead_digest",
  "iso.nudge",
  "iso.weekly_summary",
  "iso.spiff_earned",
  "partner.welcome_0",
  "partner.welcome_2",
  "partner.welcome_5",
  "partner.welcome_10",
  "partner.never_sent",
  "partner.quiet",
] as const;

export type AutomationEvent = (typeof AUTOMATION_EVENTS)[number];

export type AutomationTemplateId =
  | "review_call_booked"
  | "qualification_received"
  | "disclosure_accepted"
  | "esign_packet_sent"
  | "esign_reminder"
  | "enrollment_complete"
  | "first_deposit_cleared"
  | "cancellation_window_notice"
  | "iso_application_received"
  | "iso_approved"
  | "iso_merchant_stage"
  | "iso_statement_ready"
  | "careers_application_received"
  | "staff_lead_digest"
  | "iso_nudge"
  | "iso_weekly_summary"
  | "iso_spiff_earned"
  | "partner_welcome_0"
  | "partner_welcome_2"
  | "partner_welcome_5"
  | "partner_welcome_10"
  | "partner_never_sent"
  | "partner_quiet";

export type AutomationDefinition = {
  event: AutomationEvent;
  templateId: AutomationTemplateId;
  delayHours: number;
  stopCondition: "esign_complete" | "partner_first_deal" | null;
  commercial: boolean;
  /**
   * Partner marketing: needs the mailing address and an unsubscribe link,
   * skips staff and unsubscribed addresses, and keeps three days between
   * sends to the same partner. The welcome drip is its own sequence and
   * does not wait on the gap, but it counts toward it for everything else.
   */
  partnerMarketing?: "drip" | "campaign";
};

export const AUTOMATIONS: Record<AutomationEvent, AutomationDefinition> = {
  "merchant.review_call_booked": {
    event: "merchant.review_call_booked",
    templateId: "review_call_booked",
    delayHours: 0,
    stopCondition: null,
    commercial: true,
  },
  "merchant.qualification_received": {
    event: "merchant.qualification_received",
    templateId: "qualification_received",
    delayHours: 0,
    stopCondition: null,
    commercial: false,
  },
  "merchant.disclosure_accepted": {
    event: "merchant.disclosure_accepted",
    templateId: "disclosure_accepted",
    delayHours: 0,
    stopCondition: null,
    commercial: false,
  },
  "merchant.esign_packet_sent": {
    event: "merchant.esign_packet_sent",
    templateId: "esign_packet_sent",
    delayHours: 0,
    stopCondition: null,
    commercial: false,
  },
  "merchant.esign_reminder_24h": {
    event: "merchant.esign_reminder_24h",
    templateId: "esign_reminder",
    delayHours: 24,
    stopCondition: "esign_complete",
    commercial: false,
  },
  "merchant.esign_reminder_72h": {
    event: "merchant.esign_reminder_72h",
    templateId: "esign_reminder",
    delayHours: 72,
    stopCondition: "esign_complete",
    commercial: false,
  },
  "merchant.enrollment_complete": {
    event: "merchant.enrollment_complete",
    templateId: "enrollment_complete",
    delayHours: 0,
    stopCondition: null,
    commercial: false,
  },
  "merchant.first_deposit_cleared": {
    event: "merchant.first_deposit_cleared",
    templateId: "first_deposit_cleared",
    delayHours: 0,
    stopCondition: null,
    commercial: false,
  },
  "merchant.cancellation_window_notice": {
    event: "merchant.cancellation_window_notice",
    templateId: "cancellation_window_notice",
    delayHours: 0,
    stopCondition: null,
    commercial: false,
  },
  "iso.application_received": {
    event: "iso.application_received",
    templateId: "iso_application_received",
    delayHours: 0,
    stopCondition: null,
    commercial: true,
  },
  "iso.approved": {
    event: "iso.approved",
    templateId: "iso_approved",
    delayHours: 0,
    stopCondition: null,
    commercial: false,
  },
  "iso.merchant_stage": {
    event: "iso.merchant_stage",
    templateId: "iso_merchant_stage",
    delayHours: 0,
    stopCondition: null,
    commercial: false,
  },
  "iso.statement_ready": {
    event: "iso.statement_ready",
    templateId: "iso_statement_ready",
    delayHours: 0,
    stopCondition: null,
    commercial: false,
  },
  "careers.application_received": {
    event: "careers.application_received",
    templateId: "careers_application_received",
    delayHours: 0,
    stopCondition: null,
    commercial: true,
  },
  "staff.lead_digest": {
    event: "staff.lead_digest",
    templateId: "staff_lead_digest",
    delayHours: 0,
    stopCondition: null,
    commercial: true,
  },
  "iso.nudge": {
    event: "iso.nudge",
    templateId: "iso_nudge",
    delayHours: 0,
    stopCondition: null,
    commercial: true,
  },
  "iso.weekly_summary": {
    event: "iso.weekly_summary",
    templateId: "iso_weekly_summary",
    delayHours: 0,
    stopCondition: null,
    commercial: true,
  },
  "iso.spiff_earned": {
    event: "iso.spiff_earned",
    templateId: "iso_spiff_earned",
    delayHours: 0,
    stopCondition: null,
    commercial: false,
  },
  "partner.welcome_0": {
    event: "partner.welcome_0",
    templateId: "partner_welcome_0",
    delayHours: 0,
    stopCondition: "partner_first_deal",
    commercial: true,
    partnerMarketing: "drip",
  },
  "partner.welcome_2": {
    event: "partner.welcome_2",
    templateId: "partner_welcome_2",
    delayHours: 48,
    stopCondition: "partner_first_deal",
    commercial: true,
    partnerMarketing: "drip",
  },
  "partner.welcome_5": {
    event: "partner.welcome_5",
    templateId: "partner_welcome_5",
    delayHours: 120,
    stopCondition: "partner_first_deal",
    commercial: true,
    partnerMarketing: "drip",
  },
  "partner.welcome_10": {
    event: "partner.welcome_10",
    templateId: "partner_welcome_10",
    delayHours: 240,
    stopCondition: "partner_first_deal",
    commercial: true,
    partnerMarketing: "drip",
  },
  "partner.never_sent": {
    event: "partner.never_sent",
    templateId: "partner_never_sent",
    delayHours: 0,
    stopCondition: null,
    commercial: true,
    partnerMarketing: "campaign",
  },
  "partner.quiet": {
    event: "partner.quiet",
    templateId: "partner_quiet",
    delayHours: 0,
    stopCondition: null,
    commercial: true,
    partnerMarketing: "campaign",
  },
};

/** Plain names for the admin switch list. */
export const AUTOMATION_LABELS: Record<AutomationEvent, string> = {
  "merchant.review_call_booked": "Client: review call request received",
  "merchant.qualification_received": "Client: qualification received",
  "merchant.disclosure_accepted": "Client: disclosures recorded",
  "merchant.esign_packet_sent": "Client: enrollment packet ready",
  "merchant.esign_reminder_24h": "Client: packet unsigned after 24 hours",
  "merchant.esign_reminder_72h": "Client: packet unsigned after 72 hours",
  "merchant.enrollment_complete": "Client: enrollment confirmed",
  "merchant.first_deposit_cleared": "Client: first deposit cleared",
  "merchant.cancellation_window_notice": "Client: cancellation window",
  "iso.application_received": "Partner: inquiry received",
  "iso.approved": "Partner: account approved",
  "iso.merchant_stage": "Partner: a deal moved (and the client invite)",
  "iso.statement_ready": "Partner: statement ready",
  "careers.application_received": "Careers: application received",
  "staff.lead_digest": "Team: daily lead digest",
  "iso.nudge": "Partner: month-so-far reminder",
  "iso.weekly_summary": "Partner: Monday week in numbers",
  "iso.spiff_earned": "Partner: spiff earned",
  "partner.welcome_0": "Partner follow-up: welcome, day 0",
  "partner.welcome_2": "Partner follow-up: day 2",
  "partner.welcome_5": "Partner follow-up: day 5",
  "partner.welcome_10": "Partner follow-up: day 10",
  "partner.never_sent": "Partner follow-up: never sent a deal (weekly)",
  "partner.quiet": "Partner follow-up: gone quiet (every 10 days)",
};

export const PARTNER_FOLLOW_UP_EVENTS: readonly AutomationEvent[] = [
  "partner.welcome_0",
  "partner.welcome_2",
  "partner.welcome_5",
  "partner.welcome_10",
  "partner.never_sent",
  "partner.quiet",
];

export function isAutomationEvent(value: string): value is AutomationEvent {
  return (AUTOMATION_EVENTS as readonly string[]).includes(value);
}
