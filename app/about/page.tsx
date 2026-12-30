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
      <div className="grid gap-4 md:grid-cols-3">
        {[
          { title: "Not a law firm", body: "FinNova Relief explains the operating picture. Lawsuits, liens, and confessions of judgment are legal matters for licensed counsel." },
          { title: "Not a lender", body: "The program is not a loan. One weekly payment goes into a Reliant account the merchant owns." },
          { title: "Not a government program", body: "FinNova Relief is a private Florida company. The 22% program fee is written on the cost sheet before anything is signed." },
        ].map((item) => (
          <article key={item.title} className="card-soft p-6">
            <h2 className="font-semibold text-ink">{item.title}</h2>
            <p className="mt-2 text-sm leading-6 text-muted">{item.body}</p>
          </article>
        ))}
      </div>
      <p className="mt-8 max-w-3xl text-sm text-muted">
        FinNova LLC d/b/a Finnova Relief · finnnovarelief.com. This page does not list staff names.
      </p>
    </MarketingPage>
  );
}
