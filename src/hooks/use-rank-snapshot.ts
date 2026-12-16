"use client";

import * as React from "react";
import { recordRankSnapshot } from "@/lib/ranking";
import type { EnrichedApp } from "@/lib/types";

/**
 * Record today's chart snapshot once ranking inputs have settled.
 * Review stats and connect counts stream in asynchronously, so the
 * write is debounced: it lands 1.2s after the ranking last changed,
 * which keeps the stored "previous rank" history honest.
 */
export function useRecordRankSnapshot(rankedApps: EnrichedApp[], ready: boolean): void {
  React.useEffect(() => {
    if (!ready || rankedApps.length === 0) return;
    const timer = window.setTimeout(() => recordRankSnapshot(rankedApps), 1200);
    return () => window.clearTimeout(timer);
  }, [rankedApps, ready]);
}
