"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { SiteHeader } from "./site-header";
import { SiteFooter } from "./site-footer";

/**
 * Applies the full App Center chrome (skip link, header, footer) to normal
 * pages while leaving /embed/* bare so the card can be framed on developer
 * sites and portfolios without site navigation inside the iframe.
 */
export function SiteChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isEmbed = pathname === "/embed" || (pathname?.startsWith("/embed/") ?? false);

  if (isEmbed) {
    return (
      <main id="content" className="flex min-h-screen flex-1 flex-col">
        {children}
      </main>
    );
  }

  return (
    <>
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[110] focus:rounded-xl focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground"
      >
        Skip to content
      </a>
      <SiteHeader />
      <main id="content" className="flex-1">
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
