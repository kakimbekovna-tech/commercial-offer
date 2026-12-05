"use client";

import { useEffect, useRef } from "react";

const HEARTBEAT_MS = 15_000;

/** Dedupes OPEN across React Strict Mode double-mount. */
const openInflight = new Map<string, Promise<string | null>>();

async function openTrackingSession(slug: string): Promise<string | null> {
  const existing = openInflight.get(slug);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const res = await fetch(`/api/p/${slug}/track`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event: "OPEN" }),
      });
      const json = await res.json();
      if (json?.ok && json.data?.viewId) {
        return json.data.viewId as string;
      }
    } catch (err) {
      console.warn("[tracker] OPEN failed", err);
    }
    return null;
  })();

  openInflight.set(slug, promise);
  return promise;
}

type Props = {
  slug: string;
  enabled?: boolean;
};

/**
 * Tracks OPEN once (Strict Mode safe) and HEARTBEAT every 15s while tab is visible.
 */
export function ProposalTracker({ slug, enabled = true }: Props) {
  const viewIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;
    let intervalId: ReturnType<typeof setInterval> | null = null;

    async function heartbeat() {
      if (document.visibilityState !== "visible") return;
      const viewId = viewIdRef.current;
      if (!viewId) return;
      try {
        await fetch(`/api/p/${slug}/track`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ event: "HEARTBEAT", viewId }),
        });
      } catch {
        // ignore transient network errors
      }
    }

    void openTrackingSession(slug).then((viewId) => {
      if (cancelled) return;
      if (viewId) viewIdRef.current = viewId;
      intervalId = setInterval(() => {
        void heartbeat();
      }, HEARTBEAT_MS);
    });

    return () => {
      cancelled = true;
      if (intervalId) clearInterval(intervalId);
    };
  }, [slug, enabled]);

  return null;
}
