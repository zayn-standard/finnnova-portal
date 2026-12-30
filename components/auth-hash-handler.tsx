"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { getPublicSupabaseEnv } from "@/lib/supabase/env";
import { homeForRole, isAppRole, requiresStaffMfa } from "@/lib/auth/roles";

export function AuthHashHandler() {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const hash = window.location.hash.startsWith("#")
      ? window.location.hash.slice(1)
      : window.location.hash;
    if (!hash) return;
    const params = new URLSearchParams(hash);
    const accessToken = params.get("access_token");
    const refreshToken = params.get("refresh_token");
    if (!accessToken || !refreshToken) return;
    if (!getPublicSupabaseEnv()) return;

    let cancelled = false;
    void (async () => {
      try {
        const supabase = createClient();
        const { error } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
        if (error) {
          if (!cancelled) {
            setMessage(
              "That email link could not finish signing you in. Use your email and password, or request a new link.",
            );
          }
          return;
        }
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
        if (params.get("type") === "recovery") {
          router.replace("/reset-password");
          router.refresh();
          return;
        }
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) {
          router.replace("/login?error=expired");
          return;
        }
        const { data: profile } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .maybeSingle();
        if (!isAppRole(profile?.role)) {
          router.replace("/login?error=role");
          return;
        }
        const home = homeForRole(profile.role);
        if (requiresStaffMfa(profile.role)) {
          const { data: assurance } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
          if (assurance?.currentLevel !== "aal2") {
            router.replace(`/mfa?next=${encodeURIComponent(home)}`);
            router.refresh();
            return;
          }
        }
        router.replace(home);
        router.refresh();
      } catch {
        if (!cancelled) {
          setMessage(
            "That email link could not finish signing you in. Use your email and password, or request a new link.",
          );
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [router]);

  if (!message) return null;
  return <p className="mx-auto max-w-3xl px-4 pt-4 text-sm text-danger">{message}</p>;
}
