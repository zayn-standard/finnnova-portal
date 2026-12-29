import { LoginForm } from "@/components/login-form";
import { isDemoMode } from "@/lib/supabase/env";

export const metadata = {
  title: "Portal login",
};

export default function LoginPage() {
  return (
    <main className="mx-auto max-w-xl px-6 py-16">
      <div className="rounded-sm border border-line bg-card p-8">
        <h1 className="font-serif text-3xl text-navy">Portal login</h1>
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
