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
    <section className={`rounded-[1.15rem] border border-line bg-card p-5 shadow-[var(--shadow)] ${className}`}>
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
      className={`inline-flex items-center justify-center rounded-full px-4 py-2.5 text-sm font-semibold transition ${styles} ${className}`}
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
      className={`inline-flex items-center justify-center rounded-full px-5 py-3 text-sm font-semibold transition ${styles}`}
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
      className={`text-xs font-semibold tracking-[0.18em] uppercase ${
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
    <div className="rounded-[1.15rem] border border-dashed border-line bg-cream/70 px-5 py-8 text-center">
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
      Results vary. FinNova is not a loan, not a law firm, and not a government
      program. Settlement outcomes depend on funder agreement and are not
      guaranteed. Not available in WA, NJ, or PA.
    </p>
  );
}

export const fieldClass =
  "mt-1 w-full rounded-[0.85rem] border border-line bg-card px-3 py-2.5 text-base text-ink outline-none focus:border-emerald";
