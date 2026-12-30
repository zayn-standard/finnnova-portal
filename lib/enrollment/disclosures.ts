export const ACTIVE_DISCLOSURE_VERSION = "v1.0";
export const ACTIVE_DISCLOSURE_TITLE = "FinNova Relief Program Disclosure";
export const MAILING_ADDRESS_TOKEN = "[MAILING_ADDRESS]";

export const ACTIVE_DISCLOSURE_BODY = `FinNova LLC d/b/a Finnova Relief is a Florida company that negotiates unsecured business debt, including short-term working capital, on behalf of business owners. We are not a lender and not a law firm, and we do not give legal or tax advice.

Results vary. We cannot guarantee that any creditor will settle, how much any debt will be reduced, or how long it will take.

Program fee: 22% of the debt you enroll. It is collected at 33% of each cleared weekly payment until the full fee is collected. After that, 100% of each payment goes to your settlement savings. The fee never exceeds 22% of enrolled debt. Your exact fee, weekly payment and estimated weeks to collect the fee are shown on your cost sheet.

Your weekly payments go into a dedicated account at RAM Payment, LLC dba Reliant. You own that account. Any optional add-on is priced separately on your cost sheet and is your choice.

You decide whether to keep paying your creditors. We do not tell you to stop. If payments to a creditor stop, that creditor may continue collection, sue, or report to credit agencies, and fees or interest may increase.

Cancellation: you may cancel within 5 business days of signing for a full refund of program fees by written notice to [MAILING_ADDRESS] or zayn@finnnovarelief.com.

This program is not available to businesses located, formed, or owned by residents in Washington, New Jersey, or Pennsylvania.`;

export const ACTIVE_VERBAL_SCRIPT_VERSION = "v1.0";
export const ACTIVE_VERBAL_SCRIPT_BODY =
  "FinNova Relief is not a lender and not a law firm. Results vary. We cannot guarantee that any creditor will settle. The program fee is 22% of enrolled debt and is collected at 33% of each cleared weekly payment. You may cancel within 5 business days of signing for a full refund. Washington, New Jersey, and Pennsylvania cannot enroll. You decide whether to keep paying your creditors. We do not tell you to stop. Do you agree to enroll?";

export const DISCLOSURE_ADDRESS_ERROR =
  "Disclosures cannot be accepted until the business mailing address is configured.";

export const STAFF_ONLY_STEPS = [
  "sales_close",
  "verbal_yes",
  "signer_verification",
  "zoom_onboarding",
  "esign",
  "wire",
  "reliant_handoff",
  "citadel_setup",
  "outstanding_documents",
  "weekly_draw",
] as const;

export const ZOOM_ONBOARDING_HOSTS = ["Kiana", "Zayn"] as const;

export function configuredMailingAddress(): string | null {
  const value = process.env.NEXT_PUBLIC_FINNOVA_MAILING_ADDRESS?.trim();
  return value ? value : null;
}

export function renderDisclosureBody(
  body: string = ACTIVE_DISCLOSURE_BODY,
  address: string | null = configuredMailingAddress(),
): string | null {
  if (!address) {
    return null;
  }
  return body.replaceAll(MAILING_ADDRESS_TOKEN, address);
}
