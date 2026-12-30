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

  return (
    <main className="mx-auto max-w-3xl px-4 py-12 md:px-6 md:py-16">
      <AuthHashHandler />
      <p className="text-sm font-medium text-emerald">Portal</p>
      <h1 className="mt-2 text-4xl font-semibold tracking-tight">Log in</h1>
      <p className="mt-3 max-w-xl text-sm leading-6 text-muted md:text-base">
        Sign in with your email and password. If you do not have the password, use Forgot password
        or ask for a login link. Staff and admin still complete two-factor authentication
        after sign-in.
      </p>
      {notice ? <p className="mt-4 text-sm font-medium text-emerald">{notice}</p> : null}
      {error ? <p className="mt-4 text-sm text-danger">{error}</p> : null}

      <div className="mt-8 max-w-xl border border-line bg-white p-6">
        {door ? (
          <>
            <p className="text-sm text-emerald">{LOGIN_DOOR_COPY[door].title}</p>
            <h2 className="mt-2 text-2xl font-semibold">Sign in</h2>
            <p className="mt-2 text-sm text-muted">{LOGIN_DOOR_COPY[door].detail}</p>
          </>
        ) : (
          <h2 className="text-2xl font-semibold">Sign in</h2>
        )}
        <div className="mt-6">
          <LoginForm demoMode={isDemoMode()} door={door} nextPath={nextPath} />
        </div>
      </div>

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
      {door ? (
        <p className="mt-6 text-sm">
          <Link href="/login" className="text-emerald underline">
            Choose a different login
          </Link>
        </p>
      ) : null}
    </main>
  );
}
