"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Icon, type IconName } from "@/components/lyra/icon";
import { DOC_NAV } from "@/lib/docs-nav";
import { onepassBaseUrl } from "@/lib/env";
import { cn } from "@/lib/utils";

/**
 * Shared shell for every /docs guide: sticky sidebar on desktop,
 * scrollable chip rail on mobile, consistent typography primitives
 * so guides stay readable and uniform.
 */

export { DOC_NAV };

export function DocsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  const linkClass = (href: string) =>
    cn(
      "flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
      pathname === href
        ? "bg-primary/10 text-primary"
        : "text-muted-foreground hover:bg-accent hover:text-foreground",
    );

  return (
    <div className="container grid grid-cols-1 gap-10 py-8 sm:py-10 lg:grid-cols-[250px_minmax(0,1fr)]">
      <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
        <nav aria-label="Documentation" className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4 pb-2 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0 lg:pb-0">
          {DOC_NAV.map((item) => (
            <Link key={item.href} href={item.href} aria-current={pathname === item.href ? "page" : undefined} className={cn(linkClass(item.href), "shrink-0")}>
              <Icon name={item.icon} size={18} />
              <span className="whitespace-nowrap">{item.label}</span>
            </Link>
          ))}
        </nav>

        <Card className="mt-6 hidden p-4 lg:block">
          <h2 className="text-sm font-semibold">Policies</h2>
          <ul className="mt-2 space-y-1.5 text-sm text-muted-foreground">
            <li>
              <Link href="/privacy" className="underline-offset-4 hover:text-foreground hover:underline">Privacy Policy</Link>
            </li>
            <li>
              <Link href="/terms" className="underline-offset-4 hover:text-foreground hover:underline">Terms of use</Link>
            </li>
            <li>
              <a href={`${onepassBaseUrl}/onepass/apps`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline-offset-4 hover:text-foreground hover:underline">
                OnePass Connected Apps <Icon name="external" size={12} />
              </a>
            </li>
          </ul>
        </Card>
      </aside>

      <article className="markdown-doc min-w-0 max-w-3xl space-y-6">{children}</article>
    </div>
  );
}

/* Typography primitives for guides (plain, high-readability). */

export function DocTitle({ children }: { children: React.ReactNode }) {
  return <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{children}</h1>;
}

export function DocLead({ children }: { children: React.ReactNode }) {
  return <p className="text-[17px] leading-relaxed text-muted-foreground">{children}</p>;
}

export function DocH2({ children }: { children: React.ReactNode }) {
  return <h2 className="pt-4 font-display text-2xl font-semibold tracking-tight">{children}</h2>;
}

export function DocH3({ children }: { children: React.ReactNode }) {
  return <h3 className="pt-2 font-display text-lg font-semibold tracking-tight">{children}</h3>;
}

export function DocP({ children }: { children: React.ReactNode }) {
  return <p className="text-[15px] leading-relaxed text-muted-foreground">{children}</p>;
}

export function DocUl({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className="list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-muted-foreground marker:text-primary">
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  );
}

export function DocOl({ items }: { items: React.ReactNode[] }) {
  return (
    <ol className="list-decimal space-y-1.5 pl-5 text-[15px] leading-relaxed text-muted-foreground marker:font-semibold marker:text-primary">
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ol>
  );
}

export function DocCode({ children }: { children: React.ReactNode }) {
  return <code className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[13px] text-foreground">{children}</code>;
}

export function DocPre({ children }: { children: React.ReactNode }) {
  return (
    <pre className="overflow-x-auto rounded-xl border bg-zinc-950 p-4 font-mono text-[13px] leading-relaxed text-zinc-100">
      {children}
    </pre>
  );
}

export function DocCallout({ icon = "info", title, children }: { icon?: IconName; title: string; children: React.ReactNode }) {
  return (
    <div role="note" className="flex gap-3 rounded-xl border bg-muted/40 p-4">
      <Icon name={icon} size={20} className="mt-0.5 shrink-0 text-primary" />
      <div className="space-y-1">
        <p className="text-sm font-semibold">{title}</p>
        <div className="text-sm leading-relaxed text-muted-foreground">{children}</div>
      </div>
    </div>
  );
}

export function DocTable({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  return (
    <div className="overflow-x-auto rounded-xl border">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b bg-muted/60">
            {head.map((cell) => (
              <th key={cell} scope="col" className="px-4 py-2.5 font-semibold">{cell}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex} className={cn("border-b transition-colors last:border-0 hover:bg-accent/50", rowIndex % 2 === 1 && "bg-muted/30")}>
              {row.map((cell, cellIndex) => (
                <td key={cellIndex} className="px-4 py-2.5 align-top text-muted-foreground">{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
