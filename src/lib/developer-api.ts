import "server-only";
import { NextResponse } from "next/server";
import { bearerToken, verifyUserToken, type VerifiedUser } from "./onepass-server";

/**
 * Shared guards for /api/developer/* routes.
 * Any signed-in OnePass account may call these — ownership of a specific
 * listing is checked per app against OnePass (`GET /api/v1/apps`, which only
 * returns the caller's own apps) and against `app_listing_owners`.
 */

export type DeveloperAuthResult =
  | { ok: true; user: VerifiedUser; token: string }
  | { ok: false; response: NextResponse };

export async function authorizeDeveloper(request: Request): Promise<DeveloperAuthResult> {
  const token = bearerToken(request);
  if (!token) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: "unauthorized", message: "Sign in with OnePass to manage your listing." },
        { status: 401 },
      ),
    };
  }
  const user = await verifyUserToken(token).catch(() => null);
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: "unauthorized", message: "Your OnePass session could not be verified. Sign in again." },
        { status: 401 },
      ),
    };
  }
  return { ok: true, user, token };
}

/** Map server errors to honest HTTP responses (never a silent success). */
export function developerError(error: unknown): NextResponse {
  if (error instanceof Error && error.name === "AdminNotConfiguredError") {
    return NextResponse.json(
      {
        success: false,
        error: "admin_sdk_not_configured",
        message:
          "The App Center server cannot reach Firestore yet (Firebase Admin SDK is not configured). An administrator must set FIREBASE_SERVICE_ACCOUNT_JSON before listings can be saved.",
      },
      { status: 503 },
    );
  }
  if (error instanceof Error && error.name === "StorageNotConfiguredError") {
    return NextResponse.json(
      {
        success: false,
        error: "storage_not_configured",
        message: "Screenshot storage is not configured on the server. An administrator must set FIREBASE_STORAGE_BUCKET.",
      },
      { status: 503 },
    );
  }
  if (error instanceof Error && error.name === "MediaValidationError") {
    return NextResponse.json({ success: false, error: "invalid_image", message: error.message }, { status: 422 });
  }
  const message = error instanceof Error ? error.message : "Unexpected server error.";
  return NextResponse.json({ success: false, error: "server_error", message }, { status: 500 });
}

export function forbidden(message: string): NextResponse {
  return NextResponse.json({ success: false, error: "forbidden", message }, { status: 403 });
}

export function badRequest(message: string): NextResponse {
  return NextResponse.json({ success: false, error: "invalid_request", message }, { status: 400 });
}

export async function readJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = (await request.json()) as unknown;
    return body !== null && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Absolute origin of the incoming request (used to build media URLs). */
export function requestOrigin(request: Request): string {
  try {
    return new URL(request.url).origin;
  } catch {
    return "https://appcenter.local";
  }
}
