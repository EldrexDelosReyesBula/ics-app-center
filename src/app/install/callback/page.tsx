"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Icon } from "@/components/lyra/icon";
import {
  OnePassAuthorizationError,
  clearPendingInstall,
  completeAppConnect,
  describeAuthError,
  readPendingInstall,
} from "@/lib/onepass-client";
import { localInstallsOwner, recordInstall, writeLocalInstallFor } from "@/lib/firestore";
import { sha256Hex } from "@/lib/utils";

/**
 * Per-app connect callback (/install/callback).
 *
 * OnePass returns here after consent for the target app. The code is
 * exchanged once (PKCE + state verified by the SDK), the token is revoked
 * immediately, and only a hashed install record is kept. Redirect URIs
 * must be registered on each app in the OnePass Developer Console:
 *   {this-origin}/install/callback
 */

let inFlight: Promise<void> | null = null;

export default function InstallCallbackPage() {
  const router = useRouter();
  const [errorCode, setErrorCode] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [appName, setAppName] = React.useState<string | null>(null);

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlError = params.get("error");
    const pending = readPendingInstall();
    if (pending) setAppName(pending.appName);
    if (urlError) {
      setErrorCode(urlError);
      setErrorMessage(params.get("error_description"));
      return;
    }
    if (!pending) {
      setErrorCode("no_pending_install");
      setErrorMessage("No pending connection was found in this browser. Start Connect again from the app page.");
      return;
    }

    inFlight ??= (async () => {
      try {
        const completed = await completeAppConnect();
        const userHash = await sha256Hex(completed.user.sub);
        // Record under the consenting account's device bucket — never a
        // shared bucket the next person on this browser would inherit.
        writeLocalInstallFor(localInstallsOwner(userHash), {
          appId: completed.appId,
          name: completed.appName,
          installedAt: new Date().toISOString(),
        });
        window.dispatchEvent(new Event("ac:installed-changed"));
        await recordInstall(userHash, completed.appId).catch(() => {
          // Device record already saved; Firestore sync is best-effort here.
        });
        router.replace(`/apps/${encodeURIComponent(completed.appId)}?connected=1`);
      } catch (error) {
        clearPendingInstall();
        if (error instanceof OnePassAuthorizationError) {
          setErrorCode(error.code);
          setErrorMessage(error.message);
        } else {
          setErrorCode("exchange_failed");
          setErrorMessage(error instanceof Error ? error.message : "Could not complete the connection.");
        }
      }
    })();
  }, [router]);

  if (!errorCode) {
    return (
      <div className="container flex max-w-md flex-col items-center gap-4 py-24 text-center">
        <span className="flex size-14 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Icon name="refresh" size={26} className="animate-spin" />
        </span>
        <h1 className="font-display text-xl font-semibold">Finishing your connection…</h1>
        <p className="text-sm text-muted-foreground">
          OnePass consent received. The App Center confirms it once, revokes the temporary token, and remembers
          the install with a hashed ID.
        </p>
      </div>
    );
  }

  const pending = readPendingInstall();
  const detailHref = pending ? `/apps/${encodeURIComponent(pending.appId)}` : "/";

  return (
    <div className="container flex max-w-lg flex-col items-center gap-4 py-20">
      <Card className="w-full">
        <CardContent className="space-y-4 p-6 text-center">
          <span className="mx-auto flex size-12 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
            <Icon name="warning" size={24} />
          </span>
          <h1 className="font-display text-xl font-semibold">
            {appName ? `Could not connect ${appName}` : "Connection did not finish"}
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">{errorMessage ?? describeAuthError(errorCode)}</p>
          <p className="text-[13px] leading-relaxed text-muted-foreground">
            If OnePass mentioned a redirect URI mismatch, the app owner must register{" "}
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">{typeof window !== "undefined" ? `${window.location.origin}/install/callback` : "/install/callback"}</code>{" "}
            in the OnePass Developer Console for this app.
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            <Button asChild>
              <Link href={detailHref}>Back to app page</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/">Browse storefront</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
