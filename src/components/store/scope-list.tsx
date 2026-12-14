import { Icon } from "@/components/lyra/icon";
import { Badge } from "@/components/ui/badge";
import { scopeInfo } from "@/lib/scopes";
import { cn } from "@/lib/utils";

/**
 * Declared-scope disclosure shown before connecting: plain-language label,
 * description, the raw scope pill, and a sensitive marker where relevant.
 * Mirrors the OnePass consent screen's "this application will receive access to".
 */
export function ScopeList({ scopes, className }: { scopes: string[]; className?: string }) {
  if (scopes.length === 0) {
    return <p className="text-sm text-muted-foreground">This app has not declared any scopes in OnePass yet.</p>;
  }
  return (
    <ul className={cn("divide-y divide-border", className)} aria-label="Permissions this app will receive">
      {scopes.map((scope) => {
        const info = scopeInfo(scope);
        return (
          <li key={scope} className="flex items-start gap-3 py-3">
            <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Icon name="check" size={14} weight="bold" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium leading-snug">{info.label}</p>
              <p className="text-sm leading-snug text-muted-foreground">{info.description}</p>
            </div>
            <span className="flex shrink-0 flex-col items-end gap-1">
              <code className="rounded-md bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground">{scope}</code>
              {info.sensitive ? (
                <Badge variant="warning" className="px-1.5 py-0 text-[10px]">
                  Sensitive
                </Badge>
              ) : null}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
