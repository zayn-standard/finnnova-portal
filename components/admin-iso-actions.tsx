"use client";

import { useRouter } from "next/navigation";

export function AdminIsoActions({ isoId, status }: { isoId: string; status?: string }) {
  const router = useRouter();
  async function run(action: string, tier?: string) {
    await fetch("/api/admin/isos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isoId, action, tier }),
    });
    router.refresh();
  }
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <button className="rounded-md border border-line px-3 py-1.5 text-sm" type="button" onClick={() => void run("set_tier", "standard")}>Standard 15%</button>
      <button className="rounded-md border border-line px-3 py-1.5 text-sm" type="button" onClick={() => void run("set_tier", "founding")}>Founding 20%</button>
      {status === "suspended" ? (
        <button className="rounded-md border border-line px-3 py-1.5 text-sm" type="button" onClick={() => void run("unsuspend")}>Unsuspend</button>
      ) : (
        <button className="rounded-md border border-line px-3 py-1.5 text-sm" type="button" onClick={() => void run("suspend")}>Suspend</button>
      )}
      <button className="rounded-md border border-line px-3 py-1.5 text-sm" type="button" onClick={() => void run("resend_agreement")}>Resend agreement</button>
    </div>
  );
}
