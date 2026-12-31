"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Copies `text` to the clipboard and shows "Copied" for two seconds.
 * Generic: pass any string. `label` is the resting label.
 */
export function CopyButton({
  text,
  label = "Copy",
  size = "sm",
  className = "",
}: {
  text: string;
  label?: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState("idle"), 2000);
  }

  const sizing = size === "sm" ? "px-3.5 py-1.5 text-xs" : "px-5 py-2.5 text-sm";
  const tone =
    state === "copied"
      ? "bg-emerald-bright text-white"
      : state === "failed"
        ? "border border-rose-200 bg-rose-50 text-rose-800"
        : "border border-line bg-card text-ink hover:bg-cream";

  return (
    <button
      type="button"
      onClick={() => void copy()}
      aria-live="polite"
      className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full font-semibold transition ${sizing} ${tone} ${className}`}
    >
      {state === "copied" ? "Copied" : state === "failed" ? "Select and copy" : label}
    </button>
  );
}
