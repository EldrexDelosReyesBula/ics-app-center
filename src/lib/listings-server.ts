import "server-only";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { COLLECTIONS, getAdminDb } from "./firebase-admin";
import {
  MAX_ABOUT_LENGTH,
  normalizeCategorySlug,
  normalizeScreenshots,
  normalizeScreenshotUrl,
  normalizeText,
} from "./listing";
import type { CategoryRequestSummary, ListingScreenshot, StoreListing } from "./types";

/**
 * Firestore access for developer storefront listings (server-only).
 *
 * Two collections with a deliberate split:
 * - `app_listings/{clientId}` holds ONLY public storefront fields (about copy,
 *   display logo, screenshots, isClaimed). It is world-readable.
 * - `app_listing_owners/{clientId}` holds the SHA-256 of the claiming
 *   developer's OnePass `sub`. It is never readable by browsers.
 *
 * The App Center never writes to OnePass. Ownership here means "may edit the
 * public store copy", nothing about OAuth credentials, scopes, redirect URIs,
 * teams, or official links — those live in the OnePass Developer Console.
 */

export interface ListingOwnership {
  appId: string;
  ownerHash: string;
  claimedAt: string | null;
}

function timestampToIso(value: unknown): string | null {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === "string") return value;
  return null;
}

/** Read the public storefront listing for one app (null when never saved). */
export async function readListing(appId: string, origin: string): Promise<StoreListing | null> {
  const snapshot = await getAdminDb().collection(COLLECTIONS.appListings).doc(appId).get();
  if (!snapshot.exists) return null;
  const data = (snapshot.data() ?? {}) as Record<string, unknown>;
  return {
    appId,
    aboutMarkdown: normalizeText(data.aboutMarkdown, MAX_ABOUT_LENGTH),
    logoOverrideUrl: normalizeScreenshotUrl(data.logoOverrideUrl, origin),
    screenshots: normalizeScreenshots(data.screenshots, origin),
    categorySlug: normalizeCategorySlug(data.categorySlug),
    isClaimed: data.isClaimed === true,
    updatedAt: timestampToIso(data.updatedAt),
  };
}

/** Read who claimed a listing (server-side only). */
export async function readOwnership(appId: string): Promise<ListingOwnership | null> {
  const snapshot = await getAdminDb().collection("app_listing_owners").doc(appId).get();
  if (!snapshot.exists) return null;
  const data = (snapshot.data() ?? {}) as Record<string, unknown>;
  if (typeof data.ownerHash !== "string" || data.ownerHash.length !== 64) return null;
  return { appId, ownerHash: data.ownerHash, claimedAt: timestampToIso(data.claimedAt) };
}

/**
 * Claim a listing for a verified OnePass owner. Idempotent: re-claiming by the
 * same developer is a no-op; a different hash is rejected so a listing cannot
 * be silently stolen (an admin must resolve that through the claim queue).
 */
export async function claimListing(
  appId: string,
  userHash: string,
): Promise<{ ok: true } | { ok: false; reason: "already_owned_by_other" }> {
  const db = getAdminDb();
  const ownershipRef = db.collection("app_listing_owners").doc(appId);
  const existing = await ownershipRef.get();
  if (existing.exists) {
    const current = existing.data()?.ownerHash;
    if (typeof current === "string" && current !== userHash) {
      return { ok: false, reason: "already_owned_by_other" };
    }
    if (current === userHash) return { ok: true };
  }

  const batch = db.batch();
  batch.set(ownershipRef, { appId, ownerHash: userHash, claimedAt: FieldValue.serverTimestamp() });
  batch.set(
    db.collection(COLLECTIONS.appListings).doc(appId),
    { appId, isClaimed: true, updatedAt: FieldValue.serverTimestamp() },
    { merge: true },
  );
  await batch.commit();
  return { ok: true };
}

export interface ListingInput {
  aboutMarkdown: string | null;
  logoOverrideUrl: string | null;
  screenshots: ListingScreenshot[];
  categorySlug: string | null;
}

/** Normalize an untrusted request body into a safe listing payload. */
export function readListingInput(body: Record<string, unknown>, origin: string): ListingInput {
  return {
    aboutMarkdown: normalizeText(body.aboutMarkdown, MAX_ABOUT_LENGTH),
    logoOverrideUrl: normalizeScreenshotUrl(body.logoOverrideUrl, origin),
    screenshots: normalizeScreenshots(body.screenshots, origin),
    categorySlug: normalizeCategorySlug(body.categorySlug),
  };
}

/** True when the category slug exists in the admin-managed categories collection. */
export async function categoryExists(slug: string): Promise<boolean> {
  const snapshot = await getAdminDb().collection("categories").where("slug", "==", slug).limit(1).get();
  return !snapshot.empty;
}

/** Persist storefront fields for a claimed listing. */
export async function saveListing(appId: string, input: ListingInput): Promise<void> {
  // Storefront fields only. `app_listings` is world-readable, so it never
  // carries an owner hash — that lives in `app_listing_owners`.
  await getAdminDb()
    .collection(COLLECTIONS.appListings)
    .doc(appId)
    .set(
      {
        appId,
        aboutMarkdown: input.aboutMarkdown,
        logoOverrideUrl: input.logoOverrideUrl,
        screenshots: input.screenshots,
        categorySlug: input.categorySlug,
        isClaimed: true,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
}

export const CLAIM_REQUEST_COLLECTION = "claim_requests";

export interface ClaimRequestSummary {
  id: string;
  appId: string;
  requesterName: string | null;
  note: string | null;
  status: string;
  createdAt: string | null;
}

/** Pending claim status for one requester on one app (null when none). */
export async function readClaimRequestStatus(appId: string, userHash: string): Promise<string | null> {
  const snapshot = await getAdminDb()
    .collection(CLAIM_REQUEST_COLLECTION)
    .where("appId", "==", appId)
    .where("requesterHash", "==", userHash)
    .limit(1)
    .get();
  if (snapshot.empty) return null;
  const data = snapshot.docs[0].data();
  return typeof data.status === "string" ? data.status : null;
}

/** File (or refresh) a manual claim request for a collaborator/maintainer. */
export async function requestClaim(
  appId: string,
  userHash: string,
  requesterName: string | null,
  note: string | null,
): Promise<"pending" | "already_requested"> {
  const db = getAdminDb();
  const existing = await db
    .collection(CLAIM_REQUEST_COLLECTION)
    .where("appId", "==", appId)
    .where("requesterHash", "==", userHash)
    .where("status", "==", "pending")
    .limit(1)
    .get();
  if (!existing.empty) return "already_requested";
  await db.collection(CLAIM_REQUEST_COLLECTION).add({
    appId,
    requesterHash: userHash,
    requesterName,
    note,
    status: "pending",
    createdAt: FieldValue.serverTimestamp(),
  });
  return "pending";
}

/* ------------------------------------------------------------------ */
/* Category requests (developers ask admins for a missing category)    */
/* ------------------------------------------------------------------ */

interface RawCategoryRequest {
  id: string;
  appId: string;
  name: string;
  description: string | null;
  status: string;
  categorySlug: string | null;
  createdAt: string | null;
}

function toCategoryRequest(id: string, data: Record<string, unknown>): CategoryRequestSummary {
  return {
    id,
    appId: typeof data.appId === "string" ? data.appId : "",
    name: typeof data.name === "string" ? data.name : "Unnamed category",
    description: typeof data.description === "string" ? data.description : null,
    status: typeof data.status === "string" ? data.status : "pending",
    categorySlug: typeof data.categorySlug === "string" ? data.categorySlug : null,
    createdAt: timestampToIso(data.createdAt),
  };
}

/** File a category request for one app. Reuses an existing pending request. */
export async function requestCategory(input: {
  appId: string;
  requesterHash: string;
  requesterName: string | null;
  name: string;
  description: string | null;
}): Promise<{ status: "pending" | "already_requested"; request: CategoryRequestSummary }> {
  const db = getAdminDb();
  const existing = await db
    .collection(COLLECTIONS.categoryRequests)
    .where("requesterHash", "==", input.requesterHash)
    .where("status", "==", "pending")
    .limit(20)
    .get();
  const duplicate = existing.docs.find((doc) => {
    const data = doc.data() as Record<string, unknown>;
    const sameApp = data.appId === input.appId;
    const sameName =
      typeof data.name === "string" && data.name.trim().toLowerCase() === input.name.trim().toLowerCase();
    return sameApp || sameName;
  });
  if (duplicate) {
    return {
      status: "already_requested",
      request: toCategoryRequest(duplicate.id, duplicate.data() as Record<string, unknown>),
    };
  }

  const ref = await db.collection(COLLECTIONS.categoryRequests).add({
    appId: input.appId,
    requesterHash: input.requesterHash,
    requesterName: input.requesterName,
    name: input.name,
    description: input.description,
    status: "pending",
    createdAt: FieldValue.serverTimestamp(),
  });
  const created = await ref.get();
  return { status: "pending", request: toCategoryRequest(ref.id, (created.data() ?? {}) as Record<string, unknown>) };
}

/** Category requests filed by one developer for one app (all statuses). */
export async function readCategoryRequestsForRequester(
  appId: string,
  userHash: string,
): Promise<CategoryRequestSummary[]> {
  const snapshot = await getAdminDb()
    .collection(COLLECTIONS.categoryRequests)
    .where("appId", "==", appId)
    .where("requesterHash", "==", userHash)
    .limit(20)
    .get();
  return snapshot.docs
    .map((doc) => toCategoryRequest(doc.id, doc.data() as Record<string, unknown>))
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
}

/** Admin queue: category requests by status (default pending). */
export async function listCategoryRequests(status = "pending"): Promise<CategoryRequestSummary[]> {
  const snapshot = await getAdminDb()
    .collection(COLLECTIONS.categoryRequests)
    .where("status", "==", status)
    .limit(100)
    .get();
  return snapshot.docs
    .map((doc) => toCategoryRequest(doc.id, doc.data() as Record<string, unknown>))
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
}

export interface AdminCategoryRequest extends CategoryRequestSummary {
  requesterName: string | null;
  requesterHashPrefix: string | null;
}

/** Admin queue with requester hints (never the full hash). */
export async function listCategoryRequestsForAdmin(status = "pending"): Promise<AdminCategoryRequest[]> {
  const snapshot = await getAdminDb()
    .collection(COLLECTIONS.categoryRequests)
    .where("status", "==", status)
    .limit(100)
    .get();
  return snapshot.docs
    .map((doc) => {
      const data = doc.data() as Record<string, unknown>;
      return {
        ...toCategoryRequest(doc.id, data),
        requesterName: typeof data.requesterName === "string" ? data.requesterName : null,
        requesterHashPrefix: typeof data.requesterHash === "string" ? data.requesterHash.slice(0, 12) : null,
      };
    })
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
}

/** Approve or reject a category request; approval creates + assigns the category. */
export async function resolveCategoryRequest(
  requestId: string,
  action: "approve" | "reject",
  adminHash: string,
): Promise<
  | { ok: true; categorySlug: string | null; status: "approved" | "rejected" }
  | { ok: false; reason: "not_found" | "already_resolved" }
> {
  const db = getAdminDb();
  const requestRef = db.collection(COLLECTIONS.categoryRequests).doc(requestId);
  const snapshot = await requestRef.get();
  if (!snapshot.exists) return { ok: false, reason: "not_found" };
  const data = snapshot.data() as Record<string, unknown>;
  if (typeof data.status === "string" && data.status !== "pending") {
    return { ok: false, reason: "already_resolved" };
  }

  if (action === "reject") {
    await requestRef.set(
      {
        status: "rejected",
        resolvedBy: adminHash,
        resolvedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
    return { ok: true, categorySlug: null, status: "rejected" };
  }

  const name = typeof data.name === "string" && data.name.trim() !== "" ? data.name.trim().slice(0, 80) : "Uncategorized";
  const description = typeof data.description === "string" ? data.description.trim().slice(0, 300) || null : null;
  const slugifyName = (value: string) =>
    value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "category";
  let slug = slugifyName(name);

  const existing = await db.collection("categories").where("slug", "==", slug).limit(1).get();
  if (existing.empty) {
    const all = await db.collection("categories").orderBy("sortOrder", "asc").get();
    const nextOrder =
      all.docs.reduce((max, doc) => {
        const order = doc.data().sortOrder;
        return typeof order === "number" && Number.isFinite(order) ? Math.max(max, order) : max;
      }, -1) + 1;
    await db.collection("categories").add({
      name,
      slug,
      description,
      visibility: "all",
      sortOrder: nextOrder,
      icon: null,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      updatedBy: adminHash,
    });
  } else {
    const existingSlug = existing.docs[0].data().slug;
    if (typeof existingSlug === "string") slug = existingSlug;
  }

  const appId = typeof data.appId === "string" ? data.appId : "";
  const batch = db.batch();
  batch.set(
    requestRef,
    {
      status: "approved",
      categorySlug: slug,
      resolvedBy: adminHash,
      resolvedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );
  if (appId) {
    batch.set(
      db.collection(COLLECTIONS.appListings).doc(appId),
      { appId, categorySlug: slug, updatedAt: FieldValue.serverTimestamp() },
      { merge: true },
    );
  }
  await batch.commit();
  return { ok: true, categorySlug: slug, status: "approved" };
}
