import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase-admin";
import { adminError, authorizeAdmin } from "@/lib/admin-api";
import { CLAIM_REQUEST_COLLECTION } from "@/lib/listings-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/admin/claims — listing claim requests for the admin queue.
 * Query: ?status=pending|approved|rejected (default: pending)
 */
export async function GET(request: Request) {
  const auth = await authorizeAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    const status = new URL(request.url).searchParams.get("status") ?? "pending";
    const snapshot = await getAdminDb()
      .collection(CLAIM_REQUEST_COLLECTION)
      .where("status", "==", status)
      .limit(100)
      .get();

    const data = snapshot.docs
      .map((doc) => {
        const record = doc.data();
        return {
          id: doc.id,
          appId: typeof record.appId === "string" ? record.appId : "",
          requesterName: typeof record.requesterName === "string" ? record.requesterName : null,
          requesterHashPrefix:
            typeof record.requesterHash === "string" ? record.requesterHash.slice(0, 12) : null,
          note: typeof record.note === "string" ? record.note : null,
          status: typeof record.status === "string" ? record.status : "pending",
          createdAt:
            record.createdAt && typeof record.createdAt.toDate === "function"
              ? (record.createdAt.toDate() as Date).toISOString()
              : null,
        };
      })
      .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));

    return NextResponse.json({ success: true, data });
  } catch (error) {
    return adminError(error);
  }
}
