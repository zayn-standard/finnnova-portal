import Link from "next/link";
import { Disclaimer } from "@/components/ui";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-white/10 bg-navy-deep text-sm text-white/70">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 md:grid-cols-4 md:px-6">
        <div>
          <p className="text-base font-semibold text-white">FinNova LLC</p>
          <p>d/b/a Finnova Relief</p>
          <p>Florida business debt settlement</p>
          <p>finnnovarelief.com</p>
        </div>
        <div className="space-y-2">
          <p className="font-medium text-white">Learn</p>
          <Link href="/learn" className="block hover:text-white">Short-term working capital</Link>
          <Link href="/who-we-help" className="block hover:text-white">Who we help</Link>
          <Link href="/fees-and-risks" className="block hover:text-white">Fees and risks</Link>
          <Link href="/about" className="block hover:text-white">About</Link>
          <Link href="/contact" className="block hover:text-white">Contact</Link>
          <Link href="/privacy" className="block hover:text-white">Privacy</Link>
          <Link href="/terms" className="block hover:text-white">Terms</Link>
          <Link href="/sms-terms" className="block hover:text-white">SMS terms</Link>
          <Link href="/how-it-works" className="block hover:text-white">How the program works</Link>
          <Link href="/faq" className="block hover:text-white">FAQ</Link>
          <Link href="/iso" className="block hover:text-white">Partners</Link>
        </div>
        <div>
          <p className="mb-2 font-medium text-white">Record keeping</p>
          <p>
            Merchant, ISO, and staff activity is retained in the portal with an
            append-only audit trail. Identity documents and call recordings stay
            in private storage.
          </p>
        </div>
        <div>
          <p className="mb-2 font-medium text-white">Important</p>
          <Disclaimer compact tone="onDark" />
        </div>
      </div>
    </footer>
  );
}
