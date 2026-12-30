import { MarketingPage } from "@/components/marketing-page";
import { pageMetadata } from "@/lib/marketing/metadata";

export const metadata = pageMetadata({
  title: "About",
  description: "FinNova Relief reviews business debt files and administers a structured settlement process when a file fits.",
  path: "/about",
});

export default function AboutPage() {
  return (
    <MarketingPage
      eyebrow="About"
      title="A Florida company that reviews the file before anyone signs."
      lede="FinNova Relief reviews unsecured business debt files. When a file fits the program rules, the company administers the settlement process."
      path="/about"
    >
      <p className="max-w-3xl text-muted">
        FinNova Relief is not a law firm, not a lender, and not a government program. This page does not list staff names.
      </p>
      <p className="mt-4 max-w-3xl text-sm text-muted">
        FinNova LLC d/b/a Finnova Relief · finnnovarelief.com
      </p>
    </MarketingPage>
  );
}
