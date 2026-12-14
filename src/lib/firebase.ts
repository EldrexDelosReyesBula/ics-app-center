"use client";

import { getAnalytics, isSupported, type Analytics } from "firebase/analytics";
import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getFirestore, type Firestore } from "firebase/firestore";
import { firebaseWebConfig, isFirebaseConfigured } from "./env";

/**
 * Browser Firebase client (project eldrex-9ab27).
 * Used for public reads (categories, featured, overrides) and for
 * create-only writes (reports, install records). Admin writes go through
 * /api/admin/* with the Admin SDK — see lib/firebase-admin.ts.
 */

let appPromise: Promise<FirebaseApp | null> | null = null;
let dbInstance: Firestore | null = null;

export async function getFirebaseApp(): Promise<FirebaseApp | null> {
  if (!isFirebaseConfigured) return null;
  if (!appPromise) {
    appPromise = Promise.resolve(
      getApps().length > 0
        ? getApp()
        : initializeApp({
            apiKey: firebaseWebConfig.apiKey,
            authDomain: firebaseWebConfig.authDomain,
            projectId: firebaseWebConfig.projectId,
            storageBucket: firebaseWebConfig.storageBucket,
            messagingSenderId: firebaseWebConfig.messagingSenderId,
            appId: firebaseWebConfig.appId,
          }),
    );
  }
  return appPromise;
}

export async function getDb(): Promise<Firestore | null> {
  if (dbInstance) return dbInstance;
  const app = await getFirebaseApp();
  if (!app) return null;
  dbInstance = getFirestore(app);
  return dbInstance;
}

/** Analytics is best-effort and browser-only; failures must never break the store. */
export async function initAnalytics(): Promise<Analytics | null> {
  try {
    const app = await getFirebaseApp();
    if (!app || !firebaseWebConfig.measurementId) return null;
    if (!(await isSupported())) return null;
    return getAnalytics(app);
  } catch {
    return null;
  }
}
