import { NextResponse } from "next/server";
import { fetchDeveloperApps, fetchPublicApps } from "@/lib/onepass-server";
import { authorizeDeveloper, developerError, requestOrigin } from "@/lib/developer-api";
import {
  readCategoryRequestsForRequester,
  readClaimRequestStatus,
  readListing,
  readOwnership,
} from "@/lib/listings-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/developer/apps
 *
 * The Developer Studio's app list. Ownership comes straight from OnePass
 * (`GET /api/v1/apps`, which only ever returns the caller's apps); the App
 * Center never infers ownership from a display name or an email address.
 */
export async function GET(request: Request) {
  const auth = await authorizeDeveloper(request);
  if (!auth.ok) return auth.response;

  try {
    const origin = requestOrigin(request);
    const { ok, status, apps } = await fetchDeveloperApps(auth.token);
    if (!ok) {
      return NextResponse.json(
        {
          success: false,
          error: "onepass_unavailable",
          message: `OnePass did not return your apps (HTTP ${status}). Try again in a moment.`,
        },
        { status: 502 },
      );
    }

    const catalog = await fetchPublicApps().catch(() => ({ apps: [] as { id: string; logo_url: string | null }[] }));
    const catalogById = new Map(catalog.apps.map((app) => [app.id, app]));

    const data = await Promise.all(
      apps.map(async (app) => {
        const [listing, ownership, claimRequestStatus, categoryRequests] = await Promise.all([
          readListing(app.clientId, origin).catch(() => null),
          readOwnership(app.clientId).catch(() => null),
          readClaimRequestStatus(app.clientId, auth.user.userHash).catch(() => null),
          readCategoryRequestsForRequester(app.clientId, auth.user.userHash).catch(() => []),
        ]);
        return {
          clientId: app.clientId,
          name: app.name,
          status: app.status,
          mode: app.mode,
          scopes: app.scopes,
          logoUrl: catalogById.get(app.clientId)?.logo_url ?? null,
          listing,
          claimRequestStatus,
          categoryRequests,
          ownedByYou: ownership === null || ownership.ownerHash === auth.user.userHash,
        };
      }),
    );

    return NextResponse.json({ success: true, data: { apps: data } });
  } catch (error) {
    return developerError(error);
  }
}
