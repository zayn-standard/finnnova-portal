import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { Suspense } from "react";
import { JsonLd } from "@/components/json-ld";
import { NavProgress } from "@/components/nav-progress";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { LEGAL_NAME, SITE_NAME, SITE_URL } from "@/lib/marketing/site";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "FinNova Relief",
    template: "%s · FinNova Relief",
  },
  description:
    "FinNova Relief reviews unsecured business debt. The program fee is 22% of enrolled debt. Results vary. This is not a loan.",
  alternates: { canonical: SITE_URL },
  openGraph: {
    siteName: SITE_NAME,
    type: "website",
    locale: "en_US",
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${jakarta.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-background text-ink">
        <Suspense fallback={null}>
          <NavProgress />
        </Suspense>
        <JsonLd
          data={[
            {
              "@context": "https://schema.org",
              "@type": "Organization",
              name: LEGAL_NAME,
              alternateName: SITE_NAME,
              url: SITE_URL,
              email: "zayn@finnnovarelief.com",
            },
            {
              "@context": "https://schema.org",
              "@type": "FinancialService",
              name: SITE_NAME,
              url: SITE_URL,
              description:
                "FinNova Relief reviews unsecured business debt. The program fee is 22% of enrolled debt. Results vary. This is not a loan.",
              areaServed: "US",
              address: {
                "@type": "PostalAddress",
                addressRegion: "FL",
                addressCountry: "US",
              },
            },
            {
              "@context": "https://schema.org",
              "@type": "WebSite",
              name: SITE_NAME,
              url: SITE_URL,
            },
          ]}
        />
        <SiteHeader />
        <div className="flex-1">{children}</div>
        <SiteFooter />
      </body>
    </html>
  );
}
