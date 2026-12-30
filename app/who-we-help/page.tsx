import { MarketingPage } from "@/components/marketing-page";
import { pageMetadata } from "@/lib/marketing/metadata";

export const metadata = pageMetadata({
  title: "Who we help",
  description:
    "FinNova Relief reviews operating businesses with at least $50,000 in eligible unsecured business debt. Washington, New Jersey, and Pennsylvania are blocked.",
  path: "/who-we-help",
});

export default function WhoWeHelpPage() {
  return (
    <MarketingPage
      eyebrow="Who we help"
      title="Operating businesses with at least $50,000 in eligible unsecured debt."
      lede="FinNova Relief reviews files for operating businesses with at least $50,000 in eligible unsecured business debt, including merchant cash advances and other business advances."
      path="/who-we-help"
    >
      <div className="max-w-3xl space-y-4 text-muted">
        <p>Washington, New Jersey, and Pennsylvania are blocked. A lead from any other state can be captured while that state is still in review. No agreement is generated or sent until both the business address state and the owner address state are approved.</p>
        <p>This page does not promise that a funder will negotiate, and it does not describe a loan.</p>
      </div>
    </MarketingPage>
  );
}
