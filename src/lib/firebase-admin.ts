import "server-only";
import { readFileSync } from "node:fs";
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { getStorage, type Storage } from "firebase-admin/storage";
import { firebaseServiceAccountJson, firebaseServiceAccountPath, storageBucketServer } from "./env-server";

/**
 * Firebase Admin SDK (server-only).
 *
 * Powers /api/admin/* writes after the caller's OnePass token has been
 * verified server-side. Requires FIREBASE_SERVICE_ACCOUNT_JSON (or
 * FIREBASE_SERVICE_ACCOUNT_PATH). When unconfigured, getAdminDb() throws
 * an AdminNotConfiguredError so routes can return an honest 503 instead
 * of silently dropping admin changes.
 */

export class AdminNotConfiguredError extends Error {
  constructor() {
    super(
      "Firebase Admin SDK is not configured. Set FIREBASE_SERVICE_ACCOUNT_JSON (or FIREBASE_SERVICE_ACCOUNT_PATH) from Firebase console → Project settings → Service accounts.",
    );
    this.name = "AdminNotConfiguredError";
  }
}

export class StorageNotConfiguredError extends Error {
  constructor() {
    super(
      "Firebase Storage is not configured. Set FIREBASE_STORAGE_BUCKET (or NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET) to the App Center storage bucket.",
    );
    this.name = "StorageNotConfiguredError";
  }
}

interface ServiceAccount {
  project_id?: string;
  client_email?: string;
  private_key?: string;
}

let cachedDb: Firestore | null = null;

function loadServiceAccount(): ServiceAccount {
  if (firebaseServiceAccountJson) {
    try {
      return JSON.parse(firebaseServiceAccountJson) as ServiceAccount;
    } catch {
      throw new AdminNotConfiguredError();
    }
  }
  if (firebaseServiceAccountPath) {
    try {
      return JSON.parse(readFileSync(firebaseServiceAccountPath, "utf8")) as ServiceAccount;
    } catch {
      throw new AdminNotConfiguredError();
    }
  }
  throw new AdminNotConfiguredError();
}

export function getAdminApp(): App {
  const existing = getApps()[0];
  if (existing) return existing;
  const serviceAccount = loadServiceAccount();
  if (!serviceAccount.project_id || !serviceAccount.client_email || !serviceAccount.private_key) {
    throw new AdminNotConfiguredError();
  }
  return initializeApp({
    credential: cert({
      projectId: serviceAccount.project_id,
      clientEmail: serviceAccount.client_email,
      // Env vars often carry literal \n sequences; cert() needs real newlines.
      privateKey: serviceAccount.private_key.replace(/\\n/g, "\n"),
    }),
  });
}

export function getAdminDb(): Firestore {
  if (cachedDb) return cachedDb;
  cachedDb = getFirestore(getAdminApp());
  return cachedDb;
}

let cachedBucket: ReturnType<Storage["bucket"]> | null = null;

/** Firebase Storage bucket for App Center listing media (screenshots). */
export function getAdminBucket(): ReturnType<Storage["bucket"]> {
  if (cachedBucket) return cachedBucket;
  if (!storageBucketServer) throw new StorageNotConfiguredError();
  cachedBucket = getStorage(getAdminApp()).bucket(storageBucketServer);
  return cachedBucket;
}

export const COLLECTIONS = {
  categories: "categories",
  featuredApps: "featured_apps",
  appOverrides: "app_overrides",
  appListings: "app_listings",
  claimRequests: "claim_requests",
  categoryRequests: "category_requests",
  appAnalytics: "app_analytics",
  appVisitors: "app_visitors",
  appViewEvents: "app_view_events",
  reports: "reports",
  installs: "installs",
  webhookEvents: "webhook_events",
} as const;
