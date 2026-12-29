export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-line bg-navy-deep text-sm text-white/70">
      <div className="mx-auto grid max-w-6xl gap-6 px-6 py-10 md:grid-cols-3">
        <div>
          <p className="font-serif text-base text-white">FinNova LLC</p>
          <p>d/b/a Finnova Relief</p>
          <p>Florida business debt settlement</p>
          <p>finnnovarelief.com</p>
        </div>
        <div>
          <p className="mb-2 text-white">Record keeping</p>
          <p>
            Merchant, ISO, and staff activity is retained in the portal with an
            append-only audit trail. Identity documents and call recordings are
            stored in private buckets.
          </p>
        </div>
        <div>
          <p className="mb-2 text-white">Important</p>
          <p>
            Qualification is not an offer to settle any debt. Program terms are
            confirmed only after disclosures, verification, and signed agreements.
            FinNova does not publish projected savings or settlement percentages
            on this site.
          </p>
        </div>
      </div>
    </footer>
  );
}
