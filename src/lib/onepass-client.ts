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
 *
 * Session lifecycle (who may end a session, and when) is owned by
 * AuthProvider. The probes below it are deliberately conservative: they
 * only report "revoked" / "login_required" / "different account" on
 * positive evidence from OnePass. Network failures, timeouts, and 5xx
 * always report "inconclusive" so a transient outage can never sign the
 * user out. Tokens stay in SDK memory only — nothing here persists them.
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
  // An explicit click is the user asking to sign in: lift the sticky
  // sign-out suppression and any silent-probe cooldown first.
  clearExplicitSignoutSuppression();
  clearAuthProbe();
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

/* ------------------------------------------------------------------ */
/* Session sync: follow OnePass sign-out / account changes             */
/*                                                                     */
/* No-auto-logout rule: a session ends only on positive evidence —     */
/* a revoked/invalid token (401 then failed refresh), a prompt=none    */
/* probe answering login_required, or a probe/token answering with a   */
/* different subject. Network errors, timeouts, 5xx, and rate limits   */
/* are always "inconclusive" and leave the session untouched.          */
/* ------------------------------------------------------------------ */

function sdkStorageKey(): string {
  return `onepass_auth_${onepassClientId}`;
}

/**
 * Remove the SDK's once-per-tab silent-attempt guard so AuthProvider may
 * run a fresh prompt=none probe after return-to-tab / account changes.
 * The guard key name is the SDK's documented storageKey scheme.
 */
export function clearSdkSilentAttemptGuard(): void {
  try {
    window.sessionStorage.removeItem(`${sdkStorageKey()}_silent_attempt`);
  } catch {
    // Ignore — probe will simply reuse SDK guards.
  }
}

/** Clear every pending-auth artifact (install/embed/return/PKCE guard). */
export function clearPendingAuthState(): void {
  clearSdkSilentAttemptGuard();
  clearPendingInstall();
  clearEmbedPending();
  try {
    window.sessionStorage.removeItem(RETURN_TO_KEY);
  } catch {
    // Ignore.
  }
}

/**
 * True when this origin is same-site with OnePass (ports ignored), so the
 * Lax session cookie can ride into a prompt=none iframe. Production
 * origins on shared hosting suffixes (web.app, onrender.com, …) are
 * their own sites and correctly report cross-site.
 */
export function isSameSiteAsOnePass(): boolean {
  try {
    const target = new URL(onepassBaseUrl);
    const here = window.location;
    return target.protocol === here.protocol && siteOf(target.hostname) === siteOf(here.hostname);
  } catch {
    return false;
  }
}

const PUBLIC_HOST_SUFFIXES = ["web.app", "vercel.app", "onrender.com", "firebaseapp.com", "pages.dev", "netlify.app", "github.io"];

function siteOf(hostname: string): string {
  const host = hostname.toLowerCase();
  if (host === "localhost" || /^\d+\.\d+\.\d+\.\d+$/.test(host) || host.includes(":")) return host;
  for (const suffix of PUBLIC_HOST_SUFFIXES) {
    if (host === suffix || host.endsWith(`.${suffix}`)) return host;
  }
  const labels = host.split(".").filter(Boolean);
  return labels.length <= 2 ? host : labels.slice(-2).join(".");
}

/* --- Browser-level session markers (booleans/timestamps only, no PII) --- */

const WAS_AUTHENTICATED_KEY = "ac:was-authenticated";
const EXPLICIT_SIGNOUT_KEY = "ac:explicit-signout";
export const AUTH_PROBE_KEY = "ac:auth-probe";
const AUTH_PROBE_COOLDOWN_MS = 60_000;

export type AuthProbeOutcome = "attempted" | "login_required" | "consent_required" | "error";

export interface AuthProbeRecord {
  ts: number;
  outcome: AuthProbeOutcome;
}

function readLocalFlag(key: string): boolean {
  try {
    return window.localStorage.getItem(key) !== null;
  } catch {
    return false;
  }
}

/** This browser signed in successfully at least once (returning user). */
export function hasWasAuthenticated(): boolean {
  return readLocalFlag(WAS_AUTHENTICATED_KEY);
}

export function markWasAuthenticated(): void {
  try {
    window.localStorage.setItem(WAS_AUTHENTICATED_KEY, "1");
  } catch {
    // Ignore — same-site restore still works without the marker.
  }
}

/**
 * Sticky suppression set only by an explicit App Center sign-out: silent
 * restore stays off in this browser until the user clicks Sign in again.
 * OnePass-initiated endings never set it, so the App Center resumes
 * following the OnePass session when the user signs back in there.
 */
export function isExplicitSignoutSuppressed(): boolean {
  return readLocalFlag(EXPLICIT_SIGNOUT_KEY);
}

export function setExplicitSignoutSuppression(): void {
  try {
    window.localStorage.setItem(EXPLICIT_SIGNOUT_KEY, String(Date.now()));
  } catch {
    // Ignore.
  }
}

export function clearExplicitSignoutSuppression(): void {
  try {
    window.localStorage.removeItem(EXPLICIT_SIGNOUT_KEY);
  } catch {
    // Ignore.
  }
}

export function readAuthProbe(): AuthProbeRecord | null {
  try {
    const raw = window.localStorage.getItem(AUTH_PROBE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthProbeRecord>;
    if (typeof parsed.ts !== "number") return null;
    const outcome = parsed.outcome;
    if (outcome !== "attempted" && outcome !== "login_required" && outcome !== "consent_required" && outcome !== "error") return null;
    return { ts: parsed.ts, outcome };
  } catch {
    return null;
  }
}

export function recordAuthProbe(outcome: AuthProbeOutcome): void {
  try {
    window.localStorage.setItem(AUTH_PROBE_KEY, JSON.stringify({ ts: Date.now(), outcome }));
  } catch {
    // Ignore — worst case a probe repeats sooner than intended.
  }
}

export function clearAuthProbe(): void {
  try {
    window.localStorage.removeItem(AUTH_PROBE_KEY);
  } catch {
    // Ignore.
  }
}

/**
 * Whether a fresh load may run the cross-site top-level prompt=none probe:
 * returning-user browsers only (never bounce first-time visitors), never
 * after an explicit sign-out, and at most one probe per cooldown window
 * (loop-proof even if the return landing never happens).
 */
export function shouldAutoProbeOnColdLoad(): boolean {
  if (typeof window === "undefined") return false;
  if (isExplicitSignoutSuppressed()) return false;
  if (!hasWasAuthenticated()) return false;
  const record = readAuthProbe();
  if (!record) return true;
  return Date.now() - record.ts > AUTH_PROBE_COOLDOWN_MS;
}

/**
 * Cross-site silent restore: one top-level prompt=none redirect. Runs
 * only from AuthProvider's initial load decision — never mid-session.
 * Landing outcomes are recorded in the probe record and handled silently
 * by /callback (see shouldAutoProbeOnColdLoad for the loop guard).
 */
export async function startTopLevelSilentProbe(returnToPath: string): Promise<boolean> {
  const client = getAppCenterClient();
  if (!client) return false;
  recordAuthProbe("attempted");
  try {
    window.sessionStorage.setItem(RETURN_TO_KEY, safeRelativePath(returnToPath));
  } catch {
    // Callback falls back to home.
  }
  await client.login({ prompt: "none" });
  return true;
}

/* --- Classified token validation ------------------------------------ */

export type TokenValidation =
  | { kind: "valid"; user: OnePassUser }
  | { kind: "revoked" }
  | { kind: "session_lost" }
  | { kind: "inconclusive" };

function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...init, signal: controller.signal }).finally(() => window.clearTimeout(timer));
}

interface DirectUserInfo {
  status: number;
  user: OnePassUser | null;
}

async function directUserInfo(accessToken: string): Promise<DirectUserInfo> {
  try {
    const response = await fetchWithTimeout(
      `${onepassBaseUrl}/oauth/userinfo`,
      { headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json" } },
      8000,
    );
    if (response.status !== 200) return { status: response.status, user: null };
    const user = (await response.json().catch(() => null)) as OnePassUser | null;
    return { status: 200, user: user && typeof user.sub === "string" ? user : null };
  } catch {
    return { status: 0, user: null };
  }
}

interface DirectRefresh {
  status: number;
  tokens: { access_token?: string; refresh_token?: string; expires_in?: number; token_type?: string } | null;
}

async function directRefresh(refreshToken: string): Promise<DirectRefresh> {
  try {
    const response = await fetchWithTimeout(
      `${onepassBaseUrl}/oauth/token`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
        body: new URLSearchParams({
          grant_type: "refresh_token",
          client_id: onepassClientId,
          refresh_token: refreshToken,
        }),
      },
      8000,
    );
    if (response.status !== 200) return { status: response.status, tokens: null };
    const tokens = (await response.json().catch(() => null)) as DirectRefresh["tokens"];
    return { status: 200, tokens: tokens?.access_token ? tokens : null };
  } catch {
    return { status: 0, tokens: null };
  }
}

/**
 * Adopt a token response into the SDK singleton. The SDK exposes no
 * public session setter, so this feature-detects its internal
 * saveSession; when unavailable it returns false and the caller falls
 * back to ending the (already SDK-cleared) session — never a false
 * "revoked". Used only to recover from the SDK clearing its session on
 * transient refresh failures.
 */
function adoptTokensIntoSdk(
  client: OnePass,
  tokens: { access_token?: string; refresh_token?: string; expires_in?: number; token_type?: string },
): boolean {
  const internal = client as unknown as { saveSession?: (data: unknown) => void };
  if (typeof internal.saveSession !== "function") return false;
  try {
    internal.saveSession(tokens);
    return true;
  } catch {
    return false;
  }
}

/**
 * Validate the current App Center token against OnePass, classifying
 * every failure. Definitive revocation requires a 401/403 from
 * userinfo AND a failed refresh; anything else is inconclusive (or,
 * in the one case where the SDK already discarded its local session
 * during a transient failure and recovery is impossible, session_lost).
 */
export async function validateCurrentToken(): Promise<TokenValidation> {
  const client = getAppCenterClient();
  if (!client) return { kind: "inconclusive" };
  const accessToken = client.getAccessToken();
  const refreshToken = client.getRefreshToken();

  if (accessToken) {
    const probe = await directUserInfo(accessToken);
    if (probe.status === 200) {
      return probe.user ? { kind: "valid", user: probe.user } : { kind: "inconclusive" };
    }
    // Network (0), 5xx, 429…: never sign out on an inconclusive answer.
    if (probe.status !== 401 && probe.status !== 403) return { kind: "inconclusive" };
    // 401/403: token is dead or revoked — fall through to refresh.
  }
  if (!refreshToken) {
    // No way to recover a session: it is definitively gone.
    return { kind: "revoked" };
  }

  const capturedAccessToken = accessToken;
  const capturedRefreshToken = refreshToken;
  try {
    await client.refreshToken();
  } catch (error) {
    // Fetch-level failures (TypeError after SDK retries) leave the SDK
    // session intact — inconclusive, retry on the next trigger.
    if (error instanceof TypeError) return { kind: "inconclusive" };
    // The SDK discards its local session on any non-ok refresh response.
    // One classified direct attempt separates real revocation (400/403
    // invalid_grant) from a transient 5xx/outage.
    const direct = await directRefresh(capturedRefreshToken);
    if (direct.status === 200 && direct.tokens) {
      if (!adoptTokensIntoSdk(client, direct.tokens)) return { kind: "session_lost" };
      const user = await client.getUser().catch(() => null);
      return user ? { kind: "valid", user } : { kind: "inconclusive" };
    }
    if (direct.status === 400 || direct.status === 401 || direct.status === 403) return { kind: "revoked" };
    // Still unreachable: restore the captured pair (short local expiry so
    // the next revalidation retries refresh; server calls fail closed
    // meanwhile) instead of signing the user out over an outage.
    const restored = adoptTokensIntoSdk(client, {
      access_token: capturedAccessToken ?? "",
      refresh_token: capturedRefreshToken,
      expires_in: 60,
      token_type: "Bearer",
    });
    return restored ? { kind: "inconclusive" } : { kind: "session_lost" };
  }

  const user = await client.getUser().catch(() => null);
  if (user) return { kind: "valid", user };
  // getUser returns null without clearing on 5xx, but clears on a failed
  // refresh after 401 — token presence separates the two.
  return client.getAccessToken() || client.getRefreshToken() ? { kind: "inconclusive" } : { kind: "revoked" };
}

/* --- Forced prompt=none web-session probe (same-site only) ---------- */

export type WebSessionProbe =
  | { kind: "same"; user: OnePassUser }
  | { kind: "different"; user: OnePassUser }
  | { kind: "login_required" }
  | { kind: "consent_required" }
  | { kind: "inconclusive" };

/**
 * Authoritative check of the OnePass *web* session via a hidden
 * prompt=none iframe — the only signal that detects this-device
 * sign-outs and account switches, which leave OAuth tokens valid.
 * Same-site only (cross-site callers skip this entirely).
 *
 * On a code answer the SDK exchanges it and replaces its in-memory
 * session (same or different account), so callers must capture the old
 * access token first if they need to revoke it on "different". On
 * login_required/timeout the existing SDK session is left untouched:
 * ending it is the caller's deliberate decision, never a side effect.
 * Any SDK-internal drift fails safe to "inconclusive".
 */
export function forceWebSessionProbe(expectedSub: string | null): Promise<WebSessionProbe> {
  const client = getAppCenterClient();
  if (!client || typeof document === "undefined" || !isSameSiteAsOnePass()) {
    return Promise.resolve({ kind: "inconclusive" });
  }
  return runWebSessionProbe(client, expectedSub).catch((): WebSessionProbe => ({ kind: "inconclusive" }));
}

async function runWebSessionProbe(client: OnePass, expectedSub: string | null): Promise<WebSessionProbe> {
  const key = sdkStorageKey();
  const verifier = client.generateRandomString(64);
  const challenge = await client.generateCodeChallenge(verifier);
  const state = client.generateRandomString(32);
  try {
    // Same sessionStorage keys the SDK's handleCallback verifies against.
    window.sessionStorage.setItem(`${key}_verifier`, verifier);
    window.sessionStorage.setItem(`${key}_state`, state);
  } catch {
    return { kind: "inconclusive" };
  }
  const relayUri = client.silentRedirectUri;
  const params = new URLSearchParams({
    response_type: "code",
    client_id: onepassClientId,
    redirect_uri: relayUri,
    scope: onepassScopes.join(" "),
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "none",
  });
  const authUrl = `${onepassBaseUrl}/oauth/authorize?${params.toString()}`;

  return new Promise<WebSessionProbe>((resolve) => {
    const iframe = document.createElement("iframe");
    iframe.style.display = "none";
    iframe.setAttribute("aria-hidden", "true");
    iframe.setAttribute("title", "OnePass session check");
    iframe.tabIndex = -1;
    let settled = false;
    const finish = (result: WebSessionProbe) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      window.removeEventListener("message", onMessage);
      iframe.remove();
      resolve(result);
    };
    const timer = window.setTimeout(() => finish({ kind: "inconclusive" }), 6000);

    const onMessage = (event: MessageEvent) => {
      if (settled || event.origin !== window.location.origin || event.source !== iframe.contentWindow) return;
      const data = event.data as { type?: unknown; state?: unknown; code?: unknown; error?: unknown } | null;
      if (!data || data.type !== "ONEPASS_SSO_RESULT" || data.state !== state) return;
      if (typeof data.code === "string" && data.code !== "") {
        let relayUrl: string;
        try {
          const url = new URL(relayUri);
          url.searchParams.set("code", data.code);
          url.searchParams.set("state", state);
          relayUrl = url.toString();
        } catch {
          finish({ kind: "inconclusive" });
          return;
        }
        client
          .handleCallback(relayUrl, relayUri)
          .then(({ user }) => {
            finish(expectedSub && user.sub !== expectedSub ? { kind: "different", user } : { kind: "same", user });
          })
          .catch((error: unknown) => {
            if (error instanceof OnePassAuthorizationError && error.code === "consent_required") {
              finish({ kind: "consent_required" });
            } else {
              finish({ kind: "inconclusive" });
            }
          });
        return;
      }
      if (data.error === "login_required") {
        finish({ kind: "login_required" });
        return;
      }
      if (data.error === "consent_required") {
        finish({ kind: "consent_required" });
        return;
      }
      finish({ kind: "inconclusive" });
    };

    window.addEventListener("message", onMessage);
    iframe.src = authUrl;
    (document.body ?? document.documentElement).appendChild(iframe);
  });
}

/** Best-effort server-side revocation of a captured access token. */
export function revokeAccessToken(token: string | null | undefined): void {
  if (!token) return;
  try {
    void fetch(`${onepassBaseUrl}/oauth/revoke`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body: new URLSearchParams({ client_id: onepassClientId, token }),
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // Best effort only — local clearing is what protects this browser.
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
