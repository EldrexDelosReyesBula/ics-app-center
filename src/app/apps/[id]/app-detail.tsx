"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Icon } from "@/components/lyra/icon";
import { useSession } from "@/components/providers/auth-provider";
import { useToast } from "@/components/providers/toast-provider";
import { useInstalled } from "@/hooks/use-installed";
import { useInstallCounts } from "@/hooks/use-install-counts";
import { useReviewStats } from "@/hooks/use-reviews";
import { useStoreData } from "@/hooks/use-store-data";
import { useRecordRankSnapshot } from "@/hooks/use-rank-snapshot";
import { previousRankOf, rankApps, rankOfApp } from "@/lib/ranking";
import { AppCard } from "@/components/store/app-card";
import { BadgedAppLogo } from "@/components/store/app-logo";
import { CapabilityBadges, TrustBadgeChipButton, VisibilityBadge } from "@/components/store/badges";
import { ReviewsSection } from "@/components/store/reviews";
import { EmptyState } from "@/components/store/empty-state";
import { InstallButton } from "@/components/store/install-button";
import { ReportDialog } from "@/components/store/report-dialog";
import { ScopeList } from "@/components/store/scope-list";
import { OnepassPrivacyNotice } from "@/components/store/privacy-notice";
import { ScreenshotGallery } from "@/components/store/screenshots";
import { ListingAbout } from "@/components/store/listing-about";
import { ListingAnalytics } from "@/components/store/listing-analytics";
import { onepassBaseUrl } from "@/lib/env";
import { enrichApps, isAdminSystemApp, visibilityLabel } from "@/lib/store";
import { cn, formatDate, initials, isSafeHttpUrl } from "@/lib/utils";
import type { EnrichedApp, PublicApp } from "@/lib/types";

function ExternalLinkRow({ label, url, fallback }: { label: string; url: string | null; fallback: string }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <span className="text-sm font-medium">{label}</span>
      {isSafeHttpUrl(url) ? (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-sm text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md px-1"
        >
          Open
          <Icon name="external" size={14} />
        </a>
      ) : (
        <span className="text-sm text-muted-foreground">{fallback}</span>
      )}
    </div>
  );
}

export function AppDetail({ initialApp }: { initialApp: PublicApp }) {
  const store = useStoreData();
  const session = useSession();
  const { installedIds, forgetInstall } = useInstalled();
  const connectCounts = useInstallCounts();
  const reviewStats = useReviewStats();
  const { toast } = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const app: EnrichedApp = React.useMemo(() => {
    const found = store.apps.find((entry) => entry.id === initialApp.id);
    if (found) return found;
    // Before the catalog hydrates, render from the server-fetched payload.
    return enrichApps([initialApp], [], [], [])[0];
  }, [store.apps, initialApp]);

  const isAdmin = session.user?.isAdmin === true;
  const installed = installedIds.has(app.id);
  const [permissionsOpen, setPermissionsOpen] = React.useState(true);

  // Start collapsed on small screens so the listing leads; desktop stays open.
  React.useEffect(() => {
    if (window.matchMedia("(max-width: 639px)").matches) setPermissionsOpen(false);
  }, []);
  const connectCount = connectCounts[app.id] ?? 0;

  // Chart ranks (same ordering as the home Top Apps chart). Previous =
  // most recent pre-today snapshot stored on this device.
  const rankedApps = React.useMemo(
    () => rankApps(store.visibleApps, reviewStats, connectCounts),
    [store.visibleApps, reviewStats, connectCounts],
  );
  useRecordRankSnapshot(rankedApps, !store.isLoading && store.visibleApps.length > 0);
  const currentRank = rankOfApp(rankedApps, app.id);
  const previous = React.useMemo(() => previousRankOf(app.id), [app.id]);
  const rankDelta = previous.kind === "rank" && currentRank !== null ? previous.rank - currentRank : null;
  const connectedToastShown = React.useRef(false);

  React.useEffect(() => {
    if (searchParams.get("connected") === "1" && !connectedToastShown.current) {
      connectedToastShown.current = true;
      toast(`${app.name} is connected. Find it under Connected apps.`);
      router.replace(pathname, { scroll: false });
    }
  }, [app.name, pathname, router, searchParams, toast]);

  const similar = React.useMemo(() => {
    const pool = store.visibleApps.filter((entry) => entry.id !== app.id);
    const sameCategory = app.storeCategorySlug
      ? pool.filter((entry) => entry.storeCategorySlug === app.storeCategorySlug)
      : [];
    const sameVisibility = pool.filter((entry) => entry.storeVisibility === app.storeVisibility);
    const merged = [...sameCategory, ...sameVisibility.filter((entry) => !sameCategory.includes(entry))];
    return merged.slice(0, 3);
  }, [app.id, app.storeCategorySlug, app.storeVisibility, store.visibleApps]);

  if (app.hiddenInStore && !isAdmin) {
    return (
      <div className="container py-12">
        <EmptyState
          icon="eye"
          title="This app is not listed"
          description="ICS admins have hidden this listing in the App Center. It may still exist in OnePass for its existing users."
        >
          <Button asChild>
            <Link href="/">Back to storefront</Link>
          </Button>
        </EmptyState>
      </div>
    );
  }

  const descriptionParagraphs = (app.description ?? "").split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const sensitiveCount = app.scopes.length;

  return (
    <div className="container space-y-6 py-8 sm:py-10">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 rounded-xl text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Icon name="back" size={16} />
        Back to storefront
      </Link>

      {app.hiddenInStore && isAdmin ? (
        <div role="note" className="flex items-center gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
          <Icon name="eye" size={20} className="shrink-0 text-amber-600 dark:text-amber-400" />
          <p>
            <strong>Hidden in store.</strong> Only admins can see this preview. Visitors see a “not listed” page.
          </p>
        </div>
      ) : null}

      {searchParams.get("connected") === "1" ? (
        <div role="status" className="flex items-center gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm">
          <Icon name="check" size={20} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
          <p>
            <strong>Connected.</strong> OnePass consent completed. Manage it anytime under{" "}
            <Link href="/connected" className="font-medium text-primary underline underline-offset-4">
              Connected apps
            </Link>
            .
          </p>
        </div>
      ) : null}

      {/* Header */}
      <Card className="overflow-hidden">
        <CardContent className="p-6 sm:p-8">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
            <BadgedAppLogo app={app} className="size-24 sm:size-28" textClassName="text-3xl" />
            <div className="min-w-0 flex-1 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <TrustBadgeChipButton app={app} />
                <VisibilityBadge app={app} />
                <CapabilityBadges app={app} />
                {app.featured ? (
                  <Badge variant="gold">
                    <Icon name="star" size={14} weight="fill" /> Featured
                  </Badge>
                ) : null}
              </div>
              <h1 className="font-display text-3xl font-bold leading-tight tracking-tight sm:text-4xl">{app.name}</h1>
              <p className="text-[15px] text-muted-foreground">
                by <span className="font-medium text-foreground">{app.developer.name ?? "ICS developer"}</span>
                {app.storeCategoryName ? (
                  <>
                    {" · "}
                    <Link href="/" className="underline-offset-4 hover:text-primary hover:underline">
                      {app.storeCategoryName}
                    </Link>
                  </>
                ) : null}
                {app.tags.length > 0 ? ` · ${app.tags.join(", ")}` : ""}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <InstallButton app={app} installed={installed} />
                {installed ? (
                  <Button asChild variant="outline">
                    <a href={`${onepassBaseUrl}/onepass/apps`} target="_blank" rel="noopener noreferrer">
                      <Icon name="plugs" size={16} />
                      Manage in OnePass
                    </a>
                  </Button>
                ) : null}
                {/* One open action only: when connected, InstallButton already
                    shows "Open app"; this fills the not-connected case. */}
                {!installed && isSafeHttpUrl(app.homepage_url) ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => window.open(app.homepage_url as string, "_blank", "noopener,noreferrer")}
                  >
                    <Icon name="external" size={16} />
                    Open app site
                  </Button>
                ) : null}
                {/* Keyed by account: an identity change remounts with a clean draft */}
                <ReportDialog key={`report:${session.user?.userHash ?? "anon"}`} app={app} />
                {installed ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-muted-foreground hover:text-destructive"
                    onClick={() => void forgetInstall(app.id, app.name)}
                  >
                    Forget on this device
                  </Button>
                ) : null}
              </div>
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Icon name="lock" size={14} />
                  Connecting asks OnePass for consent first. This store never receives the app’s access token.
                </span>
                <span className="inline-flex items-center gap-1.5" aria-live="polite">
                  <Icon name="users" size={14} />
                  {connectCount > 0
                    ? `${connectCount.toLocaleString()} user${connectCount === 1 ? "" : "s"} connected`
                    : "No connections yet through the App Center"}
                </span>
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {app.storeScreenshots.length > 0 ? (
        <ScreenshotGallery screenshots={app.storeScreenshots} appName={app.name} />
      ) : null}

      {isAdminSystemApp(app) ? (
        <div role="note" className="flex gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-5">
          <Icon name="shield" size={24} className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
          <div>
            <h2 className="font-display text-base font-semibold">Admin system access</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              OnePass marks this as an administrator system. Only ICS admin accounts can connect, and tool-operator
              actions inside it are audited by OnePass. If you are not an admin, you can review this listing but
              connecting stays disabled.
            </p>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>About this app</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-[15px] leading-relaxed text-muted-foreground">
              {app.storeAboutMarkdown ? (
                <ListingAbout markdown={app.storeAboutMarkdown} />
              ) : descriptionParagraphs.length > 0 ? (
                descriptionParagraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)
              ) : (
                <p>The developer has not added a description yet. Check the app site or its privacy policy for details.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <CardTitle>Permissions it will receive</CardTitle>
                  <CardDescription>
                    Declared in OnePass. You review this exact list on the OnePass consent screen before anything is
                    connected. {sensitiveCount > 0 ? `${app.scopes.length} scope${app.scopes.length === 1 ? "" : "s"} declared.` : ""}
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="shrink-0"
                  aria-expanded={permissionsOpen}
                  aria-controls="app-permissions"
                  onClick={() => setPermissionsOpen((value) => !value)}
                >
                  {permissionsOpen ? "Hide" : "Show"}
                  <Icon name="chevronDown" size={15} className={cn("transition-transform duration-300 ease-spring", permissionsOpen && "rotate-180")} />
                </Button>
              </div>
            </CardHeader>
            {permissionsOpen ? (
              <CardContent id="app-permissions" className="animate-fade-in-up">
                <ScopeList scopes={app.scopes} />
                <Separator className="my-4" />
                <p className="text-[13px] leading-relaxed text-muted-foreground">
                  Revoking any of these later takes one click in OnePass → Connected apps. The App Center keeps no copy
                  of third-party tokens.
                </p>
              </CardContent>
            ) : null}
          </Card>

          {/* Keyed by account: drafts/prefills never cross an account switch */}
          <ReviewsSection key={`reviews:${session.user?.userHash ?? "anon"}`} app={app} />

          {similar.length > 0 ? (
            <section aria-labelledby="similar-heading" className="space-y-3">
              <h2 id="similar-heading" className="font-display text-xl font-semibold tracking-tight">
                Similar apps
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {similar.map((entry) => (
                  <AppCard key={entry.id} app={entry} installed={installedIds.has(entry.id)} showCategory={false} connectCount={connectCounts[entry.id]} reviewStats={reviewStats[entry.id]} />
                ))}
              </div>
            </section>
          ) : null}
        </div>

        <div className="space-y-6">
          <Card className="aside-card">
            <CardHeader>
              <CardTitle>Developer &amp; team</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3">
                <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 font-display text-sm font-bold text-primary" aria-hidden="true">
                  {initials(app.developer.name ?? "ICS")}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-medium">{app.developer.name ?? "ICS developer"}</p>
                  <p className="text-[13px] text-muted-foreground">
                    {app.developer.is_verified ? "Verified institutional email" : "Email not verified in OnePass"}
                  </p>
                </div>
                {app.developer.is_verified ? <Icon name="verified" size={20} className="ml-auto text-primary" /> : null}
              </div>

              <Separator />

              <div>
                <h3 className="mb-2 text-sm font-medium">Collaborators</h3>
                {app.collaborators.length > 0 ? (
                  <ul className="space-y-2">
                    {app.collaborators.map((person, index) => (
                      <li key={`${person.name}-${index}`} className="flex items-center gap-2.5">
                        <span className="flex size-8 items-center justify-center rounded-lg bg-muted font-display text-xs font-bold" aria-hidden="true">
                          {initials(person.name)}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-sm">{person.name}</span>
                        <Badge variant="outline" className="capitalize">
                          {person.role}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted-foreground">Solo developer — no additional collaborators listed.</p>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="aside-card">
            <CardHeader>
              <CardTitle>Links</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-border">
              <ExternalLinkRow label="Homepage" url={app.homepage_url} fallback="Not provided" />
              <ExternalLinkRow label="Privacy policy" url={app.privacy_policy_url} fallback="Not provided" />
              <ExternalLinkRow label="Terms of use" url={app.terms_url} fallback="Not provided" />
              <OnepassPrivacyNotice app={app} variant="inline" className="mt-2.5" />
            </CardContent>
          </Card>

          <Card className="aside-card">
            <CardHeader>
              <CardTitle>Listing details</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="space-y-2.5 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Visibility</dt>
                  <dd className="font-medium">{visibilityLabel(app.storeVisibility)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Category</dt>
                  <dd className="font-medium">{app.storeCategoryName ?? "Uncategorized"}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Status in OnePass</dt>
                  <dd className="font-medium capitalize">{app.status ?? "Active listing"}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Users connected</dt>
                  <dd className="font-medium">{connectCount.toLocaleString()}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Current rank</dt>
                  <dd className="font-medium">{store.isLoading ? "—" : currentRank !== null ? `#${currentRank}` : "Not ranked"}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Previous rank</dt>
                  <dd className="font-medium" title={previous.kind === "rank" ? `Chart from ${formatDate(previous.date)}` : undefined}>
                    {previous.kind === "rank" ? (
                      <>
                        #{previous.rank}
                        {rankDelta !== null && rankDelta > 0 ? (
                          <span className="ml-1.5 inline-flex items-center gap-0.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                            <Icon name="trend" size={14} weight="bold" aria-hidden />
                            {rankDelta}
                          </span>
                        ) : rankDelta !== null && rankDelta < 0 ? (
                          <span className="ml-1.5 inline-flex items-center gap-0.5 text-xs font-semibold text-destructive">
                            <Icon name="trendDown" size={14} weight="bold" aria-hidden />
                            {Math.abs(rankDelta)}
                          </span>
                        ) : rankDelta === 0 ? (
                          <span className="ml-1.5 text-xs font-normal text-muted-foreground">no change</span>
                        ) : null}
                      </>
                    ) : previous.kind === "new" ? (
                      "New"
                    ) : (
                      "—"
                    )}
                  </dd>
                </div>
                {app.created_at ? (
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Listed</dt>
                    <dd className="font-medium">{formatDate(app.created_at)}</dd>
                  </div>
                ) : null}
                <div className="space-y-1 pt-1">
                  <dt className="text-muted-foreground">Public app ID</dt>
                  <dd>
                    <code className={cn("block break-all rounded-lg bg-muted px-2.5 py-1.5 font-mono text-xs")}>{app.id}</code>
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>
        </div>
      </div>

      <ListingAnalytics appId={app.id} appName={app.name} />

      {store.isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3" aria-hidden="true">
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      ) : null}
    </div>
  );
}
