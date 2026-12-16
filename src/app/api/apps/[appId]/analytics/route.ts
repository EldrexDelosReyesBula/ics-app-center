import { NextResponse } from "next/server";
import { developerError } from "@/lib/developer-api";
import { readAnalytics } from "@/lib/analytics-server";
import { isAppId } from "@/lib/listing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/apps/[appId]/analytics — public listing counters.
 * Aggregates only: totals, monthly buckets, yearly totals, and last view time.
 */
export async function GET(_request: Request, { params }: { params: { appId: string } }) {
  const appId = params.appId;
  if (!isAppId(appId)) {
    return NextResponse.json({ success: false, error: "invalid_request" }, { status: 400 });
  }
  try {
    const data = await readAnalytics(appId);
    return NextResponse.json({ success: true, data }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return developerError(error);
  }
}
