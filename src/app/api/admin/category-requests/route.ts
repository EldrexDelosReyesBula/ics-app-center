import { NextResponse } from "next/server";
import { adminError, authorizeAdmin } from "@/lib/admin-api";
import { listCategoryRequestsForAdmin } from "@/lib/listings-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/admin/category-requests?status=pending|approved|rejected
 * Admin queue of developer category requests.
 */
export async function GET(request: Request) {
  const auth = await authorizeAdmin(request);
  if (!auth.ok) return auth.response;
  try {
    const status = new URL(request.url).searchParams.get("status") ?? "pending";
    const data = await listCategoryRequestsForAdmin(status);
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return adminError(error);
  }
}
