const STYLES: Record<string, string> = {
  draft: "bg-cream text-muted border-line",
  sent: "bg-amber-50 text-amber-800 border-amber-200",
  completed: "bg-emerald/10 text-emerald border-emerald/30",
  declined: "bg-red-50 text-danger border-red-200",
  voided: "bg-cream text-muted border-line",
  expired: "bg-cream text-muted border-line",
  pending: "bg-cream text-muted border-line",
  viewed: "bg-amber-50 text-amber-800 border-amber-200",
  signed: "bg-emerald/10 text-emerald border-emerald/30",
};

export function EsignStatusPill({ status }: { status: string }) {
  return <span className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${STYLES[status] ?? STYLES.draft}`}>{status}</span>;
}
