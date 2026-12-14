"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/lyra/icon";

/**
 * Legacy route: the Connected apps panel now lives in-app at /connected
 * (live OnePass authorizations with revoke). This address forwards there
 * so old links, bookmarks, and post-connect paths keep working.
 */
export default function InstalledRedirectPage() {
  const router = useRouter();

  React.useEffect(() => {
    router.replace("/connected");
  }, [router]);

  return (
    <div className="container flex max-w-md flex-col items-center gap-4 py-24 text-center">
      <span className="flex size-14 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <Icon name="plugs" size={26} />
      </span>
      <h1 className="font-display text-xl font-semibold">Your connected apps</h1>
      <p className="text-sm leading-relaxed text-muted-foreground">
        See everything you have authorized, review granted permissions, and revoke access — live from OnePass,
        without leaving the App Center.
      </p>
      <Button asChild>
        <Link href="/connected">
          <Icon name="plugs" size={16} />
          Open Connected apps
        </Link>
      </Button>
    </div>
  );
}
