import { cn } from "@/lib/utils";

/** Universal skeleton block. Pair with `skeleton` shimmer from globals.css. */
function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div aria-hidden="true" className={cn("skeleton", className)} {...props} />;
}

export { Skeleton };
