"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import type { PortalNavItem } from "@/lib/portal-nav";
import { postJson, usePortalAction } from "@/lib/hooks/use-portal-action";
import { ActionButton } from "@/components/ui";

export type AccountMenuProps = {
  name: string;
  items: PortalNavItem[];
  /** Where the sign-out request goes. Defaults to the portal logout route. */
  logoutHref?: string;
};

/**
 * The person's name as a button that opens a small menu of their own pages
 * plus "Log out". Closes on outside click and Escape; arrow keys move
 * between items.
 */
export function AccountMenu({ name, items, logoutHref = "/api/auth/logout" }: AccountMenuProps) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const logout = usePortalAction();

  useEffect(() => {
    if (!open) return;
    function onPointer(event: PointerEvent) {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const first = menu.current?.querySelector<HTMLElement>("[role=menuitem]");
    first?.focus();
  }, [open]);

  function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp" && event.key !== "Home" && event.key !== "End") return;
    const nodes = Array.from(menu.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? []);
    if (nodes.length === 0) return;
    event.preventDefault();
    const index = nodes.findIndex((node) => node === document.activeElement);
    let nextIndex = 0;
    if (event.key === "ArrowDown") nextIndex = (index + 1) % nodes.length;
    if (event.key === "ArrowUp") nextIndex = index <= 0 ? nodes.length - 1 : index - 1;
    if (event.key === "End") nextIndex = nodes.length - 1;
    nodes[nextIndex]?.focus();
  }

  async function signOut() {
    await logout.run(() => postJson(logoutHref, {}), {
      failure: "Sign out did not go through. Try again.",
      next: "/login",
    });
  }

  return (
    <div ref={root} className="relative">
      <button
        ref={trigger}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex max-w-[12rem] items-center gap-2 rounded-full border border-line bg-card px-3.5 py-2 text-sm font-semibold text-ink transition hover:bg-cream"
      >
        <span aria-hidden="true" className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-felt text-xs font-bold text-coin">
          {name.trim().charAt(0).toUpperCase() || "P"}
        </span>
        <span className="truncate">{name}</span>
        <svg aria-hidden="true" viewBox="0 0 20 20" className={`h-3.5 w-3.5 shrink-0 text-muted transition ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="m5 8 5 5 5-5" />
        </svg>
      </button>
      {open ? (
        <div
          ref={menu}
          id={menuId}
          role="menu"
          aria-label="Your account"
          onKeyDown={moveFocus}
          className="absolute right-0 z-40 mt-2 w-56 rounded-2xl border border-line bg-card p-1.5 shadow-lg"
        >
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              role="menuitem"
              onClick={() => setOpen(false)}
              className="block rounded-xl px-3 py-2 text-sm text-ink transition hover:bg-cream focus:bg-cream focus:outline-none"
            >
              {item.label}
            </Link>
          ))}
          <div className="my-1 border-t border-line" />
          <ActionButton
            type="button"
            role="menuitem"
            variant="ghost"
            size="sm"
            state={logout.state}
            pendingLabel="Signing out"
            doneLabel="Signed out"
            onClick={() => void signOut()}
            className="w-full justify-start rounded-xl px-3 py-2 text-sm font-normal"
          >
            Log out
          </ActionButton>
        </div>
      ) : null}
    </div>
  );
}
