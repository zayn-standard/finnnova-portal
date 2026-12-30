import { CareersForm } from "@/components/careers-form";
import { MarketingPage } from "@/components/marketing-page";
import { pageMetadata } from "@/lib/marketing/metadata";

export const metadata = pageMetadata({
  title: "Careers",
  description: "Open roles at FinNova Relief: negotiator, back office, ISO partner manager, and sales.",
  path: "/careers",
});

const ROLES = [
  {
    title: "Negotiator",
    body: "Work enrolled files with funders. The job is the conversation and the file. No settlement is promised.",
  },
  {
    title: "Back office / onboarding",
    body: "Keep enrollment steps, documents, and merchant follow-up moving after a file qualifies.",
  },
  {
    title: "ISO partner manager",
    body: "Support ISO and broker partners, referral links, and the questions that come up after a file is submitted.",
  },
  {
    title: "Sales",
    body: "Talk with owners who asked for a review. Explain the file first. Do not close at any cost.",
  },
];

export default function CareersPage() {
  return (
    <MarketingPage
      eyebrow="Careers"
      title="Open roles at FinNova Relief"
      lede="FinNova Relief is a small Florida shop. We explain the debt file before anyone talks about a program. If that pace fits, send a short note."
      path="/careers"
    >
      <div className="grid gap-12 lg:grid-cols-[1fr_24rem] lg:items-start">
        <ol className="grid gap-4 sm:grid-cols-2">
          {ROLES.map((role) => (
            <li key={role.title} className="card-soft p-6">
              <h2 className="text-lg font-semibold">{role.title}</h2>
              <p className="mt-1 text-sm leading-6 text-muted">{role.body}</p>
            </li>
          ))}
        </ol>
        <div className="rounded-3xl border border-line bg-white p-6 md:p-8">
          <h2 className="text-xl font-semibold">Apply</h2>
          <p className="mt-2 text-sm leading-6 text-muted">
            Salary and benefits are not listed here. If the form cannot store the application, email zayn@finnnovarelief.com.
          </p>
          <div className="mt-6">
            <CareersForm />
          </div>
        </div>
      </div>
    </MarketingPage>
  );
}
