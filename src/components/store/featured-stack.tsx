"use client";

import * as React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/lyra/icon";
import { BadgedAppLogo } from "./app-logo";
import { CapabilityBadges, ConnectCount } from "./badges";
import { InstallButton } from "./install-button";
import { RatingSummary } from "./reviews";
import { publicDescription } from "@/lib/store";
import { clampText, cn } from "@/lib/utils";
import type { EnrichedApp, ReviewStats } from "@/lib/types";

/** Seconds each featured pick stays in the hero before switching. */
const ROTATE_MS = 5000;

/**
 * Featured rail: the active pick rendered as a CardShell-style stacked card
 * (layered sheets behind the hero surface), with the remaining picks as a
 * compact list. The hero auto-rotates through every featured app on a
 * timeline (pause on hover/focus/hidden tab; static under reduced-motion);
 * clicking a dot or the dedicated Preview button jumps to that pick. Only
 * Firestore-featured apps appear here — when nothing is featured the
 * section is hidden rather than filled with invented picks.
 */
export function FeaturedStack({
  apps,
  installedIds,
  connectCounts,
  reviewStats,
}: {
  apps: EnrichedApp[];
  installedIds: Set<string>;
  connectCounts?: Record<string, number>;
  reviewStats?: Record<string, ReviewStats>;
}) {
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [paused, setPaused] = React.useState(false);
  const [reduceMotion, setReduceMotion] = React.useState(false);

  React.useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduceMotion(query.matches);
    const onChange = (event: MediaQueryListEvent) => setReduceMotion(event.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  const count = apps.length;
  const active = count > 0 ? activeIndex % count : 0;

  React.useEffect(() => {
    if (count < 2 || paused || reduceMotion) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setActiveIndex((index) => (index + 1) % count);
    }, ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [count, paused, reduceMotion, active]);

  if (count === 0) return null;
  const hero = apps[active];
  const heroCount = connectCounts?.[hero.id] ?? 0;
  const heroDescription = publicDescription(hero);
  // Remaining picks in rotation order (next up first), capped like before.
  const others = apps
    .map((app, index) => ({ app, index }))
    .filter(({ index }) => index !== active)
    .sort((a, b) => (a.index - active + count) % count - ((b.index - active + count) % count))
    .slice(0, 4);

  return (
    <div
      className="grid grid-cols-1 gap-6 lg:grid-cols-5 lg:items-stretch"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <div className="relative min-w-0 lg:col-span-3">
        {/* Stacked sheets behind the hero surface (CardShell effect). */}
        <div aria-hidden="true" className="absolute inset-0 translate-y-2 rotate-[0.6deg] rounded-xl bg-primary/25" />
        <div aria-hidden="true" className="absolute inset-0 translate-y-1 -rotate-[0.4deg] rounded-xl bg-zinc-200 dark:bg-zinc-800/80" />
        <article className="relative flex h-full min-h-[430px] flex-col overflow-hidden rounded-xl border-2 border-primary/35 bg-white p-5 text-zinc-950 shadow-xl ring-1 ring-primary/10 transition-transform duration-500 ease-spring hover:-translate-y-1 dark:border-primary/45 dark:bg-zinc-950 dark:text-zinc-50 sm:min-h-[420px] sm:p-6 lg:h-[480px] lg:min-h-0 lg:p-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 size-64 animate-float rounded-full bg-primary/15 blur-3xl dark:bg-primary/40"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-32 -left-16 size-56 rounded-full bg-[#d4af37]/15 blur-3xl"
          />
          <div key={hero.id} className="animate-spring-pop relative flex flex-1 flex-col gap-4">
            <div className="flex items-start justify-between gap-4">
              <BadgedAppLogo app={hero} className="size-20 border-zinc-700" textClassName="text-2xl" />
              <Badge className="bg-[#d4af37] text-zinc-950 shadow-sm hover:bg-[#d4af37]/90">
                <Icon name="star" size={14} weight="fill" />
                Featured
              </Badge>
            </div>
            <div className="min-h-[76px]">
              <h3 className="line-clamp-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
                <Link href={`/apps/${encodeURIComponent(hero.id)}`} className="decoration-[#d4af37] decoration-2 underline-offset-4 hover:underline">
                  {hero.name}
                </Link>
              </h3>
              <p className="mt-1 truncate text-sm text-zinc-600 dark:text-zinc-400">
                by {hero.developer.name ?? "ICS developer"}
                {hero.storeCategoryName ? ` · ${hero.storeCategoryName}` : ""}
              </p>
            </div>
            <p className="line-clamp-3 min-h-[4.5rem] max-w-xl text-[15px] leading-relaxed text-zinc-700 dark:text-zinc-300">
              {clampText(heroDescription, 260) || "No description provided by the developer yet."}
            </p>
            <div className="min-h-[34px]">
              <CapabilityBadges app={hero} />
            </div>
            <div className="mt-auto space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <InstallButton app={hero} installed={installedIds.has(hero.id)} />
                <RatingSummary stats={reviewStats?.[hero.id]} />
                {heroCount > 0 ? (
                  <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-zinc-700 dark:text-zinc-300">
                    <Icon name="users" size={15} aria-hidden />
                    {heroCount === 1 ? "1 connected" : `${heroCount.toLocaleString()} connected`}
                  </span>
                ) : null}
              </div>
              {count > 1 ? (
                    <div className="flex items-center gap-1" role="group" aria-label="Featured picks">
                  {apps.map((app, index) => (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => setActiveIndex(index)}
                      aria-label={`Show ${app.name}`}
                      aria-current={index === active ? "true" : undefined}
                      className="flex size-10 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4af37] focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          "block h-2 rounded-full transition-[width] duration-500 ease-spring",
                          index === active ? "w-7 bg-[#d4af37]" : "w-2 bg-zinc-900/20 hover:bg-zinc-900/40 dark:bg-white/30 dark:hover:bg-white/60",
                        )}
                      />
                    </button>
                  ))}
                  <span className="ml-1 text-[11px] font-medium tabular-nums text-zinc-500 dark:text-zinc-500" aria-hidden="true">
                    {active + 1}/{count}
                  </span>
                </div>
              ) : null}
            </div>
          </div>
        </article>
      </div>

      {others.length > 0 ? (
        <ul className="flex min-w-0 flex-col gap-3 lg:col-span-2 lg:h-[480px]" aria-label="More featured apps">
          {others.map(({ app, index }) => (
            <li key={app.id} className="min-w-0 flex-1">
              <article className="lift flex h-full min-h-[92px] min-w-0 items-center gap-3 overflow-hidden rounded-xl border border-primary/20 bg-card p-3.5 shadow-sm hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md sm:gap-4 sm:p-4">
                <Link
                  href={`/apps/${encodeURIComponent(app.id)}`}
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:gap-4"
                  aria-label={`Open ${app.name}`}
                >
                  <BadgedAppLogo app={app} className="size-12" />
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-1 font-display text-[15px] font-semibold">{app.name}</span>
                    <span className="block truncate text-[13px] text-muted-foreground">
                      {app.developer.name ?? "ICS developer"}
                      {app.developer.is_verified ? " · Verified by ICS" : ""}
                    </span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                      <ConnectCount count={connectCounts?.[app.id]} className="text-xs" />
                      <RatingSummary stats={reviewStats?.[app.id]} />
                    </span>
                  </span>
                </Link>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <InstallButton app={app} installed={installedIds.has(app.id)} compact />
                  <button
                    type="button"
                    onClick={() => setActiveIndex(index)}
                    className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label={`Preview ${app.name} in the featured spot`}
                  >
                    <Icon name="eye" size={13} aria-hidden />
                    Preview
                  </button>
                </div>
              </article>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
