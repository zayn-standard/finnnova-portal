import Link from "next/link";
import { isDemoMode } from "@/lib/supabase/env";

export const metadata = {
  title: "Portal login",
};

export default function LoginPage() {
  const demo = isDemoMode();
  return (
    <main className="mx-auto max-w-xl px-6 py-16">
      <div className="rounded-sm border border-line bg-card p-8">
        <h1 className="font-serif text-3xl text-navy">Portal login</h1>
        <p className="mt-4 text-muted">
          Staff, ISO, and merchant sign-in will use Supabase Auth once a project
          is provisioned. Roles are admin, staff, ISO, and merchant. Dashboards
          arrive in a later phase.
        </p>
        {demo ? (
          <p className="mt-4 text-sm text-muted">
            Supabase is not configured, so the app is running in local demo mode.
            Qualification still works. Admin overrides can be exercised from the{" "}
            <Link href="/admin/overrides" className="text-navy underline">
              admin override desk
            </Link>
            .
          </p>
        ) : null}
        <Link href="/portal" className="mt-6 inline-block text-navy underline">
          Open the portal shell
        </Link>
      </div>
    </main>
  );
}
