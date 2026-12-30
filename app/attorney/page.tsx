import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { isDemoMode } from "@/lib/supabase/env";
import { PortalShell } from "@/components/portal-shell";
import { AttorneyEventActions } from "@/components/attorney-event-actions";

export const metadata = { title: "Attorney files" };

export default async function AttorneyPage() {
  const session = await getPortalSession();
  if (!session || (session.role !== "attorney" && session.role !== "admin")) {
    redirect("/login");
  }
  let files: Array<{ id: string; legal_business_name: string }> = [];
  let events: Array<{
    id: string;
    merchant_id: string;
    event_type: string;
    answer_deadline: string | null;
    letter_approval_status: string;
    deadline_confirmed_at: string | null;
  }> = [];
  if (!isDemoMode()) {
    const supabase = await createClient();
    const merchantQuery = supabase.from("merchants").select("id, legal_business_name");
    const { data } = session.role === "attorney"
      ? await merchantQuery.eq("assigned_attorney_id", session.userId)
      : await merchantQuery.limit(50);
    files = data ?? [];
    const ids = files.map((file) => file.id);
    if (ids.length) {
      const { data: legal } = await supabase
        .from("legal_events")
        .select("id, merchant_id, event_type, answer_deadline, letter_approval_status, deadline_confirmed_at")
        .in("merchant_id", ids);
      events = legal ?? [];
    }
  }
  return (
    <PortalShell
      eyebrow="Attorney"
      title="Assigned legal files"
      description="Legal-letter approval stays a placeholder until counsel publishes the approved process. Deadline confirmation is recorded on the legal event."
      idleMinutes={30}
    >
      {files.length === 0 ? <p>No assigned legal files.</p> : null}
      <ul className="space-y-3">
        {files.map((file) => (
          <li key={file.id} className="rounded-2xl border border-line bg-card p-4">
            <p className="font-medium">{file.legal_business_name}</p>
            {events.filter((event) => event.merchant_id === file.id).map((event) => (
              <div key={event.id}>
                <p className="text-sm text-muted">
                  {event.event_type} · deadline {event.answer_deadline ?? "not set"} · letter approval {event.letter_approval_status}
                  {event.deadline_confirmed_at ? " · deadline confirmed" : ""}
                </p>
                <AttorneyEventActions eventId={event.id} />
              </div>
            ))}
          </li>
        ))}
      </ul>
    </PortalShell>
  );
}
