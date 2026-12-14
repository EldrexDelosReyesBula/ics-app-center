import type { IconName } from "@/components/lyra/icon";

/**
 * Documentation navigation data.
 * Kept in a plain module (no "use client") so both the client DocsLayout
 * and server guide pages can read it without crossing the RSC boundary.
 */
export const DOC_NAV: { href: string; label: string; icon: IconName; hint: string }[] = [
  { href: "/docs", label: "Overview", icon: "book", hint: "Start here" },
  { href: "/docs/getting-started", label: "Getting started", icon: "home", hint: "Browse, search, filter" },
  { href: "/docs/connecting-apps", label: "Connecting apps", icon: "plugs", hint: "Consent and Connected Apps" },
  { href: "/docs/developers", label: "For developers", icon: "hammer", hint: "Publish from OnePass DevCon" },
  { href: "/docs/mcp", label: "MCP server", icon: "cpu", hint: "AI agents with a OnePass PAT" },
  { href: "/docs/admin-guide", label: "For admins", icon: "shield", hint: "Categories, featured, reports" },
  { href: "/docs/security", label: "Security & privacy", icon: "lock", hint: "What is stored where" },
  { href: "/docs/faq", label: "FAQ", icon: "question", hint: "Common answers" },
];
