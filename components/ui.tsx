import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-xl border border-line bg-card p-5 md:p-6 ${className}`}>
      {children}
    </section>
  );
}

export function Button({
  children,
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost";
}) {
  const styles = {
    primary: "bg-emerald text-white hover:bg-emerald-bright",
    secondary: "border border-line bg-card text-ink hover:bg-cream",
    ghost: "text-ink hover:bg-cream",
  }[variant];
  return (
    <button
      className={`inline-flex items-center justify-center rounded-full px-5 py-2.5 text-sm font-semibold transition ${styles} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function ButtonLink({
  href,
  children,
  variant = "primary",
}: {
  href: string;
  children: ReactNode;
  variant?: "primary" | "secondary" | "light";
}) {
  const styles = {
    primary: "bg-emerald text-white hover:bg-emerald-bright",
    secondary: "border border-white/20 bg-white/5 text-white hover:bg-white/10",
    light: "border border-line bg-card text-ink hover:bg-cream",
  }[variant];
  return (
    <Link
      href={href}
      className={`inline-flex items-center justify-center rounded-full px-5 py-2.5 text-sm font-semibold transition ${styles}`}
    >
      {children}
    </Link>
  );
}

export function Eyebrow({
  children,
  tone = "default",
}: {
  children: ReactNode;
  tone?: "default" | "onDark";
}) {
  return (
    <p
      className={`text-xs font-semibold tracking-[0.16em] uppercase ${
        tone === "onDark" ? "text-[#9ee0cf]" : "text-emerald"
      }`}
    >
      {children}
    </p>
  );
}

export function EmptyState({
  title,
  body,
}: {
  title: string;
  body: string;
}) {
  return (
    <div className="rounded-xl border border-dashed border-line bg-card px-5 py-8 text-center">
      <p className="font-semibold text-ink">{title}</p>
      <p className="mt-2 text-sm text-muted">{body}</p>
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`skeleton h-4 ${className}`} />;
}

export function Disclaimer({
  compact = false,
  tone = "default",
}: {
  compact?: boolean;
  tone?: "default" | "onDark";
}) {
  return (
    <p className={`${tone === "onDark" ? "text-white/70" : "text-muted"} ${compact ? "text-xs" : "text-sm"}`}>
      Results vary. FinNova Relief is not a loan, not a law firm, and not a government
      program. Settlement outcomes depend on funder agreement and are not
      guaranteed. Not available in WA, NJ, or PA.
    </p>
  );
}

export const fieldClass =
  "mt-1 w-full rounded-md border border-line bg-card px-3 py-2.5 text-base text-ink outline-none focus:border-emerald";

export function Spinner({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={`h-4 w-4 animate-spin ${className}`} fill="none">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Check({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={`h-4 w-4 ${className}`} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <path d="m5 12 4.5 4.5L19 7" />
    </svg>
  );
}

/**
 * A button that tells the truth about what it is doing.
 * `state` comes from usePortalAction: idle -> pending (spinner, locked) ->
 * done (check mark) -> idle.
 */
export function ActionButton({
  children,
  state = "idle",
  pendingLabel = "Saving",
  doneLabel = "Saved",
  variant = "primary",
  size = "md",
  className = "",
  disabled,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  state?: "idle" | "pending" | "done" | "error";
  pendingLabel?: string;
  doneLabel?: string;
  variant?: "primary" | "secondary" | "ghost" | "danger" | "coin";
  size?: "sm" | "md";
}) {
  const styles = {
    primary: "bg-emerald text-white hover:bg-emerald-bright",
    secondary: "border border-line bg-card text-ink hover:bg-cream",
    ghost: "text-ink hover:bg-cream",
    danger: "border border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100",
    coin: "bg-coin text-felt hover:brightness-105",
  }[variant];
  const sizing = size === "sm" ? "px-3.5 py-1.5 text-xs" : "px-5 py-2.5 text-sm";
  const locked = disabled || state === "pending" || state === "done";
  return (
    <button
      aria-busy={state === "pending"}
      aria-live="polite"
      className={`inline-flex items-center justify-center gap-2 rounded-full font-semibold transition disabled:cursor-not-allowed disabled:opacity-70 ${sizing} ${state === "done" ? "bg-emerald-bright text-white" : styles} ${className}`}
      disabled={locked}
      {...props}
    >
      {state === "pending" ? (
        <>
          <Spinner /> {pendingLabel}
        </>
      ) : state === "done" ? (
        <>
          <Check /> {doneLabel}
        </>
      ) : (
        children
      )}
    </button>
  );
}

export function ActionMessage({ state, message }: { state: "idle" | "pending" | "done" | "error"; message: string | null }) {
  if (!message) return null;
  return (
    <p role={state === "error" ? "alert" : "status"} className={`text-sm ${state === "error" ? "text-rose-700" : "text-emerald"}`}>
      {message}
    </p>
  );
}
