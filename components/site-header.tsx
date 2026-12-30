import Link from "next/link";
import { getPortalSession } from "@/lib/auth/session";
import { homeForRole } from "@/lib/auth/roles";
import { SiteNav } from "@/components/site-nav";

export async function SiteHeader() {
  const session = await getPortalSession();
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/95 text-ink backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 md:px-6">
        <Link href="/" className="flex items-baseline gap-2">
          <span className="text-[15px] font-semibold tracking-tight">FinNova</span>
          <span className="text-[11px] font-medium tracking-[0.16em] text-emerald uppercase">
            Relief
          </span>
        </Link>
        <SiteNav
          portalHref={session ? homeForRole(session.role) : "/login"}
          portalLabel={session ? session.fullName : "Log in"}
          signedIn={Boolean(session)}
        />
      </div>
    </header>
  );
}
