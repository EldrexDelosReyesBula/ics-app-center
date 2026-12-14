"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { Icon } from "@/components/lyra/icon";
import { useToast } from "@/components/providers/toast-provider";
import { BadgedAppLogo } from "./app-logo";
import { Stars } from "./reviews";
import type { EnrichedApp, ReviewStats } from "@/lib/types";

const CONFETTI_COLORS = ["#8c1d27", "#d4af37", "#2f9e63", "#3b82f6", "#e8cd7a"];

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}

/**
 * Top-10 celebration for student developers: confetti, rank headline, and a
 * shareable PNG card (canvas-drawn, no external assets). Shown once per
 * rank (dismissal persisted by the parent); sharing is the primary action.
 */
export function RankCelebration({
  app,
  rank,
  reviewStats,
  connectCount,
  onDismiss,
}: {
  app: EnrichedApp;
  rank: number;
  reviewStats?: ReviewStats;
  connectCount?: number;
  onDismiss: (rank: number) => void;
}) {
  const { toast } = useToast();
  const [open, setOpen] = React.useState(true);
  const confetti = React.useMemo(
    () =>
      Array.from({ length: 36 }, (_, index) => ({
        left: `${(index * 37) % 100}%`,
        delay: `${(index % 12) * 0.18}s`,
        color: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
        round: index % 3 === 0,
      })),
    [],
  );

  const shareText = `${app.name} just ranked #${rank} on the ICS App Center Top Apps chart.`;
  const shareUrl = `${window.location.origin}/apps/${encodeURIComponent(app.id)}`;

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) onDismiss(rank);
  }

  async function handleShare() {
    try {
      if (navigator.share) {
        await navigator.share({ title: `ICS App Center — #${rank} Top App`, text: shareText, url: shareUrl });
        return;
      }
      throw new Error("no native share");
    } catch {
      try {
        await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
        toast("Share text + link copied — paste it anywhere to brag.");
      } catch {
        toast("Sharing isn't available here — use Download card instead.", "info");
      }
    }
  }

  function handleDownloadCard() {
    const size = 1080;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const gradient = ctx.createLinearGradient(0, 0, size, size);
    gradient.addColorStop(0, "#8c1d27");
    gradient.addColorStop(0.55, "#5a1017");
    gradient.addColorStop(1, "#160408");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
    // Confetti dots (deterministic spread).
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.arc((i * 137) % size, (i * 211) % size, 5 + (i % 4) * 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = "center";
    ctx.fillStyle = "#e8cd7a";
    ctx.font = "700 44px sans-serif";
    ctx.fillText("ICS APP CENTER", size / 2, 190);
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 190px sans-serif";
    ctx.fillText(`#${rank}`, size / 2, 420);
    ctx.font = "700 72px sans-serif";
    ctx.fillText("TOP APP", size / 2, 510);
    ctx.font = "600 58px sans-serif";
    const nameLines = wrapText(ctx, app.name, size - 220);
    nameLines.forEach((line, i) => ctx.fillText(line, size / 2, 630 + i * 68));
    const statsLine = [
      reviewStats && reviewStats.count > 0 ? `Rated ${reviewStats.average.toFixed(1)}/5 (${reviewStats.count} reviews)` : null,
      connectCount && connectCount > 0 ? `${connectCount} connected` : null,
    ]
      .filter(Boolean)
      .join(" · ");
    if (statsLine) {
      ctx.font = "500 40px sans-serif";
      ctx.fillStyle = "#e9d5d8";
      ctx.fillText(statsLine, size / 2, 630 + nameLines.length * 68 + 30);
    }
    ctx.font = "500 36px sans-serif";
    ctx.fillStyle = "#c9a3a8";
    ctx.fillText("icsapp-center.vercel.app", size / 2, size - 70);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `ics-app-center-top-${rank}.png`;
      anchor.click();
      URL.revokeObjectURL(url);
    }, "image/png");
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className="overflow-hidden p-0 max-sm:inset-x-0 max-sm:bottom-0 max-sm:top-auto max-sm:left-0 max-sm:right-0 max-sm:w-full max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-b-none max-sm:rounded-t-3xl max-sm:animate-sheet-pop sm:max-w-md sm:rounded-2xl"
        aria-describedby="rank-celebration-desc"
      >
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          {confetti.map((piece, index) => (
            <span
              key={index}
              className="confetti-piece"
              style={{
                left: piece.left,
                animationDelay: piece.delay,
                backgroundColor: piece.color,
                borderRadius: piece.round ? "50%" : "2px",
              }}
            />
          ))}
        </div>
        <div className="relative flex flex-col items-center px-6 pb-2 pt-10 text-center max-sm:pt-12">
          <span className="flex size-16 items-center justify-center rounded-full bg-[#d4af37]/20 text-[#b8912a] dark:text-gold">
            <Icon name="star" size={30} weight="fill" />
          </span>
          <div className="mt-4 flex justify-center">
            <BadgedAppLogo app={app} className="size-16" textClassName="text-xl" />
          </div>
          <DialogTitle className="mt-4 font-display text-2xl font-bold tracking-tight">
            Your app ranks #{rank}!
          </DialogTitle>
          <DialogDescription id="rank-celebration-desc" className="mt-1 max-w-sm text-sm">
            Congratulations — <span className="font-semibold text-foreground">{app.name}</span> is in the Top 10 on the
            ICS App Center chart, ranked by member ratings and connections.
          </DialogDescription>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            {reviewStats && reviewStats.count > 0 ? (
              <>
                <Stars value={reviewStats.average} size={15} />
                <span>
                  {reviewStats.average.toFixed(1)} · {reviewStats.count} review{reviewStats.count === 1 ? "" : "s"}
                </span>
              </>
            ) : null}
            {connectCount && connectCount > 0 ? <span>{connectCount} connected</span> : null}
          </div>
        </div>
        <DialogFooter className="relative flex-col gap-2 px-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2 sm:flex-col">
          <Button type="button" className="w-full" onClick={() => void handleShare()}>
            <Icon name="external" size={16} />
            Share this win
          </Button>
          <div className="flex w-full gap-2">
            <Button type="button" variant="outline" className="flex-1" onClick={handleDownloadCard}>
              <Icon name="download" size={15} />
              Download card
            </Button>
            <Button asChild variant="outline" className="flex-1">
              <Link href={`/apps/${encodeURIComponent(app.id)}`} onClick={() => handleOpenChange(false)}>
                View listing
              </Link>
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
