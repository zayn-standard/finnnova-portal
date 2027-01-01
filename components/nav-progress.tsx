"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

function locationKey(pathname: string, search: string): string {
  return `${pathname}?${search}`;
}

/**
 * A thin bar along the top of the screen from the moment a link is tapped
 * until the next page is on screen. It is the "I heard you" for every link
 * in the portal, so nobody taps a second time because nothing moved.
 */
export function NavProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  // The page the tap happened on. The bar shows while we are still on it.
  const [startedOn, setStartedOn] = useState<string | null>(null);
  const here = locationKey(pathname, searchParams.toString());
  const active = startedOn !== null && startedOn === here;

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as Element | null)?.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      setStartedOn(locationKey(window.location.pathname, window.location.search.replace(/^\?/, "")));
    }
    // Capture phase: this runs before the link's own handler marks the event handled.
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  useEffect(() => {
    if (!active) return;
    // A safety stop: if the page never arrives, do not leave the bar running forever.
    const timer = window.setTimeout(() => setStartedOn(null), 20000);
    return () => window.clearTimeout(timer);
  }, [active]);

  return (
    <div aria-hidden="true" className={`nav-progress ${active ? "is-active" : ""}`}>
      <span />
    </div>
  );
}
