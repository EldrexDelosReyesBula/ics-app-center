import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/lyra/icon";
import { AppLogo } from "./app-logo";
import { CapabilityBadges, ConnectCount, OnePassBadge, TrustBadge, TrustBadgeSeal } from "./badges";
import { InstallButton } from "./install-button";
import { RatingSummary } from "./reviews";
import { clampText } from "@/lib/utils";
import type { EnrichedApp, ReviewStats } from "@/lib/types";

/**
 * Featured rail: the top pick rendered as a CardShell-style stacked card
 * (layered sheets behind the hero surface), with the remaining picks as a
 * compact list. Only Firestore-featured apps appear here — when nothing is
 * featured the section is hidden rather than filled with invented picks.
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
  if (apps.length === 0) return null;
  const [hero, ...rest] = apps;
  const heroCount = connectCounts?.[hero.id] ?? 0;

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="relative lg:col-span-3">
        {/* Stacked sheets behind the hero surface (CardShell effect). */}
        <div aria-hidden="true" className="absolute inset-0 translate-y-2 rotate-[0.6deg] rounded-xl bg-primary/25" />
        <div aria-hidden="true" className="absolute inset-0 translate-y-1 -rotate-[0.4deg] rounded-xl bg-zinc-800/80" />
        <article className="hero-sheen rim-card relative h-full overflow-hidden rounded-xl border border-zinc-700/60 bg-zinc-950 p-6 text-zinc-50 shadow-xl transition-transform duration-500 ease-spring hover:-translate-y-1 sm:p-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 size-64 animate-float rounded-full bg-primary/40 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-32 -left-16 size-56 rounded-full bg-[#d4af37]/15 blur-3xl"
          />
          <div className="relative flex flex-col gap-5">
            <div className="flex items-start justify-between gap-4">
              <AppLogo name={hero.name} logoUrl={hero.logo_url} appId={hero.id} className="size-20 border-zinc-700" textClassName="text-2xl" />
              <Badge className="bg-[#d4af37] text-zinc-950 shadow-sm hover:bg-[#d4af37]/90">
                <Icon name="star" size={14} weight="fill" />
                Featured
              </Badge>
            </div>
            <div>
              <h3 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
                <Link href={`/apps/${encodeURIComponent(hero.id)}`} className="decoration-[#d4af37] decoration-2 underline-offset-4 hover:underline">
                  {hero.name}
                </Link>
              </h3>
              <p className="mt-1 text-sm text-zinc-400">
                by {hero.developer.name ?? "ICS developer"}
                {hero.storeCategoryName ? ` · ${hero.storeCategoryName}` : ""}
              </p>
            </div>
            <p className="max-w-xl text-[15px] leading-relaxed text-zinc-300">
              {clampText(hero.description, 260) || "No description provided by the developer yet."}
            </p>
            <CapabilityBadges app={hero} />
            <div className="flex flex-wrap items-center gap-3">
              <InstallButton app={hero} installed={installedIds.has(hero.id)} />
              <TrustBadge app={hero} size="md" />
              <OnePassBadge appId={hero.id} variant="inline" className="h-7 rounded-md bg-white/95 shadow-sm" />
              <RatingSummary stats={reviewStats?.[hero.id]} />
              {heroCount > 0 ? (
                <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-zinc-300">
                  <Icon name="users" size={15} aria-hidden />
                  {heroCount === 1 ? "1 connected" : `${heroCount.toLocaleString()} connected`}
                </span>
              ) : null}
            </div>
          </div>
        </article>
      </div>

      {rest.length > 0 ? (
        <ul className="flex flex-col gap-3 lg:col-span-2" aria-label="More featured apps">
          {rest.slice(0, 4).map((app) => (
            <li key={app.id}>
              <article className="rim-card sheen flex items-center gap-4 overflow-hidden rounded-xl border bg-card p-4 shadow-sm transition-all duration-300 ease-spring hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md">
                <AppLogo name={app.name} logoUrl={app.logo_url} appId={app.id} className="size-12" />
                <div className="min-w-0 flex-1">
                  <h4 className="flex items-center gap-1.5 truncate font-display text-[15px] font-semibold">
                    <Link href={`/apps/${encodeURIComponent(app.id)}`} className="truncate underline-offset-4 hover:text-primary hover:underline">
                      {app.name}
                    </Link>
                    <TrustBadgeSeal app={app} className="size-[18px]" />
                  </h4>
                  <p className="truncate text-[13px] text-muted-foreground">
                    {app.developer.name ?? "ICS developer"}
                    {app.developer.is_verified ? " · Verified by ICS" : ""}
                  </p>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                    <ConnectCount count={connectCounts?.[app.id]} className="text-xs" />
                    <RatingSummary stats={reviewStats?.[app.id]} />
                  </span>
                </div>
                <InstallButton app={app} installed={installedIds.has(app.id)} compact />
              </article>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
