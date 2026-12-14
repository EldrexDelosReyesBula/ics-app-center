"use client";

import * as React from "react";
import { subscribeReviewsForApp, subscribeReviewStats } from "@/lib/firestore";
import type { ReviewRecord, ReviewStats } from "@/lib/types";

/** Aggregated rating stats for every reviewed app (live). */
export function useReviewStats(): Record<string, ReviewStats> {
  const [stats, setStats] = React.useState<Record<string, ReviewStats>>({});

  React.useEffect(() => {
    const unsubscribe = subscribeReviewStats(setStats, () => setStats({}));
    return unsubscribe;
  }, []);

  return stats;
}

/** One app's review list (newest first). `currentUserHash` flags your own. */
export function useAppReviews(appId: string, currentUserHash: string | null): ReviewRecord[] {
  const [reviews, setReviews] = React.useState<ReviewRecord[]>([]);

  React.useEffect(() => {
    if (!appId) {
      setReviews([]);
      return;
    }
    const unsubscribe = subscribeReviewsForApp(appId, currentUserHash, setReviews, () => setReviews([]));
    return unsubscribe;
  }, [appId, currentUserHash]);

  return reviews;
}
