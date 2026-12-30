import { DraftBanner } from "@/components/draft-banner";
import { ButtonLink } from "@/components/ui";

export const metadata = { title: "Contact" };

export default function ContactPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-4 px-4 py-14 md:px-6">
      <DraftBanner />
      <h1 className="text-4xl font-semibold">Contact</h1>
      <p>Book a 15-minute review call, or become a partner. Call and text consent is optional and starts unchecked.</p>
      <div className="flex flex-wrap gap-3">
        <ButtonLink href="/book">Book a 15-minute review call</ButtonLink>
        <ButtonLink href="/iso" variant="light">Become a partner</ButtonLink>
      </div>
      <p>To opt out of calls or texts, use the contact details already on file and ask to be placed on the do-not-contact list. Outreach checks that list before email or other contact.</p>
    </main>
  );
}
