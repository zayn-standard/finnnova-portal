import { BookingForm } from "@/components/booking-form";
import { MarketingPage } from "@/components/marketing-page";
import { pageMetadata } from "@/lib/marketing/metadata";

export const metadata = pageMetadata({
  title: "Book a 15-minute review call",
  description: "Request a 15-minute review call with FinNova Relief. The form does not enroll a business.",
  path: "/book",
});

export default function BookPage() {
  return (
    <MarketingPage
      eyebrow="Review call"
      title="Book a 15-minute review call"
      lede="Tell us a few preferred times. A person will follow up. This form does not enroll a business and does not promise a result."
      path="/book"
    >
      <div className="max-w-xl">
        <BookingForm />
      </div>
    </MarketingPage>
  );
}
