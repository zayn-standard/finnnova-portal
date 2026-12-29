import { Card, Disclaimer, Eyebrow } from "@/components/ui";
import { FAQS } from "@/lib/marketing/copy";
import { DraftBanner } from "@/components/draft-banner";

export const metadata = { title: "FAQ" };

export default function FaqPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-14 md:px-6">
      <DraftBanner />
      <Eyebrow>FAQ</Eyebrow>
      <h1 className="mt-3 text-4xl font-semibold">Plain answers, without promised outcomes</h1>
      <div className="mt-8 space-y-3">
        {FAQS.map((item) => (
          <Card key={item.q}>
            <h2 className="font-semibold">{item.q}</h2>
            <p className="mt-2 text-sm text-muted">{item.a}</p>
          </Card>
        ))}
      </div>
      <div className="mt-8">
        <Disclaimer />
      </div>
    </main>
  );
}
