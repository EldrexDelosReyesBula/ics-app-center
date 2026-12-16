import "server-only";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { COLLECTIONS, getAdminDb } from "./firebase-admin";
import {
  MAX_ABOUT_LENGTH,
  normalizeScreenshots,
  normalizeScreenshotUrl,
  normalizeText,
} from "./listing";
import type { ListingScreenshot, StoreListing } from "./types";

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
}

/** Normalize an untrusted request body into a safe listing payload. */
export function readListingInput(body: Record<string, unknown>, origin: string): ListingInput {
  return {
    aboutMarkdown: normalizeText(body.aboutMarkdown, MAX_ABOUT_LENGTH),
    logoOverrideUrl: normalizeScreenshotUrl(body.logoOverrideUrl, origin),
    screenshots: normalizeScreenshots(body.screenshots, origin),
  };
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
