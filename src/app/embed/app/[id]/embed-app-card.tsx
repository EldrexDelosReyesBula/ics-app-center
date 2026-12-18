"use client";

import * as React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Icon } from "@/components/lyra/icon";
import { useStoreData } from "@/hooks/use-store-data";
import { BadgedAppLogo } from "@/components/store/app-logo";
import { CapabilityBadges, VisibilityBadge } from "@/components/store/badges";
import { publicDescription } from "@/lib/store";
import { clampText } from "@/lib/utils";
import type { EnrichedApp, PublicApp } from "@/lib/types";

/**
 * Bare, frame-friendly app card rendered at /embed/app/<clientId>.
 * Used by the copyable snippet in Developer Studio so developers can show
 * their App Center listing on their own site or portfolio.
 */
export function EmbedAppCard({
  appId,
  initialApp,
}: {
  appId: string;
  initialApp: PublicApp | null;
}) {
  const store = useStoreData();
  const app: EnrichedApp | null = React.useMemo(() => {
    const found = store.apps.find((entry) => entry.id === appId);
    if (found) return found;
    if (initialApp) {
      return {
        ...initialApp,
        visibility: "all",
        storeCategorySlug: null,
        storeCategoryName: null,
        storeVisibility: "all",
        tags: [],
        featured: false,
        featuredOrder: Number.MAX_SAFE_INTEGER,
        hiddenInStore: false,
        storeAboutMarkdown: null,
        storeScreenshots: [],
        storeIsClaimed: false,
      };
    }
    return null;
  }, [appId, initialApp, store.apps]);

  if (!app) {
    return (
      <div className="flex min-h-screen items-center justify-center p-3">
        {store.isLoading ? (
          <Skeleton className="h-52 w-full max-w-md rounded-xl" />
        ) : (
          <p className="rounded-xl border bg-card px-4 py-3 text-sm text-muted-foreground">
            This App Center listing is not available.
          </p>
        )}
      </div>
    );
  }

  if (app.hiddenInStore) {
    return (
      <div className="flex min-h-screen items-center justify-center p-3">
        <p className="rounded-xl border bg-card px-4 py-3 text-sm text-muted-foreground">
          This App Center listing is not available.
        </p>
      </div>
    );
  }

  const description = clampText(publicDescription(app), 200);
  const listingHref = `/apps/${encodeURIComponent(app.id)}`;

  return (
    <div className="flex min-h-screen items-center justify-center p-3">
      <Card className="flex w-full max-w-md flex-col overflow-hidden rounded-xl border-2 border-primary/25 bg-card shadow-sm">
        <div className="flex flex-col gap-3 p-5">
          <div className="flex items-start gap-3">
            <BadgedAppLogo app={app} className="size-14" textClassName="text-lg" />
            <div className="min-w-0 flex-1">
              <h2 className="line-clamp-2 font-display text-[17px] font-semibold leading-tight tracking-tight">
                {app.name}
              </h2>
              <p className="mt-0.5 truncate text-[13px] text-muted-foreground">
                {app.developer.name ?? "ICS developer"}
                {app.developer.is_verified ? " · Verified by ICS" : ""}
              </p>
            </div>
            {app.featured ? (
              <Badge variant="gold" className="shrink-0">
                <Icon name="star" size={14} weight="fill" />
                Featured
              </Badge>
            ) : null}
          </div>

          <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
            {description || "No description provided by the developer yet."}
          </p>

          <div className="flex flex-wrap items-center gap-1.5">
            <CapabilityBadges app={app} />
            <VisibilityBadge app={app} />
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 border-t bg-muted/40 px-5 py-3">
          <div className="min-w-0">
            <span className="block truncate text-[13px] font-medium">
              {app.storeCategoryName ?? "ICS App Center"}
            </span>
            {app.scopes.length > 0 ? (
              <span className="block truncate text-xs text-muted-foreground">
                {app.scopes.length} permission{app.scopes.length === 1 ? "" : "s"} on OnePass
              </span>
            ) : null}
          </div>
          <Button asChild size="sm">
            <Link href={listingHref} target="_blank" rel="noopener noreferrer">
              View app
              <Icon name="external" size={13} />
            </Link>
          </Button>
        </div>
      </Card>
    </div>
  );
}
