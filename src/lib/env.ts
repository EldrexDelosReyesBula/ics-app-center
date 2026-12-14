/**
 * Client-safe environment accessors.
 * Only NEXT_PUBLIC_* values may be read here — this module is imported by
 * browser components. Server-only secrets live in lib/env-server.ts.
 */

function clean(value: string | undefined, fallback = ""): string {
  const trimmed = (value ?? "").trim();
  return trimmed === "" ? fallback : trimmed.replace(/\/$/, "");
}

export const siteUrl = clean(process.env.NEXT_PUBLIC_SITE_URL, "http://localhost:3000");

export const onepassBaseUrl = clean(
  process.env.NEXT_PUBLIC_ONEPASS_BASE_URL,
  "https://onepass-gdbe.onrender.com",
);

/** OAuth client_id of this App Center, registered in the OnePass Developer Console. */
export const onepassClientId = clean(process.env.NEXT_PUBLIC_ONEPASS_CLIENT_ID);

/** Scopes requested for the App Center's own sign-in session. */
export const onepassScopes: string[] = clean(
  process.env.NEXT_PUBLIC_ONEPASS_SCOPES,
  "openid profile email",
)
  .split(/\s+/)
  .filter(Boolean);

/** Silent SSO + interactive sign-in need the App Center's own client registration. */
export const isSignInConfigured = onepassClientId.length > 0;

/** SHA-256 hashes of OnePass `sub` values allowed into the Admin console (fallback when userinfo has no role). */
export const adminUserHashes: ReadonlySet<string> = new Set(
  clean(process.env.NEXT_PUBLIC_ONEPASS_ADMIN_USER_HASHES)
    .split(",")
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean),
);

export const firebaseWebConfig = {
  apiKey: clean(process.env.NEXT_PUBLIC_FIREBASE_API_KEY),
  authDomain: clean(process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN),
  projectId: clean(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID, "eldrex-9ab27"),
  storageBucket: clean(process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET),
  messagingSenderId: clean(process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID),
  appId: clean(process.env.NEXT_PUBLIC_FIREBASE_APP_ID),
  measurementId: clean(process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID),
};

export const isFirebaseConfigured = firebaseWebConfig.apiKey.length > 0 && firebaseWebConfig.appId.length > 0;
