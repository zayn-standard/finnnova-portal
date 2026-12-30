export const EMAIL_FROM = "FinNova Relief <hello@mail.finnnovarelief.com>";

/**
 * TODO(Zayn): add the street address required for non-transactional mail.
 * Until then the footer uses the legal name, Florida, and the site.
 */
export const EMAIL_POSTAL_FOOTER =
  "FinNova LLC d/b/a Finnova Relief · Florida · finnnovarelief.com";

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
  | "iso_spiff_earned";

export type AutomationDefinition = {
  event: AutomationEvent;
  templateId: AutomationTemplateId;
  delayHours: number;
  stopCondition: "esign_complete" | null;
  commercial: boolean;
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
};

export function isAutomationEvent(value: string): value is AutomationEvent {
  return (AUTOMATION_EVENTS as readonly string[]).includes(value);
}
