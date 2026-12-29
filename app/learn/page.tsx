import { Card, Disclaimer, Eyebrow } from "@/components/ui";
import { DraftBanner } from "@/components/draft-banner";
import { EDUCATION, PROBLEM_CARDS } from "@/lib/marketing/copy";

export const metadata = { title: "Short-term working capital" };

export default function LearnPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-14 md:px-6">
      <DraftBanner />
      <div className="mt-6">
        <Eyebrow>Education</Eyebrow>
      </div>
      <h1 className="mt-3 max-w-3xl text-4xl font-semibold">Understand short-term working capital before anyone talks about a program</h1>
      <p className="mt-4 max-w-2xl text-muted">
        FinNova’s role on this page is to explain the mechanics. This is not legal
        advice, and it is not a promise about any funder.
      </p>
      <div className="mt-10 grid gap-4 md:grid-cols-2">
        {PROBLEM_CARDS.map((card) => (
          <Card key={card.title}>
            <h2 className="text-xl font-semibold">{card.title}</h2>
            <p className="mt-2 text-sm text-muted">{card.body}</p>
          </Card>
        ))}
      </div>
      <div className="mt-6 grid gap-4">
        {EDUCATION.map((item) => (
          <Card key={item.title}>
            <h2 className="text-xl font-semibold">{item.title}</h2>
            <p className="mt-2 text-muted">{item.body}</p>
          </Card>
        ))}
      </div>
      <div className="mt-8">
        <Disclaimer />
      </div>
    </main>
  );
}
