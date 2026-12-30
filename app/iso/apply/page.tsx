import { IsoApplyForm } from "@/components/iso-apply-form";

export const metadata = { title: "Become a partner" };

export default function IsoApplyPage() {
  return (
    <main className="mx-auto max-w-xl px-4 py-12 md:px-6">
      <p className="text-sm font-medium text-emerald">Partner program</p>
      <h1 className="mt-2 text-4xl font-semibold">Become a partner</h1>
      <p className="mt-3 text-muted">
        Create your account, sign the agreement, and start submitting deals. Washington, New Jersey, and Pennsylvania partners cannot enroll.
      </p>
      <div className="mt-8">
        <IsoApplyForm />
      </div>
    </main>
  );
}
