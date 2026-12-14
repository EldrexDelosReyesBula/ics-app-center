"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Icon } from "@/components/lyra/icon";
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
export interface TrustBadgeMeta {
  label: string;
  title: string;
  file: string;
  subtitle: string;
  tier: string;
  description: string;
  guarantees: string[];
}

/** Badge explanations shown when a seal is clicked (mirrors OnePass core trust copy). */
export const TRUST_BADGES: Record<TrustBadgeType, TrustBadgeMeta> = {
  official: {
    label: "Official ICS tool",
    title: "Official Council Tool",
    file: "/badges/official.png",
    subtitle: "Designated admin system · reviewed under ICS OnePass governance",
    tier: "Tier 1 — Official institutional tool",
    description:
      "This application is officially designated by the ICS Executive Board and institutional administrators. It adheres to strict campus governance, verified zero-PII or authorized RBAC standards, and institutional audit logging.",
    guarantees: [
      "Verified institutional development and direct organization oversight",
      "Strict OnePass privacy compliance (RA 10173)",
      "Zero advertising, trackers, or data resale",
      "Single sign-on with encrypted audit logging",
    ],
  },
  verified: {
    label: "Verified app by ICS",
    title: "Verified App by ICS",
    file: "/badges/verified.png",
    subtitle: "Reviewed and certified for campus integration",
    tier: "Tier 2 — Certified campus application",
    description:
      "This application completed the ICS developer review process: the developer's institutional identity was verified, requested scopes were audited for data minimization, and it complies with OnePass data privacy requirements.",
    guarantees: [
      "Developer identity verified via institutional email (@npc.edu.ph)",
      "Audited for data minimization — only the consented scopes you approve",
      "Never receives your OnePass password or security credentials",
      "Revocable anytime from Connected Apps",
    ],
  },
  pending: {
    label: "Pending review",
    title: "Pending Review / Sandbox",
    file: "/badges/pending.png",
    subtitle: "Developer preview — not yet formally certified",
    tier: "Sandbox / preview",
    description:
      "This application is running in developer test mode or awaiting formal administrator certification. It has not yet completed the full ICS verification review.",
    guarantees: [
      "Restricted testing environment",
      "Student consent and standard OnePass identity protection still apply",
      "You can revoke access immediately if you do not recognize this developer",
    ],
  },
  suspended: {
    label: "Suspended",
    title: "Suspended Application",
    file: "/badges/suspended.png",
    subtitle: "Access temporarily suspended for security review",
    tier: "Restricted — suspended",
    description:
      "This application has been suspended due to security alerts, rate-limit violations, or governance review. New authorizations cannot be granted until an administrator releases it.",
    guarantees: [
      "Authorization and token issuance are currently halted",
      "Active tokens are revoked or subject to administrative inspection",
    ],
  },
  revoked: {
    label: "Unverified / revoked",
    title: "Unverified / Revoked Application",
    file: "/badges/revoked.png",
    subtitle: "Certification revoked or withdrawn by the developer",
    tier: "Revoked",
    description:
      "This application is no longer active or certified. Its certification was withdrawn by its developer or revoked by ICS administrators.",
    guarantees: ["No institutional certification or campus directory endorsement"],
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

/** Bottom-sheet on mobile, centered modal on desktop (shared dialog shell). */
const BADGE_SHEET_CLASSES =
  "max-h-[94dvh] overflow-y-auto p-0 max-sm:inset-x-0 max-sm:bottom-0 max-sm:top-auto max-sm:left-0 max-sm:right-0 max-sm:w-full max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-b-none max-sm:rounded-t-3xl max-sm:animate-sheet-pop sm:max-w-md sm:rounded-xl";

/**
 * “What does this badge mean?” dialog: seal, title, tier, description, and
 * guarantees for the app's live trust tier (evaluated by OnePass). Opened by
 * clicking a corner seal or the detail-page badge chip.
 */
export function TrustBadgeDialog({
  app,
  open,
  onOpenChange,
}: {
  app: PublicApp;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const meta = TRUST_BADGES[trustBadgeTypeFor(app)];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={BADGE_SHEET_CLASSES} aria-describedby="trust-badge-desc">
        <div className="flex flex-col items-center px-6 pb-2 pt-8 text-center max-sm:pt-10">
          {/* eslint-disable-next-line @next/next/no-img-element -- optimized local seal PNG */}
          <img src={meta.file} alt="" width={256} height={256} className="size-24 object-contain drop-shadow-[0_6px_16px_rgb(0_0_0/0.25)]" />
          <DialogTitle className="mt-4 font-display text-xl font-bold tracking-tight">{meta.title}</DialogTitle>
          <DialogDescription id="trust-badge-desc" className="mt-1 max-w-sm text-sm">
            {meta.subtitle}
          </DialogDescription>
          <Badge variant="secondary" className="mt-3">
            {meta.tier}
          </Badge>
        </div>
        <div className="space-y-4 px-6 pb-2">
          <p className="text-sm leading-relaxed text-muted-foreground">{meta.description}</p>
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Trust &amp; security guarantees</h3>
            <ul className="mt-2 space-y-1.5">
              {meta.guarantees.map((guarantee) => (
                <li key={guarantee} className="flex items-start gap-2 text-sm leading-relaxed">
                  <Icon name="check" size={16} className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden />
                  <span>{guarantee}</span>
                </li>
              ))}
            </ul>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Badge for <span className="font-medium text-foreground">{app.name}</span>, evaluated by OnePass from its
            live status — it updates automatically if the standing changes.
          </p>
        </div>
        <DialogFooter className="px-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2">
          <Button type="button" onClick={() => onOpenChange(false)} className="w-full sm:w-auto">
            Got it
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Corner seal button (bottom-right of an app icon). Clicking explains the
 * badge. Sizing is driven by the parent icon wrapper (width % of the icon).
 */
export function TrustSealButton({ app, className }: { app: PublicApp; className?: string }) {
  const [open, setOpen] = React.useState(false);
  const meta = TRUST_BADGES[trustBadgeTypeFor(app)];
  return (
    <>
      <button
        type="button"
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setOpen(true);
        }}
        aria-label={`What this badge means: ${meta.label}`}
        title={`${meta.title} — tap to learn more`}
        className={cn(
          "absolute -bottom-1.5 -right-1.5 z-10 aspect-square w-[45%] min-w-4 max-w-10 cursor-pointer rounded-full transition-transform duration-300 ease-spring hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:scale-95",
          className,
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- optimized local seal PNG */}
        <img src={meta.file} alt="" width={256} height={256} loading="lazy" aria-hidden="true" className="size-full object-contain drop-shadow-[0_1px_2px_rgb(0_0_0/0.35)]" />
      </button>
      <TrustBadgeDialog app={app} open={open} onOpenChange={setOpen} />
    </>
  );
}

/**
 * Detail-page badge chip (seal + label). Clicking opens the same explainer.
 */
export function TrustBadgeChipButton({ app, className }: { app: PublicApp; className?: string }) {
  const [open, setOpen] = React.useState(false);
  const meta = TRUST_BADGES[trustBadgeTypeFor(app)];
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`What this badge means: ${meta.title}`}
        title="Tap to learn what this badge means"
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-2.5 py-1 text-[13px] font-medium text-secondary-foreground shadow-sm transition-transform duration-300 ease-spring hover:scale-[1.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-95",
          className,
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- optimized local seal PNG */}
        <img src={meta.file} alt="" width={256} height={256} className="size-4 object-contain" loading="lazy" aria-hidden="true" />
        {meta.label}
      </button>
      <TrustBadgeDialog app={app} open={open} onOpenChange={setOpen} />
    </>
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
