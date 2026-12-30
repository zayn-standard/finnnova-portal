import { ButtonLink } from "@/components/ui";
import { MarketingPage } from "@/components/marketing-page";
import { pageMetadata } from "@/lib/marketing/metadata";

export const metadata = pageMetadata({
  title: "Contact",
  description: "Book a 15-minute review call, or ask about the FinNova Relief ISO partner program.",
  path: "/contact",
});

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const params = await searchParams;
  const partner = params.type === "iso";
  return (
    <MarketingPage
      eyebrow="Contact"
      title={partner ? "Ask about the ISO partner program" : "Book a review call or ask about partnering"}
      lede={
        partner
          ? "Create a partner account, sign the agreement, and start submitting deals. Washington, New Jersey, and Pennsylvania partners cannot enroll. Call and text consent is optional and starts unchecked."
          : "Book a 15-minute review call, or ask about the partner program. Call and text consent is optional and starts unchecked."
      }
      path="/contact"
    >
      {partner ? (
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/iso/apply">Create a partner account</ButtonLink>
          <ButtonLink href="/login?as=iso" variant="light">Partner login</ButtonLink>
        </div>
      ) : (
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/book">Book a 15-minute review call</ButtonLink>
          <ButtonLink href="/iso/apply" variant="light">Become a partner</ButtonLink>
        </div>
      )}
      <p className="mt-8 max-w-2xl text-muted">
        To opt out of calls or texts, use the contact details already on file and ask to be placed on the do-not-contact list. Outreach checks that list before email or other contact.
      </p>
    </MarketingPage>
  );
}
