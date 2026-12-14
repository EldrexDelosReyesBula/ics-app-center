"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Icon } from "@/components/lyra/icon";
import { useSession } from "@/components/providers/auth-provider";
import {
  OnePassAuthorizationError,
  clearAuthProbe,
  describeAuthError,
  getAppCenterClient,
  markWasAuthenticated,
  readAuthProbe,
  readReturnTo,
  recordAuthProbe,
  type AuthProbeOutcome,
} from "@/lib/onepass-client";

/**
 * App Center sign-in callback (/callback).
 * Exchanges the authorization code via the members SDK (PKCE + state are
 * verified by the SDK), then returns to the page the user came from.
 * Errors render a plain recovery card — never a raw SDK exception.
 *
 * One exception: landings from the silent top-level probe (fresh-load
 * session restore) are not user mistakes, so their outcomes return to
 * the page silently and are recorded for AuthProvider instead of
 * showing an error card.
 */
export default function CallbackPage() {
  const router = useRouter();
  const session = useSession();
  const [errorCode, setErrorCode] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const started = React.useRef(false);

  React.useEffect(() => {
    if (started.current) return;
    started.current = true;

    const probe = readAuthProbe();
    const probeOriginated = probe?.outcome === "attempted";
    const landSilently = (outcome: AuthProbeOutcome) => {
      recordAuthProbe(outcome);
      router.replace(readReturnTo());
    };

    const urlError = new URLSearchParams(window.location.search).get("error");
    if (urlError) {
      if (probeOriginated) {
        landSilently(urlError === "login_required" ? "login_required" : urlError === "consent_required" ? "consent_required" : "error");
        return;
      }
      setErrorCode(urlError);
      return;
    }

    const client = getAppCenterClient();
    if (!client) {
      setErrorCode("not_configured");
      setErrorMessage("OnePass sign-in is not configured for this deployment (missing NEXT_PUBLIC_ONEPASS_CLIENT_ID).");
      return;
    }

    client
      .handleCallback()
      .then(() => {
        markWasAuthenticated();
        clearAuthProbe();
        router.replace(readReturnTo());
      })
      .catch((error: unknown) => {
        if (probeOriginated) {
          // Silent restore failed mid-exchange (e.g. OnePass waking up):
          // land back signed-out with a cooldown instead of an error card.
          landSilently("error");
          return;
        }
        if (error instanceof OnePassAuthorizationError) {
          setErrorCode(error.code);
          setErrorMessage(error.message);
        } else {
          setErrorCode("exchange_failed");
          const raw = error instanceof Error ? error.message : "";
          // A TypeError ("Failed to fetch") means the request never reached
          // OnePass (cold start, network, or blockers) — say so plainly and
          // note the one-time code is spent, so a fresh sign-in is needed.
          setErrorMessage(
            /failed to fetch|networkerror|load failed/i.test(raw)
              ? "Could not reach OnePass to finish sign-in (it may have been waking up, or the connection dropped). Authorization codes are single-use, so please try signing in again."
              : raw || "Token exchange failed.",
          );
        }
      });
  }, [router]);

  if (!errorCode) {
    return (
      <div className="container flex max-w-md flex-col items-center gap-4 py-24 text-center">
        <span className="flex size-14 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Icon name="refresh" size={26} className="animate-spin" />
        </span>
        <h1 className="font-display text-xl font-semibold">Signing you in with OnePass…</h1>
        <p className="text-sm text-muted-foreground">Exchanging your authorization code securely. This takes a second.</p>
      </div>
    );
  }

  return (
    <div className="container flex max-w-lg flex-col items-center gap-4 py-20">
      <Card className="w-full">
        <CardContent className="space-y-4 p-6 text-center">
          <span className="mx-auto flex size-12 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
            <Icon name="warning" size={24} />
          </span>
          <h1 className="font-display text-xl font-semibold">Sign-in did not finish</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">{errorMessage ?? describeAuthError(errorCode)}</p>
          {errorCode !== "not_configured" ? (
            <p className="font-mono text-xs text-muted-foreground">OnePass error: {errorCode}</p>
          ) : null}
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            {errorCode !== "not_configured" ? (
              <Button type="button" onClick={() => void session.signIn("/").catch(() => undefined)}>
                <Icon name="signIn" size={16} />
                Try sign-in again
              </Button>
            ) : null}
            <Button type="button" variant="outline" onClick={() => router.replace("/")}>
              Back to storefront
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
