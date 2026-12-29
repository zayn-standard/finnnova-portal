import { Suspense } from "react";
import { MfaForm } from "@/components/mfa-form";

export const metadata = { title: "Staff authenticator" };

export default function MfaPage() {
  return (
    <main className="px-4 py-10">
      <Suspense>
        <MfaForm />
      </Suspense>
    </main>
  );
}
