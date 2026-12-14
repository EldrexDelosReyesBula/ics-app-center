import * as React from "react";
import Link from "next/link";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { cn } from "@/lib/utils";

/**
 * Renders a Markdown guide file (content/docs/*.md) with Lyra typography:
 * display headings, styled tables/code, callout blockquotes, and Next Link
 * routing for internal paths. Raw HTML in Markdown is not rendered
 * (react-markdown default), so guide content stays safe by construction.
 */

const components: Components = {
  h1: ({ children }) => (
    <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{children}</h1>
  ),
  h2: ({ children }) => (
    <h2 className="pt-4 font-display text-2xl font-semibold tracking-tight">{children}</h2>
  ),
  h3: ({ children }) => <h3 className="pt-2 font-display text-lg font-semibold tracking-tight">{children}</h3>,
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
  table: ({ children }) => (
    <div className="overflow-x-auto rounded-xl border">
      <table className="w-full text-left text-sm [&_thead]:bg-muted/60 [&_tbody_tr:nth-child(even)]:bg-muted/30 [&_tbody_tr]:transition-colors [&_tbody_tr:hover]:bg-accent/50 [&_td]:px-4 [&_td]:py-2.5 [&_td]:align-top [&_td]:text-muted-foreground [&_th]:whitespace-nowrap [&_th]:px-4 [&_th]:py-2.5 [&_th]:font-semibold [&_tr]:border-b [&_tr:last-child]:border-0">
        {children}
      </table>
    </div>
  ),
  img: ({ src, alt }) => {
    // Guide images (if any) render as plain responsive images with a frame.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={typeof src === "string" ? src : undefined} alt={alt ?? ""} className="max-w-full rounded-xl border" loading="lazy" />;
  },
};

export function MarkdownDoc({ source }: { source: string }) {
  return (
    <div className="markdown-doc space-y-6">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {source}
      </ReactMarkdown>
    </div>
  );
}
