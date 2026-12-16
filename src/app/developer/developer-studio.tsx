"use client";

import * as React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Icon } from "@/components/lyra/icon";
import { currentAccessToken, useSession } from "@/components/providers/auth-provider";
import { useToast } from "@/components/providers/toast-provider";
import { useStoreData } from "@/hooks/use-store-data";
import { AppLogo } from "@/components/store/app-logo";
import { EmptyState } from "@/components/store/empty-state";
import { MAX_ABOUT_LENGTH, MAX_SCREENSHOTS, listingSummary } from "@/lib/listing";
import { onepassBaseUrl } from "@/lib/env";
import { cn, isSafeHttpsUrl } from "@/lib/utils";
import type { ListingScreenshot, StoreListing } from "@/lib/types";

/**
 * Developer Studio (/developer).
 *
 * Scope is intentionally narrow: a verified developer signs in with OnePass,
 * claims the public storefront listing for an app they own, and edits the
 * storefront copy — about text, a display logo, and up to four screenshots.
 *
 * Everything about identity stays in OnePass: the OAuth client, client id and
 * secret, redirect URIs, scopes, teams, and official links are shown read-only
 * here with a link to the Developer Console. Saving never touches OnePass.
 */

interface DeveloperApp {
  clientId: string;
  name: string;
  status: string | null;
  mode: string | null;
  scopes: string[];
  listing: StoreListing | null;
  claimRequestStatus: "pending" | "approved" | "rejected" | null;
  ownedByYou: boolean;
}

const uiText = {
  title: "Developer Studio",
  lede:
    "Claim the public listing for an app you own in OnePass, then write the storefront copy. Identity, credentials, scopes, and teams stay in the Developer Console.",
};

export function DeveloperStudio() {
  const session = useSession();
  const { toast } = useToast();
  const store = useStoreData();

  const [apps, setApps] = React.useState<DeveloperApp[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);

  const [about, setAbout] = React.useState("");
  const [logoUrl, setLogoUrl] = React.useState("");
  const [shots, setShots] = React.useState<ListingScreenshot[]>([]);
  const [dirty, setDirty] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const [claiming, setClaiming] = React.useState(false);
  const [claimNote, setClaimNote] = React.useState("");

  const authenticated = session.status === "authenticated";

  const loadApps = React.useCallback(async () => {
    const token = await currentAccessToken();
    if (!token) {
      setError("Your OnePass session is not available. Sign in again to load your apps.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/developer/apps", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const body = (await response.json().catch(() => null)) as
        | { success?: boolean; data?: { apps?: DeveloperApp[] }; message?: string }
        | null;
      if (!response.ok) {
        setError(body?.message ?? "Could not load your apps from OnePass.");
        return;
      }
      const list = body?.data?.apps ?? [];
      setApps(list);
      setSelectedId((current) => {
        if (current && list.some((entry) => entry.clientId === current)) return current;
        return list[0]?.clientId ?? null;
      });
    } catch {
      setError("The App Center server did not respond. Try again in a moment.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (!authenticated) {
      setApps([]);
      setSelectedId(null);
      return;
    }
    void loadApps();
  }, [authenticated, loadApps]);

  const selected = React.useMemo(
    () => apps.find((entry) => entry.clientId === selectedId) ?? null,
    [apps, selectedId],
  );

  // Load the selected listing into the editor exactly once per app.
  React.useEffect(() => {
    if (!selected) {
      setAbout("");
      setLogoUrl("");
      setShots([]);
      setDirty(false);
      return;
    }
    setAbout(selected.listing?.aboutMarkdown ?? "");
    setLogoUrl(selected.listing?.logoOverrideUrl ?? "");
    setShots(selected.listing?.screenshots ?? []);
    setDirty(false);
    setClaimNote("");
  }, [selected]);

  const catalogApp = React.useMemo(
    () => store.apps.find((entry) => entry.id === selected?.clientId) ?? null,
    [store.apps, selected?.clientId],
  );

  async function saveListing() {
    if (!selected) return;
    const token = await currentAccessToken();
    if (!token) {
      toast("Sign in with OnePass again to save.", "error");
      return;
    }
    setSaving(true);
    try {
      const response = await fetch("/api/developer/listing", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: selected.clientId,
          aboutMarkdown: about,
          logoOverrideUrl: logoUrl,
          screenshots: shots,
        }),
      });
      const body = (await response.json().catch(() => null)) as
        | { success?: boolean; data?: { listing?: StoreListing }; message?: string }
        | null;
      if (!response.ok) {
        toast(body?.message ?? "The listing could not be saved.", "error");
        return;
      }
      const listing = body?.data?.listing ?? null;
      setApps((current) =>
        current.map((entry) =>
          entry.clientId === selected.clientId
            ? { ...entry, listing, ownedByYou: true }
            : entry,
        ),
      );
      setDirty(false);
      toast("Listing saved. The storefront updates on its next load.");
    } catch {
      toast("The App Center server did not respond. Try again.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function claim() {
    if (!selected) return;
    const token = await currentAccessToken();
    if (!token) {
      toast("Sign in with OnePass again to claim.", "error");
      return;
    }
    setClaiming(true);
    try {
      const response = await fetch("/api/developer/claim", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ clientId: selected.clientId, note: claimNote.trim() || undefined }),
      });
      const body = (await response.json().catch(() => null)) as
        | { success?: boolean; data?: { status?: string; message?: string }; message?: string }
        | null;
      if (!response.ok) {
        toast(body?.message ?? "The claim could not be filed.", "error");
        return;
      }
      toast(body?.data?.message ?? "Claim recorded.");
      await loadApps();
    } catch {
      toast("The App Center server did not respond. Try again.", "error");
    } finally {
      setClaiming(false);
    }
  }

  async function uploadScreenshots(files: FileList) {
    if (!selected) return;
    const room = MAX_SCREENSHOTS - shots.length;
    if (room <= 0) {
      toast(`A listing shows at most ${MAX_SCREENSHOTS} screenshots. Remove one first.`, "error");
      return;
    }
    const token = await currentAccessToken();
    if (!token) {
      toast("Sign in with OnePass again to upload.", "error");
      return;
    }
    setUploading(true);
    try {
      const picked = Array.from(files).slice(0, room);
      for (const file of picked) {
        const form = new FormData();
        form.append("clientId", selected.clientId);
        form.append("file", file);
        const response = await fetch("/api/developer/screenshots", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: form,
        });
        const body = (await response.json().catch(() => null)) as
          | { success?: boolean; data?: { url?: string; caption?: string | null }; message?: string }
          | null;
        if (!response.ok || !body?.data?.url) {
          toast(body?.message ?? `${file.name} could not be uploaded.`, "error");
          continue;
        }
        const url = body.data.url;
        setShots((current) => [
          ...current.slice(0, MAX_SCREENSHOTS - 1),
          { url, caption: body.data?.caption ?? null, order: current.length },
        ]);
        setDirty(true);
      }
      toast("Screenshots converted to WebP and added. Save to publish them.");
    } catch {
      toast("Upload failed before it reached the server.", "error");
    } finally {
      setUploading(false);
    }
  }

  function moveScreenshot(index: number, direction: -1 | 1) {
    setShots((current) => {
      const next = [...current];
      const target = index + direction;
      if (target < 0 || target >= next.length) return current;
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next.map((shot, order) => ({ ...shot, order }));
    });
    setDirty(true);
  }

  function removeScreenshot(index: number) {
    setShots((current) => current.filter((_, position) => position !== index).map((shot, order) => ({ ...shot, order })));
    setDirty(true);
  }

  return (
    <div className="container space-y-8 py-8 sm:py-12">
      <header className="space-y-3">
        <Badge variant="outline" className="border-primary/30 bg-primary/5 text-primary">
          <Icon name="hammer" size={14} />
          For verified OnePass developers
        </Badge>
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{uiText.title}</h1>
        <p className="max-w-2xl text-[15px] leading-relaxed text-muted-foreground">{uiText.lede}</p>
      </header>

      <div role="note" className="flex gap-3 rounded-xl border bg-muted/40 p-4 text-sm">
        <Icon name="lock" size={20} className="mt-0.5 shrink-0 text-primary" />
        <p className="leading-relaxed text-muted-foreground">
          Apps are created and approved in the OnePass Developer Console. The App Center never registers apps, never
          sees client secrets, and never changes scopes, redirect URIs, or team membership.
        </p>
      </div>

      {!session.signInConfigured ? (
        <div role="alert" className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
          <p className="font-medium">Sign-in is not configured on this deployment.</p>
          <p className="mt-1 text-muted-foreground">
            Set <code className="font-mono text-xs">NEXT_PUBLIC_ONEPASS_CLIENT_ID</code> to this App Center&apos;s
            OnePass client id so developers can sign in.
          </p>
        </div>
      ) : null}

      {session.status === "loading" ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
          <Skeleton className="h-64" />
          <Skeleton className="h-96" />
        </div>
      ) : !authenticated ? (
        <EmptyState
          icon="lock"
          title="Sign in to manage your listing"
          description="Developer Studio uses your OnePass account. Ownership is checked against the apps OnePass says you own — never against an email address or display name."
        >
          <Button type="button" onClick={() => void session.signIn("/developer").catch(() => undefined)}>
            <Icon name="signIn" size={16} />
            Sign in with OnePass
          </Button>
          <Button asChild variant="outline">
            <a href={`${onepassBaseUrl}/developer`} target="_blank" rel="noopener noreferrer">
              <Icon name="external" size={16} />
              Open Developer Console
            </a>
          </Button>
        </EmptyState>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)] lg:items-start">
          {/* App list */}
          <section aria-labelledby="my-apps-heading" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 id="my-apps-heading" className="font-display text-lg font-semibold tracking-tight">
                Your apps
              </h2>
              <Button type="button" size="sm" variant="ghost" onClick={() => void loadApps()} disabled={loading}>
                <Icon name="refresh" size={15} />
                Refresh
              </Button>
            </div>

            {loading && apps.length === 0 ? (
              <div className="space-y-2">
                {Array.from({ length: 3 }).map((_, index) => (
                  <Skeleton key={index} className="h-20 w-full" />
                ))}
              </div>
            ) : error ? (
              <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm">
                <p className="font-medium">Could not load your apps</p>
                <p className="mt-1 text-muted-foreground">{error}</p>
                <Button type="button" size="sm" className="mt-3" onClick={() => void loadApps()}>
                  Try again
                </Button>
              </div>
            ) : apps.length === 0 ? (
              <div className="rounded-xl border bg-card p-5 text-sm">
                <p className="font-medium">No apps under this OnePass account</p>
                <p className="mt-1 text-muted-foreground">
                  Register the app in the Developer Console first. Approved apps appear in the storefront and can be
                  claimed here for storefront copy.
                </p>
                <Button asChild size="sm" className="mt-3">
                  <a href={`${onepassBaseUrl}/developer`} target="_blank" rel="noopener noreferrer">
                    <Icon name="external" size={15} />
                    Open Developer Console
                  </a>
                </Button>
              </div>
            ) : (
              <ul className="space-y-2">
                {apps.map((app) => {
                  const active = app.clientId === selectedId;
                  return (
                    <li key={app.clientId}>
                      <button
                        type="button"
                        onClick={() => {
                          if (dirty) {
                            toast("Save or discard your changes before switching apps.", "error");
                            return;
                          }
                          setSelectedId(app.clientId);
                        }}
                        aria-current={active ? "true" : undefined}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-xl border bg-card p-3 text-left shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          active ? "border-primary/50 bg-primary/5" : "hover:border-primary/30",
                        )}
                      >
                        <AppLogo name={app.name} logoUrl={app.listing?.logoOverrideUrl ?? null} appId={app.clientId} className="size-11" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-display text-[15px] font-semibold">{app.name}</span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {app.listing?.isClaimed ? "Listing claimed" : "Not claimed yet"}
                            {" · "}
                            {app.listing ? listingSummary(app.listing) : "No storefront customization"}
                          </span>
                        </span>
                        <Icon name="chevronDown" size={16} className="shrink-0 -rotate-90 text-muted-foreground" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Editor */}
          {selected ? (
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <CardTitle>{selected.name}</CardTitle>
                      <CardDescription>
                        Storefront listing · changes publish to the App Center only
                      </CardDescription>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {selected.listing?.isClaimed ? (
                        <Badge variant="success">
                          <Icon name="check" size={13} /> Claimed
                        </Badge>
                      ) : (
                        <Badge variant="outline">Unclaimed</Badge>
                      )}
                      {selected.claimRequestStatus === "pending" ? (
                        <Badge variant="warning">Claim pending review</Badge>
                      ) : null}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* Claim state */}
                  {!selected.listing?.isClaimed ? (
                    <div className="space-y-3 rounded-xl border bg-muted/40 p-4">
                      <p className="text-sm font-medium">
                        {selected.ownedByYou
                          ? "This listing is yours to claim — saving publishes it."
                          : "This listing is claimed by another developer."}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {selected.ownedByYou
                          ? "OnePass confirms you own this app, so a claim is recorded automatically when you save."
                          : "If you maintain this app now (collaborator or new maintainer), send a claim request. An App Center admin reviews it."}
                      </p>
                      {!selected.ownedByYou && selected.claimRequestStatus !== "pending" ? (
                        <>
                          <label htmlFor="claim-note" className="block text-sm font-medium">
                            Why should this listing be yours? (optional)
                          </label>
                          <Textarea
                            id="claim-note"
                            value={claimNote}
                            onChange={(event) => setClaimNote(event.target.value)}
                            rows={2}
                            maxLength={500}
                            placeholder="I took over maintenance in December; the original developer left ICS."
                          />
                          <Button type="button" size="sm" onClick={() => void claim()} disabled={claiming}>
                            <Icon name="edit" size={15} />
                            {claiming ? "Sending…" : "Request this listing"}
                          </Button>
                        </>
                      ) : null}
                    </div>
                  ) : null}

                  {/* About */}
                  <div className="space-y-2">
                    <label htmlFor="listing-about" className="block text-sm font-medium">
                      About this app
                    </label>
                    <p className="text-xs text-muted-foreground">
                      Markdown supported. Shown under “About this app” on the listing. Leave empty to use the OnePass
                      description.
                    </p>
                    <Textarea
                      id="listing-about"
                      value={about}
                      onChange={(event) => {
                        setAbout(event.target.value);
                        setDirty(true);
                      }}
                      rows={8}
                      maxLength={MAX_ABOUT_LENGTH}
                      placeholder={"## What it does\n\nTrack attendance for ICS events…"}
                    />
                    <p className="text-right text-xs tabular-nums text-muted-foreground">
                      {about.length}/{MAX_ABOUT_LENGTH}
                    </p>
                  </div>

                  {/* Logo override */}
                  <div className="space-y-2">
                    <label htmlFor="listing-logo" className="block text-sm font-medium">
                      Display logo override
                    </label>
                    <p className="text-xs text-muted-foreground">
                      Optional https image URL. The OnePass logo stays untouched; this only changes the storefront.
                    </p>
                    <div className="flex items-center gap-3">
                      <AppLogo
                        name={selected.name}
                        logoUrl={isSafeHttpsUrl(logoUrl) ? logoUrl : null}
                        appId={selected.clientId}
                        className="size-12"
                      />
                      <Input
                        id="listing-logo"
                        type="url"
                        value={logoUrl}
                        onChange={(event) => {
                          setLogoUrl(event.target.value);
                          setDirty(true);
                        }}
                        placeholder="https://example.com/logo.png"
                      />
                    </div>
                    {logoUrl !== "" && !isSafeHttpsUrl(logoUrl) ? (
                      <p className="text-xs text-destructive">Only https URLs are accepted.</p>
                    ) : null}
                  </div>

                  {/* Screenshots */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-end justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium">Screenshots</p>
                        <p className="text-xs text-muted-foreground">
                          Up to {MAX_SCREENSHOTS}. PNG, JPG, WebP, or SVG — converted to WebP quality 83, max 1280px
                          wide, with EXIF and other metadata stripped on the server.
                        </p>
                      </div>
                      <label
                        className={cn(
                          "inline-flex cursor-pointer items-center gap-2 rounded-xl border border-input bg-background px-3 py-2 text-sm font-medium shadow-sm transition-colors hover:bg-accent focus-within:ring-2 focus-within:ring-ring",
                          (uploading || shots.length >= MAX_SCREENSHOTS) && "pointer-events-none opacity-50",
                        )}
                      >
                        <Icon name="package" size={15} />
                        {uploading ? "Converting…" : "Add screenshot"}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/svg+xml"
                          multiple
                          className="sr-only"
                          disabled={uploading || shots.length >= MAX_SCREENSHOTS}
                          onChange={(event) => {
                            const files = event.target.files;
                            if (files && files.length > 0) void uploadScreenshots(files);
                            event.target.value = "";
                          }}
                        />
                      </label>
                    </div>

                    {shots.length === 0 ? (
                      <p className="rounded-xl border border-dashed bg-muted/30 p-4 text-sm text-muted-foreground">
                        No screenshots yet. One or two clear screens help members decide.
                      </p>
                    ) : (
                      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {shots.map((shot, index) => (
                          <li key={`${shot.url}-${index}`} className="space-y-2 rounded-xl border bg-card p-3">
                            {/* eslint-disable-next-line @next/next/no-img-element -- user-uploaded WebP preview */}
                            <img
                              src={shot.url}
                              alt={`Screenshot ${index + 1}`}
                              className="aspect-[16/10] w-full rounded-lg border bg-muted object-cover"
                            />
                            <Input
                              value={shot.caption ?? ""}
                              maxLength={120}
                              placeholder="Caption (optional)"
                              aria-label={`Caption for screenshot ${index + 1}`}
                              onChange={(event) => {
                                const caption = event.target.value;
                                setShots((current) =>
                                  current.map((entry, position) =>
                                    position === index ? { ...entry, caption: caption === "" ? null : caption } : entry,
                                  ),
                                );
                                setDirty(true);
                              }}
                            />
                            <div className="flex items-center justify-between gap-1">
                              <div className="flex gap-1">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => moveScreenshot(index, -1)}
                                  disabled={index === 0}
                                  aria-label={`Move screenshot ${index + 1} earlier`}
                                >
                                  <Icon name="back" size={14} />
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => moveScreenshot(index, 1)}
                                  disabled={index === shots.length - 1}
                                  aria-label={`Move screenshot ${index + 1} later`}
                                >
                                  <Icon name="back" size={14} className="rotate-180" />
                                </Button>
                              </div>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                className="text-muted-foreground hover:text-destructive"
                                onClick={() => removeScreenshot(index)}
                              >
                                <Icon name="trash" size={14} />
                                Remove
                              </Button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 border-t pt-4">
                    <Button type="button" onClick={() => void saveListing()} disabled={saving || (!dirty && selected.listing !== null)}>
                      <Icon name="save" size={16} />
                      {saving ? "Saving…" : "Save listing"}
                    </Button>
                    {dirty ? (
                      <span className="text-xs text-muted-foreground">Unsaved changes</span>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        {selected.listing?.updatedAt
                          ? `Last saved ${new Date(selected.listing.updatedAt).toLocaleString("en-PH")}`
                          : "Not saved yet"}
                      </span>
                    )}
                    {catalogApp ? (
                      <Button asChild variant="ghost" size="sm" className="ml-auto">
                        <Link href={`/apps/${encodeURIComponent(catalogApp.id)}`}>
                          <Icon name="appWindow" size={15} />
                          View public listing
                        </Link>
                      </Button>
                    ) : null}
                  </div>
                </CardContent>
              </Card>

              {/* Read-only OnePass truth */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Icon name="lock" size={18} className="text-primary" />
                    Managed in OnePass (read-only)
                  </CardTitle>
                  <CardDescription>
                    These values come from your OnePass OAuth client. Editing them here is not possible — the App
                    Center cannot change identity, credentials, or permissions.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <dl className="divide-y rounded-xl border text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                      <dt className="text-muted-foreground">Client ID</dt>
                      <dd className="font-mono text-xs">{selected.clientId}</dd>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                      <dt className="text-muted-foreground">Status in OnePass</dt>
                      <dd className="font-medium capitalize">{selected.status ?? "unknown"}</dd>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                      <dt className="text-muted-foreground">App mode</dt>
                      <dd className="font-medium capitalize">{selected.mode ?? "standard"}</dd>
                    </div>
                    <div className="flex flex-wrap items-start justify-between gap-2 px-3 py-2">
                      <dt className="text-muted-foreground">Declared scopes</dt>
                      <dd className="max-w-[60%] text-right font-mono text-xs">
                        {selected.scopes.length > 0 ? selected.scopes.join(", ") : "none"}
                      </dd>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                      <dt className="text-muted-foreground">Client secret, redirect URIs, teams</dt>
                      <dd className="text-muted-foreground">Never exposed to the App Center</dd>
                    </div>
                  </dl>
                  <div className="flex flex-wrap gap-2">
                    <Button asChild variant="outline" size="sm">
                      <a href={`${onepassBaseUrl}/developer`} target="_blank" rel="noopener noreferrer">
                        <Icon name="external" size={15} />
                        Edit in Developer Console
                      </a>
                    </Button>
                    <Button asChild variant="ghost" size="sm">
                      <Link href="/docs/developers">
                        <Icon name="book" size={15} />
                        Developer guide
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          ) : loading ? (
            <Skeleton className="h-96" />
          ) : null}
        </div>
      )}
    </div>
  );
}
