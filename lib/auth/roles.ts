export const APP_ROLES = [
  "admin",
  "staff",
  "iso",
  "merchant",
  "negotiator",
  "compliance",
  "attorney",
  "team_lead",
] as const;
export type AppRole = (typeof APP_ROLES)[number];

export const STAFF_MFA_ROLES: readonly AppRole[] = [
  "admin",
  "staff",
  "compliance",
  "negotiator",
  "attorney",
  "team_lead",
];

export function isAppRole(value: string | null | undefined): value is AppRole {
  return APP_ROLES.includes(value as AppRole);
}

export function requiresStaffMfa(role: AppRole): boolean {
  return STAFF_MFA_ROLES.includes(role);
}

export function homeForRole(role: AppRole): string {
  if (role === "admin") return "/admin";
  if (role === "iso") return "/iso/dashboard";
  if (role === "merchant") return "/merchant";
  if (role === "negotiator") return "/negotiator";
  if (role === "compliance") return "/compliance";
  if (role === "attorney") return "/attorney";
  return "/staff";
}

export function canAccessPath(role: AppRole, pathname: string): boolean {
  if (pathname.startsWith("/admin/leads")) {
    return role === "admin" || role === "staff" || role === "team_lead";
  }
  if (pathname.startsWith("/admin/esign")) {
    return role === "admin" || role === "staff";
  }
  if (pathname.startsWith("/admin")) {
    return role === "admin";
  }
  if (pathname.startsWith("/attorney")) {
    return role === "attorney" || role === "admin";
  }
  if (pathname.startsWith("/staff")) {
    return role === "admin" || role === "staff" || role === "team_lead";
  }
  if (
    pathname.startsWith("/iso/dashboard") ||
    pathname.startsWith("/iso/commissions") ||
    pathname.startsWith("/iso/resources") ||
    pathname.startsWith("/iso/statements") ||
    pathname.startsWith("/iso/files") ||
    pathname.startsWith("/iso/leaderboard") ||
    pathname.startsWith("/iso/onboarding") ||
    pathname.startsWith("/iso/deals") ||
    pathname.startsWith("/iso/messages") ||
    pathname.startsWith("/iso/account")
  ) {
    return role === "iso" || role === "admin" || role === "staff";
  }
  if (pathname.startsWith("/merchant")) {
    return role === "merchant" || role === "admin" || role === "staff";
  }
  if (pathname.startsWith("/negotiator")) {
    return role === "negotiator" || role === "admin";
  }
  if (pathname.startsWith("/compliance")) {
    return role === "compliance" || role === "admin";
  }
  return true;
}
