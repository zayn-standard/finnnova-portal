import Link from "next/link";
import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { getPhase2Store } from "@/lib/data/phase2-store";

export const metadata = { title: "ISO dashboard" };

export default async function IsoDashboardPage() {
  const session = await getPortalSession();
  if (!session || !["iso", "admin", "staff"].includes(session.role)) {
    redirect("/login");
  }
  const store = await getPhase2Store();
  const merchants = store.merchants.filter(
    (merchant) => !session.isoId || merchant.isoId === session.isoId,
  );

  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      <p className="text-sm tracking-[0.18em] text-gold uppercase">ISO portal</p>
      <h1 className="mt-2 font-serif text-4xl text-navy">Referred merchants</h1>
      <p className="mt-3 text-muted">
        Status only. This view does not show extra merchant PII.
      </p>
      <ul className="mt-8 space-y-3">
        {merchants.map((merchant) => (
          <li key={merchant.id} className="rounded-sm border border-line bg-card p-4">
            <p className="font-medium text-navy">{merchant.legalName}</p>
            <p className="text-sm capitalize text-muted">{merchant.enrollmentStatus}</p>
          </li>
        ))}
      </ul>
      <div className="mt-8 flex gap-4 text-sm">
        <Link href="/iso/commissions" className="text-navy underline">
          Commissions
        </Link>
        <Link href="/iso/statements" className="text-navy underline">
          Monthly statement
        </Link>
        <Link href="/iso/resources" className="text-navy underline">
          Resources
        </Link>
        <Link href="/iso/files" className="text-navy underline">
          Files
        </Link>
      </div>
    </main>
  );
}
