import Link from "next/link";
import { AuthHashHandler } from "@/components/auth-hash-handler";
import { LoginForm } from "@/components/login-form";
import { LOGIN_DOOR_COPY, LOGIN_DOORS, isLoginDoor } from "@/lib/auth/login-doors";
import { loginErrorMessage, loginNoticeMessage } from "@/lib/auth/login-errors";
import { pageMetadata } from "@/lib/marketing/metadata";
import { isDemoMode } from "@/lib/supabase/env";

export const metadata = pageMetadata({
  title: "Log in",
  description: "Sign in to the FinNova Relief portal with email and password, or a login link.",
  path: "/login",
});

const DOOR_ICONS: Record<string, string> = {
  admin: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm8 4h2M2 12h2m8-10v2m0 16v2",
  iso: "M8 21h8m-4-4v4M6 3h12v5a6 6 0 0 1-12 0V3Z",
  staff: "M16 11a4 4 0 1 0-8 0 4 4 0 0 0 8 0ZM4 21a8 8 0 0 1 16 0",
  merchant: "M3 10h18M5 10V8l7-4 7 4v2M6 10v8M10 10v8M14 10v8M18 10v8M3 18h18",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ as?: string; next?: string; error?: string; notice?: string }>;
}) {
  const params = await searchParams;
  const door = isLoginDoor(params.as) ? params.as : null;
  const nextPath = params.next?.startsWith("/") && !params.next.startsWith("//") ? params.next : null;
  const error = loginErrorMessage(params.error);
  const notice = loginNoticeMessage(params.notice);
  const nextQuery = nextPath ? `&next=${encodeURIComponent(nextPath)}` : "";

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 md:px-6 md:py-12">
      <AuthHashHandler />
      <div className="grid min-w-0 gap-6 lg:grid-cols-[1.05fr_0.95fr]">
        <section className="felt stage overflow-hidden rounded-3xl p-6 text-white md:p-8">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.18em] text-coin uppercase">FinNova Relief portal</p>
            <h1 className="mt-2 text-4xl font-semibold tracking-tight md:text-5xl">Pick your door</h1>
            <p className="mt-3 max-w-md text-sm leading-6 text-white/75">
              Partners, merchants, staff, and admin each have their own floor. Choose yours and sign in with your email and password, or ask for a login link.
            </p>
          </div>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {LOGIN_DOORS.map((item) => {
              const selected = door === item;
              return (
                <li key={item}>
                  <Link
                    href={`/login?as=${item}${nextQuery}`}
                    aria-current={selected ? "page" : undefined}
                    className={`lift flex h-full flex-col rounded-2xl p-4 ring-1 transition ${
                      selected ? "coin-ring bg-white/10 ring-coin" : "bg-white/5 ring-white/10 hover:bg-white/10"
                    }`}
                  >
                    <span className={`inline-flex h-9 w-9 items-center justify-center rounded-full ${selected ? "bg-coin text-felt" : "bg-white/10 text-coin"}`}>
                      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <path d={DOOR_ICONS[item]} />
                      </svg>
                    </span>
                    <span className="mt-3 block text-base font-semibold">{LOGIN_DOOR_COPY[item].title}</span>
                    <span className="mt-1 block text-sm text-white/65">{LOGIN_DOOR_COPY[item].detail}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <p className="mt-6 text-xs text-white/50">Staff and admin complete two-factor authentication after sign-in. Partners and merchants do not.</p>
        </section>

        <section className="stage rounded-3xl border border-line bg-card p-6 md:p-8">
          <div>
            <p className="text-xs font-semibold tracking-[0.16em] text-emerald uppercase">{door ? LOGIN_DOOR_COPY[door].title : "Sign in"}</p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight text-ink">{door ? "Welcome back" : "Choose a door, then sign in"}</h2>
            <p className="mt-2 text-sm text-muted">
              {door ? LOGIN_DOOR_COPY[door].detail : "Any door works with your email and password. The door only picks where you land."}
            </p>
          </div>
          {notice ? <p className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 ring-1 ring-emerald-200">{notice}</p> : null}
          {error ? <p className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800 ring-1 ring-rose-200">{error}</p> : null}
          <div className="mt-6">
            <LoginForm demoMode={isDemoMode()} door={door} nextPath={nextPath} />
          </div>
          <div className="mt-6 flex flex-wrap gap-4 text-sm">
            {door ? (
              <Link href="/login" className="font-semibold text-emerald hover:underline">
                Choose a different door
              </Link>
            ) : null}
            <Link href="/iso/apply" className="font-semibold text-emerald hover:underline">
              New partner? Apply here
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
