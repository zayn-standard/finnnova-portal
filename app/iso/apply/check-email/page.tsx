export const metadata = { title: "Confirm your email" };

export default function IsoCheckEmailPage() {
  return (
    <main className="mx-auto max-w-xl px-4 py-16 md:px-6">
      <h1 className="text-3xl font-semibold">Confirm your email</h1>
      <p className="mt-3 text-muted">
        Open the confirmation email and follow the link. It works on any device and signs you in at the
        next partner step. If the link has expired, sign in with the password you just created and a new
        one is sent to you right away.
      </p>
    </main>
  );
}
