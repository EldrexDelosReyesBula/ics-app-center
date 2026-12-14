import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Icon } from "@/components/lyra/icon";
import { onepassBaseUrl } from "@/lib/env";

export const metadata: Metadata = {
  title: "Terms of use",
  description: "How listings, connecting, reporting, and admin curation work in the ICS App Center.",
};

const sections = [
  {
    title: "Listings are live OnePass data",
    body: [
      "Every listing, logo, developer name, verified badge, collaborator, and permission shown here is read from OnePass at request time. If a developer updates their app in OnePass, this storefront reflects it without a separate upload.",
      "Verified by ICS means the developer account's institutional email is verified in OnePass. It is not a security audit of the app's code. Always read the declared permissions before connecting.",
    ],
  },
  {
    title: "Connecting an app",
    body: [
      "Connect starts a standard OnePass OAuth 2.0 authorization with PKCE for that app. Consent is granted or denied on OnePass, under your OnePass account. The App Center confirms the result once, revokes the temporary token, and remembers the install with a hashed ID.",
      "Visibility rules: everyone-listed apps can be connected by anyone; member-only categories require a OnePass sign-in; admin-only listings and admin systems require an ICS admin account. OnePass enforces the same rules again when the app calls its APIs.",
      "Some apps must register this store's callback address in the OnePass Developer Console before Connect can finish. If that step is missing, OnePass shows an error and nothing is connected.",
    ],
  },
  {
    title: "Reports and moderation",
    body: [
      "Anyone can report a suspicious listing. Reports are reviewed by ICS admins in the App Center admin console and stored without personal identifiers. Reporting does not contact the developer automatically.",
      "To suspend an app itself, ICS admins use OnePass governance. Suspended apps disappear from this catalog on the next refresh.",
    ],
  },
  {
    title: "Admin curation",
    body: [
      "ICS admins assign categories, pin featured apps, add search tags, and hide listings in the App Center only. Curation never changes the underlying OnePass application, its scopes, or its approval state.",
    ],
  },
  {
    title: "No warranty",
    body: [
      "Listings are provided as-is for the ICS community. Descriptions are written by developers. The Integrated Computer Society does not guarantee that a third-party tool is error-free, and students remain responsible for reviewing permissions before connecting.",
    ],
  },
];

export default function TermsPage() {
  return (
    <div className="container max-w-3xl space-y-6 py-10 sm:py-12">
      <header className="space-y-2">
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Terms of use</h1>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          By browsing or connecting apps here you agree to these storefront terms. Your OnePass account itself
          remains governed by OnePass policies.
        </p>
      </header>

      {sections.map((section) => (
        <Card key={section.title}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Icon name="info" size={20} className="text-primary" />
              {section.title}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-[15px] leading-relaxed text-muted-foreground">
            {section.body.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </CardContent>
        </Card>
      ))}

      <p className="text-sm text-muted-foreground">
        Identity, consent, and revocation live in{" "}
        <a href={`${onepassBaseUrl}/onepass/apps`} target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline-offset-4 hover:underline">
          OnePass Connected Apps
        </a>
        . See also the <Link href="/privacy" className="font-medium text-primary underline-offset-4 hover:underline">privacy notice</Link>.
      </p>
    </div>
  );
}
