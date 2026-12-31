import Link from "next/link";
import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { loadIsoOnboarding } from "@/lib/data/iso-onboarding";
import { loadIsoGame } from "@/lib/data/iso-game";
import { loadPartnerManagerForIso } from "@/lib/data/partner-managers";
import { US_STATES } from "@/config/us-states";
import { IsoShell } from "@/components/iso-shell";
import { IsoProfileForm } from "@/components/iso-profile-form";

export const metadata = { title: "Profile" };

function stateName(code: string | null): string {
  if (!code) return "";
  return US_STATES.find((state) => state.code === code)?.name ?? code;
}

export default async function IsoAccountPage() {
  const session = await getPortalSession();
  if (!session || !["iso", "admin", "staff"].includes(session.role)) {
    redirect("/login");
  }
  const [iso, game, manager] = await Promise.all([
    loadIsoOnboarding(session.isoId),
    loadIsoGame(session.isoId),
    loadPartnerManagerForIso(session.isoId),
  ]);
  if (!iso) {
    redirect("/iso/dashboard");
  }
  const level = game ? { name: game.levelName, rate: game.commissionRate } : { name: "Partner", rate: iso.commissionRate };
  const company = iso.dbaName ? `${iso.companyLegalName ?? iso.legalName} (${iso.dbaName})` : iso.companyLegalName ?? "";
  const facts: Array<{ label: string; value: string; note?: string }> = [
    { label: "Legal name", value: iso.legalName },
    { label: "Display name", value: iso.displayName ?? iso.legalName },
    { label: "Email", value: iso.email, note: "Email changes go through your partner manager." },
    { label: "Phone", value: iso.phone ?? "" },
    { label: "Company", value: company },
    { label: "State", value: stateName(iso.companyState) },
    { label: "Referral code", value: iso.referralCode },
    { label: "Partner manager", value: manager?.displayName ?? "Being assigned" },
  ];
  const documents = [
    { label: "W-9", href: "/iso/onboarding/w9", onFile: iso.w9OnFile },
    { label: "Payout info", href: "/iso/onboarding/payout", onFile: iso.achOnFile },
  ];

  return (
    <IsoShell eyebrow="Profile" title={iso.legalName} description="Your details as FinNova has them." level={level} partnerName={iso.legalName}>
      <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr] lg:items-start">
        <section className="rounded-3xl border border-line bg-card p-6">
          <h2 className="text-xl font-semibold tracking-tight text-ink">Your details</h2>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2">
            {facts.map((fact) => (
              <div key={fact.label}>
                <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">{fact.label}</dt>
                <dd className="mt-1 break-words text-sm text-ink">{fact.value || "Not on file"}</dd>
                {fact.note ? <dd className="mt-0.5 text-xs text-muted">{fact.note}</dd> : null}
              </div>
            ))}
          </dl>
        </section>
        <div className="space-y-5">
          <section className="rounded-3xl border border-line bg-card p-6">
            <h2 className="text-xl font-semibold tracking-tight text-ink">Update your profile</h2>
            <div className="mt-4">
              <IsoProfileForm displayName={iso.displayName} phone={iso.phone} />
            </div>
          </section>
          <section className="rounded-3xl border border-line bg-card p-6">
            <h2 className="text-xl font-semibold tracking-tight text-ink">Payout paperwork</h2>
            <p className="mt-1 text-sm text-muted">Needed before your first payout, not before your first deal.</p>
            <ul className="mt-4 divide-y divide-line">
              {documents.map((document) => (
                <li key={document.href} className="flex items-center justify-between gap-3 py-2.5">
                  <div>
                    <p className="text-sm font-semibold text-ink">{document.label}</p>
                    <p className="text-xs text-muted">{document.onFile ? "On file" : "Not on file yet"}</p>
                  </div>
                  <Link href={document.href} className="rounded-full border border-line bg-card px-4 py-2 text-sm font-semibold text-ink transition hover:bg-cream">
                    {document.onFile ? "Update" : "Add"}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </IsoShell>
  );
}
