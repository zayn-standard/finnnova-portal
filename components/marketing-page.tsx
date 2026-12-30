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
      <section className="border-b border-line bg-white">
        <div className="mx-auto max-w-6xl px-4 py-12 md:px-6 md:py-16">
          <DraftBanner />
          <p className="mt-8 text-sm font-medium text-emerald">{eyebrow}</p>
          <h1 className="mt-3 max-w-3xl text-4xl leading-[1.05] font-semibold tracking-[-0.04em] text-ink md:text-5xl">
            {title}
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-muted md:text-lg md:leading-8">{lede}</p>
        </div>
      </section>
      <div className="mx-auto max-w-6xl px-4 py-12 md:px-6 md:py-16">{children}</div>
    </main>
  );
}
