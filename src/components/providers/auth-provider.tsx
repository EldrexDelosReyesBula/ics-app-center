"use client";

import * as React from "react";
import {
  getAppCenterClient,
  signIn as startSignIn,
  signOut as endSignOut,
  silentRestore,
  type OnePassUser,
  type SilentRestoreResult,
} from "@/lib/onepass-client";
import { adminUserHashes, isSignInConfigured } from "@/lib/env";
import { isSafeHttpsUrl, sha256Hex } from "@/lib/utils";

/**
 * App Center session state, backed by the OnePass members SDK.
 *
 * On load the provider tries (in order): cached token, refresh token,
 * then a silent prompt=none iframe. Any failure resolves to anonymous —
 * the storefront is fully usable signed out; sign-in only unlocks the
 * member/admin-only visibility tiers, installs, and reports attribution.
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
  // Userinfo picture claims vary by scope flavor (picture / picture_thumb /
  // avatar_url / nested profile.photo_url) — take the first usable https URL.
  const rawClaims = user as unknown as Record<string, unknown>;
  const profileClaim = (rawClaims.profile ?? null) as Record<string, unknown> | null;
  const pictureCandidates = [
    profileClaim && typeof profileClaim.photo_url === "string" ? profileClaim.photo_url : null,
    typeof rawClaims.picture === "string" ? rawClaims.picture : null,
    typeof rawClaims.avatar_url === "string" ? rawClaims.avatar_url : null,
    typeof rawClaims.picture_thumb === "string" ? rawClaims.picture_thumb : null,
  ];
  const pictureClaim = pictureCandidates.find((value) => value !== null && isSafeHttpsUrl(value)) ?? null;
  return {
    sub: user.sub,
    name: typeof user.name === "string" && user.name ? user.name : null,
    email: typeof user.email === "string" && user.email ? user.email : null,
    picture: pictureClaim,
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

/** Hard cap for silent detection so a cold/slow OnePass never hangs the header. */
const DETECTION_TIMEOUT_MS = 4000;

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = React.useState<AuthStatus>("loading");
  const [user, setUser] = React.useState<SessionUser | null>(null);
  const [consentRequired, setConsentRequired] = React.useState(false);

  const retryCount = React.useRef(0);
  const refreshRef = React.useRef<(() => Promise<void>) | null>(null);

  const refresh = React.useCallback(async () => {
    // OAuth callback pages (/callback, /install/callback) own the code
    // exchange. Running silent SSO here too would race them and burn the
    // single-use authorization code, so stand down while params are present
    // and retry briefly after the callback clears the URL.
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.has("code") || params.has("error")) {
        setStatus((current) => (current === "authenticated" ? current : "anonymous"));
        retryCount.current += 1;
        if (retryCount.current <= 40) {
          window.setTimeout(() => {
            void refreshRef.current?.();
          }, 500);
        }
        return;
      }
    }
    retryCount.current = 0;
    setStatus("loading");
    if (!isSignInConfigured) {
      setUser(null);
      setStatus("anonymous");
      return;
    }
    // Detect within a few seconds: cached token resolves instantly; the
    // prompt=none probe gets the remainder of the window, then we settle
    // as signed-out (a late silent success is picked up on next refresh).
    const result = await Promise.race<SilentRestoreResult>([
      silentRestore(),
      new Promise<SilentRestoreResult>((resolve) => {
        window.setTimeout(() => resolve({ status: "login_required" }), DETECTION_TIMEOUT_MS);
      }),
    ]);
    if (result.status === "authenticated") {
      setUser(await toSessionUser(result.user));
      setConsentRequired(false);
      setStatus("authenticated");
      return;
    }
    setUser(null);
    setConsentRequired(result.status === "consent_required");
    setStatus("anonymous");
  }, []);

  refreshRef.current = refresh;

  React.useEffect(() => {
    void refresh();
  }, [refresh]);

  const signIn = React.useCallback(async (returnTo?: string) => {
    const target = returnTo ?? (typeof window !== "undefined" ? `${window.location.pathname}${window.location.search}` : "/");
    await startSignIn(target);
  }, []);

  const signOut = React.useCallback(() => {
    endSignOut();
    setUser(null);
    setConsentRequired(false);
    setStatus("anonymous");
  }, []);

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
