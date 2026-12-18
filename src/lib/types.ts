/**
 * Shared types for the ICS App Center.
 *
 * App metadata mirrors the OnePass public catalog payload
 * (GET /api/v1/public/apps) exactly. Store-local data (categories,
 * featured apps, overrides, reports, installs) lives in Firestore and
 * never contains personal data from OnePass.
 */

export type Visibility = "all" | "member_only" | "admin_only";

/**
 * Trust tier from OnePass (GET /api/v1/apps/{id}/verification badge_type):
 * official = admin-system tool, verified = certified app, pending = sandbox /
 * awaiting review, suspended, revoked = unverified/withdrawn. Drives which
 * Neocities badge seal the storefront shows (see components/store/badges.tsx).
 */
export type TrustBadgeType = "official" | "verified" | "pending" | "suspended" | "revoked";

export interface PublicDeveloper {
  name: string | null;
  is_verified: boolean;
}

export interface Collaborator {
  name: string;
  role: string;
}

/** One application from the OnePass public catalog. */
export interface PublicApp {
  /** Public OAuth client_id (op_live_client_... / op_test_client_...). */
  id: string;
  name: string;
  description: string | null;
  logo_url: string | null;
  homepage_url: string | null;
  privacy_policy_url: string | null;
  terms_url: string | null;
  visibility: Visibility | string;
  scopes: string[];
  developer: PublicDeveloper;
  collaborators: Collaborator[];
  status: string | null;
  /** Trust tier seal (enriched server-side from the OnePass verification endpoint). */
  trust_badge_type?: TrustBadgeType;
  /** Neocities badge asset URL OnePass reports for this app, when available. */
  badge_asset_url?: string | null;
  /** Present only when OnePass includes them; treated as optional signals. */
  is_admin_system?: boolean;
  /** True only after an ICS admin approved this app in OnePass governance. */
  admin_approved?: boolean;
  tool_manifest?: Record<string, unknown> | null;
  cardshells?: unknown[];
  created_at?: string | null;
  [key: string]: unknown;
}

/** A storefront category managed by admins in Firestore. */
export interface StoreCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  /** Apps in this category inherit this visibility. */
  visibility: Visibility;
  sortOrder: number;
  icon: string | null;
}

/** Firestore doc pinning an app to the Featured rail. */
export interface FeaturedEntry {
  appId: string;
  sortOrder: number;
  note: string | null;
}

/** Firestore doc curating one app: category assignment, tags, visibility in store. */
export interface AppOverride {
  appId: string;
  categorySlug: string | null;
  tags: string[];
  hidden: boolean;
}

/** One storefront screenshot (WebP, compressed + metadata-stripped server-side). */
export interface ListingScreenshot {
  url: string;
  caption: string | null;
  order: number;
}

/**
 * Developer-owned storefront listing in Firestore (`app_listings`).
 *
 * Strict boundary: only storefront surface fields live here. Identity,
 * OAuth credentials, redirect URIs, scopes, official links, and team
 * ownership stay in OnePass DevCon and are never written by the App Center.
 */
export interface StoreListing {
  appId: string;
  aboutMarkdown: string | null;
  logoOverrideUrl: string | null;
  screenshots: ListingScreenshot[];
  /** Developer-chosen storefront category slug (admin override still wins). */
  categorySlug: string | null;
  isClaimed: boolean;
  updatedAt: string | null;
}

/** A developer request for a missing storefront category (admin reviewed). */
export interface CategoryRequestSummary {
  id: string;
  appId: string;
  name: string;
  description: string | null;
  status: string;
  categorySlug: string | null;
  createdAt: string | null;
}

/** One app owned by the signed-in developer (GET /api/v1/apps on OnePass). */
export interface DeveloperAppSummary {
  clientId: string;
  name: string;
  status: string | null;
  mode: string | null;
  listing: StoreListing | null;
  claimRequestStatus: "pending" | "approved" | "rejected" | null;
}

/** Public App Center analytics for one listing (never exposed by OnePass). */
export interface AppAnalytics {
  totalViews: number;
  signedInViews: number;
  guestViews: number;
  uniqueSignedInUsers: number;
  monthly: { month: string; views: number }[];
  yearly: { year: string; views: number }[];
  lastViewedAt: string | null;
}

/** A PublicApp merged with its Firestore curation (when present). */
export interface EnrichedApp extends PublicApp {
  storeCategorySlug: string | null;
  storeCategoryName: string | null;
  storeVisibility: Visibility;
  tags: string[];
  featured: boolean;
  featuredOrder: number;
  hiddenInStore: boolean;
  /** Developer storefront copy from `app_listings` (null = use OnePass description). */
  storeAboutMarkdown: string | null;
  /** Developer screenshots from `app_listings` (max 4). */
  storeScreenshots: ListingScreenshot[];
  /** True once the listing is claimed in the App Center. */
  storeIsClaimed: boolean;
}

export type ReportStatus = "open" | "reviewing" | "resolved";

export interface AppReportInput {
  appId: string;
  appName: string;
  reason: string;
  details: string;
  reporterHash: string | null;
}

/**
 * A community review. Keyed `${reviewerHash}_${appId}` (one per user per
 * app, editable). Reviewer identity never leaves the store: only the
 * SHA-256 hash is stored, and listings show "ICS member" + date.
 */
export interface ReviewRecord {
  id: string;
  appId: string;
  rating: number; // 1–5
  body: string;
  createdAt: string; // ISO
  updatedAt: string; // ISO
  /** True when the record belongs to the current signed-in user. */
  mine?: boolean;
  /**
   * Opt-in public identity (only when the reviewer ticked “show my name
   * and photo”, from their consented OnePass profile claims). Null/absent
   * means the review stays anonymous (“ICS member”).
   */
  displayName?: string | null;
  pictureUrl?: string | null;
}

/** Aggregated rating stats for one app (public). */
export interface ReviewStats {
  average: number;
  count: number;
  /** rating (1–5) → number of reviews */
  distribution: Record<number, number>;
}

/** An install record. Keyed by a SHA-256 hash of the OnePass sub — no PII. */
export interface InstallRecord {
  id: string;
  userHash: string;
  appId: string;
  installedAt: string;
}

export interface AppsResponse {
  success: boolean;
  count: number;
  data: PublicApp[];
  source: "onepass-public" | "onepass-directory";
  fetchedAt: string;
}
