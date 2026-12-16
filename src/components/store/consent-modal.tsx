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
import { sha256Hex } from "@/lib/utils";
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
  const [showRedirectPrompt, setShowRedirectPrompt] = React.useState(false);
  const [embedAttempt, setEmbedAttempt] = React.useState(0);
  const embedReadyRef = React.useRef(false);
  const exchangingRef = React.useRef(false);

  React.useEffect(() => {
    if (!open) {
      setEmbedUrl(null);
      setPhase("loading");
      setErrorMessage(null);
      setShowFallback(false);
      setShowRedirectPrompt(false);
      embedReadyRef.current = false;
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

  // Embed load detection: OnePass posts ONEPASS_EMBED_READY once its consent
  // frame actually renders. Silence past the timeout means the frame was
  // refused/blocked (or the app hasn't registered this origin yet) — ask the
  // user to continue via the full-page redirect instead of staring at a
  // blank/refused frame. A late READY (slow cold start) dismisses the prompt.
  React.useEffect(() => {
    if (!open || !embedUrl) return;
    embedReadyRef.current = false;
    setShowRedirectPrompt(false);
    const timer = window.setTimeout(() => {
      if (!embedReadyRef.current) setShowRedirectPrompt(true);
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [open, embedUrl, embedAttempt]);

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

      if (data.type === "ONEPASS_EMBED_READY") {
        embedReadyRef.current = true;
        setShowRedirectPrompt(false);
        return;
      }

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
        .then(async (completed) => {
          // Attribute to the consenting account, which may differ from
          // the current App Center session (or exist while signed out here).
          rememberInstall(completed.appId, completed.appName, await sha256Hex(completed.user.sub));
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
    "flex max-h-[94dvh] flex-col gap-0 overflow-hidden p-0 max-sm:inset-x-0 max-sm:bottom-0 max-sm:top-auto max-sm:left-0 max-sm:right-0 max-sm:h-[94dvh] max-sm:w-full max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-b-none max-sm:rounded-t-3xl max-sm:animate-sheet-pop sm:max-w-xl sm:rounded-xl";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={sheetClasses} aria-describedby="consent-modal-desc">
        {/* OnePass's embedded card introduces the app itself (icon, name,
            "continue to…"), so this dialog has no visual header of its own.
            The title/description stay for screen readers and the dialog's
            accessible name. */}
        <DialogHeader className="sr-only">
          <DialogTitle>Connect {app.name}</DialogTitle>
          <DialogDescription id="consent-modal-desc">
            Review and approve access on OnePass — you stay in the App Center.
          </DialogDescription>
        </DialogHeader>

        {phase === "denied" ? (
          <div className="space-y-2 px-5 pb-5 pt-14" role="status">
            <p className="flex items-center gap-2 text-sm font-medium">
              <Icon name="warning" size={18} className="text-amber-600 dark:text-amber-400" />
              Consent denied
            </p>
            <p className="text-sm text-muted-foreground">
              {describeAuthError("access_denied")} You can try again, or close this window — nothing was connected.
            </p>
          </div>
        ) : phase === "error" ? (
          <div className="space-y-2 px-5 pb-5 pt-14" role="alert">
            <p className="flex items-center gap-2 text-sm font-medium">
              <Icon name="warning" size={18} className="text-destructive" />
              Connection didn’t finish
            </p>
            <p className="text-sm text-muted-foreground">{errorMessage ?? "Something went wrong. Use the full-page consent below."}</p>
          </div>
        ) : (
          <div className="relative flex min-h-0 flex-1 flex-col bg-muted/30 p-2 pt-12 sm:p-3 sm:pt-12">
            {embedUrl ? (
              <iframe
                key={`${embedUrl}#${embedAttempt}`}
                title={`OnePass consent for ${app.name}`}
                src={embedUrl}
                sandbox="allow-scripts allow-forms allow-same-origin allow-popups allow-top-navigation-by-user-activation"
                className="block h-[min(560px,58dvh)] w-full flex-1 rounded-xl border border-border/60 bg-background max-sm:h-full max-sm:min-h-[280px] sm:flex-none"
              />
            ) : (
              <div className="flex min-h-[280px] flex-1 flex-col items-center justify-center gap-3 rounded-xl bg-background text-sm text-muted-foreground" aria-live="polite">
                <Icon name="refresh" size={24} className="animate-spin text-primary" />
                Opening OnePass consent…
              </div>
            )}
            {showRedirectPrompt && phase === "ready" ? (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-background/92 p-6 text-center backdrop-blur-sm" role="alertdialog" aria-labelledby="embed-redirect-title" aria-describedby="embed-redirect-desc">
                <button
                  type="button"
                  aria-label="Dismiss and keep waiting"
                  onClick={() => setShowRedirectPrompt(false)}
                  className="absolute right-3 top-3 rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Icon name="close" size={18} />
                </button>
                <span className="flex size-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                  <Icon name="warning" size={26} />
                </span>
                <h3 id="embed-redirect-title" className="font-display text-lg font-semibold tracking-tight">
                  OnePass couldn’t load here
                </h3>
                <p id="embed-redirect-desc" className="max-w-sm text-sm leading-relaxed text-muted-foreground">
                  The sign-in window was blocked or took too long to respond. Continue on OnePass full-page instead —
                  same consent, and you’ll return here after approving.
                </p>
                <div className="flex flex-wrap justify-center gap-2 pt-1">
                  <Button type="button" onClick={() => void openFullPage()}>
                    <Icon name="external" size={15} />
                    Continue on OnePass
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setEmbedAttempt((attempt) => attempt + 1);
                    }}
                  >
                    <Icon name="refresh" size={15} />
                    Try loading again
                  </Button>
                </div>
              </div>
            ) : null}
            {phase === "exchanging" ? (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-background/85 text-sm font-medium backdrop-blur-sm" role="status">
                <Icon name="refresh" size={24} className="animate-spin text-primary" />
                Finishing your connection…
              </div>
            ) : null}
          </div>
        )}

        <div className="flex shrink-0 flex-col gap-2 border-t bg-background px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:flex-row sm:flex-wrap sm:items-center sm:gap-2 sm:px-4">
          <p className="text-[11px] leading-snug text-muted-foreground sm:min-w-0 sm:flex-1 sm:text-xs">
            {app.scopes.length} permission{app.scopes.length === 1 ? "" : "s"} · approved on OnePass
          </p>
          <div className="flex items-center justify-end gap-2">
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
        </div>
      </DialogContent>
    </Dialog>
  );
}
