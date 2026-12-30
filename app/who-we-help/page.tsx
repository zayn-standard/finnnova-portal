import { DraftBanner } from "@/components/draft-banner";

export const metadata = { title: "Who we help" };

export default function WhoWeHelpPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-4 px-4 py-14 md:px-6">
      <DraftBanner />
      <h1 className="text-4xl font-semibold">Who we help</h1>
      <p>FinNova Relief reviews files for operating businesses with at least $50,000 in eligible unsecured business debt, including merchant cash advances and other business advances.</p>
      <p>Washington, New Jersey, and Pennsylvania are blocked. A lead from any other state can be captured while that state is still in review. No agreement is generated or sent until both the business address state and the owner address state are approved.</p>
      <p>This page does not promise that a funder will negotiate, and it does not describe a loan.</p>
    </main>
  );
}
