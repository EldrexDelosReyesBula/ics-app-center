import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Icon } from "@/components/lyra/icon";
import { onepassBaseUrl } from "@/lib/env";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "What the ICS App Center collects, what it never collects, retention, your rights, and contact information.",
};

const collectedRows: [string, string, string][] = [
  [
    "Public listing data",
    "App name, description, logo URL, homepage/privacy/terms URLs, visibility, declared scopes, developer display name, verified status, collaborator names/roles, status, and listing dates when provided.",
    "Read live from the OnePass public catalog (GET /api/v1/public/apps) and cached at the edge for about two minutes. Not copied into Firestore.",
  ],
  [
    "Sign-in session (browser only)",
    "OnePass identity claims returned to your browser (name, email, role, subject ID) while you are signed in.",
    "Held by the OnePass SDK in browser memory only (never persisted to storage) and shown to you in the header. Never written to Firestore. Revoked on sign-out. The App Center re-checks its still-valid status against OnePass when you return to the tab: if you signed out on OnePass, switched accounts there, or OnePass revoked the session, this store signs out too — network problems alone never do.",
  ],
  [
    "Storefront curation",
    "Category names/slugs/descriptions/visibility, featured-app order, and per-app listing overrides (category, tags, hidden flag).",
    "Entered by ICS admins in the App Center admin console and stored in Firestore (project eldrex-9ab27). Contains no personal data.",
  ],
  [
    "Reports you submit",
    "App ID, app name, reason, free-text details, status (open/reviewing/resolved), timestamps, and — when signed in — a SHA-256 hash of your OnePass subject ID.",
    "Stored create-only in Firestore and visible only to ICS admins. Reporter identity is never displayed.",
  ],
  [
    "Install (connection) records",
    "A SHA-256 hash of your OnePass subject ID, the public app ID, and timestamps. The document ID follows the same hash pattern.",
    "Stored in Firestore so “Connected” state stays consistent. One-way hash only — raw IDs are never stored. Deleted when you forget the connection on the app page.",
  ],
  [
    "Reviews & ratings you submit",
    "App ID, star rating (1–5), free-text review (optional), timestamps, and a SHA-256 hash of your OnePass subject ID. One review per person per app; you can edit or delete it anytime. Only if you tick “Show my name and photo” is your consented OnePass display name/photo stored with the review.",
    "Stored in Firestore and shown publicly as anonymous reviews (“ICS member”) plus per-app averages — or under your name/photo only when you opted in. Your hash is never displayed and no email or student number is stored with a review.",
  ],
  [
    "Webhook receipts",
    "Event name, app ID, received timestamp, and payload field names.",
    "Stored for MCP/agent and OnePass event delivery. Request bodies are never stored.",
  ],
  [
    "This-device preferences",
    "Theme (light/dark) and a list of connected app IDs remembered on this device, kept separately for your account (keyed by a one-way hash) and for signed-out use.",
    "Kept in your browser’s local storage on this device only. Your account’s list is erased from this browser when that session ends (sign-out or account change), so the next person on a shared device never sees it. Small session markers (a returning-user flag, probe timing, explicit-sign-out flag, random tab-sync ID — no identity data) are kept the same way. Clear site data to erase all of it.",
  ],
];

const storageRows: [string, string][] = [
  ["Theme preference", "localStorage, this browser only"],
  ["Connected list (per-account + signed-out buckets)", "localStorage, this browser only; account bucket erased when that session ends"],
  ["Session markers (returning-user flag, probe timing, sign-out flag, tab-sync ID)", "localStorage, this browser only; no identity data, no tokens"],
  ["Chart rank history (app IDs + rank by date, last 14 days)", "localStorage, this browser only; powers Previous rank on listing pages"],
  ["OnePass SDK session + PKCE state/verifiers", "Browser memory via the official SDK (tokens never persisted); PKCE state in session storage; cleared on sign-out"],
  ["Hashed install record (signed in)", "Firestore installs collection — hash + app ID + timestamps only. Shown publicly only as an aggregated “N connected” count per app; individual records are never displayed."],
  ["Reviews & ratings (signed in)", "Firestore reviews collection — hash + app ID + rating + optional text. Shown publicly as anonymous reviews and averages; hashes never displayed."],
];

export default function PrivacyPage() {
  return (
    <div className="container max-w-3xl space-y-6 py-10 sm:py-12">
      <header className="space-y-3">
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Privacy Policy</h1>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          The ICS App Center is the public storefront for Integrated Computer Society (ICS) tools in the OnePass
          ecosystem, operated for Navotas Polytechnic College. OnePass remains the system of record for identity,
          consent, and app data. This policy covers only what the App Center itself handles: live listing data from
          OnePass, storefront curation, reports, and hashed connection records. It follows the Data Privacy Act of
          2012 (RA 10173) principles of transparency, legitimate purpose, and proportionality.
        </p>
        <p className="text-sm text-muted-foreground">Last updated: December 2026</p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Icon name="database" size={20} className="text-primary" />
            1. Information we collect
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b bg-muted/60">
                  <th scope="col" className="px-4 py-2.5 font-semibold">Category</th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">What</th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">Where / how kept</th>
                </tr>
              </thead>
              <tbody>
                {collectedRows.map(([category, what, where]) => (
                  <tr key={category} className="border-b align-top last:border-0">
                    <td className="px-4 py-2.5 font-medium">{category}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{what}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{where}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Icon name="shield" size={20} className="text-primary" />
            2. What we never collect
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-[15px] leading-relaxed text-muted-foreground">
          <p>
            <strong className="text-foreground">No passwords.</strong> Sign-in, OTP, and 2FA happen on OnePass. The App
            Center has no local accounts and no password fields.
          </p>
          <p>
            <strong className="text-foreground">No student records.</strong> Student numbers, emails stored at rest,
            photos, grades, and profile data are never written to this store’s database. Your name/email from OnePass
            claims exist only in your browser session while signed in.
          </p>
          <p>
            <strong className="text-foreground">No third-party tokens.</strong> Connecting an app exchanges its
            authorization code once, then revokes and discards the token. We never store or reuse another app’s
            access token.
          </p>
          <p>
            <strong className="text-foreground">No advertising trackers.</strong> This build does not initialize
            advertising or cross-site tracking pixels. (Firebase Analytics code exists in the project for optional
            operator use but is not initialized by the current storefront build.)
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Icon name="list" size={20} className="text-primary" />
            3. How we use information
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-[15px] leading-relaxed text-muted-foreground">
          <p>To present live OnePass listings (search, filters, featured picks, verified badges, permission disclosure).</p>
          <p>To run Connect: start OnePass consent, confirm its result, and remember the connection with a hashed ID.</p>
          <p>To let ICS admins curate categories/featured/overrides and review abuse reports.</p>
          <p>To receive MCP/agent webhook receipts confirming listing-relevant events (names and app IDs only).</p>
          <p>We do not sell personal data, rent lists, or run advertising. We do not build marketing profiles.</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Icon name="clock" size={20} className="text-primary" />
            4. Retention
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-[15px] leading-relaxed text-muted-foreground">
          <p>
            <strong className="text-foreground">Listing data:</strong> cached about two minutes, then refreshed from
            OnePass. <strong className="text-foreground">Reports:</strong> kept while open/reviewing and retained after
            resolution for audit history; admins can delete stale reports in Firestore operations if needed.
          </p>
          <p>
            <strong className="text-foreground">Hashed install records:</strong> kept until you forget the connection
            on the app page (deletes the record), revoke access in OnePass Connected Apps and forget here, or request
            removal (see Your rights). <strong className="text-foreground">Webhook receipts:</strong> append-only
            operational logs; bodies were never stored, so risk is limited to event/app IDs and timestamps.
          </p>
          <p>
            <strong className="text-foreground">Browser storage:</strong> theme and signed-out device lists until you
            clear site data; your account’s device list until that session ends; sign-in tokens live in browser memory
            only and are gone when the tab closes (a fresh load re-derives the session from OnePass silently).
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Icon name="folder" size={20} className="text-primary" />
            5. Browser storage and cookies
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b bg-muted/60">
                  <th scope="col" className="px-4 py-2.5 font-semibold">Item</th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">Location &amp; purpose</th>
                </tr>
              </thead>
              <tbody>
                {storageRows.map(([item, location]) => (
                  <tr key={item} className="border-b align-top last:border-0">
                    <td className="px-4 py-2.5 font-medium">{item}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{location}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            OnePass session/device cookies are set by OnePass itself during sign-in and consent. Review them under
            the OnePass privacy resources linked from your member portal.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Icon name="organization" size={20} className="text-primary" />
            6. Sharing and processors
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-[15px] leading-relaxed text-muted-foreground">
          <p>
            We share data only as needed to run the store: OnePass provides listing/identity APIs; Firebase (Google)
            hosts this store’s Firestore database and (when deployed there) hosting; your browser talks to OnePass
            directly for OAuth. Reports are visible to ICS admins operating this store. We do not sell or broker
            personal data.
          </p>
          <p>
            Developers do not receive your report details automatically. If a report concerns an app’s behavior, admins
            may raise it with the developer through OnePass governance without exposing reporter identity.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Icon name="lock" size={20} className="text-primary" />
            7. Security
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-[15px] leading-relaxed text-muted-foreground">
          <p>
            Firestore rules deny browser writes to curation collections, make reports create-only with strict field
            validation, and restrict install writes to the hashed document pattern. Admin writes require a OnePass
            admin token verified server-side before the Firebase Admin SDK is used. Identifiers at rest are SHA-256
            hashes, not raw subject IDs. The full model is documented in{" "}
            <Link href="/docs/security" className="font-medium text-primary underline-offset-4 hover:underline">
              Security &amp; privacy guide
            </Link>
            .
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Icon name="check" size={20} className="text-primary" />
            8. Your rights (RA 10173)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-[15px] leading-relaxed text-muted-foreground">
          <p>
            <strong className="text-foreground">OnePass data:</strong> access, correction, export, and erasure of your
            OnePass account follow OnePass policies in your member portal. Revoking an app in{" "}
            <a href={`${onepassBaseUrl}/onepass/apps`} target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline-offset-4 hover:underline">
              OnePass Connected Apps
            </a>{" "}
            ends that app’s access immediately.
          </p>
          <p>
            <strong className="text-foreground">App Center records:</strong> use “Forget on this device” on any connected
            app’s page to delete its hashed install record and local entry. Reports are anonymous by design (hash or
            null attribution), so there is normally nothing identifiable to delete; if you believe a report you filed
            contains identifying details you typed yourself, contact ICS through OnePass and admins will remove it.
          </p>
          <p>
            <strong className="text-foreground">This browser:</strong> clear site data/storage for this origin to erase
            theme, session markers, and device connected lists locally.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Icon name="info" size={20} className="text-primary" />
            9. Changes and contact
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-[15px] leading-relaxed text-muted-foreground">
          <p>
            If collection practices change materially, this policy will be updated here with a new “last updated” date
            before the change takes effect. Continued use after an update means the updated policy applies to data
            handled from that point.
          </p>
          <p>
            Privacy questions about this store: contact the Integrated Computer Society through your{" "}
            <a href={`${onepassBaseUrl}/onepass`} target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline-offset-4 hover:underline">
              OnePass member portal
            </a>
            . Account-level privacy requests belong with OnePass as the identity provider. See also the{" "}
            <Link href="/terms" className="font-medium text-primary underline-offset-4 hover:underline">Terms of use</Link> and the{" "}
            <Link href="/docs/security" className="font-medium text-primary underline-offset-4 hover:underline">security guide</Link>.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
