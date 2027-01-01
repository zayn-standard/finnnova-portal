"use client";

import { useLinkStatus } from "next/link";

/**
 * A small spinner inside a Link that shows while that link's page loads.
 * Always rendered at a fixed size so the link does not shift; only its
 * opacity changes.
 */
export function LinkPending({ className = "" }: { className?: string }) {
  const { pending } = useLinkStatus();
  return (
    <span
      aria-hidden="true"
      className={`inline-block h-3.5 w-3.5 shrink-0 rounded-full border-2 border-current border-r-transparent transition-opacity ${
        pending ? "animate-spin opacity-100" : "opacity-0"
      } ${className}`}
    />
  );
}
