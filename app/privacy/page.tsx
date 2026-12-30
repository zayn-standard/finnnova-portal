import { DraftBanner } from "@/components/draft-banner";

export const metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-4 px-4 py-14 md:px-6">
      <DraftBanner />
      <h1 className="text-4xl font-semibold">Privacy</h1>
      <p>Qualification, booking, and portal records are stored so the file can be reviewed. Call and text consent, when given, is stored with a timestamp, IP address, and consent version.</p>
      <p>Identity documents and approval files stay in private storage. This draft is pending attorney review and is not a final privacy notice.</p>
      <p>Careers applications, when the careers table is available, store the name, email, phone, role interest, resume link, and note submitted on the careers form.</p>
    </main>
  );
}
