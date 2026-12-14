"use client";

import { OnePass, OnePassAuthorizationError, type OnePassUser } from "@icsnpc/onepass-members";
import { isSignInConfigured, onepassBaseUrl, onepassClientId, onepassScopes } from "./env";
import { connectScopes } from "./scopes";
import type { PublicApp } from "./types";

/**
 * Browser OnePass integration via the official @icsnpc/onepass-members SDK.
 *
 * Two flows live here:
 *  1. App Center sign-in (the App Center's own OAuth client) with silent
 *     SSO via a hidden prompt=none iframe. The relay page is
 *     /onepass-silent-callback.html (served from public/) and must be
 *     registered in the OnePass Developer Console. Silent SSO needs the
 *     App Center origin to be same-site with OnePass for the Lax session
 *     cookie to ride along; cross-site deployments degrade to the normal
 *     sign-in button, never to an error screen.
 *  2. Per-app "Connect with OnePass" (install): a short-lived SDK instance
 *     bound to the target app's client_id runs the PKCE consent redirect
 *     back to /install/callback. The resulting token is used once to
 *     confirm consent + identity, then revoked — the App Center never
 *     stores third-party access tokens.
 */

export type { OnePassUser };
export { OnePassAuthorizationError };

export const RETURN_TO_KEY = "ac:return-to";
export const INSTALL_KEY = "ac:install-pending";

export interface PendingInstall {
  appId: string;
  appName: string;
}

let appCenterClient: OnePass | null = null;

function origin(): string {
  return window.location.origin;
}

/** The App Center's own SDK client. Null until sign-in is configured. */
export function getAppCenterClient(): OnePass | null {
  if (!isSignInConfigured || typeof window === "undefined") return null;
  if (!appCenterClient) {
    appCenterClient = new OnePass({
      clientId: onepassClientId,
      baseUrl: onepassBaseUrl,
      redirectUri: `${origin()}/callback`,
      silentRedirectUri: `${origin()}/onepass-silent-callback.html`,
      scopes: onepassScopes,
    });
  }
  return appCenterClient;
}

export type SilentRestoreResult =
  | { status: "authenticated"; user: OnePassUser }
  | { status: "login_required" }
  | { status: "consent_required" }
  | { status: "unconfigured" };

/**
 * Restore a session silently: cached token → refresh → prompt=none iframe.
 * Never redirects. Consent changes surface as "consent_required" so the UI
 * can offer the interactive sign-in (consent screen) explicitly.
 */
export async function silentRestore(): Promise<SilentRestoreResult> {
  const client = getAppCenterClient();
  if (!client) return { status: "unconfigured" };
  try {
    if (client.isAuthenticated()) {
      const user = await client.getUser();
      if (user) return { status: "authenticated", user };
    }
    // Cross-site origins cannot send the Lax session cookie into the iframe,
    // so fail fast to the sign-in button instead of hanging on a skeleton.
    const sameSite = (() => {
      try {
        return new URL(onepassBaseUrl).origin === window.location.origin;
      } catch {
        return false;
      }
    })();
    const restored = await client.attemptSilentSso({ timeoutMs: sameSite ? 6000 : 3000 });
    if (!restored) return { status: "login_required" };
    const user = await client.getUser();
    return user ? { status: "authenticated", user } : { status: "login_required" };
  } catch (error) {
    if (error instanceof OnePassAuthorizationError && error.code === "consent_required") {
      return { status: "consent_required" };
    }
    return { status: "login_required" };
  }
}

/** Start interactive sign-in. Stores where to return after /callback. */
export async function signIn(returnTo?: string): Promise<void> {
  const client = getAppCenterClient();
  if (!client) throw new Error("OnePass sign-in is not configured for this deployment.");
  if (returnTo) {
    try {
      window.sessionStorage.setItem(RETURN_TO_KEY, safeRelativePath(returnTo));
    } catch {
      // Session storage unavailable — callback falls back to home.
    }
  }
  await client.login();
}

/** Revoke the App Center token server-side and clear local session state. */
export function signOut(): void {
  const client = getAppCenterClient();
  try {
    client?.logout({ revokeOnServer: true });
  } catch {
    // Already signed out — clearing is enough.
  }
  try {
    window.sessionStorage.removeItem(RETURN_TO_KEY);
  } catch {
    // Ignore.
  }
}

/** Current access token for App Center admin API calls (refreshes if needed). */
export async function getAccessTokenForApi(): Promise<string | null> {
  const client = getAppCenterClient();
  if (!client) return null;
  const cached = client.getAccessToken();
  if (cached) return cached;
  try {
    const refreshed = await client.refreshToken();
    return refreshed.access_token ?? null;
  } catch {
    return client.getAccessToken();
  }
}

/** Only allow same-origin relative return paths (no open redirects). */
export function safeRelativePath(value: string | null | undefined, fallback = "/"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return fallback;
  return value;
}

export function readReturnTo(): string {
  try {
    const value = window.sessionStorage.getItem(RETURN_TO_KEY);
    window.sessionStorage.removeItem(RETURN_TO_KEY);
    return safeRelativePath(value);
  } catch {
    return "/";
  }
}

/* ------------------------------------------------------------------ */
/* Per-app connect ("Install")                                         */
/* ------------------------------------------------------------------ */

/**
 * Begin connecting one catalog app: PKCE redirect to the OnePass consent
 * screen with that app's client_id and declared scopes. The consent screen
 * returns to /install/callback on this origin, which the app must have
 * registered as a redirect URI in the OnePass Developer Console.
 */
export async function startAppConnect(app: PublicApp): Promise<void> {
  if (typeof window === "undefined") return;
  const pending: PendingInstall = { appId: app.id, appName: app.name };
  try {
    window.sessionStorage.setItem(INSTALL_KEY, JSON.stringify(pending));
    window.sessionStorage.setItem(RETURN_TO_KEY, `/apps/${encodeURIComponent(app.id)}`);
  } catch {
    // If storage is blocked the callback cannot verify state; SDK will error clearly.
  }
  const client = new OnePass({
    clientId: app.id,
    baseUrl: onepassBaseUrl,
    redirectUri: `${origin()}/install/callback`,
    scopes: connectScopes(app.scopes),
  });
  await client.login();
}

export interface CompletedInstall {
  appId: string;
  appName: string;
  user: OnePassUser;
}

/**
 * Finish a connect on /install/callback: exchange the code (state + PKCE
 * verified by the SDK), read identity once, then revoke the token so the
 * App Center holds no third-party credentials.
 */
export async function completeAppConnect(): Promise<CompletedInstall> {
  const pending = readPendingInstall();
  if (!pending) throw new Error("No pending app connection was found in this browser session.");
  const client = new OnePass({
    clientId: pending.appId,
    baseUrl: onepassBaseUrl,
    redirectUri: `${origin()}/install/callback`,
    scopes: ["openid"],
  });
  const { user } = await client.handleCallback();
  try {
    client.logout({ revokeOnServer: true });
  } catch {
    // Revocation is best-effort; the token is discarded either way.
  }
  clearPendingInstall();
  return { appId: pending.appId, appName: pending.appName, user };
}

export function readPendingInstall(): PendingInstall | null {
  try {
    const raw = window.sessionStorage.getItem(INSTALL_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingInstall>;
    if (typeof parsed.appId !== "string" || parsed.appId === "") return null;
    return { appId: parsed.appId, appName: typeof parsed.appName === "string" ? parsed.appName : parsed.appId };
  } catch {
    return null;
  }
}

export function clearPendingInstall(): void {
  try {
    window.sessionStorage.removeItem(INSTALL_KEY);
  } catch {
    // Ignore.
  }
}

/** Human-readable message for OAuth callback errors (never raw stack text). */
/* ------------------------------------------------------------------ */
/* Embedded consent (modal / bottom-sheet iframe)                      */
/* ------------------------------------------------------------------ */

export const EMBED_PENDING_KEY = "ac:embed-install";

export interface PendingEmbedInstall {
  appId: string;
  appName: string;
  verifier: string;
  state: string;
}

const EMBED_REDIRECT_PATH = "/install/callback";

function base64Url(bytes: Uint8Array): string {
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function pkceChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return base64Url(new Uint8Array(digest));
}

/**
 * Build the embedded-consent authorize URL for the modal iframe.
 * OnePass renders a stripped consent card when embed=true and the parent
 * origin is registered for the app (it is, via the app's redirect URI
 * origins plus any allowed_origins). On approve/deny, OnePass posts
 * ONEPASS_CONSENT_SUCCESS / _DENIED to this origin — no navigation.
 */
export async function buildEmbedAuthorizeUrl(app: PublicApp): Promise<string> {
  const verifier = base64Url(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = await pkceChallenge(verifier);
  const state = base64Url(crypto.getRandomValues(new Uint8Array(24)));
  const pending: PendingEmbedInstall = { appId: app.id, appName: app.name, verifier, state };
  try {
    window.sessionStorage.setItem(EMBED_PENDING_KEY, JSON.stringify(pending));
    window.sessionStorage.setItem(INSTALL_KEY, JSON.stringify({ appId: app.id, appName: app.name }));
  } catch {
    // Storage blocked — exchange will fail clearly and offer full-page fallback.
  }
  const params = new URLSearchParams({
    response_type: "code",
    client_id: app.id,
    redirect_uri: `${window.location.origin}${EMBED_REDIRECT_PATH}`,
    scope: connectScopes(app.scopes).join(" "),
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
    embed: "true",
    parent_origin: window.location.origin,
  });
  return `${onepassBaseUrl}/oauth/authorize?${params.toString()}`;
}

export interface CompletedEmbedInstall {
  appId: string;
  appName: string;
  user: OnePassUser;
}

/**
 * Exchange a bridge-delivered authorization code (from the modal iframe):
 * PKCE-verified token exchange, one identity read, then immediate revoke —
 * the same guarantees as the full-page callback, without navigating away.
 */
export async function exchangeEmbedCode(code: string): Promise<CompletedEmbedInstall> {
  const pending = readEmbedPending();
  if (!pending) throw new Error("No pending embedded connection was found in this browser session.");
  const tokenResponse = await fetch(`${onepassBaseUrl}/oauth/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      grant_type: "authorization_code",
      client_id: pending.appId,
      code,
      redirect_uri: `${window.location.origin}${EMBED_REDIRECT_PATH}`,
      code_verifier: pending.verifier,
    }),
  });
  const tokenData = (await tokenResponse.json().catch(() => null)) as
    | { access_token?: string; error?: string; error_description?: string }
    | null;
  if (!tokenResponse.ok || !tokenData?.access_token) {
    throw new Error(tokenData?.error_description || tokenData?.error || "Token exchange failed.");
  }

  const userResponse = await fetch(`${onepassBaseUrl}/oauth/userinfo`, {
    headers: { Authorization: `Bearer ${tokenData.access_token}`, Accept: "application/json" },
  });
  const user = (await userResponse.json().catch(() => null)) as OnePassUser | null;

  await fetch(`${onepassBaseUrl}/oauth/revoke`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: pending.appId, token: tokenData.access_token }),
  }).catch(() => undefined);

  clearEmbedPending();
  if (!user || typeof user.sub !== "string") {
    throw new Error("Connected, but OnePass did not return an identity to finish setup. Reconnect from the app page.");
  }
  return { appId: pending.appId, appName: pending.appName, user };
}

export function readEmbedPending(): PendingEmbedInstall | null {
  try {
    const raw = window.sessionStorage.getItem(EMBED_PENDING_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingEmbedInstall>;
    if (typeof parsed.appId !== "string" || typeof parsed.verifier !== "string" || typeof parsed.state !== "string") return null;
    return {
      appId: parsed.appId,
      appName: typeof parsed.appName === "string" ? parsed.appName : parsed.appId,
      verifier: parsed.verifier,
      state: parsed.state,
    };
  } catch {
    return null;
  }
}

export function clearEmbedPending(): void {
  try {
    window.sessionStorage.removeItem(EMBED_PENDING_KEY);
  } catch {
    // Ignore.
  }
}

export function describeAuthError(code: string | null): string {
  switch (code) {
    case "access_denied":
      return "Connection was cancelled on the OnePass consent screen.";
    case "login_required":
      return "No active OnePass session. Sign in with OnePass, then try again.";
    case "consent_required":
      return "This app needs your permission first. Continue to the OnePass consent screen.";
    case "invalid_request":
      return "OnePass could not start that request. The app may need to register this return address in the Developer Console.";
    case "server_error":
      return "OnePass ran into a server error. Please try again.";
    default:
      return code ? `OnePass returned an error (${code}).` : "Something went wrong while connecting. Please try again.";
  }
}
