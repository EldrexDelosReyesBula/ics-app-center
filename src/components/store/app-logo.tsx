"use client";

import * as React from "react";
import Image from "next/image";
import { TRUST_BADGES, trustBadgeTypeFor } from "./badges";
import { cn, hueFor, initials, isSafeHttpsUrl } from "@/lib/utils";
import type { PublicApp } from "@/lib/types";

/**
 * App logo with a monogram fallback.
 * Only https developer URLs are rendered; anything else (or a failed load)
 * falls back to a two-letter tile so the store never shows broken images.
 */
export function AppLogo({
  name,
  logoUrl,
  appId,
  className,
  textClassName,
}: {
  name: string;
  logoUrl: string | null;
  appId: string;
  className?: string;
  textClassName?: string;
}) {
  const [failed, setFailed] = React.useState(false);
  const showImage = isSafeHttpsUrl(logoUrl) && !failed;

  if (showImage) {
    return (
      <div className={cn("relative shrink-0 overflow-hidden rounded-xl border bg-white", className)}>
        <Image
          src={logoUrl}
          alt=""
          fill
          sizes="(max-width: 768px) 64px, 96px"
          className="object-cover"
          onError={() => setFailed(true)}
          unoptimized={false}
        />
      </div>
    );
  }

  const hue = hueFor(appId);
  return (
    <div
      aria-hidden="true"
      className={cn("flex shrink-0 items-center justify-center rounded-xl border font-display font-bold", className)}
      style={{ backgroundColor: `hsl(${hue} 55% 93%)`, color: `hsl(${hue} 62% 30%)` }}
    >
      <span className={cn("text-base", textClassName)}>{initials(name)}</span>
    </div>
  );
}

/**
 * App logo with the trust seal overlapped at the bottom-right corner
 * (the same lockup OnePass uses on its account picker). The seal scales
 * with the icon and carries the tier label for assistive tech + tooltip.
 */
export function BadgedAppLogo({
  app,
  className,
  textClassName,
}: {
  app: PublicApp;
  className?: string;
  textClassName?: string;
}) {
  const meta = TRUST_BADGES[trustBadgeTypeFor(app)];
  return (
    <span className="relative inline-flex shrink-0" role="img" aria-label={meta.title} title={meta.title}>
      <AppLogo name={app.name} logoUrl={app.logo_url} appId={app.id} className={className} textClassName={textClassName} />
      {/* eslint-disable-next-line @next/next/no-img-element -- optimized local seal PNG */}
      <img
        src={meta.file}
        alt=""
        width={256}
        height={256}
        loading="lazy"
        aria-hidden="true"
        className="absolute -bottom-1.5 -right-1.5 aspect-square w-[45%] min-w-4 max-w-10 object-contain drop-shadow-[0_1px_2px_rgb(0_0_0/0.35)]"
      />
    </span>
  );
}
