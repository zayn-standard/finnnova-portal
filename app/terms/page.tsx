import { DraftBanner } from "@/components/draft-banner";

export const metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-4 px-4 py-14 md:px-6">
      <DraftBanner />
      <h1 className="text-4xl font-semibold">Terms</h1>
      <p>Using this site does not enroll a business and does not create a settlement agreement. Program terms are confirmed only after disclosures and signed agreements, and only when the business and owner states are approved.</p>
      <p>This draft is pending attorney review.</p>
    </main>
  );
}
