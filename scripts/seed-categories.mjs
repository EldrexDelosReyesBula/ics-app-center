/**
 * Seed starter storefront categories into Firestore (project eldrex-9ab27).
 *
 * Usage:
 *   1. Firebase console → Project settings → Service accounts →
 *      "Generate new private key" and save the JSON file locally.
 *   2. Either set it up for this shell:
 *        $env:FIREBASE_SERVICE_ACCOUNT_JSON = Get-Content -Raw .\service-account.json
 *      or point GOOGLE_APPLICATION_CREDENTIALS at the file.
 *   3. From the app-directory folder:
 *        npm run seed
 *
 * Idempotent: categories are matched by slug and skipped when present.
 * Categories carry an inherit-visibility rule: apps assigned to a category
 * take that category's visibility in the storefront.
 */

import { cert, initializeApp } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";

const STARTER_CATEGORIES = [
  { name: "Productivity", slug: "productivity", description: "Tools that help members get work done.", visibility: "all", sortOrder: 10, icon: "squares" },
  { name: "Attendance & Events", slug: "attendance-events", description: "Check-ins, registration, and event tools.", visibility: "all", sortOrder: 20, icon: "calendar" },
  { name: "Utilities", slug: "utilities", description: "Small focused helpers for daily ICS life.", visibility: "all", sortOrder: 30, icon: "wrench" },
  { name: "Member Services", slug: "member-services", description: "Visible to signed-in OnePass members.", visibility: "member_only", sortOrder: 40, icon: "lock" },
  { name: "Admin Tools", slug: "admin-tools", description: "Internal systems for ICS administrators and operators.", visibility: "admin_only", sortOrder: 50, icon: "shield" },
];

function loadServiceAccount() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (raw) {
    try {
      return JSON.parse(raw);
    } catch {
      throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON.");
    }
  }
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    return null; // credential.cert not needed; initializeApp picks ADC up.
  }
  throw new Error(
    "Set FIREBASE_SERVICE_ACCOUNT_JSON (service account JSON, single line) or GOOGLE_APPLICATION_CREDENTIALS (path to the JSON file).",
  );
}

const serviceAccount = loadServiceAccount();
initializeApp(
  serviceAccount
    ? {
        credential: cert({
          projectId: serviceAccount.project_id,
          clientEmail: serviceAccount.client_email,
          privateKey: serviceAccount.private_key.replace(/\\n/g, "\n"),
        }),
      }
    : {},
);

const db = getFirestore();
const categories = db.collection("categories");

for (const category of STARTER_CATEGORIES) {
  const existing = await categories.where("slug", "==", category.slug).limit(1).get();
  if (!existing.empty) {
    console.log(`skip  ${category.slug} (exists as ${existing.docs[0].id})`);
    continue;
  }
  const ref = await categories.add({
    ...category,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
    updatedBy: "seed-script",
  });
  console.log(`added ${category.slug} (${ref.id})`);
}

console.log("Done. Categories are live in the App Center filter bar.");
process.exit(0);
