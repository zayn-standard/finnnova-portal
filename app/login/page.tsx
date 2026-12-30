import Link from "next/link";
import { LoginForm } from "@/components/login-form";
import { LOGIN_DOOR_COPY, LOGIN_DOORS, isLoginDoor } from "@/lib/auth/login-doors";
import { pageMetadata } from "@/lib/marketing/metadata";
import { isDemoMode } from "@/lib/supabase/env";

export const metadata = pageMetadata({
  title: "Log in",
  description: "Choose the FinNova portal door for admin, partner, staff, or merchant sign-in.",
  path: "/login",
});

const ERRORS: Record<string, string> = {
  missing: "That login link is incomplete. Request a new one.",
  expired: "That login link is invalid or expired. Request a new one.",
  role: "This account does not have a portal role yet.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ as?: string; next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const door = isLoginDoor(params.as) ? params.as : null;
  const nextPath = params.next?.startsWith("/") && !params.next.startsWith("//") ? params.next : null;
  const error = params.error ? ERRORS[params.error] : null;

  return (
    <main className="mx-auto max-w-3xl px-4 py-12 md:px-6 md:py-16">
      <p className="text-sm font-medium text-emerald">Portal</p>
      <h1 className="mt-2 text-4xl font-semibold tracking-tight">Log in</h1>
      <p className="mt-3 max-w-xl text-sm leading-6 text-muted md:text-base">
        Pick the door that matches your work. Every door uses the same email link.
        Staff and admin still complete two-factor authentication after sign-in.
      </p>
      {error ? <p className="mt-4 text-sm text-danger">{error}</p> : null}

      {!door ? (
        <div className="mt-8 divide-y divide-line border-y border-line bg-white">
          {LOGIN_DOORS.map((item) => (
            <Link
              key={item}
              href={`/login?as=${item}${nextPath ? `&next=${encodeURIComponent(nextPath)}` : ""}`}
              className="flex items-center justify-between gap-4 px-1 py-4 hover:bg-cream md:px-2"
            >
              <span>
                <span className="block text-base font-semibold text-ink">{LOGIN_DOOR_COPY[item].title}</span>
                <span className="mt-1 block text-sm text-muted">{LOGIN_DOOR_COPY[item].detail}</span>
              </span>
              <span className="shrink-0 text-sm font-medium text-emerald">Continue</span>
            </Link>
          ))}
        </div>
      ) : (
        <div className="mt-8 max-w-xl border border-line bg-white p-6">
          <p className="text-sm text-emerald">{LOGIN_DOOR_COPY[door].title}</p>
          <h2 className="mt-2 text-2xl font-semibold">Send a login link</h2>
          <p className="mt-2 text-sm text-muted">{LOGIN_DOOR_COPY[door].detail}</p>
          <div className="mt-6">
            <LoginForm demoMode={isDemoMode()} door={door} nextPath={nextPath} />
          </div>
          <p className="mt-6 text-sm">
            <Link href="/login" className="text-emerald underline">Choose a different door</Link>
          </p>
        </div>
      )}
    </main>
  );
}
