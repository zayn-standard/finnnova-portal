import { LoginForm } from "@/components/login-form";
import { isDemoMode } from "@/lib/supabase/env";

export const metadata = {
  title: "Portal login",
};

export default function LoginPage() {
  return (
    <main className="mx-auto max-w-xl px-4 py-16 md:px-6">
      <div className="rounded-[1.4rem] border border-line bg-card p-8 shadow-[var(--shadow)]">
        <h1 className="text-3xl font-semibold text-ink">Portal login</h1>
        <p className="mt-4 text-muted">
          Admin, staff, ISO, merchant, negotiator, and compliance users sign in
          with an email magic link. Staff can complete enrollment steps on a
          merchant&apos;s behalf.
        </p>
        <div className="mt-6">
          <LoginForm demoMode={isDemoMode()} />
        </div>
      </div>
    </main>
  );
}
