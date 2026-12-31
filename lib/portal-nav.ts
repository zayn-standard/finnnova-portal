export type PortalNavItem = { href: string; label: string; group?: string };

export const ISO_NAV: PortalNavItem[] = [
  { href: "/iso/dashboard", label: "Home" },
  { href: "/iso/files", label: "My deals" },
  { href: "/iso/commissions", label: "Earnings" },
  { href: "/iso/resources", label: "Tools" },
  { href: "/iso/messages", label: "Messages" },
];

/** The partner's own account pages, shown under their name. */
export const ISO_ACCOUNT_NAV: PortalNavItem[] = [
  { href: "/iso/account", label: "Profile" },
  { href: "/iso/onboarding/w9", label: "W-9" },
  { href: "/iso/onboarding/payout", label: "Payout info" },
];

export const STAFF_NAV: PortalNavItem[] = [
  { href: "/staff", label: "Desk", group: "Files" },
  { href: "/admin/leads", label: "Leads", group: "Files" },
  { href: "/staff/deal-calculator", label: "Deal calculator", group: "Files" },
  { href: "/staff/creditors", label: "Creditor desk", group: "Files" },
  { href: "/staff/commissions", label: "Team commissions", group: "Payouts" },
  { href: "/staff/partners", label: "Partners", group: "Partners" },
  { href: "/staff/calls", label: "Call list", group: "Partners" },
  { href: "/staff/partner-messages", label: "Partner messages", group: "Partners" },
  { href: "/staff/scoreboard", label: "Scoreboard", group: "Partners" },
  { href: "/admin/esign", label: "E-sign", group: "Operations" },
];

export const ADMIN_NAV: PortalNavItem[] = [
  { href: "/staff", label: "Desk", group: "Files" },
  { href: "/admin/leads", label: "Leads", group: "Files" },
  { href: "/admin/state-review", label: "State review", group: "Files" },
  { href: "/admin/deal-calculator", label: "Deal calculator", group: "Files" },
  { href: "/admin/esign", label: "E-sign", group: "Files" },
  { href: "/staff/partners", label: "Partners", group: "Partners" },
  { href: "/staff/calls", label: "Call list", group: "Partners" },
  { href: "/staff/partner-messages", label: "Partner messages", group: "Partners" },
  { href: "/staff/scoreboard", label: "Scoreboard", group: "Partners" },
  { href: "/admin/isos", label: "Managers and rates", group: "Partners" },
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
