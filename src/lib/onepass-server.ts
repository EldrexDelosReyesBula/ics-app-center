import "server-only";
import { adminUserHashesServer, onepassApiBaseUrl, sha256HexServer } from "./env-server";
import type { PublicApp, TrustBadgeType } from "./types";

/**
 * Server-side OnePass API access (route handlers only).
 *
 * The App Center never touches the OnePass database. It reads the public
 * catalog over HTTPS and verifies bearer tokens against /oauth/userinfo
 * before granting admin operations.
 */

interface OnePassUserInfo {
  sub?: string;
  name?: string | null;
  email?: string | null;
  role?: string | null;
  status?: string | null;
  [key: string]: unknown;
}

async function fetchJson(path: string, init?: RequestInit): Promise<{ ok: boolean; status: number; body: unknown }> {
  const response = await fetch(`${onepassApiBaseUrl}${path}`, {
    ...init,
    headers: { Accept: "application/json", ...(init?.headers ?? {}) },
  });
  const body = await response.json().catch(() => null);
  return { ok: response.ok, status: response.status, body };
}

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function str(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

function strArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

/** Normalize both public-catalog shapes (/v1/public/apps and legacy /v1/directory/apps) into PublicApp. */
function normalizeApp(raw: Record<string, unknown>, source: "public" | "directory"): PublicApp {
  const developerRaw = asRecord(raw.developer);
  const collaboratorsRaw = Array.isArray(raw.collaborators) ? raw.collaborators : [];
  return {
    id: str(raw.id) ?? str(raw.client_id) ?? "",
    name: str(raw.name) ?? "Unnamed app",
    description: str(raw.description),
    logo_url: str(raw.logo_url),
    homepage_url: str(raw.homepage_url) ?? str(raw.website),
    privacy_policy_url: str(raw.privacy_policy_url) ?? str(raw.privacy_url),
    terms_url: str(raw.terms_url),
    // The directory fallback has no visibility field; OnePass still gates
    // the actual connection, so the store shows these as visible to all.
    visibility: str(raw.visibility) ?? "all",
    scopes: strArray(raw.scopes).length > 0 ? strArray(raw.scopes) : strArray(raw.allowed_scopes),
    developer: {
      name: str(developerRaw.name),
      is_verified: developerRaw.is_verified === true,
    },
    collaborators: collaboratorsRaw
      .map((entry) => asRecord(entry))
      .filter((entry) => typeof entry.name === "string")
      .map((entry) => ({ name: entry.name as string, role: str(entry.role) ?? "member" })),
    status: str(raw.status),
    is_admin_system: raw.is_admin_system === true,
    admin_approved: raw.admin_approved === true,
    tool_manifest: (raw.tool_manifest as Record<string, unknown> | null) ?? null,
    cardshells: Array.isArray(raw.cardshells) ? (raw.cardshells as unknown[]) : undefined,
    created_at: str(raw.created_at),
  };
}

/**
 * Fetch the public catalog. Tries /api/v1/public/apps first (developer +
 * collaborators included), then the directory endpoint as a fallback.
 * Throws with both upstream statuses when OnePass is unreachable so the
 * proxy route can return an honest 502 — the store never shows fake apps.
 */
const TRUST_BADGE_TYPES: TrustBadgeType[] = ["official", "verified", "pending", "suspended", "revoked"];

/**
 * Fallback trust tier derived from public fields when the verification
 * endpoint is unreachable. Deliberately conservative (fail-closed): only
 * an explicit admin-system flag earns "official" and only an explicit
 * admin approval earns "verified" — an merely-active/published app whose
 * approval cannot be confirmed is treated as pending and gated out below.
 */
function deriveTrustBadgeType(app: PublicApp): TrustBadgeType {
  const status = (app.status ?? "").toLowerCase();
  if (status === "suspended") return "suspended";
  if (status === "revoked" || status === "withdrawn") return "revoked";
  if (app.is_admin_system === true) return "official";
  if (app.admin_approved === true) return "verified";
  return "pending";
}

/**
 * App Center listing gate: developers must be admin-approved in OnePass
 * governance (trust tier official/verified) before an app may appear
 * here at all — pending, suspended, and revoked listings never reach the
 * storefront or app detail pages, even if OnePass lists them as published.
 */
function approvedOnly(apps: PublicApp[]): PublicApp[] {
  return apps.filter(
    (app) =>
      app.trust_badge_type === "official" || app.trust_badge_type === "verified",
  );
}

/**
 * Enrich each app with its authoritative trust tier from
 * GET /api/v1/apps/{id}/verification (badge_type + badge_asset_url).
 * The public catalog payload intentionally omits admin-system/approval
 * flags, so this is the only public source that can tell an official ICS
 * tool from a verified campus app. Failures fall back to local derivation
 * so a badge hiccup never empties the storefront.
 */
async function enrichTrustBadges(apps: PublicApp[]): Promise<PublicApp[]> {
  return Promise.all(
    apps.map(async (app) => {
      const fallback = deriveTrustBadgeType(app);
      try {
        const { ok, body } = await fetchJson(`/api/v1/apps/${encodeURIComponent(app.id)}/verification`);
        const data = asRecord(asRecord(body).data);
        const type = data.badge_type;
        if (ok && typeof type === "string" && TRUST_BADGE_TYPES.includes(type as TrustBadgeType)) {
          return { ...app, trust_badge_type: type as TrustBadgeType, badge_asset_url: str(data.badge_asset_url) };
        }
      } catch {
        // fall through to derived fallback
      }
      return { ...app, trust_badge_type: fallback };
    }),
  );
}

export async function fetchPublicApps(): Promise<{ apps: PublicApp[]; source: "onepass-public" | "onepass-directory" }> {
  const pub = await fetchJson("/api/v1/public/apps?limit=100").catch((error: unknown) => {
    throw new Error(`OnePass public apps unreachable: ${error instanceof Error ? error.message : "network error"}`);
  });
  const pubBody = asRecord(pub.body);
  if (pub.ok && Array.isArray(pubBody.data)) {
    const apps = (pubBody.data as unknown[])
      .map((entry) => normalizeApp(asRecord(entry), "public"))
      .filter((app) => app.id !== "");
    return { apps: approvedOnly(await enrichTrustBadges(apps)), source: "onepass-public" };
  }

  const dir = await fetchJson("/api/v1/directory/apps?limit=100").catch(() => null);
  const dirBody = dir ? asRecord(dir.body) : {};
  if (dir?.ok && Array.isArray(dirBody.applications)) {
    const apps = (dirBody.applications as unknown[])
      .map((entry) => normalizeApp(asRecord(entry), "directory"))
      .filter((app) => app.id !== "");
    return { apps: approvedOnly(await enrichTrustBadges(apps)), source: "onepass-directory" };
  }

  throw new Error(
    `OnePass catalog unavailable (public: HTTP ${pub.status}, directory: HTTP ${dir?.status ?? "network error"}).`,
  );
}

/** Public developer + collaborators for one app (used when a deep link bypasses the list cache). */
export async function fetchPublicAppDeveloper(id: string): Promise<unknown | null> {
  const { ok, body } = await fetchJson(`/api/v1/public/apps/${encodeURIComponent(id)}/developer`);
  return ok ? body : null;
}

/** Verify a bearer token against OnePass userinfo. Returns null when invalid/expired. */
export async function fetchUserInfo(accessToken: string): Promise<OnePassUserInfo | null> {
  if (!accessToken) return null;
  const { ok, body } = await fetchJson("/oauth/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
  }).catch(() => ({ ok: false, status: 0, body: null }));
  if (!ok) return null;
  const user = asRecord(body);
  if (typeof user.sub !== "string" || user.sub === "") return null;
  return user as OnePassUserInfo;
}

export interface VerifiedUser {
  sub: string;
  userHash: string;
  name: string | null;
  email: string | null;
  role: string | null;
  status: string | null;
}

/**
 * Any signed-in OnePass member (member, developer, or admin). Used by
 * developer-facing routes that only need a verified identity, not admin
 * rights. The raw `sub` never leaves the server: callers get its hash.
 */
export async function verifyUserToken(accessToken: string): Promise<VerifiedUser | null> {
  const user = await fetchUserInfo(accessToken);
  if (!user || typeof user.sub !== "string" || user.sub === "") return null;
  return {
    sub: user.sub,
    userHash: sha256HexServer(user.sub),
    name: str(user.name),
    email: str(user.email),
    role: typeof user.role === "string" ? user.role : null,
    status: typeof user.status === "string" ? user.status : null,
  };
}

export interface VerifiedAdmin {
  sub: string;
  userHash: string;
  role: string | null;
}

/**
 * Admin gate for /api/admin/* routes: token must verify against OnePass
 * AND carry role "admin" (or have its sub hash allowlisted server-side).
 */
export async function verifyAdminToken(accessToken: string): Promise<VerifiedAdmin | null> {
  const user = await verifyUserToken(accessToken);
  if (!user) return null;
  if (user.role === "admin" || adminUserHashesServer.has(user.userHash)) {
    return { sub: user.sub, userHash: user.userHash, role: user.role };
  }
  return null;
}

export interface OwnedOnePassApp {
  clientId: string;
  name: string;
  status: string | null;
  mode: string | null;
  scopes: string[];
}

/**
 * Apps the caller owns, straight from OnePass (`GET /api/v1/apps` with the
 * caller's bearer token). This is the authoritative ownership signal for
 * automatic listing claims — the App Center never guesses from a display
 * name or email.
 */
export async function fetchDeveloperApps(
  accessToken: string,
): Promise<{ ok: boolean; status: number; apps: OwnedOnePassApp[] }> {
  const { ok, status, body } = await fetchJson("/api/v1/apps", {
    headers: { Authorization: `Bearer ${accessToken}` },
  }).catch(() => ({ ok: false, status: 502, body: null }));
  const record = asRecord(body);
  const list = Array.isArray(record.data) ? record.data : [];
  return {
    ok,
    status,
    apps: list
      .map((entry) => {
        const app = asRecord(entry);
        return {
          clientId: str(app.client_id) ?? "",
          name: str(app.name) ?? "Unnamed app",
          status: str(app.status),
          mode: str(app.mode),
          scopes: strArray(app.allowed_scopes),
        } satisfies OwnedOnePassApp;
      })
      .filter((app) => app.clientId !== ""),
  };
}

export interface ConnectedAppSummary {
  client_id: string | null;
  name: string | null;
  description: string | null;
  logo_url: string | null;
  website: string | null;
  environment: string | null;
  status: string | null;
  granted_scopes: string[];
  granted_at: string | null;
}

/**
 * List the caller's connected apps from OnePass (GET /api/v1/user/apps).
 * The upstream payload includes the internal user_id — it is stripped here
 * so the browser proxy never exposes it.
 */
export async function fetchConnectedApps(
  accessToken: string,
): Promise<{ ok: boolean; status: number; total: number; applications: ConnectedAppSummary[] }> {
  const { ok, status, body } = await fetchJson("/api/v1/user/apps", {
    headers: { Authorization: `Bearer ${accessToken}` },
  }).catch(() => ({ ok: false, status: 502, body: null }));
  const record = asRecord(body);
  const rawList = Array.isArray(record.applications) ? record.applications : [];
  return {
    ok,
    status,
    total: typeof record.total_connected === "number" ? record.total_connected : rawList.length,
    applications: rawList.map((entry) => {
      const app = asRecord(entry);
      return {
        client_id: str(app.client_id),
        name: str(app.name),
        description: str(app.description),
        logo_url: str(app.logo_url),
        website: str(app.website),
        environment: str(app.environment),
        status: str(app.status),
        granted_scopes: strArray(app.granted_scopes),
        granted_at: str(app.granted_at),
      };
    }),
  };
}

/** Revoke one connected app for the caller (POST /api/v1/user/apps/{id}/revoke). */
export async function revokeConnectedApp(
  accessToken: string,
  appId: string,
): Promise<{ ok: boolean; status: number; body: unknown }> {
  const { ok, status, body } = await fetchJson(`/api/v1/user/apps/${encodeURIComponent(appId)}/revoke`, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}` },
  }).catch(() => ({ ok: false, status: 502, body: null }));
  return { ok, status, body };
}

/** Extract a Bearer token from a request, or null. */
export function bearerToken(request: Request): string | null {
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match ? match[1].trim() : null;
}
