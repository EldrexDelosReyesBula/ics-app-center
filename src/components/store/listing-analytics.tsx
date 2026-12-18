"use client";

import * as React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Icon } from "@/components/lyra/icon";
import { currentAccessToken } from "@/components/providers/auth-provider";
import { cn } from "@/lib/utils";
import type { AppAnalytics } from "@/lib/types";

const MONTH_LABEL = new Intl.DateTimeFormat("en-PH", { month: "short" });
const MONTH_YEAR_LABEL = new Intl.DateTimeFormat("en-PH", { month: "short", year: "numeric" });

function monthLabel(month: string, withYear = false): string {
  const date = new Date(`${month}-01T00:00:00`);
  if (Number.isNaN(date.getTime())) return month;
  return withYear ? MONTH_YEAR_LABEL.format(date) : MONTH_LABEL.format(date);
}

function Stat({ label, value, hint }: { label: string; value: number; hint: string }) {
  return (
    <div className="rounded-xl border bg-card p-3">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-display text-xl font-bold tabular-nums tracking-tight">{value.toLocaleString()}</dd>
      <p className="text-[11px] leading-snug text-muted-foreground">{hint}</p>
    </div>
  );
}

/**
 * Private listing analytics for the developer who owns this app. Rendered only
 * inside Developer Studio; the API requires the owner's OnePass bearer token.
 * Counted with hashed identifiers only and deduplicated per visitor per day.
 */
export function ListingAnalytics({ appId, appName }: { appId: string; appName: string }) {
  const [data, setData] = React.useState<AppAnalytics | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setData(null);

    void (async () => {
      try {
        const token = await currentAccessToken();
        if (!token) {
          if (!cancelled) setError("Sign in with OnePass again to view listing analytics.");
          return;
        }
        const response = await fetch(`/api/apps/${encodeURIComponent(appId)}/analytics`, {
          cache: "no-store",
          headers: { Authorization: `Bearer ${token}` },
        });
        const body = (await response.json().catch(() => null)) as { data?: AppAnalytics; message?: string } | null;
        if (cancelled) return;
        if (!response.ok || !body?.data) {
          setError(body?.message ?? "Listing analytics are available only to this app's developer.");
          return;
        }
        setData(body.data);
      } catch {
        if (!cancelled) setError("Could not load listing analytics right now.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [appId]);

  const monthly = data?.monthly ?? [];
  const max = Math.max(1, ...monthly.map((entry) => entry.views));
  const years = data?.yearly ?? [];
  const hasData = (data?.totalViews ?? 0) > 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Icon name="trend" size={18} className="text-primary" />
          Listing analytics
        </CardTitle>
        <CardDescription>
          Private to you: visits to your public App Center listing, deduplicated per visitor per day. Counters are
          never shown on the public listing.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {loading ? (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3" aria-label="Loading listing analytics">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="skeleton h-20" />
            ))}
          </div>
        ) : error ? (
          <p className="rounded-xl border bg-muted/40 p-3 text-sm text-muted-foreground">{error}</p>
        ) : (
          <>
            <dl className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <Stat label="Listing visits" value={data?.totalViews ?? 0} hint="All visitors, deduplicated per day" />
              <Stat label="Members signed in" value={data?.signedInViews ?? 0} hint="Visits with a OnePass session" />
              <Stat label="Unique members" value={data?.uniqueSignedInUsers ?? 0} hint="Distinct signed-in accounts" />
            </dl>

            {hasData ? (
              <>
                <div>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Last 12 months</p>
                    <p className="text-xs tabular-nums text-muted-foreground">
                      {data?.guestViews ?? 0} guest visits
                    </p>
                  </div>
                  <div className="flex h-28 items-end gap-1.5" role="img" aria-label={`Monthly visits for ${appName}`}>
                    {monthly.map((entry) => {
                      const height = entry.views > 0 ? 12 + Math.round((entry.views / max) * 88) : 2;
                      return (
                        <div key={entry.month} className="flex min-w-0 flex-1 flex-col items-center gap-1">
                          <span
                            className={cn(
                              "w-full rounded-t-md transition-colors",
                              entry.views > 0 ? "bg-primary/80 hover:bg-primary" : "bg-muted",
                            )}
                            style={{ height: `${height}%` }}
                            title={`${monthLabel(entry.month, true)}: ${entry.views} visit${entry.views === 1 ? "" : "s"}`}
                          />
                          <span className="w-full truncate text-center text-[10px] text-muted-foreground">
                            {monthLabel(entry.month)}
                          </span>
                          <span className="sr-only">
                            {monthLabel(entry.month, true)}: {entry.views} visits
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {years.length > 0 ? (
                  <ul className="divide-y rounded-xl border text-sm">
                    {years.map((entry) => (
                      <li key={entry.year} className="flex items-center justify-between gap-3 px-3 py-2">
                        <span className="text-muted-foreground">{entry.year}</span>
                        <span className="font-medium tabular-nums">
                          {entry.views.toLocaleString()} visit{entry.views === 1 ? "" : "s"}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </>
            ) : (
              <p className="rounded-xl border bg-muted/40 p-3 text-sm text-muted-foreground">
                No listing visits recorded yet. Counters appear here once members open your public listing.
              </p>
            )}

            {data?.lastViewedAt ? (
              <p className="text-[11px] text-muted-foreground">
                Last recorded visit: {new Date(data.lastViewedAt).toLocaleString("en-PH")}
              </p>
            ) : null}
          </>
        )}
      </CardContent>
    </Card>
  );
}
