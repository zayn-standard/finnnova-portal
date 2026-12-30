import Link from "next/link";
import { ResetPasswordForm } from "@/components/reset-password-form";
import { pageMetadata } from "@/lib/marketing/metadata";

export const metadata = pageMetadata({
  title: "Reset password",
  description: "Choose a new FinNova Relief portal password.",
  path: "/reset-password",
});

export default function ResetPasswordPage() {
  return (
    <main className="mx-auto max-w-xl px-4 py-16 md:px-6">
      <h1 className="text-3xl font-semibold text-ink">Choose a new password</h1>
      <p className="mt-3 text-sm text-muted">
        After you save it, you can sign in with email and password. Staff and admin still complete
        two-factor authentication.
      </p>
      <div className="mt-6 border border-line bg-white p-6">
        <ResetPasswordForm />
      </div>
      <p className="mt-6 text-sm">
        <Link href="/login" className="text-emerald underline">
          Back to login
        </Link>
      </p>
    </main>
  );
}
