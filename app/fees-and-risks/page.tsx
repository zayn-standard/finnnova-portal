import { DraftBanner } from "@/components/draft-banner";

export const metadata = { title: "Fees and risks" };

export default function FeesAndRisksPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-4 px-4 py-14 md:px-6">
      <DraftBanner />
      <h1 className="text-4xl font-semibold">Fees and risks</h1>
      <p>The program fee is 22% of enrolled debt. When a state’s fee gate is on, that fee is collected as 33% of each cleared weekly payment. Fee collection stays off for a state until an admin records attorney approval.</p>
      <p>Funders may refuse to negotiate or to settle. Default, lawsuits, liens, and collection against a guarantor are possible. Forgiven debt may be taxable. This page is not tax or legal advice.</p>
      <p>How to cancel: a merchant may request cancellation. The cancellation window is a program setting, currently five business days after signing unless an admin changes that setting. Cancellation instructions are confirmed in the attorney-approved disclosure.</p>
      <p>The first payment is the merchant’s first scheduled deposit into the Reliant account after signing. There is no wire before signing.</p>
    </main>
  );
}
