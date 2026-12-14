"use client";

import * as React from "react";
import { subscribeInstallCounts } from "@/lib/firestore";

/**
 * Live per-app connect counts from hashed install records (aggregates only).
 * Returns a plain record keyed by public app id; missing keys mean zero.
 */
export function useInstallCounts(): Record<string, number> {
  const [counts, setCounts] = React.useState<Record<string, number>>({});

  React.useEffect(() => {
    const unsubscribe = subscribeInstallCounts(setCounts, () => setCounts({}));
    return unsubscribe;
  }, []);

  return counts;
}
