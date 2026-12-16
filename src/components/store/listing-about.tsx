"use client";

import Link from "next/link";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { cn } from "@/lib/utils";

/**
 * Renders developer storefront copy (`aboutMarkdown` from `app_listings`).
 * react-markdown escapes raw HTML by default, so a listing can never inject
 * scripts or styles into the storefront.
 */
const components: Components = {
  h1: ({ children }) => <h3 className="pt-2 font-display text-xl font-semibold tracking-tight text-foreground">{children}</h3>,
  h2: ({ children }) => <h3 className="pt-2 font-display text-lg font-semibold tracking-tight text-foreground">{children}</h3>,
  h3: ({ children }) => <h4 className="pt-1 font-display text-base font-semibold tracking-tight text-foreground">{children}</h4>,
  p: ({ children }) => <p className="text-[15px] leading-relaxed text-muted-foreground">{children}</p>,
  ul: ({ children }) => (
    <ul className="list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-muted-foreground marker:text-primary">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="list-decimal space-y-1.5 pl-5 text-[15px] leading-relaxed text-muted-foreground marker:font-semibold marker:text-primary">
      {children}
    </ol>
  ),
  a: ({ href, children }) => {
    if (href && href.startsWith("/")) {
      return (
        <Link href={href} className="font-medium text-primary underline-offset-4 hover:underline">
          {children}
        </Link>
      );
    }
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline-offset-4 hover:underline">
        {children}
      </a>
    );
  },
  strong: ({ children }) => <strong className="font-semibold text-foreground">{children}</strong>,
  blockquote: ({ children }) => (
    <blockquote className="rounded-xl border bg-muted/40 p-4 text-sm leading-relaxed text-muted-foreground [&>p]:text-sm">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="border-border" />,
  pre: ({ children }) => (
    <pre className="overflow-x-auto rounded-xl border bg-zinc-950 p-4 font-mono text-[13px] leading-relaxed text-zinc-100 [&>code]:bg-transparent [&>code]:p-0 [&>code]:text-inherit">
      {children}
    </pre>
  ),
  code: ({ className, children }) => (
    <code className={cn("rounded-md bg-muted px-1.5 py-0.5 font-mono text-[13px] text-foreground", className)}>{children}</code>
  ),
};

export function ListingAbout({ markdown }: { markdown: string }) {
  return (
    <div className="markdown-doc space-y-3">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {markdown}
      </ReactMarkdown>
    </div>
  );
}
