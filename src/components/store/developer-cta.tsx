import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/lyra/icon";
import { onepassBaseUrl } from "@/lib/env";

/**
 * Developer acquisition surfaces for the storefront.
 *
 * Strict boundary reminder for readers: apps are created and governed in
 * OnePass DevCon. The App Center never registers apps — it mirrors them and
 * lets a verified developer claim the public storefront listing.
 */
export function DeveloperCtaBanner() {
  return (
    <section aria-labelledby="developer-cta-heading" className="animate-fade-in-up">
      <div className="relative overflow-hidden rounded-2xl border border-primary/25 bg-gradient-to-br from-primary/[0.09] via-background to-background p-6 shadow-sm sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 size-64 animate-float rounded-full bg-primary/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 -left-20 size-56 rounded-full bg-gold/10 blur-3xl"
        />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <Badge variant="outline" className="border-primary/30 bg-primary/5 text-primary">
              <Icon name="hammer" size={14} />
              For ICS student developers
            </Badge>
            <h2 id="developer-cta-heading" className="font-display text-2xl font-bold leading-tight tracking-tight sm:text-3xl">
              Are you a student developer? Build and publish your app to the ICS App Center.
            </h2>
            <p className="text-[15px] leading-relaxed text-muted-foreground">
              Register the app in OnePass DevCon — that is the only way in. Once an admin approves it, the storefront
              picks it up automatically. There is no separate app upload here.
            </p>
          </div>
          <div className="flex shrink-0 flex-col gap-2 sm:flex-row lg:flex-col lg:items-stretch">
            <Button asChild size="lg" className="shadow-md">
              <a href={`${onepassBaseUrl}/developer`} target="_blank" rel="noopener noreferrer">
                <Icon name="rocket" size={17} />
                Go to Developer Console
                <Icon name="external" size={14} className="opacity-70" />
              </a>
            </Button>
            <Button asChild variant="outline">
              <Link href="/developer">
                <Icon name="edit" size={16} />
                Claim your listing
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

const GUIDES: { title: string; body: string; href: string; label: string; icon: "rocket" | "edit" | "appWindow" | "book" }[] = [
  {
    title: "Register in DevCon",
    body: "Create the app, set redirect URIs, request scopes, and submit it for ICS admin review.",
    href: `${onepassBaseUrl}/developer`,
    label: "Open Developer Console",
    icon: "rocket",
  },
  {
    title: "Claim your listing",
    body: "Sign in here with the same OnePass account. Owned apps are verified automatically; collaborators can request access.",
    href: "/developer",
    label: "Open Developer Studio",
    icon: "edit",
  },
  {
    title: "Customize the storefront",
    body: "Add about copy, a display logo, and up to four Zapwebp-compressed screenshots. OAuth stays locked in DevCon.",
    href: "/docs/developers#your-app-center-listing",
    label: "Listing guide",
    icon: "appWindow",
  },
  {
    title: "Read the API docs",
    body: "Scopes, OAuth 2.0 with PKCE, webhooks, CardShell widgets, and the MCP server for AI agents.",
    href: "/docs/developers",
    label: "Developer docs",
    icon: "book",
  },
];

export function DeveloperGuidesSection() {
  return (
    <section aria-labelledby="developer-guides-heading" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="developer-guides-heading" className="font-display text-2xl font-semibold tracking-tight">
            Developer guides &amp; help
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Everything about identity, credentials, scopes, teams, and official links is managed in OnePass DevCon.
            The App Center only edits your public storefront listing.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <a href={`${onepassBaseUrl}/docs`} target="_blank" rel="noopener noreferrer">
            <Icon name="book" size={15} />
            OnePass documentation
            <Icon name="external" size={13} className="opacity-70" />
          </a>
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {GUIDES.map((guide) => (
          <article key={guide.title} className="flex flex-col rounded-xl border bg-card p-5 shadow-sm lift hover:-translate-y-1 hover:border-primary/40 hover:shadow-md">
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20">
              <Icon name={guide.icon} size={20} />
            </span>
            <h3 className="mt-3 font-display text-base font-semibold tracking-tight">{guide.title}</h3>
            <p className="mt-1 flex-1 text-sm leading-relaxed text-muted-foreground">{guide.body}</p>
            <Link
              href={guide.href}
              {...(guide.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline"
            >
              {guide.label}
              <Icon name={guide.href.startsWith("http") ? "external" : "chevronDown"} size={13} className={guide.href.startsWith("http") ? "" : "-rotate-90"} />
            </Link>
          </article>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border bg-muted/40 p-4 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
          <Icon name="support" size={16} className="text-primary" />
          Need help?
        </span>
        <Link href="/docs/faq" className="underline-offset-4 hover:text-foreground hover:underline">
          FAQ
        </Link>
        <Link href="/docs/security" className="underline-offset-4 hover:text-foreground hover:underline">
          Security &amp; privacy
        </Link>
        <Link href="/docs/mcp" className="underline-offset-4 hover:text-foreground hover:underline">
          MCP server
        </Link>
        <span className="text-xs">
          App Center administration: contact an ICS admin. Account issues: use the OnePass member portal.
        </span>
      </div>
    </section>
  );
}
