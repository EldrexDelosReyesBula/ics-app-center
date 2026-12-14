"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Icon } from "@/components/lyra/icon";
import { currentAccessToken, useSession } from "@/components/providers/auth-provider";
import { useToast } from "@/components/providers/toast-provider";
import { useInstalled } from "@/hooks/use-installed";
import { useStoreData } from "@/hooks/use-store-data";
import { AppLogo, BadgedAppLogo } from "@/components/store/app-logo";
import { EmptyState } from "@/components/store/empty-state";
import { scopeInfo } from "@/lib/scopes";
import { onepassBaseUrl } from "@/lib/env";
import { formatDate } from "@/lib/utils";
import type { EnrichedApp } from "@/lib/types";

/**
 * "Connected apps" panel inside the App Center.
 * Lists live OnePass authorizations (via /api/onepass/connected proxy):
 * app, granted scopes in plain language, connected date, and revoke.
 * Deep controls (pause, data deletion, per-app settings) stay in OnePass.
 */

interface ConnectedSummary {
  client_id: string | null;
  name: string | null;
  description: string | null;
  logo_url: string | null;
  website: string | null;
  environment: string | null;
  status: string | null;
  granted_scopes: string[];
  granted_at: string | null;
}

function statusBadge(status: string | null): { label: string; variant: "success" | "warning" | "secondary" | "outline" } {
  switch ((status ?? "active").toLowerCase()) {
    case "active":
      return { label: "Active", variant: "success" };
    case "paused":
      return { label: "Paused", variant: "warning" };
    case "deactivated":
      return { label: "Deactivated", variant: "secondary" };
    default:
      return { label: status ?? "Active", variant: "outline" };
  }
}

export default function ConnectedAppsPage() {
  const session = useSession();
  const store = useStoreData();
  const { toast } = useToast();
  const { forgetInstall } = useInstalled();
  const [items, setItems] = React.useState<ConnectedSummary[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [confirmingId, setConfirmingId] = React.useState<string | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const userHashRef = React.useRef<string | null>(session.user?.userHash ?? null);
  userHashRef.current = session.user?.userHash ?? null;

  const load = React.useCallback(async () => {
    const hashAtStart = userHashRef.current;
    setError(null);
    try {
      const token = await currentAccessToken();
      // Account changed (or ended) while waiting for a token: discard.
      if (userHashRef.current !== hashAtStart) return;
      if (!token) {
        setError("Your OnePass session expired. Sign in again to see connected apps.");
        setItems([]);
        return;
      }
      const response = await fetch("/api/onepass/connected", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const body = (await response.json().catch(() => null)) as
        | { applications?: ConnectedSummary[]; message?: string }
        | null;
      // Never render the previous account's authorizations under a new one.
      if (userHashRef.current !== hashAtStart) return;
      if (!response.ok || !body?.applications) {
        throw new Error(body?.message ?? `Could not load connected apps (HTTP ${response.status}).`);
      }
      setItems(body.applications);
    } catch (loadError) {
      if (userHashRef.current !== hashAtStart) return;
      setError(loadError instanceof Error ? loadError.message : "Could not load connected apps.");
      setItems([]);
    }
  }, []);

  const userHash = session.user?.userHash ?? null;
  React.useEffect(() => {
    if (session.status === "authenticated" && userHash) {
      void load();
    } else {
      // Identity ended or changed: drop the previous account's list now.
      setItems(null);
      setConfirmingId(null);
      setBusyId(null);
    }
  }, [session.status, userHash, load]);

  const catalogByClientId = React.useMemo(
    () => new Map(store.apps.map((app) => [app.id, app])),
    [store.apps],
  );

  async function handleRevoke(item: ConnectedSummary) {
    const appId = item.client_id;
    if (!appId) return;
    setBusyId(appId);
    const hashAtStart = userHashRef.current;
    try {
      const token = await currentAccessToken();
      const response = await fetch(`/api/onepass/connected/${encodeURIComponent(appId)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token ?? ""}` },
      });
      const body = (await response.json().catch(() => null)) as { message?: string } | null;
      if (!response.ok) throw new Error(body?.message ?? `Revoke failed (HTTP ${response.status}).`);
      if (userHashRef.current !== hashAtStart) return;
      setItems((current) => (current ?? []).filter((entry) => entry.client_id !== appId));
      setConfirmingId(null);
      const catalogApp = catalogByClientId.get(appId);
      await forgetInstall(appId, item.name ?? catalogApp?.name ?? "App");
    } catch (revokeError) {
      toast(revokeError instanceof Error ? revokeError.message : "Revoke failed.", "error");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="container max-w-6xl space-y-8 py-10 sm:py-12">
      <header className="space-y-3">
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Connected apps</h1>
        <p className="max-w-2xl text-[15px] leading-relaxed text-muted-foreground">
          Apps you have authorized with your OnePass account — live from OnePass. Review granted permissions here,
          revoke access in one click, or open{" "}
          <a href={`${onepassBaseUrl}/onepass/apps`} target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline-offset-4 hover:underline">
            OnePass Connected Apps
          </a>{" "}
          for pause and data-deletion controls.
        </p>
        {items && items.length > 0 ? (
          <div className="flex flex-wrap gap-2" aria-label="Connection summary">
            <Badge variant="secondary" className="px-3 py-1 text-[13px]">
              <Icon name="plugs" size={14} />
              {items.length} connected app{items.length === 1 ? "" : "s"}
            </Badge>
            <Badge variant="secondary" className="px-3 py-1 text-[13px]">
              <Icon name="check" size={14} />
              {items.filter((item) => (item.status ?? "active").toLowerCase() === "active").length} active
            </Badge>
          </div>
        ) : null}
      </header>

      {session.status === "loading" || (session.status === "authenticated" && items === null) ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2" aria-label="Loading connected apps">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-44" />
          ))}
        </div>
      ) : session.status === "anonymous" ? (
        <EmptyState
          icon="plugs"
          title="Sign in to see your authorizations"
          description="Connected apps are tied to your OnePass account. Sign in with OnePass and this page will list every app you have authorized, with its granted permissions."
        >
          {session.signInConfigured ? (
            <Button onClick={() => void session.signIn("/connected").catch(() => undefined)}>
              <Icon name="signIn" size={16} />
              Sign in with OnePass
            </Button>
          ) : null}
          <Button asChild variant="outline">
            <Link href="/">
              <Icon name="storefront" size={16} />
              Browse apps
            </Link>
          </Button>
        </EmptyState>
      ) : error ? (
        <EmptyState icon="warning" title="Couldn’t load connected apps" description={error}>
          <Button onClick={() => void load()}>
            <Icon name="refresh" size={16} />
            Retry
          </Button>
          <Button asChild variant="outline">
            <a href={`${onepassBaseUrl}/onepass/apps`} target="_blank" rel="noopener noreferrer">
              <Icon name="external" size={16} />
              Open in OnePass
            </a>
          </Button>
        </EmptyState>
      ) : items && items.length === 0 ? (
        <EmptyState
          icon="package"
          title="No connected apps yet"
          description="When you connect an app from its listing, it appears here with the permissions you granted. You can revoke any connection at any time."
        >
          <Button asChild>
            <Link href="/">
              <Icon name="storefront" size={16} />
              Browse the storefront
            </Link>
          </Button>
        </EmptyState>
      ) : (
        <ul className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {(items ?? []).map((item, index) => {
            const catalogApp: EnrichedApp | undefined = item.client_id ? catalogByClientId.get(item.client_id) : undefined;
            const displayName = item.name ?? catalogApp?.name ?? "Unknown app";
            const busy = busyId === item.client_id;
            const description = item.description || catalogApp?.description;
            return (
              <li key={item.client_id ?? displayName} className="animate-fade-in-up min-w-0" style={{ animationDelay: `${Math.min(index, 11) * 45}ms` }}>
                <Card className="lift flex h-full flex-col overflow-hidden hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg">
                  <div className="flex flex-1 flex-col gap-3 p-5 pb-4">
                    <div className="flex min-w-0 items-start gap-3.5">
                      {catalogApp ? (
                        <BadgedAppLogo app={catalogApp} className="size-14" />
                      ) : (
                        <AppLogo
                          name={displayName}
                          logoUrl={item.logo_url ?? null}
                          appId={item.client_id ?? displayName}
                          className="size-14"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <h2 className="flex flex-wrap items-center gap-2 font-display text-[17px] font-semibold leading-tight tracking-tight">
                          {catalogApp && item.client_id ? (
                            <Link href={`/apps/${encodeURIComponent(item.client_id)}`} className="truncate underline-offset-4 hover:text-primary hover:underline">
                              {displayName}
                            </Link>
                          ) : (
                            <span className="truncate">{displayName}</span>
                          )}
                          <Badge variant={statusBadge(item.status).variant} className="shrink-0">
                            <Icon name="check" size={13} weight="bold" />
                            {statusBadge(item.status).label}
                          </Badge>
                          {item.environment === "test" ? <Badge variant="outline" className="shrink-0">Test</Badge> : null}
                        </h2>
                        <p className="mt-1 truncate text-[13px] text-muted-foreground">
                          {item.granted_at ? `Connected ${formatDate(item.granted_at)}` : "Connected via OnePass"}
                          {catalogApp?.developer.name ? ` · by ${catalogApp.developer.name}` : ""}
                        </p>
                      </div>
                      {catalogApp && item.client_id ? (
                        <Button asChild size="sm" variant="outline" className="shrink-0 max-sm:hidden">
                          <Link href={`/apps/${encodeURIComponent(item.client_id)}`}>
                            View listing
                            <Icon name="external" size={13} />
                          </Link>
                        </Button>
                      ) : null}
                    </div>

                    {description ? (
                      <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
                    ) : null}

                    {item.granted_scopes.length > 0 ? (
                      <div>
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Permissions granted · {item.granted_scopes.length}
                        </h3>
                        <ul className="mt-2 flex flex-wrap gap-1.5" aria-label={`Permissions granted to ${displayName}`}>
                          {item.granted_scopes.map((scope) => (
                            <li
                              key={scope}
                              className="inline-flex items-center gap-1.5 rounded-full border bg-muted/60 py-1 pl-2 pr-2.5 text-[13px]"
                              title={scopeInfo(scope).description}
                            >
                              <Icon name="check" size={13} weight="bold" className="shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden />
                              <span className="font-medium">{scopeInfo(scope).label}</span>
                              <code className="font-mono text-[11px] text-muted-foreground">{scope}</code>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </div>

                  <div className="relative z-10 flex flex-wrap items-center gap-2 border-t bg-muted/40 px-5 py-3">
                    {confirmingId === item.client_id ? (
                      <>
                        <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
                          Revoke {displayName}? It loses access immediately.
                        </span>
                        <Button type="button" size="sm" variant="destructive" disabled={busy} onClick={() => void handleRevoke(item)}>
                          {busy ? "Revoking…" : "Revoke access"}
                        </Button>
                        <Button type="button" size="sm" variant="outline" onClick={() => setConfirmingId(null)}>
                          Keep
                        </Button>
                      </>
                    ) : (
                      <>
                        <a
                          href={`${onepassBaseUrl}/onepass/apps`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-w-0 items-center gap-1.5 truncate rounded-xl px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <Icon name="gear" size={15} />
                          More controls in OnePass
                          <Icon name="external" size={13} />
                        </a>
                        <span className="flex-1" />
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="shrink-0 border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => setConfirmingId(item.client_id)}
                        >
                          <Icon name="trash" size={15} />
                          Revoke
                        </Button>
                      </>
                    )}
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <div className="rounded-xl border bg-muted/40 p-4 text-sm text-muted-foreground">
        <p className="flex items-start gap-2">
          <Icon name="shield" size={18} className="mt-0.5 shrink-0 text-primary" />
          Revoking here calls OnePass directly: consent and tokens are invalidated there and the app is notified by
          webhook. This page never stores those tokens — it reads your authorizations live on each visit.
        </p>
      </div>
    </div>
  );
}
