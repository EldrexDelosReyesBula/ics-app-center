import * as React from "react";
import { Icon, type IconName } from "@/components/lyra/icon";
import { cn } from "@/lib/utils";

export function EmptyState({
  icon = "package",
  title,
  description,
  children,
  className,
}: {
  icon?: IconName;
  title: string;
  description: string;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-muted/40 px-6 py-14 text-center",
        className,
      )}
    >
      <span className="flex size-12 items-center justify-center rounded-xl border bg-background text-primary shadow-sm">
        <Icon name={icon} size={24} />
      </span>
      <h2 className="font-display text-lg font-semibold">{title}</h2>
      <p className="max-w-md text-sm text-muted-foreground">{description}</p>
      {children ? <div className="mt-3 flex flex-wrap justify-center gap-2">{children}</div> : null}
    </div>
  );
}
