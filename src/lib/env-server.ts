import "server-only";
import { createHash } from "node:crypto";

/**
 * Server-only environment accessors (route handlers only).
 * Never import this module from a client component.
 */

function clean(value: string | undefined, fallback = ""): string {
  const trimmed = (value ?? "").trim();
  return trimmed === "" ? fallback : trimmed.replace(/\/$/, "");
}

export const onepassApiBaseUrl = clean(
  process.env.ONEPASS_API_BASE_URL || process.env.NEXT_PUBLIC_ONEPASS_BASE_URL,
  "https://onepass-gdbe.onrender.com",
);

export const adminUserHashesServer: ReadonlySet<string> = new Set(
  clean(process.env.ONEPASS_ADMIN_USER_HASHES || process.env.NEXT_PUBLIC_ONEPASS_ADMIN_USER_HASHES)
    .split(",")
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean),
);

/** SHA-256 hex of a OnePass sub, server-side (for allowlist checks). */
export function sha256HexServer(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export const webhookSecret = clean(process.env.APP_CENTER_WEBHOOK_SECRET);

export const firebaseServiceAccountJson = clean(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
export const firebaseServiceAccountPath = clean(process.env.FIREBASE_SERVICE_ACCOUNT_PATH);

/**
 * Firebase Storage bucket used for App Center listing media (screenshots).
 * Falls back to the browser-visible bucket id — it is not a secret.
 */
export const storageBucketServer = clean(
  process.env.FIREBASE_STORAGE_BUCKET || process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
);

/**
 * Optional Neocities CDN for listing screenshots. When API key + site are
 * present the processed WebP is uploaded there (the App Center's dedicated
 * site, separate from the OnePass CDN). Otherwise media stays in Firebase
 * Storage and is streamed through /api/media/listing/*.
 *
 * The APP_CENTER_-prefixed names win over the bare NEOCITIES_* names: the
 * OnePass site exports NEOCITIES_SITE=ebula.neocities.org on the same dev
 * machines, and a process env value beats .env.local — without the prefix an
 * App Center upload could be pointed at the OnePass site by accident.
 */
export const neocitiesApiKey = clean(
  process.env.APP_CENTER_NEOCITIES_API_KEY || process.env.NEOCITIES_API_KEY,
);
export const neocitiesSite = clean(
  process.env.APP_CENTER_NEOCITIES_SITE || process.env.NEOCITIES_SITE,
);
export const neocitiesPathPrefix = clean(
  process.env.APP_CENTER_NEOCITIES_PATH_PREFIX || process.env.NEOCITIES_PATH_PREFIX,
  "appcenter",
);
export const neocitiesEnabled = neocitiesApiKey !== "" && neocitiesSite !== "";
