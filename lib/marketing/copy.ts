/**
 * Public marketing copy. Keep the no-guarantee and state-block lines intact.
 * No guaranteed outcomes, savings percentages, or legal promises.
 * MCA wording is allowed on public pages.
 */

export const PROBLEM_CARDS = [
  {
    title: "The debit hits first",
    body: "Daily or weekly ACH pulls can leave the operating account before payroll, inventory, or vendors get paid.",
  },
  {
    title: "A second advance covers the first",
    body: "Owners often take another advance to keep up with the first one. Each new debit lands on the same deposits.",
  },
  {
    title: "A renewal resets the clock",
    body: "A renewal can start the calendar over without cutting the balance. The business stays on the same weekly drain.",
  },
  {
    title: "Liens and lawsuits change the file",
    body: "UCC filings, demand letters, lawsuits, and confession-of-judgment clauses are legal events. FinNova Relief is not a law firm and does not promise to stop them.",
  },
] as const;

export const EDUCATION = [
  {
    title: "What an MCA is",
    body: "A merchant cash advance is usually a purchase of future receivables. Repayment comes out as frequent ACH debits. It is not a bank term loan. The FinNova Relief program is also not a loan.",
  },
  {
    title: "How stacking works",
    body: "Stacking means more than one advance is open. Each funder may debit on its own schedule. The combined weekly drain is what usually squeezes cash flow.",
  },
  {
    title: "Reconciliation rights",
    body: "Some MCA agreements include a reconciliation clause that ties remittance to actual receivables. Whether a clause applies depends on the contract. This page is education, not legal advice.",
  },
  {
    title: "UCC liens",
    body: "Funders often file a UCC financing statement against business assets. A lien can complicate banking and later financing until it is released. Release depends on the funder and how that account is resolved.",
  },
  {
    title: "Lawsuits and confessions of judgment",
    body: "If a funder sues, or a contract contains a confession of judgment, the business may need licensed counsel. FinNova Relief can explain the operating picture. FinNova Relief is not a law firm.",
  },
] as const;

export const PROGRAM_STEPS = [
  {
    title: "Book a review",
    body: "Start with a 15-minute review call, or submit qualification if the file is ready. Washington, New Jersey, and Pennsylvania cannot enroll. The file needs at least $50,000 in eligible debt.",
  },
  {
    title: "Review the cost sheet",
    body: "If the file qualifies, you see your weekly payment, every fee, and any optional add-ons in writing before disclosures.",
  },
  {
    title: "One weekly payment",
    body: "After signing, the first payment is the merchant’s first scheduled deposit into a Reliant account the merchant owns. There is no wire before signing.",
  },
  {
    title: "Negotiate with funders",
    body: "FinNova Relief negotiates with funders on the enrolled accounts. Negotiation is not a promise that any funder will agree to a particular result.",
  },
  {
    title: "Settlements",
    body: "A settlement happens only if the merchant and compliance approve an offer and funds are available. Results vary.",
  },
] as const;

export const FAQS = [
  {
    q: "Is this a loan or a government program?",
    a: "No. FinNova Relief is a private business debt settlement program. It is not a loan and not a government program.",
  },
  {
    q: "Does FinNova Relief promise a specific settlement result?",
    a: "No. Results vary. A settlement happens only if the merchant and compliance approve an offer, funds are available, and the funder agrees. Lawsuits and liens are legal matters. FinNova Relief is not a law firm.",
  },
  {
    q: "Who is the program for?",
    a: "Businesses with at least $50,000 in eligible unsecured business debt. Washington, New Jersey, and Pennsylvania stay blocked. Other states stay in review until approved.",
  },
  {
    q: "How is the weekly payment used?",
    a: "The program fee is 22% of enrolled debt. When fee collection is on for a state, 33% of each cleared weekly payment is applied toward that fee. After the fee is collected, 100% of each payment goes to settlement savings. Fee collection stays off until an attorney approval is recorded for that state.",
  },
  {
    q: "Can I cancel after signing?",
    a: "Yes. You may cancel within 5 business days of signing for a full refund of program fees. The written cancellation terms are in the enrollment disclosure.",
  },
  {
    q: "What does qualification decide?",
    a: "Qualification checks the file against current program rules. It is not an offer to settle any debt. A file from a state still in review can be captured, but no agreement is sent until the business and owner states are approved.",
  },
] as const;
