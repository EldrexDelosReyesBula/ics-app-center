import Image from "next/image";
import Link from "next/link";
import { Icon } from "@/components/lyra/icon";
import { onepassBaseUrl } from "@/lib/env";

const STORE_LINKS = [
  { href: "/", label: "Storefront" },
  { href: "/connected", label: "Connected apps" },
  { href: "/docs", label: "Documentation" },
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms of use" },
];

export function SiteFooter() {
  const year = new Date().getFullYear();
  const onepassLinks = [
    { href: `${onepassBaseUrl}/onepass`, label: "Member portal" },
    { href: `${onepassBaseUrl}/verify`, label: "Public ID verification" },
  ];

  return (
    <footer className="border-t bg-muted/40 pb-20 md:pb-0">
      <div className="container grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-3">
          <div className="flex items-center gap-2.5">
            <Image
              src="/logo.png"
              alt=""
              width={850}
              height={631}
              className="h-9 w-auto shrink-0 object-contain"
            />
            <span className="font-display text-[17px] font-bold tracking-tight">ICS App Center</span>
          </div>
          <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
            The marketplace for ICS tools. Listing data comes live from OnePass; this store keeps only public
            listing metadata, categories, and reports you submit.
          </p>
        </div>

        <nav aria-label="App Center">
          <h2 className="mb-3 text-sm font-semibold">App Center</h2>
          <ul className="space-y-2 text-sm text-muted-foreground">
            {STORE_LINKS.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="transition-colors hover:text-foreground hover:underline">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="OnePass">
          <h2 className="mb-3 text-sm font-semibold">OnePass</h2>
          <ul className="space-y-2 text-sm text-muted-foreground">
            {onepassLinks.map((link) => (
              <li key={link.href}>
                <a href={link.href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 transition-colors hover:text-foreground hover:underline">
                  {link.label}
                  <Icon name="external" size={13} />
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <h2 className="mb-3 text-sm font-semibold">Privacy in one line</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            No passwords live here. Sign-in and consent happen on OnePass, and connections are remembered with a
            hashed ID — never your student number or email.
          </p>
        </div>
      </div>

      <div className="border-t">
        <div className="container flex flex-wrap items-center justify-between gap-2 py-4 text-xs text-muted-foreground">
          <p>© {year} Integrated Computer Society — Navotas Polytechnic College.</p>
          <p>Built for the ICS OnePass ecosystem. App Center stores no OnePass passwords or student records.</p>
        </div>
      </div>
    </footer>
  );
}
