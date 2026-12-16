"use client";

import * as React from "react";
import { useApps } from "./use-apps";
import { useSession } from "@/components/providers/auth-provider";
import {
  subscribeCategories,
  subscribeFeatured,
  subscribeListings,
  subscribeOverrides,
} from "@/lib/firestore";
import { enrichApps, featuredApps, visibleApps } from "@/lib/store";
import type { AppOverride, EnrichedApp, FeaturedEntry, StoreCategory, StoreListing } from "@/lib/types";

/**
 * The full storefront data pipeline:
 *   OnePass public catalog (SWR) + Firestore curation (realtime)
 *   → enriched apps → visibility-filtered for the current session.
 *
 * Firestore is optional at runtime: when it is unreachable the store still
 * renders from OnePass data with OnePass visibility tiers.
 */
export function useStoreData() {
  const { apps, source, fetchedAt, isLoading, error, reload } = useApps();
  const session = useSession();
  const [categories, setCategories] = React.useState<StoreCategory[]>([]);
  const [featured, setFeatured] = React.useState<FeaturedEntry[]>([]);
  const [overrides, setOverrides] = React.useState<AppOverride[]>([]);
  const [listings, setListings] = React.useState<StoreListing[]>([]);
  const [storeError, setStoreError] = React.useState<string | null>(null);

  React.useEffect(() => {
    const handleError = (err: Error) => setStoreError(err.message);
    const unsubscribes = [
      subscribeCategories(setCategories, handleError),
      subscribeFeatured(setFeatured, handleError),
      subscribeOverrides(setOverrides, handleError),
      subscribeListings(setListings, handleError),
    ];
    return () => unsubscribes.forEach((unsubscribe) => unsubscribe());
  }, []);

  const enriched = React.useMemo(
    () => enrichApps(apps, categories, featured, overrides, listings),
    [apps, categories, featured, overrides, listings],
  );

  const visible = React.useMemo(
    () =>
      visibleApps(enriched, {
        signedIn: session.status === "authenticated",
        isAdmin: session.user?.isAdmin === true,
      }),
    [enriched, session.status, session.user?.isAdmin],
  );

  const featuredVisible = React.useMemo(() => featuredApps(visible), [visible]);

  return {
    apps: enriched,
    visibleApps: visible,
    featuredApps: featuredVisible,
    categories,
    featured,
    overrides,
    listings,
    source,
    fetchedAt,
    isLoading: isLoading || session.status === "loading",
    error,
    storeError,
    reload,
  };
}

/** One enriched app by public client_id (deep links resolve through the same pipeline). */
export function findApp(apps: EnrichedApp[], id: string): EnrichedApp | undefined {
  return apps.find((app) => app.id === id);
}
