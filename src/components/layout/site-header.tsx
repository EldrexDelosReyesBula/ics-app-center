"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/lyra/icon";
import { sessionRoleLabel, useSession, type SessionUser } from "@/components/providers/auth-provider";
import { useTheme } from "@/components/providers/theme-provider";
import { onepassBaseUrl } from "@/lib/env";
import { cn, initials } from "@/lib/utils";

function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={toggleTheme}
      aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
      className="text-muted-foreground hover:text-foreground"
    >
      <Icon name={theme === "dark" ? "sun" : "moon"} size={20} />
    </Button>
  );
}

function AccountMenu({ user, onSignOut }: { user: SessionUser; onSignOut: () => void }) {
  const [open, setOpen] = React.useState(false);
  const menuRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const itemClass =
    "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex items-center gap-2 rounded-xl border bg-background py-1.5 pl-1.5 pr-2.5 shadow-sm transition-all duration-300 ease-spring hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97]"
      >
        <span className="relative flex shrink-0" aria-hidden="true">
          {user.picture ? (
            // eslint-disable-next-line @next/next/no-img-element -- consented OnePass profile photo (https only)
            <img src={user.picture} alt="" width={32} height={32} className="size-8 rounded-lg object-cover bg-muted" loading="lazy" />
          ) : (
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary font-display text-[13px] font-bold text-primary-foreground">
              {initials(user.name ?? user.email ?? "User")}
            </span>
          )}
          {user.status ? (
            <span
              className={cn(
                "absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full ring-2 ring-background",
                user.status === "active" ? "bg-emerald-500" : "bg-amber-500",
              )}
            />
          ) : null}
        </span>
        <span className="hidden max-w-32 truncate text-sm font-medium md:block">{user.name ?? "OnePass member"}</span>
        <span
          className={cn(
            "hidden shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold md:inline-flex",
            user.isAdmin
              ? "border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300"
              : user.role === "developer"
                ? "border-sky-500/40 bg-sky-500/15 text-sky-700 dark:text-sky-300"
                : "border-border bg-muted text-muted-foreground",
          )}
          aria-label={`OnePass role: ${sessionRoleLabel(user)}`}
          title={`${sessionRoleLabel(user)}${user.status ? ` · ${user.status}` : ""}`}
        >
          {sessionRoleLabel(user)}
        </span>
        <Icon name="chevronDown" size={16} className="text-muted-foreground" />
      </button>

      {open ? (
        <div
          role="menu"
          aria-label="Account"
          className="absolute right-0 top-full z-50 mt-2 w-64 origin-top-right rounded-xl border bg-popover p-1.5 shadow-lg animate-spring-pop"
        >
          <div className="border-b px-3 py-2.5">
            <p className="truncate text-sm font-semibold">{user.name ?? "OnePass member"}</p>
            {user.email ? <p className="truncate text-xs text-muted-foreground">{user.email}</p> : null}
            <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
              <span
                aria-hidden="true"
                className={cn("size-2 rounded-full", user.status === "active" ? "bg-emerald-500" : user.status ? "bg-amber-500" : "bg-muted-foreground/50")}
              />
              {sessionRoleLabel(user)}
              {user.status ? <span aria-label={`account status ${user.status}`}>· {user.status === "active" ? "Active" : user.status.replace(/_/g, " ")}</span> : null}
            </p>
          </div>
          <div className="py-1">
            {user.isAdmin ? (
              <>
                <Link href="/admin" role="menuitem" className={itemClass} onClick={() => setOpen(false)}>
                  <Icon name="shield" size={18} /> Admin console
                </Link>
                <Link href="/developer" role="menuitem" className={itemClass} onClick={() => setOpen(false)}>
                  <Icon name="hammer" size={18} /> Developer Studio
                </Link>
              </>
            ) : (
              <>
                <a href={`${onepassBaseUrl}/onepass`} role="menuitem" className={itemClass} target="_blank" rel="noopener noreferrer">
                  <Icon name="idCard" size={18} /> OnePass profile
                  <Icon name="external" size={14} className="ml-auto text-muted-foreground" />
                </a>
                <Link href="/connected" role="menuitem" className={itemClass} onClick={() => setOpen(false)}>
                  <Icon name="plugs" size={18} /> Connected apps
                </Link>
              </>
            )}
            <button
              type="button"
              role="menuitem"
              className={cn(itemClass, "w-full text-left text-destructive hover:bg-destructive/10")}
              onClick={() => {
                setOpen(false);
                onSignOut();
              }}
            >
              <Icon name="signOut" size={18} /> Sign out
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function AccountArea() {
  const session = useSession();

  if (session.status === "loading") {
    // Silent SSO detection window (a few seconds): signal the probe, don't
    // flash a misleading sign-in button. Resolves to account chip or button.
    return (
      <span
        role="status"
        aria-live="polite"
        className="inline-flex min-w-10 items-center justify-center gap-2 rounded-xl border bg-muted/50 px-3 py-2 text-sm text-muted-foreground sm:min-w-44"
      >
        <Icon name="refresh" size={16} className="animate-spin text-primary" aria-hidden />
        <span className="hidden sm:inline">Checking OnePass…</span>
        <span className="sr-only sm:hidden">Checking OnePass session</span>
      </span>
    );
  }

  if (session.status === "authenticated" && session.user) {
    return <AccountMenu user={session.user} onSignOut={session.signOut} />;
  }

  if (!session.signInConfigured) {
    return (
      <Button type="button" variant="outline" disabled aria-disabled="true" className="shrink-0 px-3 sm:px-4">
        <Icon name="signIn" size={16} />
        <span className="hidden sm:inline">Sign in with OnePass</span>
        <span className="sm:hidden">Sign in</span>
      </Button>
    );
  }

  const signInLabel = session.consentRequired ? "Continue sign-in" : "Sign in with OnePass";

  return (
    <Button
      type="button"
      onClick={() => void session.signIn().catch(() => undefined)}
      aria-label={signInLabel}
      className="shrink-0 px-3 sm:px-4"
    >
      <Icon name="signIn" size={18} />
      <span className="hidden sm:inline">{signInLabel}</span>
      <span className="sm:hidden">{session.consentRequired ? "Continue" : "Sign in"}</span>
    </Button>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const session = useSession();
  const isAdmin = session.user?.isAdmin === true;

  const links = [
    { href: "/", label: "Home", icon: "home" as const, active: pathname === "/", external: false },
    { href: "/docs", label: "Docs", icon: "book" as const, active: pathname.startsWith("/docs"), external: false },
    { href: "/developer", label: "Developers", icon: "hammer" as const, active: pathname.startsWith("/developer"), external: false },
    ...(isAdmin ? [{ href: "/admin", label: "Admin", icon: "shield" as const, active: pathname.startsWith("/admin"), external: false }] : []),
  ];
  const connectedAppsLink = {
    href: "/connected",
    label: "Connected apps",
    icon: "plugs" as const,
  };

  return (
    <>
    <header className="glass-refract sticky top-0 z-40 border-b border-border/70 bg-background/80 shadow-[inset_0_1px_0_0_rgb(255_255_255/0.35)] dark:shadow-[inset_0_1px_0_0_rgb(255_255_255/0.07)]">
      <div className="container flex h-16 items-center gap-2 sm:gap-3">
        <Link href="/" className="flex min-w-0 items-center gap-2 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:gap-2.5" aria-label="ICS App Center home">
          <Image
            src="/logo.png"
            alt=""
            width={850}
            height={631}
            priority
            className="h-9 w-auto shrink-0 object-contain sm:h-10"
          />
          <span className="min-w-0 leading-tight">
            <span className="block truncate font-display text-[15px] font-bold tracking-tight sm:text-[17px]">ICS App Center</span>
            <span className="hidden text-[11px] font-medium uppercase tracking-wide text-muted-foreground sm:block">OnePass ecosystem</span>
          </span>
        </Link>

        <nav aria-label="Primary" className="ml-4 hidden items-center gap-1 md:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={link.active ? "page" : undefined}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                link.active ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
            >
              <Icon name={link.icon} size={18} />
              {link.label}
            </Link>
          ))}
          {isAdmin ? null : (
            <Link
              href={connectedAppsLink.href}
              className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Icon name={connectedAppsLink.icon} size={18} />
              {connectedAppsLink.label}
            </Link>
          )}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
          <ThemeToggle />
          <AccountArea />
        </div>
      </div>

    </header>

      {/* Mobile bottom tab bar: thumb-reach primary navigation with icon + label metaphors. */}
      <nav
        aria-label="Primary mobile"
        className="glass-refract fixed inset-x-0 bottom-0 z-40 border-t border-border/70 bg-background/85 shadow-[inset_0_1px_0_0_rgb(255_255_255/0.35)] dark:shadow-[inset_0_1px_0_0_rgb(255_255_255/0.07)] md:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={link.active ? "page" : undefined}
              className="flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              <span
                className={cn(
                  "flex items-center justify-center rounded-full px-4 py-1 transition-colors",
                  link.active ? "bg-primary/12 text-primary" : "text-muted-foreground",
                )}
              >
                <Icon name={link.icon} size={21} />
              </span>
              <span className={link.active ? "text-primary" : "text-muted-foreground"}>{link.label}</span>
            </Link>
          ))}
          {isAdmin ? null : (
            <Link
              href={connectedAppsLink.href}
              className="flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              <span
                className={cn(
                  "flex items-center justify-center rounded-full px-4 py-1 transition-colors",
                  pathname.startsWith("/connected") ? "bg-primary/12 text-primary" : "text-muted-foreground",
                )}
              >
                <Icon name={connectedAppsLink.icon} size={21} />
              </span>
              <span className={pathname.startsWith("/connected") ? "text-primary" : "text-muted-foreground"}>Connected</span>
            </Link>
          )}
        </div>
      </nav>
    </>
  );
}
