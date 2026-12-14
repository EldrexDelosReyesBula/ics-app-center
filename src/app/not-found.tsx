import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/store/empty-state";

export default function NotFound() {
  return (
    <div className="container py-12">
      <EmptyState
        icon="search"
        title="Page not found"
        description="That app or page is not in the App Center. It may have been unpublished in OnePass, or the link is old."
      >
        <Button asChild>
          <Link href="/">Browse the storefront</Link>
        </Button>
      </EmptyState>
    </div>
  );
}
