"use client";

import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Unsubscribe,
} from "firebase/firestore";
import { getDb } from "./firebase";
import { toStoreListing } from "./listing";
import { slugify } from "./utils";
import type {
  AppOverride,
  AppReportInput,
  FeaturedEntry,
  InstallRecord,
  ReviewRecord,
  ReviewStats,
  StoreCategory,
  StoreListing,
  Visibility,
} from "./types";

/**
 * Browser Firestore access for the App Center store.
 *
 * Reads are public (categories/featured/overrides shape the storefront).
 * Writes from the browser are limited by firestore.rules to:
 *  - reports: create-only, validated fields, no reads.
 *  - installs: docs keyed `${userHash}_${appId}` holding hashes only.
 * Category/featured/report administration goes through /api/admin/*
 * (Admin SDK) after OnePass token verification — never from here.
 */

export const COLLECTION_NAMES = {
  categories: "categories",
  featuredApps: "featured_apps",
  appOverrides: "app_overrides",
  appListings: "app_listings",
  reports: "reports",
  installs: "installs",
  reviews: "reviews",
} as const;

const VISIBILITIES: Visibility[] = ["all", "member_only", "admin_only"];

function asVisibility(value: unknown): Visibility {
  return VISIBILITIES.includes(value as Visibility) ? (value as Visibility) : "all";
}

function timestampToIso(value: unknown): string {
  if (value && typeof value === "object" && "toDate" in value) {
    try {
      return (value as { toDate: () => Date }).toDate().toISOString();
    } catch {
      return new Date().toISOString();
    }
  }
  return new Date().toISOString();
}

/** Subscribe to store categories. Resolves [] when Firebase is not configured. */
export function subscribeCategories(onData: (categories: StoreCategory[]) => void, onError?: (error: Error) => void): Unsubscribe {
  let unsubscribe: Unsubscribe = () => {};
  void (async () => {
    const db = await getDb();
    if (!db) {
      onData([]);
      return;
    }
    unsubscribe = onSnapshot(
      query(collection(db, COLLECTION_NAMES.categories), orderBy("sortOrder", "asc")),
      (snapshot) => {
        const categories: StoreCategory[] = snapshot.docs.map((snap) => {
          const data = snap.data() as Record<string, unknown>;
          return {
            id: snap.id,
            name: typeof data.name === "string" ? data.name : snap.id,
            slug: typeof data.slug === "string" && data.slug ? data.slug : slugify(snap.id),
            description: typeof data.description === "string" ? data.description : null,
            visibility: asVisibility(data.visibility),
            sortOrder: typeof data.sortOrder === "number" ? data.sortOrder : 0,
            icon: typeof data.icon === "string" ? data.icon : null,
          };
        });
        onData(categories);
      },
      (error) => onError?.(error),
    );
  })();
  return () => unsubscribe();
}

/** Subscribe to featured apps (ordered). */
export function subscribeFeatured(onData: (entries: FeaturedEntry[]) => void, onError?: (error: Error) => void): Unsubscribe {
  let unsubscribe: Unsubscribe = () => {};
  void (async () => {
    const db = await getDb();
    if (!db) {
      onData([]);
      return;
    }
    unsubscribe = onSnapshot(
      query(collection(db, COLLECTION_NAMES.featuredApps), orderBy("sortOrder", "asc")),
      (snapshot) => {
        onData(
          snapshot.docs.map((snap) => {
            const data = snap.data() as Record<string, unknown>;
            return {
              appId: typeof data.appId === "string" ? data.appId : snap.id,
              sortOrder: typeof data.sortOrder === "number" ? data.sortOrder : 0,
              note: typeof data.note === "string" ? data.note : null,
            };
          }),
        );
      },
      (error) => onError?.(error),
    );
  })();
  return () => unsubscribe();
}

/** Subscribe to per-app curation overrides (category, tags, hidden). */
export function subscribeOverrides(onData: (overrides: AppOverride[]) => void, onError?: (error: Error) => void): Unsubscribe {
  let unsubscribe: Unsubscribe = () => {};
  void (async () => {
    const db = await getDb();
    if (!db) {
      onData([]);
      return;
    }
    unsubscribe = onSnapshot(
      collection(db, COLLECTION_NAMES.appOverrides),
      (snapshot) => {
        onData(
          snapshot.docs.map((snap) => {
            const data = snap.data() as Record<string, unknown>;
            return {
              appId: typeof data.appId === "string" ? data.appId : snap.id,
              categorySlug: typeof data.categorySlug === "string" ? data.categorySlug : null,
              tags: Array.isArray(data.tags) ? data.tags.filter((tag): tag is string => typeof tag === "string") : [],
              hidden: data.hidden === true,
            };
          }),
        );
      },
      (error) => onError?.(error),
    );
  })();
  return () => unsubscribe();
}

/**
 * Subscribe to developer storefront listings (`app_listings`).
 *
 * Public read: about copy, a display logo override, and up to four
 * screenshots. Identity, links, scopes, and teams stay in OnePass and are
 * never mirrored here.
 */
export function subscribeListings(onData: (listings: StoreListing[]) => void, onError?: (error: Error) => void): Unsubscribe {
  let unsubscribe: Unsubscribe = () => {};
  void (async () => {
    const db = await getDb();
    if (!db) {
      onData([]);
      return;
    }
    const origin = typeof window !== "undefined" ? window.location.origin : "https://localhost";
    unsubscribe = onSnapshot(
      collection(db, COLLECTION_NAMES.appListings),
      (snapshot) => {
        onData(
          snapshot.docs.map((snap) => toStoreListing(snap.id, snap.data() as Record<string, unknown>, origin)),
        );
      },
      (error) => onError?.(error),
    );
  })();
  return () => unsubscribe();
}

/** File a report. Create-only in Firestore rules; returns the doc id. */
export async function createReport(report: AppReportInput): Promise<string> {
  const db = await getDb();
  if (!db) throw new Error("App Center storage is not configured (Firebase env vars missing).");
  const ref = await addDoc(collection(db, COLLECTION_NAMES.reports), {
    appId: report.appId.slice(0, 128),
    appName: report.appName.slice(0, 200),
    reason: report.reason.slice(0, 80),
    details: report.details.slice(0, 2000),
    reporterHash: report.reporterHash,
    status: "open",
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

/** Record an install under a hashed user id. Stores no personal data. */
export async function recordInstall(userHash: string, appId: string): Promise<void> {
  const db = await getDb();
  if (!db || !userHash) return;
  await setDoc(
    doc(db, COLLECTION_NAMES.installs, `${userHash}_${appId}`),
    { userHash, appId, installedAt: new Date().toISOString(), updatedAt: serverTimestamp() },
    { merge: true },
  );
}

/** Remove an install record (local uninstall). */
export async function removeInstallRecord(userHash: string, appId: string): Promise<void> {
  const db = await getDb();
  if (!db || !userHash) return;
  await deleteDoc(doc(db, COLLECTION_NAMES.installs, `${userHash}_${appId}`));
}

/**
 * Subscribe to per-app connect counts, aggregated from hashed install
 * records. Only the counts leave this function — user hashes and any
 * personal data never reach the UI. Counts are public by design (they are
 * the "how many users connected" signal on cards) and update live when a
 * visitor connects. Resolves {} when Firebase is not configured.
 */
export function subscribeInstallCounts(
  onData: (counts: Record<string, number>) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  let unsubscribe: Unsubscribe = () => {};
  void (async () => {
    const db = await getDb();
    if (!db) {
      onData({});
      return;
    }
    unsubscribe = onSnapshot(
      collection(db, COLLECTION_NAMES.installs),
      (snapshot) => {
        const counts: Record<string, number> = {};
        for (const snap of snapshot.docs) {
          const data = snap.data() as Record<string, unknown>;
          const appId = typeof data.appId === "string" ? data.appId : snap.id.split("_").slice(1).join("_");
          if (appId) counts[appId] = (counts[appId] ?? 0) + 1;
        }
        onData(counts);
      },
      (error) => onError?.(error),
    );
  })();
  return () => unsubscribe();
}

/** Load installs for a hashed user id. */
export async function fetchUserInstalls(userHash: string): Promise<InstallRecord[]> {
  const db = await getDb();
  if (!db || !userHash) return [];
  const snapshot = await getDocs(
    query(collection(db, COLLECTION_NAMES.installs), where("userHash", "==", userHash)),
  );
  return snapshot.docs.map((snap) => {
    const data = snap.data() as Record<string, unknown>;
    return {
      id: snap.id,
      userHash: typeof data.userHash === "string" ? data.userHash : userHash,
      appId: typeof data.appId === "string" ? data.appId : snap.id.split("_").slice(1).join("_"),
      installedAt: timestampToIso(data.installedAt ?? data.updatedAt),
    };
  });
}

/* ------------------------------------------------------------------ */
/* Reviews & ratings (anonymous: hashed reviewer ids only)             */
/* ------------------------------------------------------------------ */

function reviewDocId(reviewerHash: string, appId: string): string {
  return `${reviewerHash}_${appId}`;
}

function toReviewRecord(snapId: string, data: Record<string, unknown>, currentUserHash?: string | null): ReviewRecord {
  const reviewerHash = typeof data.reviewerHash === "string" ? data.reviewerHash : "";
  const displayName = typeof data.displayName === "string" && data.displayName.trim() !== "" ? data.displayName.trim().slice(0, 80) : null;
  const pictureUrl =
    typeof data.pictureUrl === "string" && /^https:\/\//i.test(data.pictureUrl) ? data.pictureUrl.slice(0, 500) : null;
  return {
    id: snapId,
    appId: typeof data.appId === "string" ? data.appId : snapId.split("_").slice(1).join("_"),
    rating: typeof data.rating === "number" ? data.rating : 0,
    body: typeof data.body === "string" ? data.body : "",
    createdAt: timestampToIso(data.createdAt ?? data.updatedAt),
    updatedAt: timestampToIso(data.updatedAt ?? data.createdAt),
    displayName,
    pictureUrl,
    ...(currentUserHash ? { mine: reviewerHash === currentUserHash } : {}),
  };
}

/** Subscribe to aggregated rating stats for every reviewed app. */
export function subscribeReviewStats(
  onData: (stats: Record<string, ReviewStats>) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  let unsubscribe: Unsubscribe = () => {};
  void (async () => {
    const db = await getDb();
    if (!db) {
      onData({});
      return;
    }
    unsubscribe = onSnapshot(
      collection(db, COLLECTION_NAMES.reviews),
      (snapshot) => {
        const stats: Record<string, ReviewStats> = {};
        for (const snap of snapshot.docs) {
          const data = snap.data() as Record<string, unknown>;
          const appId = typeof data.appId === "string" ? data.appId : snap.id.split("_").slice(1).join("_");
          const rating = typeof data.rating === "number" ? Math.round(data.rating) : 0;
          if (!appId || rating < 1 || rating > 5) continue;
          const entry = (stats[appId] ??= { average: 0, count: 0, distribution: {} });
          entry.count += 1;
          entry.average += rating;
          entry.distribution[rating] = (entry.distribution[rating] ?? 0) + 1;
        }
        for (const entry of Object.values(stats)) {
          entry.average = entry.count > 0 ? entry.average / entry.count : 0;
        }
        onData(stats);
      },
      (error) => onError?.(error),
    );
  })();
  return () => unsubscribe();
}

/** Subscribe to one app's reviews (newest first). Hashes are stripped. */
export function subscribeReviewsForApp(
  appId: string,
  currentUserHash: string | null,
  onData: (reviews: ReviewRecord[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  let unsubscribe: Unsubscribe = () => {};
  void (async () => {
    const db = await getDb();
    if (!db || !appId) {
      onData([]);
      return;
    }
    // Single-field filter + client-side sort: works before the composite
    // index finishes building (firestore.indexes.json declares it too).
    unsubscribe = onSnapshot(
      query(collection(db, COLLECTION_NAMES.reviews), where("appId", "==", appId)),
      (snapshot) => {
        const reviews = snapshot.docs.map((snap) => toReviewRecord(snap.id, snap.data() as Record<string, unknown>, currentUserHash));
        reviews.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        onData(reviews);
      },
      (error) => onError?.(error),
    );
  })();
  return () => unsubscribe();
}

/**
 * Create or update the caller's review for an app (one per user per app).
 * Stores the hash always; name/photo ONLY when the reviewer explicitly
 * opted in (`showProfile` from their consented OnePass profile claims).
 * Email and student number are never stored.
 */
export async function submitReview(
  reviewerHash: string,
  appId: string,
  input: { rating: number; body: string; showProfile?: { displayName: string | null; pictureUrl: string | null } | null },
): Promise<void> {
  const db = await getDb();
  if (!db || !reviewerHash) throw new Error("You need to sign in with OnePass to leave a review.");
  const rating = Math.min(5, Math.max(1, Math.round(input.rating)));
  const body = input.body.trim().slice(0, 1000);
  const displayName = input.showProfile?.displayName?.trim().slice(0, 80) || null;
  const pictureUrl =
    input.showProfile?.pictureUrl && /^https:\/\//i.test(input.showProfile.pictureUrl)
      ? input.showProfile.pictureUrl.slice(0, 500)
      : null;
  const ref = doc(db, COLLECTION_NAMES.reviews, reviewDocId(reviewerHash, appId));
  const existing = await getDoc(ref);
  if (existing.exists()) {
    await setDoc(ref, { rating, body, displayName, pictureUrl, updatedAt: serverTimestamp() }, { merge: true });
  } else {
    await setDoc(ref, {
      appId,
      rating,
      body,
      reviewerHash,
      displayName,
      pictureUrl,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
}

/** Delete the caller's own review for an app. */
export async function deleteReview(reviewerHash: string, appId: string): Promise<void> {
  const db = await getDb();
  if (!db || !reviewerHash) return;
  await deleteDoc(doc(db, COLLECTION_NAMES.reviews, reviewDocId(reviewerHash, appId)));
}

/* ------------------------------------------------------------------ */
/* Local (this-device) install memory                                  */
/*                                                                     */
/* Partitioned per account: a signed-in user's list lives under a key  */
/* derived from their SHA-256 subject hash (never the raw subject),    */
/* signed-out connects use an anonymous bucket. The account bucket is  */
/* erased when that session ends (sign-out / account change) so the    */
/* next person on a shared browser never inherits it. The legacy       */
/* unpartitioned key is treated as anonymous contents and retired on   */
/* first write/merge/clear.                                            */
/* ------------------------------------------------------------------ */

const LOCAL_INSTALLS_KEY = "ac:installed-apps";
const LOCAL_INSTALLS_ANON_KEY = "ac:installed-apps:anon";

export const ANON_INSTALLS_OWNER = "anon";

export interface LocalInstall {
  appId: string;
  name: string;
  installedAt: string;
}

/** Storage owner for a user hash ("anon" when signed out or hash malformed). */
export function localInstallsOwner(userHash: string | null | undefined): string {
  return userHash && /^[a-f0-9]{64}$/.test(userHash) ? `u:${userHash}` : ANON_INSTALLS_OWNER;
}

function installsStorageKey(owner: string): string {
  return owner === ANON_INSTALLS_OWNER ? LOCAL_INSTALLS_ANON_KEY : `${LOCAL_INSTALLS_KEY}:${owner}`;
}

function parseLocalInstalls(raw: string | null): LocalInstall[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is LocalInstall =>
        typeof entry === "object" &&
        entry !== null &&
        typeof (entry as LocalInstall).appId === "string",
    );
  } catch {
    return [];
  }
}

export function readLocalInstallsFor(owner: string): LocalInstall[] {
  try {
    const raw = window.localStorage.getItem(installsStorageKey(owner));
    if (raw !== null) return parseLocalInstalls(raw);
    // Legacy unpartitioned data counts as anonymous only — never assign
    // it to a signed-in account on a shared browser.
    if (owner === ANON_INSTALLS_OWNER) return parseLocalInstalls(window.localStorage.getItem(LOCAL_INSTALLS_KEY));
    return [];
  } catch {
    return [];
  }
}

export function writeLocalInstallFor(owner: string, install: LocalInstall): void {
  try {
    const existing = readLocalInstallsFor(owner).filter((entry) => entry.appId !== install.appId);
    window.localStorage.setItem(installsStorageKey(owner), JSON.stringify([install, ...existing]));
    if (owner === ANON_INSTALLS_OWNER) window.localStorage.removeItem(LOCAL_INSTALLS_KEY);
  } catch {
    // Storage unavailable (private mode) — installs still work via OnePass consent.
  }
}

export function removeLocalInstallFor(owner: string, appId: string): void {
  try {
    const existing = readLocalInstallsFor(owner).filter((entry) => entry.appId !== appId);
    window.localStorage.setItem(installsStorageKey(owner), JSON.stringify(existing));
    if (owner === ANON_INSTALLS_OWNER) window.localStorage.removeItem(LOCAL_INSTALLS_KEY);
  } catch {
    // Ignore — see writeLocalInstallFor.
  }
}

/** Erase one owner's device list (called when that owner's session ends). */
export function clearLocalInstallsFor(owner: string): void {
  try {
    window.localStorage.removeItem(installsStorageKey(owner));
    if (owner === ANON_INSTALLS_OWNER) window.localStorage.removeItem(LOCAL_INSTALLS_KEY);
    window.dispatchEvent(new Event("ac:installed-changed"));
  } catch {
    // Ignore — storage unavailable.
  }
}

/**
 * Move this device's anonymous list into the account bucket on sign-in
 * (connects made signed-out on this browser), then clear the anonymous
 * bucket. Dedupes by app, keeping the newest timestamp.
 */
export function mergeAnonLocalInstallsIntoUser(userHash: string): void {
  const owner = localInstallsOwner(userHash);
  if (owner === ANON_INSTALLS_OWNER) return;
  try {
    const anon = readLocalInstallsFor(ANON_INSTALLS_OWNER);
    if (anon.length === 0) {
      window.localStorage.removeItem(LOCAL_INSTALLS_ANON_KEY);
      window.localStorage.removeItem(LOCAL_INSTALLS_KEY);
      return;
    }
    const byAppId = new Map<string, LocalInstall>();
    for (const install of [...anon, ...readLocalInstallsFor(owner)]) {
      const current = byAppId.get(install.appId);
      if (!current || install.installedAt > current.installedAt) byAppId.set(install.appId, install);
    }
    window.localStorage.setItem(installsStorageKey(owner), JSON.stringify(Array.from(byAppId.values())));
    window.localStorage.removeItem(LOCAL_INSTALLS_ANON_KEY);
    window.localStorage.removeItem(LOCAL_INSTALLS_KEY);
    window.dispatchEvent(new Event("ac:installed-changed"));
  } catch {
    // Ignore — storage unavailable; OnePass consent remains the record.
  }
}
