/**
 * The founding-partner welcome: the note a partner gets the moment their
 * agreement is on file, in the portal and in the welcome email. The rate
 * comes from their own record; nothing here invents a number.
 */
export const FOUNDING_RATE = 0.2;

export function isFoundingRate(commissionRate: number): boolean {
  return commissionRate >= FOUNDING_RATE;
}

export function foundingWelcomeLines(partnerName: string, commissionRate: number): string[] {
  const first = partnerName.trim().split(/\s+/)[0] || "there";
  const rate = Math.round(commissionRate * 100);
  return [
    `Welcome to FinNova, ${first}. Thank you for joining the portal.`,
    `You are one of our first partners, so your rate is ${rate}% of every program fee we collect on your deals.`,
    "That rate is for the partners who trusted us early. Once we pass 50 partners, new partners start lower. Yours is written into your agreement.",
    "Send a deal and let's get you paid.",
  ];
}
