export type PortalNavItem = { href: string; label: string; group?: string };

export const ISO_NAV: PortalNavItem[] = [
  { href: "/iso/dashboard", label: "Floor" },
  { href: "/iso/files", label: "Files" },
  { href: "/iso/deals/new", label: "Structure a deal" },
  { href: "/iso/commissions", label: "Payouts" },
  { href: "/iso/leaderboard", label: "Leaderboard" },
  { href: "/iso/resources", label: "Resources" },
];

export const STAFF_NAV: PortalNavItem[] = [
  { href: "/staff", label: "Desk", group: "Files" },
  { href: "/admin/leads", label: "Leads", group: "Files" },
  { href: "/staff/deal-calculator", label: "Deal calculator", group: "Files" },
  { href: "/staff/creditors", label: "Creditor desk", group: "Files" },
  { href: "/staff/commissions", label: "Team commissions", group: "Payouts" },
  { href: "/admin/esign", label: "E-sign", group: "Operations" },
];

export const ADMIN_NAV: PortalNavItem[] = [
  { href: "/staff", label: "Desk", group: "Files" },
  { href: "/admin/leads", label: "Leads", group: "Files" },
  { href: "/admin/state-review", label: "State review", group: "Files" },
  { href: "/admin/deal-calculator", label: "Deal calculator", group: "Files" },
  { href: "/admin/esign", label: "E-sign", group: "Files" },
  { href: "/admin/isos", label: "ISO rates", group: "Partners" },
  { href: "/admin/iso-agreements", label: "ISO agreements", group: "Partners" },
  { href: "/admin/iso-game", label: "ISO game", group: "Partners" },
  { href: "/admin/spiffs", label: "Spiffs", group: "Partners" },
  { href: "/admin/commissions", label: "Commissions", group: "Payouts" },
  { href: "/admin/overrides", label: "Overrides", group: "Payouts" },
  { href: "/admin/program", label: "Program settings", group: "Operations" },
  { href: "/admin/videos", label: "Videos", group: "Operations" },
  { href: "/admin/emails", label: "Emails", group: "Operations" },
];

export const NEGOTIATOR_NAV: PortalNavItem[] = [
  { href: "/negotiator", label: "Assigned files" },
  { href: "/negotiator/creditors", label: "Creditor directory" },
];
