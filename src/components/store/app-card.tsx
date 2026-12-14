import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/lyra/icon";
import { AppLogo } from "./app-logo";
import { InstallButton } from "./install-button";
import { CapabilityBadges, ConnectCount, TrustBadgeSeal } from "./badges";
import { RatingSummary } from "./reviews";
import { visibilityLabel } from "@/lib/store";
import { clampText } from "@/lib/utils";
import type { EnrichedApp, ReviewStats } from "@/lib/types";

/**
 * Storefront app card (Google Play density, Lyra geometry).
 * The whole surface links to the detail page; the connect action stays a
 * separate, keyboard-reachable button beside it. Rim light + reflection
 * sweep on hover (see .rim-card / .sheen in globals.css).
 */
export function AppCard({
  app,
  installed,
  showCategory = true,
  connectCount,
  reviewStats,
}: {
  app: EnrichedApp;
  installed: boolean;
  showCategory?: boolean;
  connectCount?: number;
  reviewStats?: ReviewStats;
}) {
  const href = `/apps/${encodeURIComponent(app.id)}`;
  return (
    <Card className="rim-card sheen group relative flex h-full flex-col overflow-hidden transition-all duration-300 ease-spring hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg">
      <div className="flex flex-1 flex-col gap-3 p-5 pb-4">
        <div className="flex items-start gap-3">
          <AppLogo name={app.name} logoUrl={app.logo_url} appId={app.id} className="size-14 transition-transform duration-300 ease-spring group-hover:scale-105" textClassName="text-lg" />
          <div className="min-w-0 flex-1">
            <h3 className="flex items-center gap-1.5 font-display text-[17px] font-semibold leading-tight tracking-tight">
              <Link
                href={href}
                className="line-clamp-2 decoration-primary decoration-2 underline-offset-4 after:absolute after:inset-0 group-hover:underline focus-visible:no-underline"
                aria-label={`${app.name} details`}
              >
                {app.name}
              </Link>
              <TrustBadgeSeal app={app} />
            </h3>
            <p className="mt-0.5 truncate text-[13px] text-muted-foreground">
              {app.developer.name ?? "ICS developer"}
              {app.scopes.length > 0 ? ` · ${app.scopes.length} permission${app.scopes.length === 1 ? "" : "s"}` : ""}
            </p>
          </div>
          {app.featured ? (
            <Badge variant="gold" className="relative z-10 shrink-0">
              <Icon name="star" size={14} weight="fill" />
              Featured
            </Badge>
          ) : null}
        </div>

        <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">
          {clampText(app.description, 170) || "No description provided by the developer yet."}
        </p>

        <CapabilityBadges app={app} />
      </div>

      <div className="relative z-10 flex items-center justify-between gap-3 border-t bg-muted/40 px-5 py-3">
        <div className="min-w-0">
          <span className="block truncate text-[13px] font-medium">
            {showCategory && app.storeCategoryName ? app.storeCategoryName : visibilityLabel(app.storeVisibility)}
          </span>
          {installed ? (
            <span className="block truncate text-xs font-medium text-emerald-600 dark:text-emerald-400">Connected</span>
          ) : connectCount && connectCount > 0 ? (
            <ConnectCount count={connectCount} className="text-xs" />
          ) : null}
          <RatingSummary stats={reviewStats} className="mt-0.5" />
        </div>
        <InstallButton app={app} installed={installed} compact />
      </div>
    </Card>
  );
}
