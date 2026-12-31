"use client";

import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";

export type ActionResult<T = Record<string, unknown>> = { ok: boolean; error?: string } & T;

export type ActionState = "idle" | "pending" | "done" | "error";

/**
 * One guarded request at a time per form.
 *
 * - A second press while a request is in flight is ignored, so a slow
 *   network cannot turn one click into eight rows.
 * - `state` drives the button label and disabled state.
 * - On success the page is refreshed (or pushed to `next`) once, and the
 *   "done" state is held until the refreshed data arrives.
 */
export function usePortalAction<T = Record<string, unknown>>() {
  const router = useRouter();
  const inFlight = useRef(false);
  const [state, setState] = useState<ActionState>("idle");
  const [message, setMessage] = useState<string | null>(null);

  const run = useCallback(
    async (
      request: () => Promise<Response>,
      options: {
        success?: string;
        failure?: string;
        refresh?: boolean;
        next?: string | ((data: ActionResult<T>) => string | undefined);
        onSuccess?: (data: ActionResult<T>) => void;
      } = {},
    ): Promise<ActionResult<T> | null> => {
      if (inFlight.current) return null;
      inFlight.current = true;
      setState("pending");
      setMessage(null);
      let data: ActionResult<T>;
      try {
        const response = await request();
        data = (await response.json().catch(() => ({ ok: response.ok }))) as ActionResult<T>;
        if (!response.ok && data.ok !== true) {
          data = { ...data, ok: false, error: data.error || `Request failed (${response.status}).` };
        }
      } catch {
        data = { ok: false, error: "No connection. Check your network and try again." } as ActionResult<T>;
      }
      if (!data.ok) {
        setState("error");
        setMessage(data.error || options.failure || "That did not save. Try again.");
        inFlight.current = false;
        return data;
      }
      setState("done");
      setMessage(options.success ?? null);
      options.onSuccess?.(data);
      const next = typeof options.next === "function" ? options.next(data) : options.next;
      if (next) {
        router.push(next);
        // Keep the button locked while the next page loads.
        return data;
      }
      if (options.refresh !== false) {
        router.refresh();
      }
      window.setTimeout(() => {
        inFlight.current = false;
        setState("idle");
      }, 1200);
      return data;
    },
    [router],
  );

  return { run, state, message, pending: state === "pending", setMessage };
}

export function postJson(url: string, body: unknown, init: RequestInit = {}) {
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    ...init,
  });
}
