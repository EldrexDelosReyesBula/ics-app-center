import { NextResponse } from "next/server";
import { developerError } from "@/lib/developer-api";
import { readAnalytics } from "@/lib/analytics-server";
import { readOwnership } from "@/lib/listings-server";
import { isAppId } from "@/lib/listing";
import {
  adminUserHashesServer,
} from "@/lib/env-server";
import { bearerToken, fetchDeveloperApps, verifyUserToken } from "@/lib/onepass-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/apps/[appId]/analytics — owner-only listing counters.
 *
 * Listing analytics are never public. The caller must present a OnePass
 * bearer token that either owns the App Center listing, owns the app in
 * OnePass, or is an ICS admin.
 */
export async function GET(request: Request, { params }: { params: { appId: string } }) {
  const appId = params.appId;
  if (!isAppId(appId)) {
    return NextResponse.json({ success: false, error: "invalid_request" }, { status: 400 });
  }

  const token = bearerToken(request);
  if (!token) {
    return NextResponse.json(
      { success: false, error: "unauthorized", message: "Sign in with OnePass to view listing analytics." },
      { status: 401 },
    );
  }
  const user = await verifyUserToken(token).catch(() => null);
  if (!user) {
    return NextResponse.json(
      { success: false, error: "unauthorized", message: "Your OnePass session could not be verified. Sign in again." },
      { status: 401 },
    );
  }

  try {
    const ownership = await readOwnership(appId).catch(() => null);
    let allowed = user.role === "admin" || adminUserHashesServer.has(user.userHash);
    if (!allowed && ownership && ownership.ownerHash === user.userHash) allowed = true;
    if (!allowed && !ownership) {
      const { ok, apps } = await fetchDeveloperApps(token).catch(() => ({ ok: false, status: 0, apps: [] }));
      allowed = ok && apps.some((app) => app.clientId === appId);
    }
    if (!allowed) {
      return NextResponse.json(
        { success: false, error: "forbidden", message: "Only the app's developer can see its listing analytics." },
        { status: 403 },
      );
    }

    const data = await readAnalytics(appId);
    return NextResponse.json({ success: true, data }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return developerError(error);
  }
}
