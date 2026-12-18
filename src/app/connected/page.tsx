"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Icon } from "@/components/lyra/icon";
import { currentAccessToken, useSession } from "@/components/providers/auth-provider";
import { useToast } from "@/components/providers/toast-provider";
import { useInstalled } from "@/hooks/use-installed";
import { useStoreData } from "@/hooks/use-store-data";
import { AppLogo, BadgedAppLogo } from "@/components/store/app-logo";
import { EmptyState } from "@/components/store/empty-state";
import { scopeInfo } from "@/lib/scopes";
import { onepassBaseUrl } from "@/lib/env";
import { formatDate, isSafeHttpUrl } from "@/lib/utils";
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
  const [revokeTarget, setRevokeTarget] = React.useState<ConnectedSummary | null>(null);
  const [menuOpenId, setMenuOpenId] = React.useState<string | null>(null);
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
  const isAdmin = session.user?.isAdmin === true;
  React.useEffect(() => {
    if (session.status === "authenticated" && userHash && !isAdmin) {
      void load();
    } else {
      // Identity ended or changed: drop the previous account's list now.
      setItems(null);
      setRevokeTarget(null);
      setMenuOpenId(null);
      setBusyId(null);
    }
  }, [session.status, userHash, isAdmin, load]);

  React.useEffect(() => {
    if (!menuOpenId) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (!target?.closest("[data-connected-menu]")) setMenuOpenId(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpenId(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpenId]);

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
      setRevokeTarget(null);
      setMenuOpenId(null);
      const catalogApp = catalogByClientId.get(appId);
      await forgetInstall(appId, item.name ?? catalogApp?.name ?? "App");
      toast("Access revoked. The app was disconnected from your OnePass account.");
    } catch (revokeError) {
      toast(revokeError instanceof Error ? revokeError.message : "Revoke failed.", "error");
    } finally {
      setBusyId(null);
    }
  }

  function openHrefFor(item: ConnectedSummary, catalogApp: EnrichedApp | undefined): string {
    if (isSafeHttpUrl(catalogApp?.homepage_url)) return catalogApp.homepage_url as string;
    if (isSafeHttpUrl(item.website)) return item.website as string;
    if (catalogApp && item.client_id) return `/apps/${encodeURIComponent(item.client_id)}`;
    return `${onepassBaseUrl}/onepass/apps`;
  }

  return (
    <div className="container max-w-6xl space-y-6 py-8 sm:space-y-8 sm:py-12">
      <header className="space-y-3">
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-4xl">Connected apps</h1>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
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

      {session.status === "loading" || (session.status === "authenticated" && items === null && !isAdmin) ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2" aria-label="Loading connected apps">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-56" />
          ))}
        </div>
      ) : session.status === "authenticated" && isAdmin ? (
        <EmptyState
          icon="shield"
          title="Connected apps are managed by members"
          description="You are signed in as an ICS admin. Admin accounts manage App Center listings, categories, and reports in the Admin console; member app authorizations are not managed here."
        >
          <Button asChild>
            <Link href="/admin">
              <Icon name="shield" size={16} />
              Open Admin console
            </Link>
          </Button>
        </EmptyState>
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
            const description = item.description || catalogApp?.description || "No description provided by the developer yet.";
            const menuKey = item.client_id ?? displayName;
            const menuOpen = menuOpenId === menuKey;
            const openHref = openHrefFor(item, catalogApp);
            const openIsExternal = /^https?:\/\//i.test(openHref);
            const status = statusBadge(item.status);
            return (
              <li key={menuKey} className="animate-fade-in-up min-w-0" style={{ animationDelay: `${Math.min(index, 11) * 45}ms` }}>
                <Card className="group relative flex h-full flex-col overflow-hidden lift hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg">
                  <div className="flex flex-1 flex-col gap-3 p-5 pb-4">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="transition-transform duration-300 ease-spring group-hover:scale-105">
                        {catalogApp ? (
                          <BadgedAppLogo app={catalogApp} className="size-14" textClassName="text-lg" />
                        ) : (
                          <AppLogo
                            name={displayName}
                            logoUrl={item.logo_url ?? null}
                            appId={item.client_id ?? displayName}
                            className="size-14"
                            textClassName="text-lg"
                          />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <h2 className="flex flex-wrap items-center gap-1.5 font-display text-[17px] font-semibold leading-tight tracking-tight">
                          {catalogApp && item.client_id ? (
                            <Link
                              href={`/apps/${encodeURIComponent(item.client_id)}`}
                              className="line-clamp-1 decoration-primary decoration-2 underline-offset-4 hover:text-primary hover:underline"
                            >
                              {displayName}
                            </Link>
                          ) : (
                            <span className="line-clamp-1">{displayName}</span>
                          )}
                          <Badge variant={status.variant} className="shrink-0">
                            <Icon name="check" size={13} weight="bold" />
                            {status.label}
                          </Badge>
                          {item.environment === "test" ? (
                            <Badge variant="outline" className="shrink-0">
                              Test
                            </Badge>
                          ) : null}
                        </h2>
                        <p className="mt-0.5 truncate text-[13px] text-muted-foreground">
                          {catalogApp?.developer.name ?? item.website?.replace(/^https?:\/\//, "").replace(/\/$/, "") ?? "OnePass app"}
                          {" · "}
                          {item.granted_scopes.length} permission{item.granted_scopes.length === 1 ? "" : "s"}
                        </p>
                      </div>
                    </div>

                    <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">{description}</p>

                    {item.granted_scopes.length > 0 ? (
                      <div>
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Permissions granted
                        </h3>
                        <ul className="mt-2 flex flex-wrap gap-1.5" aria-label={`Permissions granted to ${displayName}`}>
                          {item.granted_scopes.map((scope) => {
                            const info = scopeInfo(scope);
                            return (
                              <li
                                key={scope}
                                className="inline-flex min-w-0 items-center gap-1.5 rounded-full border bg-muted/60 py-1 pl-2 pr-2.5 text-[12px] sm:text-[13px]"
                                title={info.description}
                              >
                                <Icon
                                  name="check"
                                  size={13}
                                  weight="bold"
                                  className="shrink-0 text-emerald-600 dark:text-emerald-400"
                                  aria-hidden
                                />
                                <span className="font-medium">{info.label}</span>
                                <code className="font-mono text-[11px] text-muted-foreground">{scope}</code>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    ) : null}
                  </div>

                  <div className="relative z-10 flex items-center justify-between gap-2 border-t bg-muted/40 px-4 py-3 sm:px-5">
                    <div className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-medium">
                        {item.granted_at ? `Connected ${formatDate(item.granted_at)}` : "Connected via OnePass"}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">OnePass authorization</span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <Button asChild size="sm" className="h-9 px-3.5">
                        <a
                          href={openHref}
                          target={openIsExternal ? "_blank" : undefined}
                          rel={openIsExternal ? "noopener noreferrer" : undefined}
                        >
                          Open
                          {openIsExternal ? <Icon name="external" size={13} /> : null}
                        </a>
                      </Button>
                      <div className="relative" data-connected-menu>
                        <Button
                          type="button"
                          size="icon"
                          variant="outline"
                          className="size-9"
                          aria-haspopup="menu"
                          aria-expanded={menuOpen}
                          aria-label={`More options for ${displayName}`}
                          onClick={() => setMenuOpenId((current) => (current === menuKey ? null : menuKey))}
                        >
                          <Icon name="dots" size={18} />
                        </Button>
                        {menuOpen ? (
                          <div
                            role="menu"
                            aria-label={`Options for ${displayName}`}
                            className="absolute bottom-full right-0 z-30 mb-1.5 w-60 overflow-hidden rounded-xl border bg-popover p-1 text-popover-foreground shadow-lg animate-dialog-pop"
                          >
                            <button
                              type="button"
                              role="menuitem"
                              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm text-destructive transition-colors hover:bg-destructive/10 focus-visible:outline-none focus-visible:bg-destructive/10"
                              onClick={() => {
                                setMenuOpenId(null);
                                setRevokeTarget(item);
                              }}
                            >
                              <Icon name="trash" size={16} />
                              Revoke access
                            </button>
                            {catalogApp && item.client_id ? (
                              <Link
                                href={`/apps/${encodeURIComponent(item.client_id)}`}
                                role="menuitem"
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-accent focus-visible:outline-none focus-visible:bg-accent"
                                onClick={() => setMenuOpenId(null)}
                              >
                                <Icon name="appWindow" size={16} />
                                View listing
                              </Link>
                            ) : null}
                            <a
                              href={`${onepassBaseUrl}/onepass/apps`}
                              role="menuitem"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-accent focus-visible:outline-none focus-visible:bg-accent"
                              onClick={() => setMenuOpenId(null)}
                            >
                              <Icon name="gear" size={16} />
                              More controls in OnePass
                              <Icon name="external" size={13} className="ml-auto text-muted-foreground" />
                            </a>
                          </div>
                        ) : null}
                      </div>
                    </div>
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

      <Dialog open={revokeTarget !== null} onOpenChange={(open) => !open && setRevokeTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Icon name="trash" size={18} className="text-destructive" />
              Revoke access?
            </DialogTitle>
            <DialogDescription>
              {revokeTarget
                ? `${revokeTarget.name ?? "This app"} will lose access to your OnePass account immediately.`
                : "This app will lose access to your OnePass account immediately."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setRevokeTarget(null)} className="sm:w-auto">
              Keep access
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={busyId === revokeTarget?.client_id}
              onClick={() => revokeTarget && void handleRevoke(revokeTarget)}
              className="sm:w-auto"
            >
              {busyId === revokeTarget?.client_id ? "Revoking…" : "Revoke access"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
