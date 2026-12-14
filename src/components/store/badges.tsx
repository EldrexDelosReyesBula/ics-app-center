import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/lyra/icon";
import { onepassBaseUrl } from "@/lib/env";
import { acceptsOperators, hasCardShell, isAdminSystemApp, visibilityLabel } from "@/lib/store";
import type { EnrichedApp, PublicApp, TrustBadgeType } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * OnePass trust seals — the official Neocities badge artwork, rendered from
 * optimized self-hosted copies in public/badges/ (`node scripts/process-badges.mjs`
 * regenerates them; the ~2 MB source SVGs would be far too heavy per page).
 * Tier precedence mirrors OnePass core (OAuthClient::getTrustBadgeInfo):
 * suspended > revoked/withdrawn > official (admin system) > verified > pending.
 */
export const TRUST_BADGES: Record<TrustBadgeType, { label: string; title: string; file: string }> = {
  official: {
    label: "Official ICS tool",
    title: "Official Council Tool — maintained under ICS governance",
    file: "/badges/official.png",
  },
  verified: {
    label: "Verified app by ICS",
    title: "Verified App by ICS — reviewed and certified for campus integration",
    file: "/badges/verified.png",
  },
  pending: {
    label: "Pending review",
    title: "Pending Review — developer preview, not yet formally certified",
    file: "/badges/pending.png",
  },
  suspended: {
    label: "Suspended",
    title: "Suspended Application — access halted for security review",
    file: "/badges/suspended.png",
  },
  revoked: {
    label: "Unverified / revoked",
    title: "Unverified / Revoked — certification withdrawn or revoked",
    file: "/badges/revoked.png",
  },
};

/** Trust tier for an app: server-enriched value first, public-field fallback. */
export function trustBadgeTypeFor(app: PublicApp): TrustBadgeType {
  if (app.trust_badge_type) return app.trust_badge_type;
  const status = (app.status ?? "").toLowerCase();
  if (status === "suspended") return "suspended";
  if (status === "revoked" || status === "withdrawn") return "revoked";
  if (app.is_admin_system === true) return "official";
  if (status === "active" || status === "") return "verified";
  return "pending";
}

/** Seal-only trust badge (cards). Decorative image, labeled for AT. */
export function TrustBadgeSeal({
  app,
  className,
}: {
  app: PublicApp;
  className?: string;
}) {
  const meta = TRUST_BADGES[trustBadgeTypeFor(app)];
  return (
    // eslint-disable-next-line @next/next/no-img-element -- optimized local seal PNG
    <img
      src={meta.file}
      alt=""
      width={256}
      height={256}
      loading="lazy"
      title={meta.title}
      className={cn("size-5 shrink-0 object-contain", className)}
    />
  );
}

/** Seal + label trust badge (featured hero, app detail). */
export function TrustBadge({
  app,
  size = "md",
  className,
}: {
  app: PublicApp;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const meta = TRUST_BADGES[trustBadgeTypeFor(app)];
  const sealClass = size === "lg" ? "size-10" : size === "sm" ? "size-5" : "size-7";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 py-1 pl-1.5 pr-3 text-[13px] font-semibold shadow-sm backdrop-blur-md",
        className,
      )}
      role="img"
      aria-label={meta.title}
      title={meta.title}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- optimized local seal PNG */}
      <img src={meta.file} alt="" width={256} height={256} className={cn(sealClass, "object-contain")} loading="lazy" />
      <span aria-hidden="true">{meta.label}</span>
    </span>
  );
}

/**
 * Aggregated connect count (hashed install records only — never personal
 * data). Renders nothing while the count is zero so brand-new listings
 * stay clean; detail pages show an explicit empty state.
 */
export function ConnectCount({
  count,
  className,
}: {
  count?: number;
  className?: string;
}) {
  if (!count || count < 1) return null;
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground", className)}>
      <Icon name="users" size={15} aria-hidden />
      {count === 1 ? "1 connected" : `${count.toLocaleString()} connected`}
    </span>
  );
}

/**
 * Live OnePass trust pill from the badge endpoint
 * (GET /badges/{client_id}.svg?variant=inline|card) — the classic
 * “OnePass | Verified by ICS” pill developers embed on their own sites.
 * Shown alongside the Neocities seal: seal = tier at a glance, pill =
 * the canonical embeddable proof. Dimensions: inline 170×20, card 280×48.
 */
export function OnePassBadge({
  appId,
  variant = "inline",
  className,
}: {
  appId: string;
  variant?: "inline" | "card";
  className?: string;
}) {
  const dims = variant === "card" ? { width: 280, height: 48 } : { width: 170, height: 20 };
  return (
    // eslint-disable-next-line @next/next/no-img-element -- live SVG badge endpoint
    <img
      src={`${onepassBaseUrl}/badges/${encodeURIComponent(appId)}.svg?variant=${variant}`}
      alt="OnePass trust badge"
      width={dims.width}
      height={dims.height}
      loading="lazy"
      className={cn("h-6 w-auto max-w-full", variant === "card" && "h-10", className)}
    />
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
