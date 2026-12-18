"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Icon } from "@/components/lyra/icon";
import { onepassBaseUrl } from "@/lib/env";
import { cn } from "@/lib/utils";
import type { PublicApp } from "@/lib/types";

/**
 * Shown when a listing has no developer-provided privacy policy or terms.
 * The app is never hidden: the OnePass identity layer itself is governed by
 * RA 10173 (Data Privacy Act of 2012), and this badge says so plainly.
 *
 * It does not promise that a third-party app has no policy of its own — it
 * explains exactly what OnePass guarantees before any data is shared.
 */
export function OnepassPrivacyNotice({
  app,
  variant = "badge",
  className,
}: {
  app: PublicApp;
  variant?: "badge" | "inline";
  className?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const missingPrivacy = !app.privacy_policy_url;
  const missingTerms = !app.terms_url;
  if (!missingPrivacy && !missingTerms) return null;

  const missingLabel =
    missingPrivacy && missingTerms
      ? "no privacy policy or terms link"
      : missingPrivacy
        ? "no privacy policy link"
        : "no terms link";

  return (
    <>
      {variant === "inline" ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={cn(
            "inline-flex items-center gap-1 rounded-md px-1 text-sm text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            className,
          )}
        >
          <Icon name="shield" size={14} aria-hidden />
          Protected by OnePass Core Privacy
        </button>
      ) : (
        <button
          type="button"
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            setOpen(true);
          }}
          title="This listing has no developer privacy/terms link. OnePass Core privacy rules still apply."
          className={cn(
            "relative z-10 inline-flex items-center gap-1.5 rounded-md border border-primary/25 bg-primary/5 px-2 py-0.5 text-[11px] font-medium text-primary transition-colors hover:border-primary/45 hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            className,
          )}
        >
          <Icon name="shield" size={13} aria-hidden />
          Protected by OnePass Core Privacy
        </button>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[88dvh] sm:max-w-lg" aria-describedby="onepass-privacy-desc">
          <span aria-hidden="true" className="mx-auto -mt-1 h-1 w-10 rounded-full bg-border sm:hidden" />
          <DialogHeader>
            <span className="flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20">
              <Icon name="shield" size={24} />
            </span>
            <DialogTitle>Protected by OnePass Core Privacy</DialogTitle>
            <DialogDescription id="onepass-privacy-desc">
              {app.name} is listed with {missingLabel}, so this badge explains the identity rules that still apply.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">
            <p>
              OnePass Core runs under the <strong className="font-semibold text-foreground">Data Privacy Act of 2012 (RA 10173)</strong>.
              Before this app receives anything about you, OnePass shows you the exact permissions it asks for and records your consent.
              You can revoke access at any time from{" "}
              <Link href="/connected" className="font-medium text-primary underline-offset-4 hover:underline">
                Connected apps
              </Link>
              .
            </p>
            <ul className="space-y-1.5">
              {[
                "No app receives your OnePass password or student number.",
                "Only the scopes you approve are shared — nothing more.",
                "OnePass never sells, rents, or resells member data.",
                "Consent decisions and revocations are audit-logged.",
                "The app cannot receive your name, email, or photo without your consent.",
              ].map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <Icon name="check" size={15} className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
            <p className="rounded-xl border bg-muted/40 p-3 text-[13px] leading-relaxed">
              This badge covers the OnePass identity layer, not the third-party app&apos;s own data handling. If you need
              the app&apos;s own policy, ask the developer through the Report action or contact the ICS Data Protection
              Officer at <span className="font-medium text-foreground">privacy@npc.edu.ph</span>.
            </p>
          </div>

          <DialogFooter className="gap-2 [&>*]:w-full sm:[&>*]:w-auto">
            <Button asChild variant="outline">
              <Link href="/privacy">App Center privacy policy</Link>
            </Button>
            <Button asChild variant="outline">
              <a href={`${onepassBaseUrl}/docs/public/privacy`} target="_blank" rel="noopener noreferrer">
                <Icon name="external" size={15} />
                OnePass privacy
              </a>
            </Button>
            <Button type="button" onClick={() => setOpen(false)}>
              Got it
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
