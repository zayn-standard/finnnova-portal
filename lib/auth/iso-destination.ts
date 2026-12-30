import { isSafeRelativePath } from "@/lib/auth/callback";
import { destinationAfterLogin } from "@/lib/auth/login-doors";
import { canAccessPath, type AppRole } from "@/lib/auth/roles";
import { destinationForIsoSession } from "@/lib/data/iso-onboarding";
import { isDemoMode } from "@/lib/supabase/env";
import { createAdminClient } from "@/lib/supabase/admin";

export async function isoHomeForUser(userId: string): Promise<string> {
  if (isDemoMode()) {
    return "/iso/dashboard";
  }
  try {
    const admin = createAdminClient();
    const { data } = await admin.from("isos").select("id").eq("profile_id", userId).maybeSingle();
    return destinationForIsoSession(data?.id ?? null);
  } catch {
    return "/iso/dashboard";
  }
}

export async function destinationAfterAuth(options: {
  role: AppRole;
  userId: string;
  door?: string | null;
  next?: string | null;
  type?: string | null;
}): Promise<string> {
  const next = isSafeRelativePath(options.next) ? options.next : null;
  if (options.type === "recovery") {
    return next && next.startsWith("/reset-password") ? next : "/reset-password";
  }
  const isoHome = options.role === "iso" ? await isoHomeForUser(options.userId) : null;
  if (next && canAccessPath(options.role, next)) {
    if (isoHome && isoHome !== "/iso/dashboard" && (next === "/iso/dashboard" || next === "/portal" || next === "/")) {
      return isoHome;
    }
    return next;
  }
  if (isoHome) {
    return isoHome;
  }
  return destinationAfterLogin(options.role, options.door);
}
