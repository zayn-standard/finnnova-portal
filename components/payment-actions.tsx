"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function PaymentActions({
  paymentId,
  status,
}: {
  paymentId: string;
  status: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  async function run(action: "clear" | "return") {
    setError(null);
    const response = await fetch("/api/payments/clear", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paymentId, action }),
    });
    const data = (await response.json()) as { ok: boolean; error?: string };
    if (!data.ok) {
      setError(data.error || "Payment could not be updated.");
      return;
    }
    router.refresh();
  }

  return (
    <div className="flex items-center gap-2">
      {status === "scheduled" ? (
        <button type="button" className="text-navy underline" onClick={() => void run("clear")}>
          Mark cleared
        </button>
      ) : null}
      {status === "cleared" ? (
        <button type="button" className="text-navy underline" onClick={() => void run("return")}>
          Mark returned
        </button>
      ) : null}
      {error ? <span className="text-danger">{error}</span> : null}
    </div>
  );
}
