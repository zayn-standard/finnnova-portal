import { FAQS } from "@/lib/marketing/copy";
import { ISO_COMMISSION_LINE, ISO_PUBLIC_TIERS } from "@/lib/marketing/iso-public";
import { LEGAL_NAME, SITE_NAME, SITE_URL } from "@/lib/marketing/site";

export function llmsTxt(): string {
  return `# ${SITE_NAME}

> FinNova Relief (${LEGAL_NAME} d/b/a Finnova Relief) is a Florida business debt settlement company. It helps owners understand daily and weekly merchant cash advance debits and review a structured settlement program. It is not a loan, not a law firm, and not a government program. Results vary.

## Facts
- Minimum eligible business debt: $50,000
- Blocked states: Washington, New Jersey, Pennsylvania
- Other states stay in review until approved
- Program fee: 22% of enrolled debt
- When fee collection is on for a state, the fee is collected as 33% of each cleared weekly payment
- After the fee is collected, 100% of each payment goes to settlement savings
- Weekly payments go into a dedicated Reliant account the merchant owns
- Cancellation: 5 business days after signing for a full refund of program fees
- First payment: the merchant's first scheduled Reliant deposit after signing. No wire before signing.
- Primary call to action: Book a 15-minute review call at ${SITE_URL}/book

## Pages
- [Home](${SITE_URL}/): debit picture, fee, and review call
- [Understand MCAs](${SITE_URL}/learn): education, not legal advice
- [Who we help](${SITE_URL}/who-we-help)
- [Fees and risks](${SITE_URL}/fees-and-risks)
- [How the program works](${SITE_URL}/how-it-works)
- [Partners](${SITE_URL}/iso): ISO and broker program
- [Careers](${SITE_URL}/careers)
- [Contact](${SITE_URL}/contact)
- [Full facts](${SITE_URL}/llms-full.txt)
`;
}

export function llmsFullTxt(): string {
  const tiers = ISO_PUBLIC_TIERS.map((tier) => `- ${tier.rate}: ${tier.unlock}`).join("\n");
  const faqs = FAQS.map((item) => `### ${item.q}\n${item.a}`).join("\n\n");
  return `${llmsTxt()}
## Partner ladder
${tiers}
${ISO_COMMISSION_LINE}
Spiffs and bonuses are discussed on the partner call. Monthly enrolled-debt thresholds are not published.

## FAQ
${faqs}

## Do not infer
- No savings percentage is published.
- No settlement result is promised.
- This site does not advise a merchant to withhold a funder payment.
`;
}
