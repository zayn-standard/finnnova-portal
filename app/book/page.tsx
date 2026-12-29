import { BookingForm } from "@/components/booking-form";
import { DraftBanner } from "@/components/draft-banner";

export const metadata = { title: "Book a 15-minute review call" };

export default function BookPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-14 md:px-6">
      <DraftBanner />
      <h1 className="mt-6 text-4xl font-semibold">Book a 15-minute review call</h1>
      <p className="mt-3 text-muted">
        Tell us a few preferred times. A person will follow up. This form does not enroll a business and does not promise a result.
      </p>
      <div className="mt-8">
        <BookingForm />
      </div>
    </main>
  );
}
