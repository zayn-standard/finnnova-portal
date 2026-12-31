import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { loadPartnerConversation, loadStaffPartnerThreads, markRead } from "@/lib/data/iso-messages";
import { PortalShell } from "@/components/portal-shell";
import { ADMIN_NAV, STAFF_NAV } from "@/lib/portal-nav";
import { StaffPartnerMessages } from "@/components/staff-partner-messages";

export const metadata = { title: "Partner messages" };

export default async function StaffPartnerMessagesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await getPortalSession();
  if (!session || !["admin", "staff", "team_lead"].includes(session.role)) {
    redirect("/login");
  }
  const params = await searchParams;
  const requested = Array.isArray(params.iso) ? params.iso[0] : params.iso;
  const partners = await loadStaffPartnerThreads();
  const selected = partners.find((partner) => partner.isoId === requested) ?? (requested ? null : partners.find((partner) => partner.unread > 0) ?? partners[0] ?? null);
  const conversation = selected ? await loadPartnerConversation(selected.isoId) : null;
  if (selected) {
    // Opening a partner counts as reading everything they sent.
    await markRead(selected.isoId, undefined, "staff");
  }
  const partnersForView = partners.map((partner) => (partner.isoId === selected?.isoId ? { ...partner, unread: 0 } : partner));
  const unreadTotal = partnersForView.reduce((sum, partner) => sum + partner.unread, 0);

  return (
    <PortalShell
      eyebrow="Partners"
      title="Partner messages"
      description="What partners are asking, by partner and by deal. Replies show up in their portal."
      nav={session.role === "admin" ? ADMIN_NAV : STAFF_NAV}
      brand={session.role === "admin" ? "Admin desk" : "Staff desk"}
      badge={{ label: "Unread", value: String(unreadTotal), note: `${partners.length} ${partners.length === 1 ? "partner" : "partners"}` }}
      idleMinutes={30}
    >
      <StaffPartnerMessages partners={partnersForView} selectedIsoId={selected?.isoId ?? null} conversation={conversation} />
    </PortalShell>
  );
}
