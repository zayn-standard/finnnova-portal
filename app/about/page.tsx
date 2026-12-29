import { DraftBanner } from "@/components/draft-banner";

export const metadata = { title: "About" };

export default function AboutPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-4 px-4 py-14 md:px-6">
      <DraftBanner />
      <h1 className="text-4xl font-semibold">About FinNova Relief</h1>
      <p>FinNova LLC does business as Finnova Relief. The company reviews business debt files and, when a file fits the program rules, administers a structured settlement process.</p>
      <p>FinNova is not a law firm, not a lender, and not a government program. This page does not list staff names.</p>
    </main>
  );
}
