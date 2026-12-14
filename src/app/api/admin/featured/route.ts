import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase-admin";
import { adminError, authorizeAdmin, badRequest, numField, readJsonBody, strField } from "@/lib/admin-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET: featured entries (admin). */
export async function GET(request: Request) {
  const auth = await authorizeAdmin(request);
  if (!auth.ok) return auth.response;
  try {
    const snapshot = await getAdminDb().collection("featured_apps").orderBy("sortOrder", "asc").get();
    return NextResponse.json({
      success: true,
      data: snapshot.docs.map((doc) => {
        const data = doc.data();
        return {
          appId: doc.id,
          sortOrder: typeof data.sortOrder === "number" ? data.sortOrder : 0,
          note: typeof data.note === "string" ? data.note : null,
        };
      }),
    });
  } catch (error) {
    return adminError(error);
  }
}

/** POST: feature an app. Body: { appId, sortOrder?, note? }. Doc id = appId. */
export async function POST(request: Request) {
  const auth = await authorizeAdmin(request);
  if (!auth.ok) return auth.response;
  try {
    const body = await readJsonBody(request);
    if (!body) return badRequest("JSON body is required.");
    const appId = strField(body, "appId", 128);
    if (!appId) return badRequest("appId is required.");
    const db = getAdminDb();
    const ref = db.collection("featured_apps").doc(appId);
    const existing = await ref.get();
    const sortOrder = numField(body, "sortOrder") ?? (existing.exists && typeof existing.data()?.sortOrder === "number" ? existing.data()!.sortOrder : 0);
    await ref.set(
      {
        appId,
        sortOrder,
        note: strField(body, "note", 200),
        featuredAt: existing.exists ? existing.data()?.featuredAt ?? FieldValue.serverTimestamp() : FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
        updatedBy: auth.admin.userHash,
      },
      { merge: true },
    );
    return NextResponse.json({ success: true, data: { appId, sortOrder } }, { status: existing.exists ? 200 : 201 });
  } catch (error) {
    return adminError(error);
  }
}
