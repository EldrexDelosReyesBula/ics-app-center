import type {
  AppOverride,
  EnrichedApp,
  FeaturedEntry,
  PublicApp,
  StoreCategory,
  StoreListing,
  Visibility,
} from "./types";
import { isSafeHttpsUrl } from "./utils";

/**
 * Pure store logic: merge the live OnePass catalog with Firestore curation
 * (categories, featured pins, overrides, developer listings) and apply
 * visibility rules. Kept framework-free so it can be unit-tested without
 * React or Firebase.
 */

const VISIBILITIES: Visibility[] = ["all", "member_only", "admin_only"];

export function asVisibility(value: string | null | undefined): Visibility {
  return VISIBILITIES.includes(value as Visibility) ? (value as Visibility) : "all";
}

export function enrichApps(
  apps: PublicApp[],
  categories: StoreCategory[],
  featured: FeaturedEntry[],
  overrides: AppOverride[],
  listings: StoreListing[] = [],
): EnrichedApp[] {
  const categoryBySlug = new Map(categories.map((category) => [category.slug, category]));
  const featuredByAppId = new Map(featured.map((entry) => [entry.appId, entry]));
  const overrideByAppId = new Map(overrides.map((entry) => [entry.appId, entry]));
  const listingByAppId = new Map(listings.map((entry) => [entry.appId, entry]));

  return apps.map((app) => {
    const override = overrideByAppId.get(app.id);
    const listing = listingByAppId.get(app.id);
    const categorySlug = override?.categorySlug ?? listing?.categorySlug ?? null;
    const category = categorySlug ? categoryBySlug.get(categorySlug) : undefined;
    const featuredEntry = featuredByAppId.get(app.id);
    const logoOverride = listing?.logoOverrideUrl;
    return {
      ...app,
      // A developer's App Center logo override replaces the base OAuth logo
      // for storefront display only; OnePass keeps the original.
      logo_url: isSafeHttpsUrl(logoOverride) ? logoOverride : app.logo_url,
      visibility: asVisibility(app.visibility),
      storeCategorySlug: categorySlug,
      storeCategoryName: category?.name ?? null,
      // Categories carry the visibility; apps inherit it. Without a
      // category assignment the OnePass visibility governs.
      storeVisibility: category ? category.visibility : asVisibility(app.visibility),
      tags: override?.tags ?? [],
      featured: Boolean(featuredEntry),
      featuredOrder: featuredEntry?.sortOrder ?? Number.MAX_SAFE_INTEGER,
      hiddenInStore: override?.hidden === true,
      storeAboutMarkdown: listing?.aboutMarkdown ?? null,
      storeScreenshots: listing?.screenshots ?? [],
      storeIsClaimed: listing?.isClaimed === true,
    };
  });
}

/**
 * Apps shown in the storefront. Listing visibility is NOT access control:
 * every admin-approved ecosystem app is listable by everyone (its public
 * catalog data is already public), including admin-only tools — they carry
 * an "Admins only" badge and their Connect action stays gated at the
 * button + OnePass consent layers. Only store-hidden listings are excluded.
 * The session parameter is kept for signature compatibility; it no longer
 * filters listings.
 */
export function visibleApps(
  apps: EnrichedApp[],
  _session: { signedIn: boolean; isAdmin: boolean },
): EnrichedApp[] {
  return apps.filter((app) => !app.hiddenInStore);
}

export function featuredApps(apps: EnrichedApp[]): EnrichedApp[] {
  return apps
    .filter((app) => app.featured)
    .sort((a, b) => a.featuredOrder - b.featuredOrder || a.name.localeCompare(b.name));
}

/** True when the app offers CardShell widgets (manifest signal from OnePass). */
export function hasCardShell(app: EnrichedApp): boolean {
  if (Array.isArray(app.cardshells) && app.cardshells.length > 0) return true;
  const manifest = app.tool_manifest;
  if (!manifest) return false;
  const shells = manifest.cardshells ?? manifest.cardshell;
  return Array.isArray(shells) ? shells.length > 0 : Boolean(shells);
}

/** True when the app accepts OnePass tool operators. */
export function acceptsOperators(app: EnrichedApp): boolean {
  if (app.scopes.includes("operator.access")) return true;
  const manifest = app.tool_manifest;
  if (!manifest) return false;
  const operator = manifest.operator as Record<string, unknown> | undefined;
  const roles = manifest.operator_roles ?? operator?.roles;
  return Array.isArray(roles) ? roles.length > 0 : Boolean(operator);
}

/** True when OnePass marks the app as an admin system. */
export function isAdminSystemApp(app: EnrichedApp): boolean {
  return app.is_admin_system === true || app.storeVisibility === "admin_only";
}

/** Plain-text preview of developer Markdown for cards and featured blurbs. */
export function markdownPreview(markdown: string | null | undefined): string {
  return (markdown ?? "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^\s{0,3}>\s?/gm, "")
    .replace(/^\s{0,3}[-*+]\s+/gm, "")
    .replace(/^\s{0,3}\d+\.\s+/gm, "")
    .replace(/[*_~]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * The public description shown on cards and meta tags: the OnePass summary
 * first, falling back to the developer's storefront Markdown when OnePass has
 * no description. Stored listings are public, so developer copy always shows.
 */
export function publicDescription(app: Pick<EnrichedApp, "description" | "storeAboutMarkdown">): string {
  const primary = (app.description ?? "").trim();
  if (primary !== "") return primary;
  return markdownPreview(app.storeAboutMarkdown);
}

/** Human label for each visibility level. */
export function visibilityLabel(visibility: Visibility): string {
  switch (visibility) {
    case "admin_only":
      return "Admins only";
    case "member_only":
      return "Members only";
    default:
      return "Everyone";
  }
}
