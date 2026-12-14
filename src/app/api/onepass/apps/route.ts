import { NextResponse } from "next/server";
import { fetchPublicApps } from "@/lib/onepass-server";

export const runtime = "nodejs";
export const revalidate = 120;

/**
 * Catalog proxy: GET /api/onepass/apps
 * Server-side fetch of the OnePass public catalog with edge caching.
 * Returns the same shape as OnePass plus `source` and `fetchedAt`.
 * On upstream failure returns an honest 502 — the storefront shows a
 * retry state instead of placeholder apps.
 */
export async function GET() {
  try {
    const { apps, source } = await fetchPublicApps();
    return NextResponse.json(
      { success: true, count: apps.length, data: apps, source, fetchedAt: new Date().toISOString() },
      {
        headers: {
          "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300",
        },
      },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "OnePass catalog unavailable.";
    return NextResponse.json(
      { success: false, error: "onepass_unavailable", message },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
