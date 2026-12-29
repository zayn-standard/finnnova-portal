import Link from "next/link";
import { getPortalSession } from "@/lib/auth/session";
import { homeForRole } from "@/lib/auth/roles";

export async function SiteHeader() {
  const session = await getPortalSession();
  return (
    <header className="border-b border-line bg-navy text-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-6 py-4">
        <Link href="/" className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-sm bg-gold text-sm font-semibold text-navy-deep">
            FN
          </span>
          <span>
            <span className="block font-serif text-lg leading-none">FinNova</span>
            <span className="block text-xs tracking-[0.18em] text-gold-soft uppercase">
              Relief
            </span>
          </span>
        </Link>
        <nav className="flex items-center gap-5 text-sm">
          <Link href="/qualify" className="text-white/85 hover:text-white">
            Merchant qualification
          </Link>
          <Link href="/iso" className="text-white/85 hover:text-white">
            ISO partners
          </Link>
          {session ? (
            <Link
              href={homeForRole(session.role)}
              className="rounded-sm border border-gold/70 px-3 py-1.5 text-gold-soft hover:bg-white/5"
            >
              {session.fullName}
            </Link>
          ) : (
            <Link
              href="/login"
              className="rounded-sm border border-gold/70 px-3 py-1.5 text-gold-soft hover:bg-white/5"
            >
              Portal login
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
