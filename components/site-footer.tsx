import Link from "next/link";
import { LearnFooterLink } from "@/components/learn-footer-link";
import { Disclaimer } from "@/components/ui";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-line bg-white text-sm text-muted">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 md:grid-cols-[1.1fr_1fr_1.2fr] md:px-6">
        <div>
          <p className="text-sm font-semibold text-ink">FinNova LLC</p>
          <p className="mt-2 leading-6">d/b/a Finnova Relief</p>
          <p>Florida business debt settlement</p>
          <p>finnnovarelief.com</p>
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-2">
          <LearnFooterLink />
          <Link href="/who-we-help" className="hover:text-ink">Who we help</Link>
          <Link href="/fees-and-risks" className="hover:text-ink">Fees and risks</Link>
          <Link href="/how-it-works" className="hover:text-ink">How it works</Link>
          <Link href="/iso" className="hover:text-ink">Partners</Link>
          <Link href="/careers" className="hover:text-ink">Careers</Link>
          <Link href="/about" className="hover:text-ink">About</Link>
          <Link href="/contact" className="hover:text-ink">Contact</Link>
          <Link href="/faq" className="hover:text-ink">FAQ</Link>
          <Link href="/login" className="hover:text-ink">Log in</Link>
          <Link href="/privacy" className="hover:text-ink">Privacy</Link>
          <Link href="/terms" className="hover:text-ink">Terms</Link>
          <Link href="/sms-terms" className="hover:text-ink">SMS terms</Link>
        </div>
        <div>
          <p className="font-medium text-ink">Important</p>
          <div className="mt-2">
            <Disclaimer compact />
          </div>
          <p className="mt-4 leading-6">
            Merchant, ISO, and staff activity is kept in an audit log that is not edited later.
          </p>
        </div>
      </div>
    </footer>
  );
}
