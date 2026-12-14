"use client";

import * as React from "react";
import {
  forceWebSessionProbe,
  getAppCenterClient,
  isExplicitSignoutSuppressed,
  isSameSiteAsOnePass,
  markWasAuthenticated,
  readAuthProbe,
  revokeAccessToken,
  setExplicitSignoutSuppression,
  shouldAutoProbeOnColdLoad,
  signIn as startSignIn,
  signOut as endSignOut,
  startTopLevelSilentProbe,
  clearPendingAuthState,
  validateCurrentToken,
  type OnePassUser,
} from "@/lib/onepass-client";
import { clearLocalInstallsFor, localInstallsOwner, mergeAnonLocalInstallsIntoUser } from "@/lib/firestore";
import { adminUserHashes, isSignInConfigured } from "@/lib/env";
import { isSafeHttpsUrl, sha256Hex } from "@/lib/utils";
import { useToast } from "./toast-provider";

/**
 * App Center session state, backed by the OnePass members SDK.
 *
 * No-auto-logout contract: a session ends ONLY on positive OnePass
 * evidence — token revoked, prompt=none answering login_required, a
 * different account answering, or a suspended account. Token expiry,
 * slow networks, timeouts, and 5xx never end it; the provider simply
 * re-checks at the next trigger and privileged API calls keep failing
 * closed server-side in the meantime (every /api/admin/* and connected
 * call re-verifies the bearer token against OnePass userinfo).
 *
 * Re-checks run on return-to-tab (focus / visible / pageshow / online,
 * throttled) plus a light interval while the tab is visible — never
 * while hidden. When the session ends or the account changes, every
 * user-scoped trace in this browser is partitioned away: the previous
 * account's device install list is erased, pending connect state is
 * dropped, and components keyed by the user hash (reviews, reports,
 * connected apps) remount or reload instead of showing stale data.
 *
 * Cross-site truthfulness: token validation works everywhere and
 * detects revoking sign-outs (everywhere / connected-apps). Detecting
 * a this-device sign-out or account switch while the tab stays open
 * needs the prompt=none web-session probe, which requires same-site
 * origins; cross-site deployments get that check on fresh loads via a
 * one-shot top-level prompt=none probe instead.
 */

export interface SessionUser {
  /** OnePass subject id. Held in memory only; never persisted by this app. */
  sub: string;
  name: string | null;
  email: string | null;
  /** Profile photo URL from consented profile claims, when OnePass sends one. */
  picture: string | null;
  role: string | null;
  /** OnePass account status claim (active/pending/inactive_enrollment/suspended). */
  status: string | null;
  /** SHA-256 of sub — the only identifier written to Firestore. */
  userHash: string;
  isAdmin: boolean;
}

export type AuthStatus = "loading" | "authenticated" | "anonymous";

interface AuthContextValue {
  status: AuthStatus;
  user: SessionUser | null;
  /** True when OnePass has a session but consent for App Center scopes is missing/changed. */
  consentRequired: boolean;
  /** True when NEXT_PUBLIC_ONEPASS_CLIENT_ID is set (sign-in can work). */
  signInConfigured: boolean;
  signIn: (returnTo?: string) => Promise<void>;
  signOut: () => void;
  refresh: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

export async function toSessionUser(user: OnePassUser): Promise<SessionUser> {
  const userHash = await sha256Hex(user.sub);
  const role = typeof user.role === "string" ? user.role : null;
  const pictureClaim =
    (user.profile && typeof user.profile.photo_url === "string" ? user.profile.photo_url : null) ??
    (typeof user.picture === "string" ? user.picture : null);
  return {
    sub: user.sub,
    name: typeof user.name === "string" && user.name ? user.name : null,
    email: typeof user.email === "string" && user.email ? user.email : null,
    picture: pictureClaim && isSafeHttpsUrl(pictureClaim) ? pictureClaim : null,
    role,
    status: typeof user.status === "string" && user.status ? user.status : null,
    userHash,
    isAdmin: role === "admin" || adminUserHashes.has(userHash),
  };
}

/** Display label for the detected OnePass role (admin wins over raw claim). */
export function sessionRoleLabel(user: SessionUser): string {
  if (user.isAdmin) return "Admin";
  if (user.role === "developer") return "Developer";
  return "Member";
}

type EndSessionReason = "explicit" | "revoked" | "expired" | "login_required" | "suspended" | "remote";

const REVALIDATE_THROTTLE_MS = 60_000;
const REVALIDATE_INTERVAL_MS = 5 * 60_000;
const INITIAL_SETTLE_MS = 9_000;
const AUTH_SYNC_KEY = "ac:auth-sync";
const AUTH_SYNC_CHANNEL = "ac-auth-sync";
const EPOCH_SESSION_KEY = "ac:session-epoch";

function newEpochId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { toast } = useToast();
  const [status, setStatus] = React.useState<AuthStatus>("loading");
  const [user, setUser] = React.useState<SessionUser | null>(null);
  const [consentRequired, setConsentRequired] = React.useState(false);

  const generationRef = React.useRef(0);
  const userRef = React.useRef<SessionUser | null>(null);
  const statusRef = React.useRef<AuthStatus>("loading");
  const epochRef = React.useRef<string | null>(null);
  const lastCheckRef = React.useRef(0);
  const retryCountRef = React.useRef(0);
  const inFlightRef = React.useRef<Promise<void> | null>(null);
  const channelRef = React.useRef<BroadcastChannel | null>(null);
  const revalidateRef = React.useRef<((opts?: { force?: boolean; initial?: boolean }) => Promise<void>) | null>(null);
  const endSessionRef = React.useRef<((reason: EndSessionReason, opts?: { revokeOldToken?: string | null }) => void) | null>(null);

  const broadcastSync = React.useCallback((type: "signout" | "signin", epoch: string | null) => {
    if (!epoch) return;
    const payload = JSON.stringify({ type, epoch, ts: Date.now() });
    try {
      channelRef.current?.postMessage(JSON.parse(payload) as unknown);
    } catch {
      // BroadcastChannel unavailable — storage event below still syncs tabs.
    }
    try {
      window.localStorage.setItem(AUTH_SYNC_KEY, payload);
    } catch {
      // Ignore — tabs resync on focus regardless.
    }
  }, []);

  const applyAuthenticated = React.useCallback(
    async (onePassUser: OnePassUser, opts?: { revokeOldToken?: string | null; generation?: number }): Promise<boolean> => {
      const generation = opts?.generation ?? generationRef.current;
      const sessionUser = await toSessionUser(onePassUser);
      if (generationRef.current !== generation) return false;
      const previous = userRef.current;
      // An explicit sign-out in any tab wins over a probe/validation that
      // started before it: never resurrect a suppressed session.
      if (!previous && isExplicitSignoutSuppressed()) return false;
      const switched = previous !== null && previous.sub !== sessionUser.sub;
      const freshBinding = previous === null || switched;

      if (switched && previous) {
        // Account changed under this tab: erase the old account's traces
        // before binding the new one — never merge lists across people.
        clearLocalInstallsFor(localInstallsOwner(previous.userHash));
        clearLocalInstallsFor(localInstallsOwner(null));
        revokeAccessToken(opts?.revokeOldToken);
      }
      if (!previous) {
        // First bind on this device: signed-out connects made here move
        // into this account's bucket (anonymous bucket is then cleared).
        mergeAnonLocalInstallsIntoUser(sessionUser.userHash);
      }
      if (freshBinding) {
        epochRef.current = newEpochId();
        try {
          window.sessionStorage.setItem(EPOCH_SESSION_KEY, epochRef.current);
        } catch {
          // Ignore — epoch still tracked in memory for this tab.
        }
      } else if (!epochRef.current) {
        epochRef.current = newEpochId();
      }

      userRef.current = sessionUser;
      setUser(sessionUser);
      statusRef.current = "authenticated";
      setStatus("authenticated");
      setConsentRequired(false);
      markWasAuthenticated();
      if (freshBinding) broadcastSync("signin", epochRef.current);
      if (switched) {
        toast(
          sessionUser.name
            ? `Account changed on OnePass — you're now signed in as ${sessionUser.name} here.`
            : "Account changed on OnePass — this device now follows the new account.",
          "info",
        );
      }
      return true;
    },
    [broadcastSync, toast],
  );

  const endSession = React.useCallback(
    (reason: EndSessionReason, opts?: { revokeOldToken?: string | null }) => {
      generationRef.current += 1;
      const previous = userRef.current;
      const epoch = epochRef.current;
      const client = getAppCenterClient();
      // Capture before clearing: a refresh during validation may have
      // rotated the pair, so revoke the captured and current tokens.
      const revokeCandidates =
        reason !== "explicit" && reason !== "remote"
          ? new Set([opts?.revokeOldToken, client?.getAccessToken(), client?.getRefreshToken()].filter(Boolean))
          : null;
      try {
        if (reason === "explicit") {
          // SDK logout revokes the App Center token server-side.
          endSignOut();
        } else {
          client?.logout({ revokeOnServer: false });
        }
      } catch {
        // Already cleared — local state below is what matters.
      }
      // Definitive endings revoke server-side too (e.g. this-device
      // OnePass sign-out leaves the OAuth token valid until we revoke it).
      revokeCandidates?.forEach((token) => revokeAccessToken(token));
      clearPendingAuthState();
      if (previous) clearLocalInstallsFor(localInstallsOwner(previous.userHash));
      epochRef.current = null;
      try {
        window.sessionStorage.removeItem(EPOCH_SESSION_KEY);
      } catch {
        // Ignore.
      }
      userRef.current = null;
      setUser(null);
      statusRef.current = "anonymous";
      setStatus("anonymous");
      setConsentRequired(false);
      if (epoch) broadcastSync("signout", epoch);

      switch (reason) {
        case "revoked":
          toast("Your OnePass session ended, so you've been signed out of the App Center too. Sign in again anytime.", "info");
          break;
        case "expired":
          toast("Your session expired. Sign in with OnePass again to continue.", "info");
          break;
        case "login_required":
          toast("You're signed out on OnePass, so this device is signed out here as well.", "info");
          break;
        case "suspended":
          toast("Your OnePass account is no longer active, so you've been signed out here.", "info");
          break;
        case "remote":
          toast("Signed out in another tab.", "info");
          break;
        default:
          break;
      }
    },
    [broadcastSync, toast],
  );
  endSessionRef.current = endSession;

  const revalidate = React.useCallback(
    (opts?: { force?: boolean; initial?: boolean }): Promise<void> => {
      if (inFlightRef.current) return inFlightRef.current;
      const run = (async () => {
        if (!opts?.force && Date.now() - lastCheckRef.current < REVALIDATE_THROTTLE_MS) return;
        // OAuth callback pages (/callback, /install/callback) own the code
        // exchange. Running probes here too would race them and burn the
        // single-use authorization code, so stand down while params are
        // present and retry briefly after the callback clears the URL.
        if (typeof window !== "undefined") {
          const params = new URLSearchParams(window.location.search);
          if (params.has("code") || params.has("error")) {
            if (statusRef.current !== "authenticated") {
              statusRef.current = "anonymous";
              setStatus("anonymous");
            }
            retryCountRef.current += 1;
            if (retryCountRef.current <= 40) {
              window.setTimeout(() => {
                void revalidateRef.current?.({ force: true });
              }, 500);
            }
            return;
          }
        }
        retryCountRef.current = 0;
        lastCheckRef.current = Date.now();
        const generation = generationRef.current;

        if (!isSignInConfigured) {
          if (!userRef.current) {
            statusRef.current = "anonymous";
            setStatus("anonymous");
          }
          return;
        }
        // Sticky explicit sign-out (this or another tab): stay signed
        // out here until the user clicks Sign in.
        if (isExplicitSignoutSuppressed()) {
          if (userRef.current) endSessionRef.current?.("remote");
          else {
            statusRef.current = "anonymous";
            setStatus("anonymous");
            setConsentRequired(false);
          }
          return;
        }
        const client = getAppCenterClient();
        if (!client) {
          if (!userRef.current) {
            statusRef.current = "anonymous";
            setStatus("anonymous");
          }
          return;
        }

        const current = userRef.current;
        if (current) {
          const previousSub = current.sub;
          const previousToken = client.getAccessToken() ?? client.getRefreshToken();
          const validation = await validateCurrentToken();
          if (generationRef.current !== generation) return;
          if (validation.kind === "revoked") {
            endSession("revoked");
            return;
          }
          if (validation.kind === "session_lost") {
            endSession("expired");
            return;
          }
          if (validation.kind === "valid") {
            const fresh = validation.user;
            if (fresh.sub !== previousSub) {
              await applyAuthenticated(fresh, { revokeOldToken: previousToken, generation });
              return;
            }
            if (fresh.status === "suspended") {
              endSession("suspended", { revokeOldToken: previousToken });
              return;
            }
            await applyAuthenticated(fresh, { generation });
            if (generationRef.current !== generation) return;
            if (isSameSiteAsOnePass()) {
              // Capture the live token now (validation may have rotated
              // it): a probe code overwrites the SDK session, after
              // which the old token string would be unrecoverable.
              const tokenBeforeProbe = client.getAccessToken() ?? client.getRefreshToken() ?? previousToken;
              const probe = await forceWebSessionProbe(previousSub);
              if (generationRef.current !== generation) return;
              if (probe.kind === "same") {
                if (probe.user.status === "suspended") endSession("suspended", { revokeOldToken: tokenBeforeProbe });
                else await applyAuthenticated(probe.user, { generation });
              } else if (probe.kind === "different") {
                await applyAuthenticated(probe.user, { revokeOldToken: tokenBeforeProbe, generation });
              } else if (probe.kind === "login_required") {
                endSession("login_required", { revokeOldToken: tokenBeforeProbe });
              }
              // consent_required / inconclusive: token already validated
              // above, so keep the session untouched.
            }
          }
          // inconclusive: keep the session exactly as-is (no auto-logout).
          return;
        }

        // Anonymous, but the SDK may already hold a session (interactive
        // /callback landing in this same tab, before any re-render):
        // adopt it through the same classified validation.
        if (client.getAccessToken() || client.getRefreshToken()) {
          const validation = await validateCurrentToken();
          if (generationRef.current !== generation) return;
          if (validation.kind === "valid") {
            if (validation.user.status === "suspended") {
              try {
                client.logout({ revokeOnServer: false });
              } catch {
                // Ignore.
              }
              if (statusRef.current === "loading") {
                statusRef.current = "anonymous";
                setStatus("anonymous");
              }
              return;
            }
            await applyAuthenticated(validation.user, { generation });
            return;
          }
          if (validation.kind === "revoked" || validation.kind === "session_lost") {
            try {
              client.logout({ revokeOnServer: false });
            } catch {
              // Ignore.
            }
          }
          // inconclusive: stay anonymous and retry on the next trigger.
          if (statusRef.current === "loading") {
            statusRef.current = "anonymous";
            setStatus("anonymous");
          }
          return;
        }

        // Anonymous: adopt a OnePass sign-in made elsewhere when possible.
        if (opts?.initial && !isSameSiteAsOnePass() && shouldAutoProbeOnColdLoad()) {
          const started = await startTopLevelSilentProbe(`${window.location.pathname}${window.location.search}`).catch(() => false);
          if (started) return; // Navigating to OnePass and back; status stays "loading".
        }
        const probeRecord = readAuthProbe();
        setConsentRequired(probeRecord?.outcome === "consent_required");
        if (isSameSiteAsOnePass()) {
          if (isExplicitSignoutSuppressed()) return;
          const probe = await forceWebSessionProbe(null);
          if (generationRef.current !== generation) return;
          if (probe.kind === "same" || probe.kind === "different") {
            if (probe.user.status !== "suspended") await applyAuthenticated(probe.user, { generation });
            return;
          }
          if (probe.kind === "consent_required") setConsentRequired(true);
        }
        if (statusRef.current === "loading") {
          statusRef.current = "anonymous";
          setStatus("anonymous");
        }
      })();
      inFlightRef.current = run;
      void run.finally(() => {
        if (inFlightRef.current === run) inFlightRef.current = null;
      });
      return run;
    },
    [applyAuthenticated, endSession],
  );
  revalidateRef.current = revalidate;

  React.useEffect(() => {
    void revalidateRef.current?.({ force: true, initial: true });
    // Never hang the header on a slow OnePass: settle as signed-out after
    // a grace window, but a late authenticated answer still applies
    // (generation-guarded) — a slow network must not look like a logout.
    const settleTimer = window.setTimeout(() => {
      if (statusRef.current === "loading" && !userRef.current) {
        statusRef.current = "anonymous";
        setStatus("anonymous");
      }
    }, INITIAL_SETTLE_MS);

    const onVisible = () => {
      if (document.visibilityState === "visible") void revalidateRef.current?.();
    };
    const onFocus = () => void revalidateRef.current?.();
    const onPageShow = (event: PageTransitionEvent) => void revalidateRef.current?.({ force: event.persisted });
    const onOnline = () => void revalidateRef.current?.({ force: true });
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onFocus);
    window.addEventListener("pageshow", onPageShow);
    window.addEventListener("online", onOnline);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void revalidateRef.current?.();
    }, REVALIDATE_INTERVAL_MS);

    const onSyncPayload = (payload: { type?: unknown; epoch?: unknown }) => {
      if (typeof payload.epoch !== "string" || payload.epoch === "") return;
      if (payload.type === "signout" && epochRef.current === payload.epoch) {
        endSessionRef.current?.("remote");
      } else if (payload.type === "signin" && epochRef.current !== payload.epoch) {
        void revalidateRef.current?.({ force: true });
      }
    };
    try {
      if ("BroadcastChannel" in window) {
        const channel = new BroadcastChannel(AUTH_SYNC_CHANNEL);
        channelRef.current = channel;
        channel.onmessage = (event: MessageEvent) => onSyncPayload((event.data ?? {}) as { type?: unknown; epoch?: unknown });
      }
    } catch {
      // Storage-event fallback below still syncs tabs.
    }
    const onStorage = (event: StorageEvent) => {
      if (event.key !== AUTH_SYNC_KEY || !event.newValue) return;
      try {
        onSyncPayload(JSON.parse(event.newValue) as { type?: unknown; epoch?: unknown });
      } catch {
        // Ignore malformed sync payloads.
      }
    };
    window.addEventListener("storage", onStorage);

    return () => {
      window.clearTimeout(settleTimer);
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("storage", onStorage);
      try {
        channelRef.current?.close();
      } catch {
        // Ignore.
      }
      channelRef.current = null;
    };
  }, []);

  const signIn = React.useCallback(async (returnTo?: string) => {
    const target = returnTo ?? (typeof window !== "undefined" ? `${window.location.pathname}${window.location.search}` : "/");
    await startSignIn(target);
  }, []);

  const signOut = React.useCallback(() => {
    // Explicit sign-out sticks in this browser (all tabs) until the user
    // clicks Sign in again — silent restore must not resurrect it.
    setExplicitSignoutSuppression();
    endSession("explicit");
  }, [endSession]);

  const refresh = React.useCallback(async () => {
    await revalidate({ force: true });
  }, [revalidate]);

  const value = React.useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      consentRequired,
      signInConfigured: isSignInConfigured,
      signIn,
      signOut,
      refresh,
    }),
    [status, user, consentRequired, signIn, signOut, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useSession(): AuthContextValue {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error("useSession must be used within AuthProvider");
  return ctx;
}

/** Access token for /api/admin/* calls. Null when signed out. */
export async function currentAccessToken(): Promise<string | null> {
  const client = getAppCenterClient();
  if (!client) return null;
  const cached = client.getAccessToken();
  if (cached) return cached;
  try {
    const refreshed = await client.refreshToken();
    return refreshed.access_token ?? null;
  } catch {
    return null;
  }
}
