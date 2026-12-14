"use client";

import * as React from "react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Icon } from "@/components/lyra/icon";
import { useSession } from "@/components/providers/auth-provider";
import { ConsentModal } from "./consent-modal";
import { isSafeHttpUrl } from "@/lib/utils";
import { onepassClientId, siteUrl } from "@/lib/env";
import type { EnrichedApp } from "@/lib/types";

interface InstallButtonProps extends Omit<ButtonProps, "onClick"> {
  app: EnrichedApp;
  installed: boolean;
  /** Compact layout for cards. */
  compact?: boolean;
}

/**
 * True when a listing IS this App Center (its own OAuth client, or its
 * homepage is this site's origin). The store itself is never installed:
 * signed-in users are already connected by definition, and signed-out
 * users should sign in — a self-Connect consent round-trip is a loop.
 */
function isSelfApp(app: EnrichedApp): boolean {
  if (onepassClientId && app.id === onepassClientId) return true;
  try {
    return Boolean(app.homepage_url && isSafeHttpUrl(app.homepage_url) && new URL(app.homepage_url).origin === new URL(siteUrl).origin);
  } catch {
    return false;
  }
}

/**
 * "Install / Connect with OnePass" — opens the embedded consent modal
 * (OnePass consent inside a dialog/bottom-sheet; full-page fallback inside
 * the modal). When already connected locally it becomes a status + Open
 * actions instead of re-running consent.
 */
export function InstallButton({ app, installed, compact = false, ...props }: InstallButtonProps) {
  const session = useSession();
  const [consentOpen, setConsentOpen] = React.useState(false);

  const adminOnly = app.storeVisibility === "admin_only" && !(session.user?.isAdmin ?? false);

  // The App Center itself: never installable. An active session already
  // IS the connection; without one, the honest action is sign-in.
  if (isSelfApp(app)) {
    if (session.status === "authenticated") {
      return (
        <span className="inline-flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size={compact ? "sm" : "default"}
            disabled
            aria-label="Current app: you are already signed in to the App Center"
            {...props}
          >
            <Icon name="check" size={16} weight="bold" />
            {compact ? "Signed in" : "You're signed in"}
          </Button>
          {compact ? null : <span className="text-xs text-muted-foreground">This is the App Center itself — no connection needed.</span>}
        </span>
      );
    }
    return (
      <Button
        type="button"
        variant={compact ? "outline" : "default"}
        size={compact ? "sm" : "default"}
        disabled={!session.signInConfigured}
        onClick={() => void session.signIn().catch(() => undefined)}
        aria-label="Sign in with OnePass"
        {...props}
      >
        <Icon name="signIn" size={16} />
        {compact ? "Sign in" : "Sign in with OnePass"}
      </Button>
    );
  }

  if (installed) {
    const showOpen = isSafeHttpUrl(app.homepage_url);
    return (
      <span className="inline-flex flex-nowrap items-center gap-1.5 sm:gap-2">
        {/* Compact rows (cards/charts on phones) keep only the Open action;
            the Connected pill would squeeze the app name out. */}
        <span className={compact && showOpen ? "hidden sm:inline-flex" : "inline-flex"}>
          <Button type="button" variant="secondary" size={compact ? "sm" : "default"} disabled {...props}>
            <Icon name="check" size={16} weight="bold" />
            Connected
          </Button>
        </span>
        {showOpen ? (
          <Button
            type="button"
            variant="outline"
            size={compact ? "sm" : "default"}
            onClick={() => window.open(app.homepage_url as string, "_blank", "noopener,noreferrer")}
            aria-label={`Open ${app.name} in a new tab`}
          >
            <Icon name="external" size={16} />
            Open app
          </Button>
        ) : null}
      </span>
    );
  }

  if (adminOnly) {
    return (
      <span className="inline-flex flex-col gap-1">
        <Button type="button" variant="secondary" size={compact ? "sm" : "default"} disabled {...props}>
          <Icon name="shield" size={16} />
          Admins only
        </Button>
        <span className="text-xs text-muted-foreground">Sign in with an ICS admin OnePass account to connect.</span>
      </span>
    );
  }

  return (
    <>
      <Button
        type="button"
        variant={compact ? "outline" : "default"}
        size={compact ? "sm" : "default"}
        onClick={() => setConsentOpen(true)}
        aria-label={`Connect ${app.name} with OnePass`}
        {...props}
      >
        <Icon name="plugs" size={16} />
        {compact ? "Connect" : "Connect with OnePass"}
        <span className="sr-only"> — you will review the requested scopes on the OnePass consent screen</span>
      </Button>
      <ConsentModal app={app} open={consentOpen} onOpenChange={setConsentOpen} />
    </>
  );
}
