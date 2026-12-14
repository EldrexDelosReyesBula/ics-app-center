import "server-only";
import { NextResponse } from "next/server";
import { bearerToken, verifyAdminToken, type VerifiedAdmin } from "./onepass-server";

/**
 * Shared guards for /api/admin/* routes.
 * Every admin call must carry a valid OnePass bearer token whose userinfo
 * role is "admin" (or whose sub hash is allowlisted server-side). Writes
 * then go through the Firebase Admin SDK — browser writes to these
 * collections are denied by firestore.rules.
 */

export type AdminAuthResult =
  | { ok: true; admin: VerifiedAdmin }
  | { ok: false; response: NextResponse };

export async function authorizeAdmin(request: Request): Promise<AdminAuthResult> {
  const token = bearerToken(request);
  if (!token) {
    return {
      ok: false,
      response: NextResponse.json({ success: false, error: "unauthorized", message: "A OnePass bearer token is required." }, { status: 401 }),
    };
  }
  const admin = await verifyAdminToken(token).catch(() => null);
  if (!admin) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: "forbidden", message: "This operation requires an ICS admin OnePass account." },
        { status: 403 },
      ),
    };
  }
  return { ok: true, admin };
}

export function adminError(error: unknown): NextResponse {
  if (error instanceof Error && error.name === "AdminNotConfiguredError") {
    return NextResponse.json(
      {
        success: false,
        error: "admin_sdk_not_configured",
        message:
          "Firebase Admin SDK is not configured on the server. Set FIREBASE_SERVICE_ACCOUNT_JSON from Firebase console → Project settings → Service accounts, then redeploy.",
      },
      { status: 503 },
    );
  }
  const message = error instanceof Error ? error.message : "Unexpected server error.";
  return NextResponse.json({ success: false, error: "server_error", message }, { status: 500 });
}

export async function readJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = (await request.json()) as unknown;
    return body !== null && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function strField(body: Record<string, unknown>, key: string, max = 500): string | null {
  const value = body[key];
  return typeof value === "string" ? value.trim().slice(0, max) : null;
}

export function numField(body: Record<string, unknown>, key: string): number | null {
  const value = body[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function badRequest(message: string): NextResponse {
  return NextResponse.json({ success: false, error: "invalid_request", message }, { status: 400 });
}

const VISIBILITIES = new Set(["all", "member_only", "admin_only"]);

export function visibilityField(body: Record<string, unknown>): "all" | "member_only" | "admin_only" | null {
  const value = body.visibility;
  return typeof value === "string" && VISIBILITIES.has(value) ? (value as "all" | "member_only" | "admin_only") : null;
}

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
