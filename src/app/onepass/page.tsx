import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Icon } from "@/components/lyra/icon";
import { OnePassCoreRating } from "@/components/store/onepass-core-rating";
import { onepassBaseUrl } from "@/lib/env";

export const metadata: Metadata = {
  title: "OnePass Core",
  description:
    "OnePass Core is the ICS identity platform behind every app in this store: one sign-in, a digital membership ID, consented profile sharing, and audited access.",
};

const CAPABILITIES = [
  {
    icon: "signIn" as const,
    title: "One sign-in for every app",
    body: "OAuth 2.0 and OpenID Connect with PKCE. Members sign in once and never hand an app their password.",
  },
  {
    icon: "idCard" as const,
    title: "Digital membership ID",
    body: "A verifiable member card bound to the active semester, with a signed QR code that works offline.",
  },
  {
    icon: "shield" as const,
    title: "Zero-PII public verification",
    body: "A scanner can confirm membership without ever seeing a student number, full name, or photo.",
  },
  {
    icon: "lock" as const,
    title: "Consent before any data",
    body: "Every scope is shown plainly and approved by the member. Revoking access takes one click.",
  },
  {
    icon: "users" as const,
    title: "Anonymous participation",
    body: "Evaluations, surveys, and secret ballots can run with non-reversible pseudonyms instead of identities.",
  },
  {
    icon: "database" as const,
    title: "Audited access",
    body: "Consent decisions, sign-ins, and administrative actions are recorded in an append-only audit trail.",
  },
];

export default function OnePassCorePage() {
  return (
    <div className="container space-y-6 py-8 sm:py-10">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 rounded-xl text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Icon name="back" size={16} />
        Back to storefront
      </Link>

      {/* Header */}
      <Card className="overflow-hidden">
        <CardContent className="p-6 sm:p-8">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
            <span className="flex size-24 shrink-0 items-center justify-center rounded-2xl border-2 border-primary/30 bg-primary/10 text-primary sm:size-28">
              <Icon name="shield" size={48} weight="duotone" />
            </span>
            <div className="min-w-0 flex-1 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">
                  <Icon name="verified" size={13} /> Official ICS system
                </Badge>
                <Badge variant="outline">Identity platform</Badge>
                <Badge variant="outline">
                  <Icon name="lock" size={13} /> RA 10173
                </Badge>
              </div>
              <h1 className="font-display text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
                OnePass Core
              </h1>
              <p className="text-[15px] text-muted-foreground">
                Built and maintained by <span className="font-medium text-foreground">ICS Core Team</span> · the identity
                layer under every app in this store
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button asChild>
                  <a href={`${onepassBaseUrl}/onepass`} target="_blank" rel="noopener noreferrer">
                    <Icon name="idCard" size={16} />
                    Open member portal
                    <Icon name="external" size={13} className="opacity-70" />
                  </a>
                </Button>
                <Button asChild variant="outline">
                  <Link href="/docs/security">
                    <Icon name="shield" size={16} />
                    Security architecture
                  </Link>
                </Button>
                <Button asChild variant="ghost">
                  <a href={`${onepassBaseUrl}/verify`} target="_blank" rel="noopener noreferrer">
                    <Icon name="external" size={15} />
                    Public ID verification
                  </a>
                </Button>
              </div>
              <p className="flex items-center gap-2 text-[13px] text-muted-foreground">
                <Icon name="lock" size={14} />
                OnePass never sells member data, and no app can read your profile without your consent.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* About */}
          <Card>
            <CardHeader>
              <CardTitle>About OnePass</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-[15px] leading-relaxed text-muted-foreground">
              <p>
                OnePass is the Integrated Computer Society&apos;s single sign-in and membership identity system. A member
                registers once, gets a digital membership ID, and uses that one account across student-built tools —
                attendance, events, inventory, and everything else listed in this store.
              </p>
              <p>
                Apps never receive a password. They receive a scoped access token that a member approves on a consent
                screen, and they can only read the claims they asked for. Revoking an app from{" "}
                <Link href="/connected" className="font-medium text-primary underline-offset-4 hover:underline">
                  Connected apps
                </Link>{" "}
                ends its access immediately.
              </p>
              <p>
                Verification is deliberately narrow. A gate scanner or event kiosk can confirm that a member is active
                for the current semester without learning who they are: no student number, no full name, no photo.
                Where a check-in genuinely needs a name, the organizer endpoint returns a shortened display name and a
                membership reference, nothing more.
              </p>
              <p>
                The same identity layer supports anonymous participation. Faculty evaluations, surveys, and elections
                can run on non-reversible pseudonyms, so a submission can be validated and still not be traced to a
                person.
              </p>
            </CardContent>
          </Card>

          {/* Capabilities */}
          <Card>
            <CardHeader>
              <CardTitle>What OnePass handles</CardTitle>
              <CardDescription>
                The pieces every app in this store relies on instead of building them again.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {CAPABILITIES.map((capability) => (
                  <li key={capability.title} className="rounded-xl border bg-muted/30 p-4">
                    <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/20">
                      <Icon name={capability.icon} size={18} />
                    </span>
                    <h3 className="mt-2.5 font-display text-[15px] font-semibold tracking-tight">{capability.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{capability.body}</p>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          {/* How apps connect */}
          <Card>
            <CardHeader>
              <CardTitle>How an app connects</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-[15px] leading-relaxed text-muted-foreground">
              <p>
                A developer registers the app in the OnePass Developer Console, declares the scopes it needs, and lists
                redirect URIs. ICS administrators review it before it appears in this store. Members then see the exact
                scope list on the consent screen.
              </p>
              <p>
                There is no separate upload step here: this storefront reads the approved catalog from OnePass, so a
                published app appears automatically. Developers can claim their listing to add storefront copy,
                screenshots, and a display logo — never credentials.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <Button asChild variant="outline" size="sm">
                  <Link href="/developer">
                    <Icon name="edit" size={15} />
                    Developer Studio
                  </Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link href="/docs/developers">
                    <Icon name="book" size={15} />
                    Developer guide
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          {/* Who builds it */}
          <Card className="aside-card">
            <CardHeader>
              <CardTitle>Who builds it</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3">
                <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 font-display text-sm font-bold text-primary" aria-hidden="true">
                  ICS
                </span>
                <div className="min-w-0">
                  <p className="truncate font-medium">ICS Core Team</p>
                  <p className="text-[13px] text-muted-foreground">In-house engineering group</p>
                </div>
                <Icon name="verified" size={20} className="ml-auto text-primary" />
              </div>

              <Separator />

              <p className="text-sm leading-relaxed text-muted-foreground">
                OnePass is written and operated by the Integrated Computer Society&apos;s own team, not an outside
                vendor. The work splits across four areas:
              </p>
              <ul className="space-y-2 text-sm">
                {[
                  ["Identity & protocol", "OAuth 2.0 / OIDC flows, tokens, sessions, device trust"],
                  ["Security & privacy", "Encryption at rest, audit logging, data-subject requests"],
                  ["Member platform", "Registration, digital ID, profile, semester verification"],
                  ["Integrations", "Developer console, webhooks, SDKs, and satellite tools"],
                ].map(([area, detail]) => (
                  <li key={area} className="rounded-lg border bg-muted/30 px-3 py-2">
                    <p className="font-medium">{area}</p>
                    <p className="text-[13px] leading-snug text-muted-foreground">{detail}</p>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <OnePassCoreRating />

          {/* Links */}
          <Card className="aside-card">
            <CardHeader>
              <CardTitle>Links</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-border">
              {[
                { label: "Member portal", href: `${onepassBaseUrl}/onepass` },
                { label: "Public ID verification", href: `${onepassBaseUrl}/verify` },
                { label: "Developer Console", href: `${onepassBaseUrl}/developer` },
              ].map((link) => (
                <div key={link.label} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="text-sm font-medium">{link.label}</span>
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-md px-1 text-sm text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    Open
                    <Icon name="external" size={14} />
                  </a>
                </div>
              ))}
              <div className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-sm font-medium">Privacy policy</span>
                <Link
                  href="/privacy"
                  className="inline-flex items-center gap-1 rounded-md px-1 text-sm text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Read
                  <Icon name="chevronDown" size={14} className="-rotate-90" />
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
