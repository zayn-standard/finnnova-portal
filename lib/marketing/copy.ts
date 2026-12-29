/**
 * DRAFT marketing copy pending compliance review.
 * Do not treat these statements as approved advertising.
 * No guaranteed outcomes, savings percentages, or legal promises.
 */

export const PROBLEM_CARDS = [
  {
    title: "The debit comes first",
    body: "Daily or weekly ACH pulls can leave the operating account before payroll, inventory, or vendors are paid.",
  },
  {
    title: "Stacking compounds the drain",
    body: "A second or third advance is often taken to service the first. Each new debit lands on the same deposits.",
  },
  {
    title: "The renewal trap",
    body: "A renewal can reset the calendar without reducing the underlying obligation. The business stays on the same treadmill.",
  },
  {
    title: "Liens and lawsuits change the file",
    body: "UCC filings, demand letters, lawsuits, and confession-of-judgment clauses are legal events. FinNova is not a law firm and does not promise to stop them.",
  },
] as const;

export const EDUCATION = [
  {
    title: "What an MCA is",
    body: "A merchant cash advance is typically structured as a purchase of future receivables, with repayment collected by frequent ACH debits. It is not the same product as a bank term loan. FinNova’s program is also not a loan.",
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
    body: "Funders often file a UCC financing statement against business assets. A lien can complicate banking and later financing until it is released. Release depends on the funder and the resolution of that account.",
  },
  {
    title: "Lawsuits and confessions of judgment",
    body: "If a funder sues, or a contract contains a confession of judgment, the business may need licensed counsel. FinNova can explain the operational picture. FinNova is not a law firm.",
  },
] as const;

export const PROGRAM_STEPS = [
  {
    title: "Qualify",
    body: "Share the business, ownership, banking, and unsecured debt picture. Restricted states and the debt minimum are hard gates.",
  },
  {
    title: "Review the cost sheet",
    body: "If the file qualifies, review the program fee, the weekly split, and any optional Citadel pricing before later disclosures.",
  },
  {
    title: "One weekly payment",
    body: "After enrollment, the program uses one weekly payment through a dedicated account at Reliant, instead of managing each funder debit in isolation.",
  },
  {
    title: "Negotiate with funders",
    body: "FinNova negotiates with funders on the enrolled accounts. Negotiation is not a promise that any funder will agree to a particular result.",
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
    q: "Does FinNova promise a specific settlement result?",
    a: "No. Results vary. A settlement happens only if the merchant and compliance approve an offer, funds are available, and the funder agrees. Lawsuits and liens are legal matters. FinNova is not a law firm.",
  },
  {
    q: "Who is the program for?",
    a: "Businesses with at least $50,000 in eligible unsecured business debt. The program is not available in Washington, New Jersey, or Pennsylvania.",
  },
  {
    q: "How is the weekly payment used?",
    a: "The program fee is 22% of enrolled debt. 33% of each cleared weekly payment is applied toward that fee. The weekly minimum is a program setting, currently $2,564 per $100,000 of enrolled debt.",
  },
  {
    q: "What does qualification decide?",
    a: "Qualification checks the file against current program rules. It is not an offer to settle any debt. Terms are confirmed only after disclosures, verification, and signed agreements.",
  },
] as const;
