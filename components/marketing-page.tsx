import type { ReactNode } from "react";
import { DraftBanner } from "@/components/draft-banner";
import { JsonLd } from "@/components/json-ld";
import { absoluteUrl } from "@/lib/marketing/site";

export function MarketingPage({
  eyebrow,
  title,
  lede,
  path,
  children,
}: {
  eyebrow: string;
  title: string;
  lede: string;
  path: string;
  children: ReactNode;
}) {
  return (
    <main>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: absoluteUrl("/") },
            { "@type": "ListItem", position: 2, name: title, item: absoluteUrl(path) },
          ],
        }}
      />
      <section className="marketing-hero">
        <div className="mx-auto max-w-6xl px-4 py-16 md:px-6 md:py-24">
          <DraftBanner />
          <p className="mt-8 text-sm font-medium tracking-tight text-emerald">{eyebrow}</p>
          <h1 className="mt-3 max-w-3xl text-4xl font-semibold tracking-[-0.045em] text-ink md:text-6xl">
            {title}
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-8 text-muted">{lede}</p>
        </div>
      </section>
      <div className="mx-auto max-w-6xl px-4 py-14 md:px-6 md:py-20">{children}</div>
    </main>
  );
}
