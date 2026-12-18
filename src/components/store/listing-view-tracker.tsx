"use client";

import * as React from "react";
import { currentAccessToken } from "@/components/providers/auth-provider";
import { isAppId } from "@/lib/listing";

/**
 * Records one listing visit per browser session. Rendered by the public app
 * detail page; it renders nothing and never exposes counters to visitors.
 */
export function ListingViewTracker({ appId }: { appId: string }) {
  React.useEffect(() => {
    if (!isAppId(appId)) return;
    const storageKey = `ac:viewed-app:${appId}`;
    let shouldRecord = true;
    try {
      shouldRecord = window.sessionStorage.getItem(storageKey) !== "1";
    } catch {
      // Storage unavailable (private mode) — still record once per mount.
    }
    if (!shouldRecord) return;

    void (async () => {
      try {
        const token = await currentAccessToken();
        const response = await fetch(`/api/apps/${encodeURIComponent(appId)}/view`, {
          method: "POST",
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });
        if (response.ok) {
          try {
            window.sessionStorage.setItem(storageKey, "1");
          } catch {
            // Storage unavailable — the server already deduped this visit.
          }
        }
      } catch {
        // Analytics are best-effort; never block the listing.
      }
    })();
  }, [appId]);

  return null;
}
