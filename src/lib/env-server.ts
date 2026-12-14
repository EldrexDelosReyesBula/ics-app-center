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
