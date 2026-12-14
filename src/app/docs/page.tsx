import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/lyra/icon";
import { DocLead, DocTitle, DocsLayout } from "@/components/docs/docs-layout";
import { DOC_NAV } from "@/lib/docs-nav";
import { onepassBaseUrl } from "@/lib/env";

export const metadata: Metadata = {
  title: "Documentation",
  description: "Guides for using, connecting, publishing, administering, and deploying the ICS App Center.",
};

/** Documentation hub: every guide in one place, linked from the storefront footer and header. */
export default function DocsIndexPage() {
  return (
    <DocsLayout>
      <DocTitle>Documentation</DocTitle>
      <DocLead>
        Everything about the ICS App Center for members, developers, and admins: how to browse and connect apps,
        how developers publish from OnePass, how admins curate the store, and how data stays secure. Identity,
        consent, and app data always live in OnePass — this storefront only presents and connects.
      </DocLead>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {DOC_NAV.filter((item) => item.href !== "/docs").map((item) => (
          <Link key={item.href} href={item.href} className="group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xl">
            <Card className="h-full p-5 transition-all duration-300 [transition-timing-function:cubic-bezier(0.34,1.56,0.64,1)] group-hover:-translate-y-0.5 group-hover:border-primary/40 group-hover:shadow-md">
              <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Icon name={item.icon} size={20} />
              </span>
              <h2 className="mt-3 font-display text-lg font-semibold tracking-tight group-hover:text-primary">{item.label}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{item.hint}</p>
            </Card>
          </Link>
        ))}
      </div>

      <Card className="p-5">
        <h2 className="font-display text-lg font-semibold tracking-tight">New here? Start in this order</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-[15px] leading-relaxed text-muted-foreground marker:font-semibold marker:text-primary">
          <li>
            <Link href="/docs/getting-started" className="font-medium text-primary underline-offset-4 hover:underline">Getting started</Link> — find apps, read badges and permissions.
          </li>
          <li>
            <Link href="/docs/connecting-apps" className="font-medium text-primary underline-offset-4 hover:underline">Connecting apps</Link> — consent, Connected Apps in OnePass, revoking.
          </li>
          <li>Building something? Read <Link href="/docs/developers" className="font-medium text-primary underline-offset-4 hover:underline">For developers</Link> before you publish.</li>
          <li>Running the store? <Link href="/docs/admin-guide" className="font-medium text-primary underline-offset-4 hover:underline">For admins</Link> covers curation and reports.</li>
        </ol>
        <p className="mt-4 text-sm text-muted-foreground">
          Need your OnePass account itself? Go to the{" "}
          <a href={`${onepassBaseUrl}/onepass`} target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline-offset-4 hover:underline">
            OnePass member portal
          </a>{" "}
          or review the <Link href="/privacy" className="font-medium text-primary underline-offset-4 hover:underline">Privacy Policy</Link> and{" "}
          <Link href="/terms" className="font-medium text-primary underline-offset-4 hover:underline">Terms of use</Link>.
        </p>
      </Card>
    </DocsLayout>
  );
}
