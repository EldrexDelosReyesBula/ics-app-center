import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase-admin";
import { adminError, authorizeAdmin } from "@/lib/admin-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function iso(value: unknown): string | null {
  if (value && typeof value === "object" && "toDate" in value) {
    try {
      return (value as { toDate: () => Date }).toDate().toISOString();
    } catch {
      return null;
    }
  }
  return typeof value === "string" ? value : null;
}

/** GET: latest reports, newest first (admin only — browser reads are denied by rules). */
export async function GET(request: Request) {
  const auth = await authorizeAdmin(request);
  if (!auth.ok) return auth.response;
  try {
    const snapshot = await getAdminDb().collection("reports").orderBy("createdAt", "desc").limit(200).get();
    return NextResponse.json({
      success: true,
      data: snapshot.docs.map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          appId: typeof data.appId === "string" ? data.appId : null,
          appName: typeof data.appName === "string" ? data.appName : null,
          reason: typeof data.reason === "string" ? data.reason : null,
          details: typeof data.details === "string" ? data.details : null,
          status: typeof data.status === "string" ? data.status : "open",
          createdAt: iso(data.createdAt),
        };
      }),
    });
  } catch (error) {
    return adminError(error);
  }
}
