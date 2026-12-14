"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Icon } from "@/components/lyra/icon";
import { useSession } from "@/components/providers/auth-provider";
import { useInstalled } from "@/hooks/use-installed";
import { useInstallCounts } from "@/hooks/use-install-counts";
import { useReviewStats } from "@/hooks/use-reviews";
import { useStoreData } from "@/hooks/use-store-data";
import { AppCard } from "@/components/store/app-card";
import { BadgedAppLogo } from "@/components/store/app-logo";
import { EmptyState } from "@/components/store/empty-state";
import { FeaturedStack } from "@/components/store/featured-stack";
import { InstallButton } from "@/components/store/install-button";
import { RatingSummary, Stars } from "@/components/store/reviews";
import { RankCelebration } from "@/components/store/rank-celebration";
import { ConnectCount } from "@/components/store/badges";
import { onepassBaseUrl } from "@/lib/env";
import { visibilityLabel } from "@/lib/store";
import { cn, formatDate } from "@/lib/utils";
import type { EnrichedApp, ReviewStats, Visibility } from "@/lib/types";

type Filter = "all" | `cat:${string}` | `vis:${Visibility}`;
type SortKey = "name-asc" | "name-desc" | "scopes-asc" | "scopes-desc" | "connected-desc" | "rating-desc";

const selectClass =
  "h-10 appearance-none rounded-xl border border-input bg-background py-2 pl-3 pr-9 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background";

function matchesQuery(app: EnrichedApp, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const haystack = [
    app.name,
    app.description ?? "",
    app.developer.name ?? "",
    app.storeCategoryName ?? "",
    ...app.tags,
    ...app.collaborators.map((person) => person.name),
  ]
    .join(" ")
    .toLowerCase();
  return q.split(/\s+/).every((word) => haystack.includes(word));
}

function sortApps(
  apps: EnrichedApp[],
  sort: SortKey,
  connectCounts?: Record<string, number>,
  reviewStats?: Record<string, ReviewStats>,
): EnrichedApp[] {
  const copy = [...apps];
  switch (sort) {
    case "name-desc":
      return copy.sort((a, b) => b.name.localeCompare(a.name));
    case "scopes-asc":
      return copy.sort((a, b) => a.scopes.length - b.scopes.length || a.name.localeCompare(b.name));
    case "scopes-desc":
      return copy.sort((a, b) => b.scopes.length - a.scopes.length || a.name.localeCompare(b.name));
    case "connected-desc":
      return copy.sort(
        (a, b) =>
          (connectCounts?.[b.id] ?? 0) - (connectCounts?.[a.id] ?? 0) || a.name.localeCompare(b.name),
      );
    case "rating-desc":
      return copy.sort(
        (a, b) =>
          (reviewStats?.[b.id]?.average ?? 0) - (reviewStats?.[a.id]?.average ?? 0) ||
          (reviewStats?.[b.id]?.count ?? 0) - (reviewStats?.[a.id]?.count ?? 0) ||
          a.name.localeCompare(b.name),
      );
    default:
      return copy.sort((a, b) => a.name.localeCompare(b.name));
  }
}

function RailCard({ app, meta, connectCount }: { app: EnrichedApp; meta: string; connectCount?: number }) {
  return (
    <Link
      href={`/apps/${encodeURIComponent(app.id)}`}
      className="flex w-64 shrink-0 snap-start items-center gap-3 rounded-xl border bg-card p-3.5 shadow-sm lift hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <BadgedAppLogo app={app} className="size-11" />
      <span className="min-w-0">
        <span className="flex items-center gap-1 font-display text-[15px] font-semibold leading-tight">
          <span className="truncate">{app.name}</span>
        </span>
        <span className="block truncate text-xs text-muted-foreground">{meta}</span>
        <ConnectCount count={connectCount} className="mt-0.5 text-xs" />
      </span>
    </Link>
  );
}

export default function HomePage() {
  const store = useStoreData();
  const session = useSession();
  const { installedIds } = useInstalled();
  const connectCounts = useInstallCounts();
  const reviewStats = useReviewStats();
  const [query, setQuery] = React.useState("");
  const [filter, setFilter] = React.useState<Filter>("all");
  const [sort, setSort] = React.useState<SortKey>("name-asc");

  const signedIn = session.status === "authenticated";
  const isAdmin = session.user?.isAdmin === true;

  const visibleIds = React.useMemo(() => new Set(store.visibleApps.map((app) => app.id)), [store.visibleApps]);
  const lockedCount = React.useMemo(
    () => store.apps.filter((app) => !app.hiddenInStore && !visibleIds.has(app.id)).length,
    [store.apps, visibleIds],
  );

  const verifiedDevCount = React.useMemo(
    () => new Set(store.visibleApps.filter((app) => app.developer.is_verified).map((app) => app.developer.name ?? app.id)).size,
    [store.visibleApps],
  );

  const categoryCounts = React.useMemo(() => {
    const counts = new Map<string, number>();
    store.visibleApps.forEach((app) => {
      if (app.storeCategorySlug) counts.set(app.storeCategorySlug, (counts.get(app.storeCategorySlug) ?? 0) + 1);
    });
    return counts;
  }, [store.visibleApps]);

  const filtered = React.useMemo(() => {
    let list = store.visibleApps;
    if (filter.startsWith("cat:")) {
      const slug = filter.slice(4);
      list = list.filter((app) => app.storeCategorySlug === slug);
    } else if (filter.startsWith("vis:")) {
      const visibility = filter.slice(4) as Visibility;
      list = list.filter((app) => app.storeVisibility === visibility);
    }
    list = list.filter((app) => matchesQuery(app, query));
    return sortApps(list, sort, connectCounts, reviewStats);
  }, [store.visibleApps, filter, query, sort, connectCounts, reviewStats]);

  const isDefaultView = filter === "all" && query.trim() === "";

  // Admin-pinned featured apps win. Until admins pin any, featured picks are
  // derived MATHEMATICALLY from live signals: Bayesian-smoothed rating
  // (prior 3.5 stars, weight 5 — small samples can't dominate), plus review
  // volume and connection reach. Never invented apps.
  const featuredScore = React.useCallback(
    (app: EnrichedApp): number => {
      const stats = reviewStats[app.id];
      const n = stats?.count ?? 0;
      const bayes = ((stats?.average ?? 0) * n + 3.5 * 5) / (n + 5);
      return bayes * 2 + Math.log1p(n) + Math.log1p(connectCounts[app.id] ?? 0) * 0.5;
    },
    [reviewStats, connectCounts],
  );

  const derivedFeatured = React.useMemo<EnrichedApp[]>(() => {
    if (!isDefaultView || store.featuredApps.length > 0) return [];
    return store.visibleApps
      .filter((app) => app.developer.is_verified)
      .sort((a, b) => featuredScore(b) - featuredScore(a) || a.name.localeCompare(b.name))
      .slice(0, 6);
  }, [isDefaultView, store.featuredApps.length, store.visibleApps, featuredScore]);

  // Apple-style chart ranking (full list; chart shows top 5, celebrations
  // use the top 10): rating average, then review count, then connections.
  const rankedApps = React.useMemo(() => {
    if (!isDefaultView) return [];
    return [...store.visibleApps].sort(
      (a, b) =>
        (reviewStats[b.id]?.average ?? 0) - (reviewStats[a.id]?.average ?? 0) ||
        (reviewStats[b.id]?.count ?? 0) - (reviewStats[a.id]?.count ?? 0) ||
        (connectCounts[b.id] ?? 0) - (connectCounts[a.id] ?? 0) ||
        a.name.localeCompare(b.name),
    );
  }, [isDefaultView, store.visibleApps, reviewStats, connectCounts]);

  const topApps = rankedApps.slice(0, 5);

  // Developer celebration: if the signed-in developer owns a top-10 app,
  // congratulate them once per rank (localStorage-dismissed) with a
  // shareable card they can't miss.
  const [celebrationRank, setCelebrationRank] = React.useState<number>(() => {
    try {
      return Number(window.localStorage.getItem("ac:celebrated-rank") ?? "0") || 0;
    } catch {
      return 0;
    }
  });
  const celebratedApp = React.useMemo(() => {
    if (session.status !== "authenticated" || !session.user?.name) return null;
    const myName = session.user.name.trim().toLowerCase();
    const index = rankedApps
      .slice(0, 10)
      .findIndex((app) => (app.developer.name ?? "").trim().toLowerCase() === myName);
    if (index === -1) return null;
    const rank = index + 1;
    if (rank === celebrationRank) return null;
    return { app: rankedApps[index], rank };
  }, [session.status, session.user, rankedApps, celebrationRank]);

  const featuredToShow = store.featuredApps.length > 0 ? store.featuredApps : derivedFeatured;
  const featuredIsPinned = store.featuredApps.length > 0;

  const recentRail = React.useMemo(() => {
    if (!isDefaultView) return [];
    return store.visibleApps
      .filter((app) => app.created_at && !Number.isNaN(new Date(app.created_at).getTime()))
      .sort((a, b) => new Date(b.created_at as string).getTime() - new Date(a.created_at as string).getTime())
      .slice(0, 10);
  }, [isDefaultView, store.visibleApps]);

  const activeCategory = filter.startsWith("cat:")
    ? store.categories.find((category) => category.slug === filter.slice(4))
    : undefined;

  const heading = query.trim()
    ? `${filtered.length} result${filtered.length === 1 ? "" : "s"} for “${query.trim()}”`
    : activeCategory
      ? activeCategory.name
      : filter.startsWith("vis:")
        ? visibilityLabel(filter.slice(4) as Visibility)
        : "All apps";

  const chipClass = (active: boolean) =>
    cn(
      "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium shadow-sm lift active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
      active
        ? "border-primary bg-primary text-primary-foreground"
        : "border-input bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground",
    );

  return (
    <div className="container space-y-12 py-8 sm:py-12">
      {/* Hero */}
      <section aria-labelledby="storefront-heading" className="space-y-5">
        <Badge variant="outline" className="border-primary/30 bg-primary/5 text-primary">
          <Icon name="storefront" size={14} />
          ICS OnePass ecosystem
        </Badge>
        <h1 id="storefront-heading" className="max-w-2xl font-display text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl">
          Every ICS app. One sign-in.
        </h1>
        <p className="max-w-xl text-[17px] leading-relaxed text-muted-foreground">
          Browse tools built for the Integrated Computer Society, check who made them and what they can access,
          then connect with your existing OnePass account. No new passwords here.
        </p>

        <div className="relative max-w-2xl">
          <label htmlFor="store-search" className="sr-only">
            Search apps by name, description, developer, or category
          </label>
          <Icon name="search" size={20} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="store-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search attendance, events, tools…"
            className="h-14 rounded-xl pl-12 pr-12 text-base shadow-sm"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Icon name="close" size={18} />
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-2" aria-label="Storefront summary">
          {store.isLoading ? (
            <>
              <Skeleton className="h-8 w-36 rounded-full" />
              <Skeleton className="h-8 w-44 rounded-full" />
              <Skeleton className="h-8 w-32 rounded-full" />
            </>
          ) : (
            <>
              <Badge variant="secondary" className="px-3 py-1 text-[13px]">
                <Icon name="package" size={14} />
                {store.visibleApps.length} app{store.visibleApps.length === 1 ? "" : "s"} listed
              </Badge>
              <Badge variant="secondary" className="px-3 py-1 text-[13px]">
                <Icon name="verified" size={14} />
                {verifiedDevCount} verified developer{verifiedDevCount === 1 ? "" : "s"}
              </Badge>
              {store.categories.length > 0 ? (
                <Badge variant="secondary" className="px-3 py-1 text-[13px]">
                  <Icon name="grid" size={14} />
                  {store.categories.length} categor{store.categories.length === 1 ? "y" : "ies"}
                </Badge>
              ) : null}
              {lockedCount > 0 ? (
                <Badge variant="outline" className="px-3 py-1 text-[13px] text-muted-foreground">
                  <Icon name="lock" size={14} />
                  {lockedCount} more after sign-in
                </Badge>
              ) : null}
            </>
          )}
        </div>

        {session.consentRequired ? (
          <div role="note" className="flex max-w-2xl flex-wrap items-center gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
            <Icon name="warning" size={20} className="text-amber-600 dark:text-amber-400" />
            <p className="flex-1">
              Your OnePass session is active, but the App Center needs updated permission. Continue to the OnePass
              consent screen to finish signing in.
            </p>
            <Button size="sm" onClick={() => void session.signIn().catch(() => undefined)}>
              Continue sign-in
            </Button>
          </div>
        ) : null}
      </section>

      {/* Featured */}
      {isDefaultView && featuredToShow.length > 0 ? (
        <section aria-labelledby="featured-heading" className="animate-fade-in-up space-y-4">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 id="featured-heading" className="flex items-center gap-2 font-display text-2xl font-semibold tracking-tight">
                <Icon name="star" size={24} className="text-[#b8912a] dark:text-gold" weight="fill" />
                Featured
              </h2>
              <p className="text-sm text-muted-foreground">
                {featuredIsPinned
                  ? "Picked by ICS admins from the live OnePass catalog."
                  : "Verified listings from the OnePass catalog. ICS admins pin featured picks in the admin console."}
              </p>
            </div>
          </div>
          <FeaturedStack apps={featuredToShow} installedIds={installedIds} connectCounts={connectCounts} reviewStats={reviewStats} />
        </section>
      ) : null}

      {/* Top Apps chart (ranked like the App Store) */}
      {isDefaultView && topApps.length > 0 && !store.isLoading ? (
        <section aria-labelledby="top-heading" className="animate-fade-in-up space-y-4">
          <div>
            <h2 id="top-heading" className="flex items-center gap-2 font-display text-2xl font-semibold tracking-tight">
              <Icon name="trend" size={24} className="text-primary" />
              Top Apps
            </h2>
            <p className="text-sm text-muted-foreground">
              Ranked by member ratings, then connections. Tap a rank to preview it in Featured, or open its listing.
            </p>
          </div>
          {/* One column on phones, two chart columns on desktop — rows stay
              readable instead of stretching full-container wide. */}
          <ol className="grid grid-cols-1 gap-2.5 sm:gap-3 lg:grid-cols-2">
            {topApps.map((app, index) => (
              <li
                key={app.id}
                className="flex min-w-0 items-center gap-2.5 rounded-xl border bg-card p-3 shadow-sm transition-colors hover:bg-accent/40 sm:gap-3.5 sm:p-4"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "w-6 shrink-0 text-center font-display text-lg font-bold tabular-nums sm:w-8 sm:text-xl",
                    index === 0 ? "text-[#b8912a] dark:text-gold" : "text-muted-foreground",
                  )}
                >
                  {index + 1}
                </span>
                <span className="shrink-0 self-center">
                  <BadgedAppLogo app={app} className="size-10 sm:size-12" />
                </span>
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/apps/${encodeURIComponent(app.id)}`}
                    className="block truncate font-display text-[15px] font-semibold leading-snug underline-offset-4 hover:text-primary hover:underline"
                    aria-label={`Rank ${index + 1}: ${app.name} details`}
                  >
                    {app.name}
                  </Link>
                  <p className="truncate text-[13px] leading-snug text-muted-foreground">
                    {app.developer.name ?? "ICS developer"}
                    {app.storeCategoryName ? ` · ${app.storeCategoryName}` : ""}
                  </p>
                  {/* Single-line meta: rating + connections never wrap into
                      staggered lines on narrow screens. */}
                  <span className="mt-1 flex min-w-0 flex-nowrap items-center gap-1.5 overflow-hidden sm:gap-2">
                    {reviewStats[app.id] && reviewStats[app.id].count > 0 ? (
                      <span className="shrink-0">
                        <RatingSummary stats={reviewStats[app.id]} />
                      </span>
                    ) : null}
                    <ConnectCount count={connectCounts[app.id]} className="shrink-0 whitespace-nowrap text-xs" />
                  </span>
                </div>
                <span className="shrink-0">
                  <InstallButton app={app} installed={installedIds.has(app.id)} compact />
                </span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {celebratedApp ? (
        <RankCelebration
          app={celebratedApp.app}
          rank={celebratedApp.rank}
          reviewStats={reviewStats[celebratedApp.app.id]}
          connectCount={connectCounts[celebratedApp.app.id]}
          onDismiss={(rank) => {
            setCelebrationRank(rank);
            try {
              window.localStorage.setItem("ac:celebrated-rank", String(rank));
            } catch {
              // Private mode — celebration simply reappears next visit.
            }
          }}
        />
      ) : null}

      {/* Filters */}
      <section aria-label="Filter apps" className="space-y-4">
        <div className="no-scrollbar -mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
          <button type="button" className={chipClass(filter === "all")} aria-pressed={filter === "all"} onClick={() => setFilter("all")}>
            <Icon name="grid" size={16} />
            All apps
            {!store.isLoading ? <span className="opacity-70">{store.visibleApps.length}</span> : null}
          </button>
          {store.categories.map((category) => (
            <button
              key={category.id}
              type="button"
              className={chipClass(filter === `cat:${category.slug}`)}
              aria-pressed={filter === `cat:${category.slug}`}
              onClick={() => setFilter(`cat:${category.slug}`)}
            >
              {category.name}
              {!store.isLoading ? <span className="opacity-70">{categoryCounts.get(category.slug) ?? 0}</span> : null}
            </button>
          ))}
          {(["all", "member_only", "admin_only"] as Visibility[]).map((visibility) => {
            const value = `vis:${visibility}` as Filter;
            const count = store.visibleApps.filter((app) => app.storeVisibility === visibility).length;
            return (
              <button
                key={visibility}
                type="button"
                className={chipClass(filter === value)}
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
              >
                <Icon name={visibility === "admin_only" ? "shield" : visibility === "member_only" ? "lock" : "check"} size={16} />
                {visibilityLabel(visibility)}
                {!store.isLoading ? <span className="opacity-70">{count}</span> : null}
              </button>
            );
          })}
        </div>
        {activeCategory?.description ? <p className="text-sm text-muted-foreground">{activeCategory.description}</p> : null}
      </section>

      {/* Recently added rail (only when OnePass provides dates) */}
      {recentRail.length > 0 ? (
        <section aria-labelledby="recent-heading" className="space-y-3">
          <h2 id="recent-heading" className="flex items-center gap-2 font-display text-xl font-semibold tracking-tight">
            <Icon name="clock" size={22} className="text-primary" />
            Recently added
          </h2>
          <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2">
            {recentRail.map((app) => (
              <RailCard key={app.id} app={app} meta={`Added ${formatDate(app.created_at)}`} connectCount={connectCounts[app.id]} />
            ))}
          </div>
        </section>
      ) : null}

      {/* Results */}
      <section aria-labelledby="results-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="results-heading" className="font-display text-2xl font-semibold tracking-tight" aria-live="polite">
            {heading}
          </h2>
          <div className="flex items-center gap-2">
            <label htmlFor="app-sort" className="text-sm text-muted-foreground">
              Sort
            </label>
            <div className="relative">
              <select id="app-sort" value={sort} onChange={(event) => setSort(event.target.value as SortKey)} className={selectClass}>
                <option value="name-asc">Name A–Z</option>
                <option value="name-desc">Name Z–A</option>
                <option value="connected-desc">Most connected</option>
                <option value="rating-desc">Highest rated</option>
                <option value="scopes-asc">Fewest permissions</option>
                <option value="scopes-desc">Most permissions</option>
              </select>
              <Icon name="chevronDown" size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            </div>
          </div>
        </div>

        {store.isLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading apps">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="space-y-4 rounded-xl border bg-card p-5" aria-hidden="true">
                <div className="flex items-start gap-3">
                  <Skeleton className="size-14 rounded-xl" />
                  <div className="flex-1 space-y-2 pt-1">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-3 w-5/6" />
                  <Skeleton className="h-3 w-2/3" />
                </div>
                <div className="flex items-center justify-between border-t pt-3">
                  <Skeleton className="h-4 w-20" />
                  <Skeleton className="h-9 w-24 rounded-xl" />
                </div>
              </div>
            ))}
          </div>
        ) : store.error ? (
          <EmptyState
            icon="warning"
            title="OnePass catalog is unreachable"
            description={`The storefront loads listings live from OnePass and never shows placeholder apps. ${store.error.message}`}
          >
            <Button type="button" onClick={store.reload}>
              <Icon name="refresh" size={16} />
              Retry
            </Button>
            <Button asChild variant="outline">
              <a href={onepassBaseUrl} target="_blank" rel="noopener noreferrer">
                <Icon name="external" size={16} />
                Open OnePass
              </a>
            </Button>
          </EmptyState>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={query ? "search" : "package"}
            title={query ? "No apps match your search" : "No apps here yet"}
            description={
              query
                ? `Nothing matches “${query.trim()}”. Try a shorter word, or clear the filters below.`
                : lockedCount > 0 && !signedIn
                  ? "The apps in this view need a OnePass sign-in. Sign in to see member and admin listings."
                  : "No apps are visible in this view right now. Developers publish apps through the OnePass Developer Console."
            }
          >
            {query ? (
              <Button type="button" variant="outline" onClick={() => setQuery("")}>
                Clear search
              </Button>
            ) : null}
            {filter !== "all" ? (
              <Button type="button" variant="outline" onClick={() => setFilter("all")}>
                Show all apps
              </Button>
            ) : null}
            {!signedIn && session.signInConfigured ? (
              <Button type="button" onClick={() => void session.signIn().catch(() => undefined)}>
                <Icon name="signIn" size={16} />
                Sign in with OnePass
              </Button>
            ) : null}
          </EmptyState>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((app, index) => (
              <div
                key={app.id}
                className="animate-fade-in-up"
                style={{ animationDelay: `${Math.min(index, 11) * 45}ms` }}
              >
                <AppCard app={app} installed={installedIds.has(app.id)} connectCount={connectCounts[app.id]} reviewStats={reviewStats[app.id]} />
              </div>
            ))}
          </div>
        )}

        {store.fetchedAt && !store.isLoading ? (
          <p className="text-center text-xs text-muted-foreground">
            Catalog refreshed {formatDate(store.fetchedAt)} from OnePass · listings update automatically when
            developers publish changes.
          </p>
        ) : null}
      </section>

      {/* Contribute / join band */}
      <section aria-labelledby="contribute-heading" className="space-y-4">
        <div>
          <h2 id="contribute-heading" className="font-display text-2xl font-semibold tracking-tight">
            Build. Join. Contribute.
          </h2>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">
            This storefront only works because ICS students build for it. Ship a tool, join the ecosystem, or extend
            OnePass itself — everything below takes minutes to start.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="flex flex-col rounded-xl border bg-card p-6 shadow-sm lift hover:-translate-y-1 hover:border-primary/40 hover:shadow-md">
            <span className="flex size-12 items-center justify-center rounded-xl bg-primary/15 text-primary ring-1 ring-primary/25">
              <Icon name="hammer" size={22} />
            </span>
            <h3 className="mt-4 font-display text-lg font-semibold tracking-tight">Build for the ecosystem</h3>
            <p className="mt-1.5 flex-1 text-sm leading-relaxed text-muted-foreground">
              Register your tool in OnePass and publish it — it appears in this store automatically, with your
              verified developer badge and declared permissions. No separate store upload.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button asChild size="sm">
                <a href={`${onepassBaseUrl}/developer`} target="_blank" rel="noopener noreferrer">
                  <Icon name="hammer" size={15} />
                  Open Developer Console
                </a>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link href="/docs/developers">
                  <Icon name="book" size={15} />
                  Developer guide
                </Link>
              </Button>
            </div>
          </div>

          <div className="flex flex-col rounded-xl border bg-card p-6 shadow-sm lift hover:-translate-y-1 hover:border-primary/40 hover:shadow-md">
            <span className="flex size-12 items-center justify-center rounded-xl bg-primary/15 text-primary ring-1 ring-primary/25">
              <Icon name="idCard" size={22} />
            </span>
            <h3 className="mt-4 font-display text-lg font-semibold tracking-tight">Join ICS on OnePass</h3>
            <p className="mt-1.5 flex-1 text-sm leading-relaxed text-muted-foreground">
              OnePass is your single sign-in for ICS tools — check-ins, events, and member services with one account
              and a digital ID you control.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button asChild size="sm">
                <a href={`${onepassBaseUrl}/onepass`} target="_blank" rel="noopener noreferrer">
                  <Icon name="idCard" size={15} />
                  Open member portal
                </a>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link href="/docs/getting-started">
                  <Icon name="home" size={15} />
                  Getting started
                </Link>
              </Button>
            </div>
          </div>

          <div className="flex flex-col rounded-xl border bg-card p-6 shadow-sm lift hover:-translate-y-1 hover:border-primary/40 hover:shadow-md">
            <span className="flex size-12 items-center justify-center rounded-xl bg-primary/15 text-primary ring-1 ring-primary/25">
              <Icon name="plugs" size={22} />
            </span>
            <h3 className="mt-4 font-display text-lg font-semibold tracking-tight">Extend OnePass</h3>
            <p className="mt-1.5 flex-1 text-sm leading-relaxed text-muted-foreground">
              Add CardShell widgets to the admin dashboard, run tools as an operator, or wire events through the
              webhook and MCP surfaces — OnePass is built to be extended.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button asChild size="sm" variant="outline">
                <Link href="/docs/developers">
                  <Icon name="book" size={15} />
                  Widgets, operators &amp; webhooks
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link href="/docs/mcp">
                  <Icon name="cpu" size={15} />
                  MCP server guide
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
