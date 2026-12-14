import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/lyra/icon";
import { AppLogo } from "./app-logo";
import { InstallButton } from "./install-button";
import { CapabilityBadges, VerifiedSeal } from "./badges";
import { clampText } from "@/lib/utils";
import type { EnrichedApp } from "@/lib/types";

/**
 * Storefront app card (Google Play density, Lyra geometry).
 * The whole surface links to the detail page; the connect action stays a
 * separate, keyboard-reachable button beside it.
 */
export function AppCard({
  app,
  installed,
  showCategory = true,
}: {
  app: EnrichedApp;
  installed: boolean;
  showCategory?: boolean;
}) {
  const href = `/apps/${encodeURIComponent(app.id)}`;
  return (
    <Card className="group relative flex h-full flex-col overflow-hidden transition-all duration-300 [transition-timing-function:cubic-bezier(0.34,1.56,0.64,1)] hover:-translate-y-1 hover:border-primary/40 hover:shadow-md">
      <div className="flex flex-1 flex-col gap-3 p-5 pb-4">
        <div className="flex items-start gap-3">
          <AppLogo name={app.name} logoUrl={app.logo_url} appId={app.id} className="size-14" textClassName="text-lg" />
          <div className="min-w-0 flex-1">
            <h3 className="flex items-center gap-1.5 font-display text-[17px] font-semibold leading-tight tracking-tight">
              <Link
                href={href}
                className="line-clamp-2 decoration-primary decoration-2 underline-offset-4 after:absolute after:inset-0 group-hover:underline focus-visible:no-underline"
                aria-label={`${app.name} details`}
              >
                {app.name}
              </Link>
              <VerifiedSeal app={app} />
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

        <p className="line-clamp-3 min-h-[3.75rem] text-sm leading-relaxed text-muted-foreground">
          {clampText(app.description, 170) || "No description provided by the developer yet."}
        </p>

        <CapabilityBadges app={app} />
      </div>

      <div className="relative z-10 flex items-center justify-between gap-3 border-t bg-muted/40 px-5 py-3">
        <div className="min-w-0">
          {showCategory && app.storeCategoryName ? (
            <span className="block truncate text-[13px] font-medium">{app.storeCategoryName}</span>
          ) : (
            <span className="block text-[13px] font-medium capitalize">{app.storeVisibility.replace("_", " ")}</span>
          )}
          <span className="block truncate text-xs text-muted-foreground">
            {installed ? "Connected on this device" : "via OnePass sign-in"}
          </span>
        </div>
        <InstallButton app={app} installed={installed} compact />
      </div>
    </Card>
  );
}
