import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase-admin";
import { adminError, authorizeAdmin, badRequest, readJsonBody, strField } from "@/lib/admin-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STATUSES = new Set(["open", "reviewing", "resolved"]);

/** PATCH: set report status. Body: { status: "open" | "reviewing" | "resolved" } */
export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const auth = await authorizeAdmin(request);
  if (!auth.ok) return auth.response;
  try {
    const body = await readJsonBody(request);
    if (!body) return badRequest("JSON body is required.");
    const status = strField(body, "status", 20);
    if (!status || !STATUSES.has(status)) return badRequest("status must be one of: open, reviewing, resolved.");
    const ref = getAdminDb().collection("reports").doc(params.id);
    const current = await ref.get();
    if (!current.exists) return NextResponse.json({ success: false, error: "not_found", message: "Report not found." }, { status: 404 });
    await ref.update({
      status,
      reviewedAt: FieldValue.serverTimestamp(),
      reviewedBy: auth.admin.userHash,
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    return adminError(error);
  }
}
