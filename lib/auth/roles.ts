export const APP_ROLES = [
  "admin",
  "staff",
  "iso",
  "merchant",
  "negotiator",
  "compliance",
] as const;
export type AppRole = (typeof APP_ROLES)[number];

export function isAppRole(value: string | null | undefined): value is AppRole {
  return APP_ROLES.includes(value as AppRole);
}

export function homeForRole(role: AppRole): string {
  if (role === "iso") return "/iso/dashboard";
  if (role === "merchant") return "/merchant";
  if (role === "negotiator") return "/negotiator";
  if (role === "compliance") return "/compliance";
  return "/staff";
}

export function canAccessPath(role: AppRole, pathname: string): boolean {
  if (pathname.startsWith("/admin")) {
    return role === "admin";
  }
  if (pathname.startsWith("/staff")) {
    return role === "admin" || role === "staff";
  }
  if (
    pathname.startsWith("/iso/dashboard") ||
    pathname.startsWith("/iso/commissions") ||
    pathname.startsWith("/iso/resources") ||
    pathname.startsWith("/iso/statements") ||
    pathname.startsWith("/iso/files") ||
    pathname.startsWith("/iso/leaderboard")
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
