"use client";

import * as React from "react";
import Image from "next/image";
import { TrustSealButton } from "./badges";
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
 * with the icon and is a button: clicking explains the badge (title,
 * tier, description, guarantees) in a dialog.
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
  return (
    <span className="relative inline-flex shrink-0 self-start">
      <AppLogo name={app.name} logoUrl={app.logo_url} appId={app.id} className={className} textClassName={textClassName} />
      <TrustSealButton app={app} />
    </span>
  );
}
