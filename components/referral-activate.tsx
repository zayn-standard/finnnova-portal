"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export function ReferralActivate({ code }: { code: string }) {
  const router = useRouter();
  const [message, setMessage] = useState("Checking this referral link…");
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      try {
        const response = await fetch(`/api/referral/${encodeURIComponent(code)}`);
        const data = (await response.json()) as { ok: boolean; status: string };
        if (cancelled) return;
        if (data.ok && data.status === "active") {
          router.replace("/qualify");
          return;
        }
        setBlocked(true);
        setMessage(
          data.status === "inactive"
            ? "This ISO partner link stays inactive until the partner agreement, W-9, and ACH information are marked on file."
            : "This referral code is not on file.",
        );
      } catch {
        if (!cancelled) {
          setBlocked(true);
          setMessage("The referral link could not be checked.");
        }
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [code, router]);

  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <div className="rounded-2xl border border-line bg-card p-8">
        <h1 className="font-semibold text-3xl text-navy">
          {blocked ? "Referral link unavailable" : "Referral link"}
        </h1>
        <p className="mt-4 text-muted">{message}</p>
        {blocked ? (
          <Link href="/qualify" className="mt-6 inline-block text-navy underline">
            Continue to qualification without a referral tag
          </Link>
        ) : null}
      </div>
    </main>
  );
}
