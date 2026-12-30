"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function StaffIdleLogout({ minutes }: { minutes: number }) {
  const router = useRouter();
  useEffect(() => {
    let timer = window.setTimeout(logout, minutes * 60_000);
    const bump = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(logout, minutes * 60_000);
    };
    async function logout() {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
    }
    window.addEventListener("pointerdown", bump);
    window.addEventListener("keydown", bump);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointerdown", bump);
      window.removeEventListener("keydown", bump);
    };
  }, [minutes, router]);
  return null;
}
