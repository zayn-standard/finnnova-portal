import { BookingForm } from "@/components/booking-form";
import { MarketingPage } from "@/components/marketing-page";
import { normalizeLeadSource } from "@/lib/leads/notify";
import { pageMetadata } from "@/lib/marketing/metadata";

export const metadata = pageMetadata({
  title: "Book a 15-minute review call",
  description: "Request a 15-minute review call with FinNova Relief. The form does not enroll a business.",
  path: "/book",
});

const NEXT_STEPS = [
  { title: "We read the request", body: "A person on the team gets it the moment it comes in, along with your preferred times." },
  { title: "A 15-minute call", body: "We go over the debits, what is open, and whether the file fits the program. No sales pitch, no wire, nothing to sign." },
  { title: "You decide", body: "If the file fits, you see the cost sheet, the 22% fee, and the weekly split in writing before anything moves." },
];

export default async function BookPage({ searchParams }: PageProps<"/book">) {
  const params = await searchParams;
  const rawSource = Array.isArray(params.src) ? params.src[0] : params.src;
  const source = normalizeLeadSource(rawSource) ?? "";

  return (
    <MarketingPage
      eyebrow="Review call"
      title="Book a 15-minute review call"
      lede="Tell us a few preferred times. A person will follow up. This form does not enroll a business and does not promise a result."
      path="/book"
    >
      <div className="grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-start">
        <BookingForm source={source} />
        <aside className="lg:pt-2">
          <p className="text-sm font-medium text-emerald">What happens next</p>
          <ol className="mt-4 space-y-5">
            {NEXT_STEPS.map((step, index) => (
              <li key={step.title} className="flex gap-4">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-emerald text-xs font-semibold text-emerald">
                  {index + 1}
                </span>
                <div>
                  <p className="font-semibold text-ink">{step.title}</p>
                  <p className="mt-1 text-sm leading-6 text-muted">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-8 rounded-3xl bg-cream p-6 text-sm leading-6 text-muted">
            <p className="font-semibold text-ink">Who the program is for</p>
            <p className="mt-2">Businesses with $50,000 or more in eligible unsecured business debt. Not available in WA, NJ, or PA. Other states stay in review until approved.</p>
            <p className="mt-2">Results vary. FinNova Relief is not a loan, not a law firm, and not a government program.</p>
          </div>
        </aside>
      </div>
    </MarketingPage>
  );
}
