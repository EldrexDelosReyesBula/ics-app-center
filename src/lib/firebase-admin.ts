import "server-only";
import { readFileSync } from "node:fs";
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { firebaseServiceAccountJson, firebaseServiceAccountPath } from "./env-server";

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

export const COLLECTIONS = {
  categories: "categories",
  featuredApps: "featured_apps",
  appOverrides: "app_overrides",
  reports: "reports",
  installs: "installs",
  webhookEvents: "webhook_events",
} as const;
