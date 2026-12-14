"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Icon } from "@/components/lyra/icon";
import { useToast } from "@/components/providers/toast-provider";
import { useInstalled } from "@/hooks/use-installed";
import {
  buildEmbedAuthorizeUrl,
  clearEmbedPending,
  describeAuthError,
  exchangeEmbedCode,
  startAppConnect,
} from "@/lib/onepass-client";
import { onepassBaseUrl } from "@/lib/env";
import { BadgedAppLogo } from "./app-logo";
import type { EnrichedApp } from "@/lib/types";

/**
 * Embedded consent experience: OnePass renders its stripped consent card
 * inside this modal (desktop) / bottom-sheet (mobile) via embed=true.
 * OnePass posts ONEPASS_CONSENT_SUCCESS (with code) or _DENIED to this
 * origin; the code is exchanged + revoked immediately (exchangeEmbedCode).
 *
 * Embed needs the app to have registered this origin (it has, via its
 * redirect URIs) and — for sign-in inside the frame — a same-site session
 * cookie. When embedding cannot proceed (blocked frame, signed-out
 * cross-site), the footer always offers the full-page consent flow, so
 * Connect never dead-ends.
 */
export function ConsentModal({
  app,
  open,
  onOpenChange,
}: {
  app: EnrichedApp;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { toast } = useToast();
  const { rememberInstall } = useInstalled();
  const [embedUrl, setEmbedUrl] = React.useState<string | null>(null);
  const [phase, setPhase] = React.useState<"loading" | "ready" | "exchanging" | "denied" | "error">("loading");
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [showFallback, setShowFallback] = React.useState(false);
  const exchangingRef = React.useRef(false);

  React.useEffect(() => {
    if (!open) {
      setEmbedUrl(null);
      setPhase("loading");
      setErrorMessage(null);
      setShowFallback(false);
      exchangingRef.current = false;
      return;
    }

    let cancelled = false;
    void buildEmbedAuthorizeUrl(app)
      .then((url) => {
        if (!cancelled) {
          setEmbedUrl(url);
          setPhase("ready");
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPhase("error");
          setErrorMessage("Could not prepare the OnePass consent window.");
          setShowFallback(true);
        }
      });

    const fallbackTimer = window.setTimeout(() => setShowFallback(true), 4000);
    return () => {
      cancelled = true;
      window.clearTimeout(fallbackTimer);
    };
  }, [open, app]);

  React.useEffect(() => {
    if (!open) return;
    const onepassOrigin = (() => {
      try {
        return new URL(onepassBaseUrl).origin;
      } catch {
        return "";
      }
    })();

    const handler = (event: MessageEvent) => {
      if (event.origin !== onepassOrigin && event.origin !== window.location.origin) return;
      const data = event.data as { type?: string; code?: string; error?: string } | null;
      if (!data || typeof data.type !== "string") return;

      if (data.type === "ONEPASS_CONSENT_DENIED") {
        setPhase("denied");
        toast("Consent was denied on OnePass. Nothing was connected.", "info");
        return;
      }

      if (data.type !== "ONEPASS_CONSENT_SUCCESS" || typeof data.code !== "string" || !data.code) return;
      if (exchangingRef.current) return;
      exchangingRef.current = true;
      setPhase("exchanging");
      void exchangeEmbedCode(data.code)
        .then((completed) => {
          rememberInstall(completed.appId, completed.appName);
          toast(`${completed.appName} is connected.`);
          onOpenChange(false);
        })
        .catch((error: unknown) => {
          exchangingRef.current = false;
          setPhase("error");
          setErrorMessage(error instanceof Error ? error.message : "Could not finish the connection.");
          setShowFallback(true);
        });
    };

    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  }, [open, onOpenChange, rememberInstall, toast]);

  async function openFullPage() {
    try {
      clearEmbedPending();
      await startAppConnect(app);
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not start the OnePass connection.", "error");
    }
  }

  const sheetClasses =
    "flex max-h-[94dvh] flex-col overflow-hidden p-0 max-sm:inset-x-0 max-sm:bottom-0 max-sm:top-auto max-sm:left-0 max-sm:right-0 max-sm:h-[94dvh] max-sm:w-full max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-b-none max-sm:rounded-t-3xl max-sm:animate-sheet-pop sm:max-w-xl sm:rounded-xl";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={sheetClasses} aria-describedby="consent-modal-desc">
        <div className="flex shrink-0 items-center gap-3 border-b p-5 pb-4 max-sm:pt-6">
          <BadgedAppLogo app={app} className="size-11" />
          <div className="min-w-0">
            <DialogTitle className="truncate text-base">Connect {app.name}</DialogTitle>
            <DialogDescription id="consent-modal-desc" className="text-[13px] leading-snug">
              Review and approve access on OnePass — you stay in the App Center.
            </DialogDescription>
          </div>
        </div>

        {phase === "denied" ? (
          <div className="space-y-2 p-5" role="status">
            <p className="flex items-center gap-2 text-sm font-medium">
              <Icon name="warning" size={18} className="text-amber-600 dark:text-amber-400" />
              Consent denied
            </p>
            <p className="text-sm text-muted-foreground">
              {describeAuthError("access_denied")} You can try again, or close this window — nothing was connected.
            </p>
          </div>
        ) : phase === "error" ? (
          <div className="space-y-2 p-5" role="alert">
            <p className="flex items-center gap-2 text-sm font-medium">
              <Icon name="warning" size={18} className="text-destructive" />
              Connection didn’t finish
            </p>
            <p className="text-sm text-muted-foreground">{errorMessage ?? "Something went wrong. Use the full-page consent below."}</p>
          </div>
        ) : (
          <div className="relative flex min-h-0 flex-1 flex-col bg-muted/30">
            {embedUrl ? (
              <iframe
                key={embedUrl}
                title={`OnePass consent for ${app.name}`}
                src={embedUrl}
                sandbox="allow-scripts allow-forms allow-same-origin allow-popups"
                className="block h-[min(560px,58dvh)] w-full flex-1 border-0 bg-background max-sm:h-full max-sm:min-h-[280px] sm:flex-none"
              />
            ) : (
              <div className="flex min-h-[280px] flex-1 flex-col items-center justify-center gap-3 text-sm text-muted-foreground" aria-live="polite">
                <Icon name="refresh" size={24} className="animate-spin text-primary" />
                Opening OnePass consent…
              </div>
            )}
            {phase === "exchanging" ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-background/85 text-sm font-medium backdrop-blur-sm" role="status">
                <Icon name="refresh" size={24} className="animate-spin text-primary" />
                Finishing your connection…
              </div>
            ) : null}
          </div>
        )}

        <div className="flex shrink-0 flex-wrap items-center gap-2 border-t p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <p className="min-w-0 flex-1 text-xs text-muted-foreground">
            {app.scopes.length} permission{app.scopes.length === 1 ? "" : "s"} · decided on OnePass · token revoked after connecting
          </p>
          <Button
            type="button"
            variant={showFallback || phase === "denied" || phase === "error" ? "outline" : "ghost"}
            size="sm"
            onClick={() => void openFullPage()}
            title="Open the OnePass consent screen full-page (use this if the frame above stays blank)"
          >
            <Icon name="external" size={15} />
            Full-page consent
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
