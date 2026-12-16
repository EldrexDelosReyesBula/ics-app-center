"use client";

import * as React from "react";
import { Icon } from "@/components/lyra/icon";
import { isSafeHttpUrl } from "@/lib/utils";
import type { ListingScreenshot } from "@/lib/types";

/**
 * Developer screenshots (max 4) uploaded through the App Center pipeline.
 * Server-side they are converted to WebP and stripped of metadata, so these
 * are plain `<img>` surfaces: no EXIF previews, no third-party scripts.
 */
export function ScreenshotGallery({ screenshots, appName }: { screenshots: ListingScreenshot[]; appName: string }) {
  const usable = screenshots.filter((shot) => isSafeHttpUrl(shot.url));
  if (usable.length === 0) return null;

  return (
    <section aria-labelledby="screenshots-heading" className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 id="screenshots-heading" className="font-display text-xl font-semibold tracking-tight">
          Screenshots
        </h2>
        <p className="text-xs text-muted-foreground">
          {usable.length} image{usable.length === 1 ? "" : "s"} · converted to WebP and stripped of metadata
        </p>
      </div>
      <ul className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0">
        {usable.map((shot, index) => (
          <li key={`${shot.url}-${index}`} className="w-[78vw] shrink-0 snap-start sm:w-auto">
            <figure className="overflow-hidden rounded-xl border bg-muted/40 shadow-sm">
              {/* eslint-disable-next-line @next/next/no-img-element -- App Center-hosted WebP; dimensions vary */}
              <img
                src={shot.url}
                alt={shot.caption ? `${appName}: ${shot.caption}` : `${appName} screenshot ${index + 1}`}
                loading="lazy"
                className="aspect-[16/10] w-full bg-muted object-cover"
              />
              {shot.caption ? (
                <figcaption className="flex items-center gap-1.5 border-t px-3 py-2 text-xs text-muted-foreground">
                  <Icon name="appWindow" size={13} aria-hidden />
                  {shot.caption}
                </figcaption>
              ) : null}
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}
