"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/store/empty-state";

/** Segment error boundary with a recovery action (no stack traces shown). */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="container py-12">
      <EmptyState
        icon="warning"
        title="Something went wrong"
        description="This page hit an unexpected problem. Your OnePass account is safe — this only affects the App Center view. Try again, or head back to the storefront."
      >
        <Button type="button" onClick={reset}>
          Try again
        </Button>
        <Button type="button" variant="outline" onClick={() => window.location.assign("/")}>
          Back to storefront
        </Button>
      </EmptyState>
      {process.env.NODE_ENV === "development" ? (
        <p className="mx-auto mt-4 max-w-xl break-words text-center font-mono text-xs text-muted-foreground">{error.message}</p>
      ) : null}
    </div>
  );
}
