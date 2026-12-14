"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { Icon } from "@/components/lyra/icon";
import { useSession } from "@/components/providers/auth-provider";
import { useToast } from "@/components/providers/toast-provider";
import { useAppReviews } from "@/hooks/use-reviews";
import { deleteReview, submitReview } from "@/lib/firestore";
import { cn, formatDate, initials } from "@/lib/utils";
import type { EnrichedApp, ReviewStats } from "@/lib/types";

const MAX_BODY = 1000;

/** Five stars; filled by rounding. Interactive when `onRate` is given. */
export function Stars({
  value,
  onRate,
  size = 18,
  className,
}: {
  value: number;
  onRate?: (rating: number) => void;
  size?: number;
  className?: string;
}) {
  const filled = Math.round(value);
  return (
    <span className={cn("inline-flex items-center gap-0.5", className)} role={onRate ? "radiogroup" : "img"} aria-label={onRate ? "Your rating" : `Rated ${value.toFixed(1)} out of 5`}>
      {[1, 2, 3, 4, 5].map((star) =>
        onRate ? (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={filled === star}
            aria-label={`${star} star${star === 1 ? "" : "s"}`}
            onClick={() => onRate(star)}
            className="rounded-md p-0.5 transition-transform duration-200 ease-spring hover:scale-125 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Icon name="star" size={size} weight={star <= filled ? "fill" : "regular"} className={star <= filled ? "text-[#b8912a] dark:text-gold" : "text-muted-foreground/50"} />
          </button>
        ) : (
          <Icon
            key={star}
            name="star"
            size={size}
            weight={star <= filled ? "fill" : "regular"}
            className={star <= filled ? "text-[#b8912a] dark:text-gold" : "text-muted-foreground/40"}
            aria-hidden
          />
        ),
      )}
    </span>
  );
}

/** Compact rating line for cards: gold star + average + review count. */
export function RatingSummary({ stats, className }: { stats?: ReviewStats; className?: string }) {
  if (!stats || stats.count === 0) return null;
  return (
    <span className={cn("inline-flex items-center gap-1 text-xs font-medium text-muted-foreground", className)}>
      <Icon name="star" size={14} weight="fill" className="text-[#b8912a] dark:text-gold" aria-hidden />
      {stats.average.toFixed(1)}
      <span className="text-muted-foreground/70">({stats.count.toLocaleString()})</span>
    </span>
  );
}

/**
 * Ratings & reviews for one app, saved in Firestore under hashed reviewer
 * ids. Anyone signed in with OnePass can rate once (editable); listings
 * stay anonymous — “ICS member” plus date, never a name or student number.
 */
export function ReviewsSection({ app }: { app: EnrichedApp }) {
  const session = useSession();
  const { toast } = useToast();
  const userHash = session.user?.userHash ?? null;
  const userHashRef = React.useRef(userHash);
  userHashRef.current = userHash;
  const reviews = useAppReviews(app.id, userHash);
  const [showAll, setShowAll] = React.useState(false);
  const [rating, setRating] = React.useState(0);
  const [body, setBody] = React.useState("");
  const [showProfile, setShowProfile] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const prefilledFor = React.useRef<string | null>(null);

  const stats = React.useMemo<ReviewStats>(() => {
    const distribution: Record<number, number> = {};
    let sum = 0;
    for (const review of reviews) {
      distribution[review.rating] = (distribution[review.rating] ?? 0) + 1;
      sum += review.rating;
    }
    return { average: reviews.length ? sum / reviews.length : 0, count: reviews.length, distribution };
  }, [reviews]);

  const mine = reviews.find((review) => review.mine);

  React.useEffect(() => {
    if (mine && prefilledFor.current !== mine.id) {
      prefilledFor.current = mine.id;
      setRating(mine.rating);
      setBody(mine.body);
      setShowProfile(Boolean(mine.displayName));
    }
  }, [mine]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!userHash) return;
    if (rating < 1) {
      toast("Pick a star rating first.", "error");
      return;
    }
    // Capture the author at submit time: the write stays attributed to
    // them even if the OnePass account changes while it is in flight.
    const hashAtSubmit = userHash;
    setSubmitting(true);
    try {
      await submitReview(hashAtSubmit, app.id, {
        rating,
        body,
        // Only with consent already granted via OnePass profile scopes AND
        // the reviewer's own opt-in checkbox on this form.
        showProfile: showProfile
          ? { displayName: session.user?.name ?? null, pictureUrl: session.user?.picture ?? null }
          : null,
      });
      if (userHashRef.current !== hashAtSubmit) return;
      toast(mine ? "Your review was updated." : "Thanks — your review was saved.");
      prefilledFor.current = `${app.id}:${hashAtSubmit}`;
    } catch (error) {
      if (userHashRef.current !== hashAtSubmit) return;
      toast(error instanceof Error ? error.message : "Could not save your review.", "error");
    } finally {
      setSubmitting(false);
    }
  }

  async function onDelete() {
    if (!userHash) return;
    try {
      await deleteReview(userHash, app.id);
      setRating(0);
      setBody("");
      setShowProfile(false);
      prefilledFor.current = null;
      toast("Your review was deleted.", "info");
    } catch {
      toast("Could not delete your review.", "error");
    }
  }

  const visible = showAll ? reviews : reviews.slice(0, 5);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Ratings &amp; reviews</CardTitle>
        <CardDescription>
          Saved here in the App Center under a hashed ID — your name, email, and student number are never stored or
          shown.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
          <div className="flex items-center gap-3">
            <span className="font-display text-4xl font-bold tracking-tight">{stats.count ? stats.average.toFixed(1) : "—"}</span>
            <div>
              <Stars value={stats.average} />
              <p className="mt-0.5 text-[13px] text-muted-foreground">
                {stats.count === 0 ? "No ratings yet" : `${stats.count.toLocaleString()} review${stats.count === 1 ? "" : "s"}`}
              </p>
            </div>
          </div>
          {stats.count > 0 ? (
            <ul className="min-w-40 flex-1 space-y-1 sm:max-w-56" aria-label="Rating breakdown">
              {[5, 4, 3, 2, 1].map((star) => {
                const count = stats.distribution[star] ?? 0;
                const pct = stats.count ? Math.round((count / stats.count) * 100) : 0;
                return (
                  <li key={star} className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="flex w-7 items-center gap-0.5 font-medium">
                      {star}
                      <Icon name="star" size={11} weight="fill" className="text-[#b8912a] dark:text-gold" aria-hidden />
                    </span>
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted" role="img" aria-label={`${pct}% rated ${star} stars`}>
                      <span className="block h-full rounded-full bg-primary transition-[width] duration-500 ease-spring" style={{ width: `${pct}%` }} />
                    </span>
                    <span className="w-8 text-right tabular-nums">{count}</span>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>

        {reviews.length > 0 ? (
          <>
            <Separator />
            <ul className="space-y-4">
              {visible.map((review) => (
                <li key={review.id} className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {review.displayName ? (
                      review.pictureUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element -- consented OnePass profile photo (https only, enforced on read)
                        <img src={review.pictureUrl} alt="" width={32} height={32} loading="lazy" className="size-8 rounded-full object-cover bg-muted" />
                      ) : (
                        <span className="flex size-8 items-center justify-center rounded-full bg-primary/10 font-display text-[11px] font-bold text-primary" aria-hidden="true">
                          {initials(review.displayName)}
                        </span>
                      )
                    ) : (
                      <span className="flex size-8 items-center justify-center rounded-full bg-muted text-muted-foreground" aria-hidden="true">
                        <Icon name="users" size={15} />
                      </span>
                    )}
                    <span className="text-sm font-medium">{review.mine ? "You" : (review.displayName ?? "ICS member")}</span>
                    <Stars value={review.rating} size={14} />
                    <time className="text-xs text-muted-foreground" dateTime={review.createdAt}>
                      {formatDate(review.createdAt)}
                    </time>
                    {review.mine ? (
                      <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">Your review</span>
                    ) : null}
                  </div>
                  {review.body ? (
                    <p className="whitespace-pre-line break-words pl-10 text-sm leading-relaxed text-muted-foreground">{review.body}</p>
                  ) : null}
                </li>
              ))}
            </ul>
            {reviews.length > 5 ? (
              <Button type="button" variant="outline" size="sm" onClick={() => setShowAll((value) => !value)}>
                {showAll ? "Show fewer reviews" : `Show all ${reviews.length} reviews`}
              </Button>
            ) : null}
          </>
        ) : (
          <p className="text-sm text-muted-foreground">No reviews yet. Signed-in ICS members can leave the first one below.</p>
        )}

        <Separator />

        {session.status === "authenticated" && userHash ? (
          <form onSubmit={onSubmit} className="space-y-3" aria-label="Write a review">
            <div className="flex flex-wrap items-center gap-3">
              <span id="review-rating-label" className="text-sm font-medium">
                {mine ? "Your rating" : "Rate this app"}
              </span>
              <Stars value={rating} onRate={setRating} size={26} />
              {rating > 0 ? <span className="text-sm text-muted-foreground">{rating} of 5</span> : null}
            </div>
            <div>
              <label htmlFor="review-body" className="text-sm font-medium">
                Your review <span className="font-normal text-muted-foreground">(optional)</span>
              </label>
              <Textarea
                id="review-body"
                value={body}
                onChange={(event) => setBody(event.target.value)}
                maxLength={MAX_BODY}
                rows={3}
                placeholder="What worked, what didn't? Keep it kind and specific."
                aria-describedby="review-body-hint"
                className="mt-1.5 resize-y"
              />
              <p id="review-body-hint" className="mt-1 text-right text-xs text-muted-foreground tabular-nums">
                {body.length}/{MAX_BODY}
              </p>
            </div>
            <div className="flex items-start gap-2.5">
              <input
                id="review-show-profile"
                type="checkbox"
                checked={showProfile}
                onChange={(event) => setShowProfile(event.target.checked)}
                className="mt-0.5 size-4 shrink-0 rounded accent-[#8c1d27] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
                aria-describedby="review-show-profile-hint"
              />
              <div>
                <label htmlFor="review-show-profile" className="text-sm font-medium">
                  Show my name and photo on this review
                </label>
                <p id="review-show-profile-hint" className="text-xs leading-relaxed text-muted-foreground">
                  Uses your OnePass profile (name{session.user?.picture ? " + photo" : ""}) that you already consented to
                  share. Leave off to stay anonymous as “ICS member”. Email and student number are never stored either way.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" size="sm" disabled={submitting || rating < 1}>
                <Icon name="star" size={15} weight="fill" />
                {submitting ? "Saving…" : mine ? "Update review" : "Post review"}
              </Button>
              {mine ? (
                <Button type="button" variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive" onClick={() => void onDelete()}>
                  <Icon name="trash" size={15} />
                  Delete my review
                </Button>
              ) : null}
            </div>
          </form>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <p className="flex-1 text-sm text-muted-foreground">Sign in with OnePass to rate and review this app.</p>
            {session.signInConfigured ? (
              <Button type="button" size="sm" variant="outline" onClick={() => void session.signIn().catch(() => undefined)}>
                <Icon name="signIn" size={15} />
                Sign in with OnePass
              </Button>
            ) : null}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
