import type { ListingScreenshot, StoreListing } from "./types";

/**
 * Storefront listing rules shared by the Developer Studio (browser) and the
 * /api/developer/* routes (server). Pure module — safe on both sides.
 *
 * Only storefront metadata lives here: about copy, a display logo override,
 * and up to four screenshots. Credentials, scopes, redirect URIs, official
 * links, and team ownership never pass through these helpers.
 */

export const MAX_SCREENSHOTS = 4;
export const MAX_ABOUT_LENGTH = 4000;
export const MAX_CAPTION_LENGTH = 120;
export const MAX_LOGO_URL_LENGTH = 500;
export const MAX_SCREENSHOT_BYTES = 8 * 1024 * 1024;
export const SCREENSHOT_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/svg+xml",
] as const;

const APP_ID_PATTERN = /^[A-Za-z0-9_-]{3,128}$/;
const CATEGORY_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Public client_id shape accepted throughout the App Center. */
export function isAppId(value: unknown): value is string {
  return typeof value === "string" && APP_ID_PATTERN.test(value);
}

/** Lowercase kebab-case category slug, or null when empty/malformed. */
export function normalizeCategorySlug(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed === "" || trimmed.length > 60) return null;
  return CATEGORY_SLUG_PATTERN.test(trimmed) ? trimmed : null;
}

/** Trim + cap free text; empty becomes null (never an empty string in storage). */
export function normalizeText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed.slice(0, max);
}

/**
 * Screenshots must be https URLs or same-origin media routes served by this
 * App Center (`/api/media/listing/...`). Local development is served over
 * http, so an absolute URL that matches the caller's own origin is accepted
 * too — nothing else over plain http is.
 */
export function normalizeScreenshotUrl(value: unknown, origin: string): string | null {
  if (typeof value !== "string") return null;
  const raw = value.trim();
  if (raw === "" || raw.length > 800) return null;
  if (raw.startsWith("/api/media/listing/")) {
    try {
      return new URL(raw, origin).toString();
    } catch {
      return null;
    }
  }
  try {
    const url = new URL(raw);
    if (url.protocol === "https:") return url.toString();
    let ownOrigin = "";
    try {
      ownOrigin = new URL(origin).origin;
    } catch {
      ownOrigin = "";
    }
    if (url.protocol === "http:" && ownOrigin !== "" && url.origin === ownOrigin) return url.toString();
    return null;
  } catch {
    return null;
  }
}

/** Sanitize an arbitrary payload into at most 4 ordered screenshots. */
export function normalizeScreenshots(value: unknown, origin: string): ListingScreenshot[] {
  if (!Array.isArray(value)) return [];
  return value
    .slice(0, MAX_SCREENSHOTS)
    .map((entry, index) => {
      const record = entry !== null && typeof entry === "object" ? (entry as Record<string, unknown>) : {};
      const url = normalizeScreenshotUrl(record.url, origin);
      if (!url) return null;
      const order =
        typeof record.order === "number" && Number.isFinite(record.order) ? Math.max(0, Math.min(MAX_SCREENSHOTS - 1, Math.trunc(record.order))) : index;
      return {
        url,
        caption: normalizeText(record.caption, MAX_CAPTION_LENGTH),
        order,
      } satisfies ListingScreenshot;
    })
    .filter((entry): entry is ListingScreenshot => entry !== null)
    .sort((a, b) => a.order - b.order);
}

/** Normalize a Firestore listing document read from the browser. */
export function toStoreListing(appId: string, data: Record<string, unknown>, origin: string): StoreListing {
  const updatedAt = data.updatedAt;
  return {
    appId,
    aboutMarkdown: normalizeText(data.aboutMarkdown, MAX_ABOUT_LENGTH),
    logoOverrideUrl: normalizeScreenshotUrl(data.logoOverrideUrl, origin),
    screenshots: normalizeScreenshots(data.screenshots, origin),
    categorySlug: normalizeCategorySlug(data.categorySlug),
    isClaimed: data.isClaimed === true,
    updatedAt:
      updatedAt && typeof updatedAt === "object" && "toDate" in updatedAt
        ? (updatedAt as { toDate: () => Date }).toDate().toISOString()
        : typeof updatedAt === "string"
          ? updatedAt
          : null,
  };
}

/** One-line summary of a listing for cards/rows. Never HTML. */
export function listingSummary(listing: StoreListing | null): string {
  if (!listing) return "No storefront customization yet";
  const parts: string[] = [];
  if (listing.aboutMarkdown) parts.push("About added");
  if (listing.logoOverrideUrl) parts.push("Logo override");
  if (listing.categorySlug) parts.push("Category set");
  if (listing.screenshots.length > 0) parts.push(`${listing.screenshots.length} screenshot${listing.screenshots.length === 1 ? "" : "s"}`);
  return parts.length > 0 ? parts.join(" · ") : "No storefront customization yet";
}
