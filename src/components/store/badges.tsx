import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/lyra/icon";
import { onepassBaseUrl } from "@/lib/env";
import { acceptsOperators, hasCardShell, isAdminSystemApp, visibilityLabel } from "@/lib/store";
import type { EnrichedApp, PublicApp } from "@/lib/types";
import { cn } from "@/lib/utils";

/** "Verified by ICS" developer badge (driven by OnePass email-verified state). */
export function VerifiedBadge({ app, className }: { app: PublicApp; className?: string }) {
  if (!app.developer.is_verified) return null;
  return (
    <Badge variant="success" className={className}>
      <Icon name="verified" size={14} />
      Verified by ICS
    </Badge>
  );
}

/**
 * Official OnePass trust badge, rendered from the live badge endpoint
 * (GET /badges/{client_id}.svg). OnePass evaluates the app server-side:
 * Official ICS Tool / Verified by ICS / Pending / Suspended / Unverified.
 * Variants match the server: compact 170×24, inline 170×20, card 280×48.
 */
export function OnePassBadge({
  appId,
  variant = "inline",
  className,
}: {
  appId: string;
  variant?: "compact" | "inline" | "card";
  className?: string;
}) {
  const dims = variant === "card" ? { width: 280, height: 48 } : variant === "inline" ? { width: 170, height: 20 } : { width: 170, height: 24 };
  return (
    // eslint-disable-next-line @next/next/no-img-element -- live SVG badge endpoint
    <img
      src={`${onepassBaseUrl}/badges/${encodeURIComponent(appId)}.svg?variant=${variant}`}
      alt="OnePass trust badge"
      width={dims.width}
      height={dims.height}
      loading="lazy"
      className={cn("h-5 w-auto max-w-full", variant === "card" && "h-10", className)}
    />
  );
}

/** Compact verified seal for cards (icon + sr text). */
export function VerifiedSeal({ app }: { app: PublicApp }) {
  if (!app.developer.is_verified) return null;
  return (
    <span className="inline-flex items-center text-primary" role="img" aria-label="Developer verified by ICS">
      <Icon name="verified" size={18} />
    </span>
  );
}

export function VisibilityBadge({ app, className }: { app: EnrichedApp; className?: string }) {
  const visibility = app.storeVisibility;
  if (visibility === "all") {
    return (
      <Badge variant="outline" className={cn("border-border bg-background/60", className)}>
        <Icon name="check" size={14} />
        {visibilityLabel(visibility)}
      </Badge>
    );
  }
  return (
    <Badge variant={visibility === "admin_only" ? "warning" : "secondary"} className={className}>
      <Icon name={visibility === "admin_only" ? "shield" : "lock"} size={14} />
      {visibilityLabel(visibility)}
    </Badge>
  );
}

/** CardShell / Tool Operator capability badges (from live OnePass signals). */
export function CapabilityBadges({ app, className }: { app: EnrichedApp; className?: string }) {
  const badges = [];
  if (hasCardShell(app)) {
    badges.push(
      <Badge key="cardshell" variant="outline" className="border-border">
        <Icon name="cardshell" size={14} />
        CardShell widget
      </Badge>,
    );
  }
  if (acceptsOperators(app)) {
    badges.push(
      <Badge key="operator" variant="outline" className="border-border">
        <Icon name="wrench" size={14} />
        Tool operators
      </Badge>,
    );
  }
  if (isAdminSystemApp(app)) {
    badges.push(
      <Badge key="admin-system" variant="warning">
        <Icon name="shield" size={14} />
        Admin system
      </Badge>,
    );
  }
  if (badges.length === 0) return null;
  return <span className={cn("inline-flex flex-wrap gap-1.5", className)}>{badges}</span>;
}
