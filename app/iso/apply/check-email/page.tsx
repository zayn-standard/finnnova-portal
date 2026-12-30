export const metadata = { title: "Confirm your email" };

export default function IsoCheckEmailPage() {
  return (
    <main className="mx-auto max-w-xl px-4 py-16 md:px-6">
      <h1 className="text-3xl font-semibold">Confirm your email</h1>
      <p className="mt-3 text-muted">
        Open the confirmation email and follow the link. If you open it on this device you will land on the
        next partner step. If you open it on your phone or another browser, sign in there with the password you
        just created and you will pick up in the same place.
      </p>
    </main>
  );
}
