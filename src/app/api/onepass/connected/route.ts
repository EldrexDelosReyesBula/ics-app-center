import { NextResponse } from "next/server";
import { bearerToken, fetchConnectedApps } from "@/lib/onepass-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/onepass/connected — the signed-in user's OnePass authorizations,
 * proxied with their App Center bearer token. The internal OnePass user_id
 * is stripped server-side; only public connection summaries reach the browser.
 */
export async function GET(request: Request) {
  const token = bearerToken(request);
  if (!token) {
    return NextResponse.json(
      { success: false, error: "unauthorized", message: "Sign in with OnePass to see connected apps." },
      { status: 401 },
    );
  }
  const result = await fetchConnectedApps(token);
  if (!result.ok) {
    return NextResponse.json(
      { success: false, error: "onepass_unavailable", message: "Could not load connected apps from OnePass." },
      { status: result.status >= 400 && result.status < 600 ? result.status : 502 },
    );
  }
  return NextResponse.json(
    { success: true, total_connected: result.total, applications: result.applications },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
