/** Desk views and small display helpers shared by server pages and client components. */

export const DESK_VIEWS = [
  { key: "queue", label: "Up next" },
  { key: "mine", label: "Mine" },
  { key: "new", label: "New" },
  { key: "working", label: "Working" },
  { key: "callback", label: "Callbacks" },
  { key: "interested", label: "Interested" },
  { key: "booked", label: "Booked" },
  { key: "file", label: "In file" },
  { key: "closed", label: "Closed" },
  { key: "all", label: "All" },
] as const;
export type DeskView = (typeof DESK_VIEWS)[number]["key"];

export function relativeTime(iso: string | null): string {
  if (!iso) return "Never";
  const diff = new Date(iso).getTime() - Date.now();
  const hours = Math.round(diff / 3_600_000);
  if (Math.abs(hours) < 1) return "Now";
  if (hours < 0) {
    const past = -hours;
    if (past < 24) return `${past}h ago`;
    const days = Math.round(past / 24);
    return days === 1 ? "Yesterday" : `${days} days ago`;
  }
  if (hours < 24) return `In ${hours}h`;
  const days = Math.round(hours / 24);
  return days === 1 ? "Tomorrow" : `In ${days} days`;
}
