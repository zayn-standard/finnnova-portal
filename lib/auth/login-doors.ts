import { homeForRole, type AppRole } from "@/lib/auth/roles";

export const LOGIN_DOORS = ["admin", "iso", "staff", "merchant"] as const;
export type LoginDoor = (typeof LOGIN_DOORS)[number];

export const LOGIN_DOOR_COPY: Record<
  LoginDoor,
  { title: string; detail: string; query: string }
> = {
  admin: {
    title: "Admin login",
    detail: "Program settings, state review, and overrides.",
    query: "admin",
  },
  iso: {
    title: "Partner (ISO) login",
    detail: "Referral files, commissions, and statements.",
    query: "iso",
  },
  staff: {
    title: "Staff login",
    detail: "Team lead, negotiator, attorney, and back office.",
    query: "staff",
  },
  merchant: {
    title: "Merchant login",
    detail: "Your enrollment file and weekly payment status.",
    query: "merchant",
  },
};

const STAFF_DOOR_ROLES: readonly AppRole[] = [
  "staff",
  "team_lead",
  "negotiator",
  "attorney",
  "compliance",
];

export function isLoginDoor(value: string | null | undefined): value is LoginDoor {
  return LOGIN_DOORS.includes(value as LoginDoor);
}

export function roleMatchesDoor(role: AppRole, door: LoginDoor): boolean {
  if (door === "admin") return role === "admin";
  if (door === "iso") return role === "iso";
  if (door === "merchant") return role === "merchant";
  return STAFF_DOOR_ROLES.includes(role);
}

/** The door is only a hint. The signed-in role still decides the dashboard. */
export function destinationAfterLogin(role: AppRole, door: string | null | undefined): string {
  if (isLoginDoor(door) && roleMatchesDoor(role, door)) {
    if (door === "admin") return "/staff";
    return homeForRole(role);
  }
  return homeForRole(role);
}
