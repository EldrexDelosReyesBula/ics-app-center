"use client";

import * as React from "react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Icon } from "@/components/lyra/icon";
import { useSession } from "@/components/providers/auth-provider";
import { ConsentModal } from "./consent-modal";
import { isSafeHttpUrl } from "@/lib/utils";
import type { EnrichedApp } from "@/lib/types";

interface InstallButtonProps extends Omit<ButtonProps, "onClick"> {
  app: EnrichedApp;
  installed: boolean;
  /** Compact layout for cards. */
  compact?: boolean;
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

  if (installed) {
    return (
      <span className="inline-flex flex-wrap items-center gap-2">
        <Button type="button" variant="secondary" size={compact ? "sm" : "default"} disabled {...props}>
          <Icon name="check" size={16} weight="bold" />
          Connected
        </Button>
        {isSafeHttpUrl(app.homepage_url) ? (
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
