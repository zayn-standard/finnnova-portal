import { cache } from "react";
import { cookies } from "next/headers";
import { isDemoMode } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { isAppRole, type AppRole } from "@/lib/auth/roles";
import { syncPortalAccount } from "@/lib/auth/account-link";

export const DEMO_SESSION_COOKIE = "finnova_demo_session";

export type PortalSession = {
  userId: string;
  email: string;
  fullName: string;
  role: AppRole;
  merchantId: string | null;
  isoId: string | null;
  demo: boolean;
  aal: "aal1" | "aal2";
};

const DEMO_USERS: Record<AppRole, PortalSession> = {
  admin: {
    userId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    email: "admin@example.com",
    fullName: "FinNova Admin",
    role: "admin",
    merchantId: null,
    isoId: null,
    demo: true,
    aal: "aal2",
  },
  staff: {
    userId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    email: "kiana@example.com",
    fullName: "Kiana",
    role: "staff",
    merchantId: null,
    isoId: null,
    demo: true,
    aal: "aal2",
  },
  iso: {
    userId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
    email: "iso-founding@example.com",
    fullName: "Founding ISO",
    role: "iso",
    merchantId: null,
    isoId: "11111111-1111-4111-8111-111111111111",
    demo: true,
    aal: "aal1",
  },
  merchant: {
    userId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
    email: "merchant@example.com",
    fullName: "Demo Merchant",
    role: "merchant",
    merchantId: "33333333-3333-4333-8333-333333333333",
    isoId: "11111111-1111-4111-8111-111111111111",
    demo: true,
    aal: "aal1",
  },
  negotiator: {
    userId: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
    email: "negotiator@example.com",
    fullName: "Demo Negotiator",
    role: "negotiator",
    merchantId: null,
    isoId: null,
    demo: true,
    aal: "aal2",
  },
  compliance: {
    userId: "ffffffff-ffff-4fff-8fff-ffffffffffff",
    email: "compliance@example.com",
    fullName: "Demo Compliance",
    role: "compliance",
    merchantId: null,
    isoId: null,
    demo: true,
    aal: "aal2",
  },
  attorney: {
    userId: "12121212-1212-4121-8121-121212121212",
    email: "attorney@example.com",
    fullName: "Demo Attorney",
    role: "attorney",
    merchantId: null,
    isoId: null,
    demo: true,
    aal: "aal2",
  },
  team_lead: {
    userId: "13131313-1313-4131-8131-131313131313",
    email: "lead@example.com",
    fullName: "Demo Team Lead",
    role: "team_lead",
    merchantId: null,
    isoId: null,
    demo: true,
    aal: "aal2",
  },
};

export function demoUserForRole(role: AppRole): PortalSession {
  return DEMO_USERS[role];
}

/**
 * The signed-in person, read once per request. Every page, shell and data
 * loader that asks for the session in the same render shares this one
 * lookup (React `cache`), and the profile, merchant and partner rows are
 * fetched together instead of one after another.
 */
export const getPortalSession = cache(async function getPortalSession(): Promise<PortalSession | null> {
  if (isDemoMode()) {
    const cookieStore = await cookies();
    const role = cookieStore.get(DEMO_SESSION_COOKIE)?.value;
    if (!isAppRole(role)) {
      return null;
    }
    return demoUserForRole(role);
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return null;
    }
    try {
      await syncPortalAccount(user);
    } catch {
      // Linking is best-effort; a failed sync must not drop an otherwise valid session.
    }
    const [{ data: profile }, { data: merchant }, { data: iso }, { data: assurance }] = await Promise.all([
      supabase.from("profiles").select("role, email, full_name").eq("id", user.id).maybeSingle(),
      supabase.from("merchants").select("id, iso_id").eq("profile_id", user.id).maybeSingle(),
      supabase.from("isos").select("id").eq("profile_id", user.id).maybeSingle(),
      supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
    ]);
    if (!profile || !isAppRole(profile.role)) {
      return null;
    }
    return {
      userId: user.id,
      email: profile.email || user.email || "",
      fullName: profile.full_name || profile.email || "Portal user",
      role: profile.role,
      merchantId: merchant?.id ?? null,
      isoId: iso?.id ?? merchant?.iso_id ?? null,
      demo: false,
      aal: assurance?.currentLevel === "aal2" ? "aal2" : "aal1",
    };
  } catch {
    return null;
  }
});

export async function requirePortalSession(
  allowed?: AppRole[],
): Promise<PortalSession> {
  const session = await getPortalSession();
  if (!session) {
    throw new Error("UNAUTHENTICATED");
  }
  if (allowed && !allowed.includes(session.role)) {
    throw new Error("FORBIDDEN");
  }
  return session;
}
