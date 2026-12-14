import { Skeleton } from "@/components/ui/skeleton";

/** Route-level loading skeleton (shown while a segment streams in). */
export default function Loading() {
  return (
    <div className="container space-y-8 py-10" aria-label="Loading">
      <div className="space-y-3">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-10 w-2/3 max-w-xl" />
        <Skeleton className="h-5 w-1/2 max-w-lg" />
        <Skeleton className="h-14 w-full max-w-2xl rounded-xl" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton key={index} className="h-52" />
        ))}
      </div>
    </div>
  );
}
