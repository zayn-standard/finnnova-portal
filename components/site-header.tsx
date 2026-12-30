import Link from "next/link";
import { getPortalSession } from "@/lib/auth/session";
import { homeForRole } from "@/lib/auth/roles";
import { SiteNav } from "@/components/site-nav";

export async function SiteHeader() {
  const session = await getPortalSession();
  return (
    <header className="sticky top-0 z-40 border-b border-black/5 bg-white/80 text-[#122033] backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 md:px-6">
        <Link href="/" className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald text-sm font-semibold text-white">
            FN
          </span>
          <span>
            <span className="block text-base font-semibold leading-none tracking-tight">FinNova</span>
            <span className="mt-1 block text-[11px] tracking-[0.18em] text-emerald uppercase">
              Relief
            </span>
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
