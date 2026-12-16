import "server-only";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { createHash } from "node:crypto";
import { COLLECTIONS, getAdminDb } from "./firebase-admin";
import type { AppAnalytics } from "./types";

/**
 * App Center listing analytics (server-only).
 *
 * Counters are deliberately boring and privacy-safe: no IP addresses, no user
 * agents, no OnePass subjects. A signed-in visitor is identified by the same
 * SHA-256 user hash the rest of the App Center stores; a guest is identified
 * by a per-day salted hash of IP + user agent that is never persisted on its
 * own (it only exists inside a dedupe document id that carries a 45-day TTL).
 *
 * These numbers are a storefront signal. The OnePass API never publishes them.
 */

export const ANALYTICS_COLLECTION = "app_analytics";
const VISITORS_COLLECTION = "app_visitors";

function monthKey(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function dayKey(date: Date): string {
  return `${monthKey(date)}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

/** Stable per-day guest fingerprint. Never written as its own document. */
export function guestFingerprint(request: Request, date: Date): string {
  const forwarded = request.headers.get("x-forwarded-for") ?? "";
  const ip = forwarded.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
  const ua = request.headers.get("user-agent") ?? "unknown";
  return createHash("sha256").update(`${dayKey(date)}|${ip}|${ua}`).digest("hex").slice(0, 32);
}

export interface ViewOutcome {
  recorded: boolean;
  signedIn: boolean;
}

/**
 * Record one listing visit. Duplicate visits by the same visitor on the same
 * day are dropped by a dedupe document, so counters mean "visitors per day".
 */
export async function recordListingView(
  appId: string,
  visitorKey: string,
  userHash: string | null,
): Promise<ViewOutcome> {
  const db = getAdminDb();
  const now = new Date();
  const visitorRef = db
    .collection(VISITORS_COLLECTION)
    .doc(`${appId}_${dayKey(now)}_${visitorKey}`);

  try {
    await visitorRef.create({
      appId,
      day: dayKey(now),
      visitorKey,
      createdAt: FieldValue.serverTimestamp(),
      // Attach a Firestore TTL policy to this field (45 days) so dedupe
      // markers age out on their own.
      expiresAt: Timestamp.fromMillis(now.getTime() + 45 * 24 * 60 * 60 * 1000),
    });
  } catch (error) {
    // Firestore code 6 = ALREADY_EXISTS: this visitor was already counted today.
    if ((error as { code?: number }).code === 6) return { recorded: false, signedIn: userHash !== null };
    throw error;
  }

  const analyticsRef = db.collection(ANALYTICS_COLLECTION).doc(appId);
  const month = monthKey(now);
  const year = String(now.getUTCFullYear());
  await analyticsRef.set(
    {
      appId,
      totalViews: FieldValue.increment(1),
      signedInViews: FieldValue.increment(userHash ? 1 : 0),
      guestViews: FieldValue.increment(userHash ? 0 : 1),
      [`months.${month}`]: FieldValue.increment(1),
      [`years.${year}`]: FieldValue.increment(1),
      lastViewedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );

  if (userHash) {
    // Subcollection doc per member: unique signed-in reach, no personal data.
    const uniqueRef = analyticsRef.collection("signedInUsers").doc(userHash);
    try {
      await uniqueRef.create({ createdAt: FieldValue.serverTimestamp() });
      await analyticsRef.set({ uniqueSignedInUsers: FieldValue.increment(1) }, { merge: true });
    } catch (error) {
      if ((error as { code?: number }).code !== 6) throw error;
    }
  }

  return { recorded: true, signedIn: userHash !== null };
}

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function counter(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

/** Public analytics payload for one listing (last 12 months + yearly totals). */
export async function readAnalytics(appId: string): Promise<AppAnalytics> {
  const snapshot = await getAdminDb().collection(ANALYTICS_COLLECTION).doc(appId).get();
  const data = asRecord(snapshot.data());
  const monthMap = asRecord(data.months);
  const yearMap = asRecord(data.years);

  const monthly: { month: string; views: number }[] = [];
  const cursor = new Date();
  cursor.setUTCDate(1);
  for (let index = 11; index >= 0; index -= 1) {
    const date = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() - index, 1));
    const key = monthKey(date);
    monthly.push({ month: key, views: counter(monthMap[key]) });
  }

  const yearly = Object.entries(yearMap)
    .map(([year, views]) => ({ year, views: counter(views) }))
    .filter((entry) => /^\d{4}$/.test(entry.year))
    .sort((a, b) => b.year.localeCompare(a.year))
    .slice(0, 6);

  const lastViewedAt = data.lastViewedAt;

  return {
    totalViews: counter(data.totalViews),
    signedInViews: counter(data.signedInViews),
    guestViews: counter(data.guestViews),
    uniqueSignedInUsers: counter(data.uniqueSignedInUsers),
    monthly,
    yearly,
    lastViewedAt:
      lastViewedAt instanceof Timestamp ? lastViewedAt.toDate().toISOString() : null,
  };
}
