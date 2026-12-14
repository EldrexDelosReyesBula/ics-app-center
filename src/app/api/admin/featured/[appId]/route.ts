import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase-admin";
import { adminError, authorizeAdmin, badRequest, numField, readJsonBody, strField } from "@/lib/admin-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** PATCH: reorder / annotate a featured app. */
export async function PATCH(request: Request, { params }: { params: { appId: string } }) {
  const auth = await authorizeAdmin(request);
  if (!auth.ok) return auth.response;
  try {
    const body = await readJsonBody(request);
    if (!body) return badRequest("JSON body is required.");
    const ref = getAdminDb().collection("featured_apps").doc(params.appId);
    const current = await ref.get();
    if (!current.exists) return NextResponse.json({ success: false, error: "not_found", message: "App is not featured." }, { status: 404 });
    const updates: Record<string, unknown> = { updatedAt: FieldValue.serverTimestamp(), updatedBy: auth.admin.userHash };
    const sortOrder = numField(body, "sortOrder");
    if (sortOrder !== null) updates.sortOrder = sortOrder;
    const note = strField(body, "note", 200);
    if (note !== null) updates.note = note;
    await ref.update(updates);
    return NextResponse.json({ success: true });
  } catch (error) {
    return adminError(error);
  }
}

/** DELETE: unfeature an app. */
export async function DELETE(request: Request, { params }: { params: { appId: string } }) {
  const auth = await authorizeAdmin(request);
  if (!auth.ok) return auth.response;
  try {
    await getAdminDb().collection("featured_apps").doc(params.appId).delete();
    return NextResponse.json({ success: true });
  } catch (error) {
    return adminError(error);
  }
}
