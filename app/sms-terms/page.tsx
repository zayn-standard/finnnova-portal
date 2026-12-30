import { DraftBanner } from "@/components/draft-banner";

export const metadata = { title: "SMS terms" };

export default function SmsTermsPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-4 px-4 py-14 md:px-6">
      <DraftBanner />
      <h1 className="text-4xl font-semibold">SMS terms</h1>
      <p>Text consent is optional and starts unchecked. If consent is given, it is stored with a timestamp, IP address, and consent version. Message frequency depends on the review. Message and data rates may apply.</p>
      <p>Reply STOP to opt out. An opt-out is added to the do-not-contact list and is checked before later outreach. This draft is pending attorney review.</p>
    </main>
  );
}
