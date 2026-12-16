"use client";

import * as React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Icon } from "@/components/lyra/icon";
import { useReviewStats } from "@/hooks/use-reviews";
import { Stars } from "@/components/store/reviews";

/**
 * OnePass Core rating.
 *
 * OnePass itself is the identity system, not a marketplace listing, so it has
 * no listing id to attach member reviews to. Rather than invent a score, this
 * card shows the real aggregate of member ratings across the ICS apps that do
 * have listings — labeled for what it is — and points members at the apps they
 * can actually rate.
 */
export function OnePassCoreRating() {
  const stats = useReviewStats();

  const aggregate = React.useMemo(() => {
    const entries = Object.values(stats).filter((entry) => entry.count > 0);
    if (entries.length === 0) return { average: 0, count: 0, apps: 0 };
    const count = entries.reduce((total, entry) => total + entry.count, 0);
    const weighted = entries.reduce((total, entry) => total + entry.average * entry.count, 0);
    return { average: weighted / count, count, apps: entries.length };
  }, [stats]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Icon name="star" size={18} className="text-primary" />
          Rating
        </CardTitle>
        <CardDescription>
          OnePass Core has no star rating of its own. Members rate the apps listed in the store; this is the combined
          score across every app that has reviews.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {aggregate.count > 0 ? (
          <>
            <div className="flex items-end gap-3">
              <span className="font-display text-4xl font-bold leading-none tabular-nums">
                {aggregate.average.toFixed(1)}
              </span>
              <div className="pb-1">
                <Stars value={aggregate.average} />
                <p className="mt-1 text-xs text-muted-foreground">
                  {aggregate.count.toLocaleString()} review{aggregate.count === 1 ? "" : "s"} across {aggregate.apps}{" "}
                  app{aggregate.apps === 1 ? "" : "s"}
                </p>
              </div>
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Reviews are anonymous by default. A member can opt in to showing their name, and can always delete their
              own review.
            </p>
          </>
        ) : (
          <div className="rounded-xl border border-dashed bg-muted/30 p-4">
            <p className="text-sm font-medium">No member ratings yet</p>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              Ratings open up as members review the apps they use. Open any listing to leave the first one.
            </p>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/">
              <Icon name="storefront" size={15} />
              Browse apps to rate
            </Link>
          </Button>
          <Badge variant="secondary" className="px-3 py-1">
            <Icon name="shield" size={13} />
            Reviews store hashes, never emails
          </Badge>
        </div>
      </CardContent>
    </Card>
  );
}
