import { NextResponse } from "next/server";
import { bearerToken, verifyUserToken } from "@/lib/onepass-server";
import { developerError } from "@/lib/developer-api";
import { guestFingerprint, recordListingView } from "@/lib/analytics-server";
import { isAppId } from "@/lib/listing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/apps/[appId]/view — record one listing visit.
 *
 * Signed-in callers are counted with their SHA-256 user hash; guests with a
 * per-day salted fingerprint. Counters live only in the App Center.
 */
export async function POST(request: Request, { params }: { params: { appId: string } }) {
  const appId = params.appId;
  if (!isAppId(appId)) {
    return NextResponse.json({ success: false, error: "invalid_request" }, { status: 400 });
  }

  try {
    const token = bearerToken(request);
    const user = token ? await verifyUserToken(token).catch(() => null) : null;
    const now = new Date();
    const visitorKey = user ? user.userHash : guestFingerprint(request, now);
    const outcome = await recordListingView(appId, visitorKey, user?.userHash ?? null);
    return NextResponse.json({ success: true, data: outcome }, { status: outcome.recorded ? 201 : 200 });
  } catch (error) {
    return developerError(error);
  }
}
