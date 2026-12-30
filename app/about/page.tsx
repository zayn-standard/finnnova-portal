import { MarketingPage } from "@/components/marketing-page";
import { pageMetadata } from "@/lib/marketing/metadata";

export const metadata = pageMetadata({
  title: "About",
  description: "FinNova LLC does business as Finnova Relief. The company reviews business debt files and administers a structured settlement process when a file fits.",
  path: "/about",
});

export default function AboutPage() {
  return (
    <MarketingPage
      eyebrow="About"
      title="A Florida shop that explains the file before it sells a program."
      lede="FinNova LLC does business as Finnova Relief. The company reviews business debt files and, when a file fits the program rules, administers a structured settlement process."
      path="/about"
    >
      <p className="max-w-3xl text-muted">
        FinNova is not a law firm, not a lender, and not a government program. This page does not list staff names.
      </p>
    </MarketingPage>
  );
}
