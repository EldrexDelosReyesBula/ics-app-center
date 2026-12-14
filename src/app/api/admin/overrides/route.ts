import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase-admin";
import { adminError, authorizeAdmin, badRequest, readJsonBody, strField } from "@/lib/admin-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET: all app overrides (admin). */
export async function GET(request: Request) {
  const auth = await authorizeAdmin(request);
  if (!auth.ok) return auth.response;
  try {
    const snapshot = await getAdminDb().collection("app_overrides").get();
    return NextResponse.json({
      success: true,
      data: snapshot.docs.map((doc) => {
        const data = doc.data();
        return {
          appId: doc.id,
          categorySlug: typeof data.categorySlug === "string" ? data.categorySlug : null,
          tags: Array.isArray(data.tags) ? data.tags.filter((t): t is string => typeof t === "string") : [],
          hidden: data.hidden === true,
        };
      }),
    });
  } catch (error) {
    return adminError(error);
  }
}

/**
 * POST: upsert an override. Body: { appId, categorySlug?, tags?, hidden? }.
 * Doc id = appId (the public OnePass client_id).
 */
export async function POST(request: Request) {
  const auth = await authorizeAdmin(request);
  if (!auth.ok) return auth.response;
  try {
    const body = await readJsonBody(request);
    if (!body) return badRequest("JSON body is required.");
    const appId = strField(body, "appId", 128);
    if (!appId) return badRequest("appId is required.");

    let tags: string[] | undefined;
    if (body.tags !== undefined) {
      if (!Array.isArray(body.tags) || body.tags.length > 10 || body.tags.some((tag) => typeof tag !== "string" || tag.length > 30)) {
        return badRequest("tags must be an array of at most 10 strings (30 chars each).");
      }
      tags = (body.tags as string[]).map((tag) => tag.trim()).filter(Boolean);
    }

    const db = getAdminDb();
    const categorySlug = body.categorySlug === null ? null : strField(body, "categorySlug", 60);
    if (categorySlug) {
      const match = await db.collection("categories").where("slug", "==", categorySlug).limit(1).get();
      if (match.empty) return badRequest(`Unknown category slug "${categorySlug}".`);
    }

    const updates: Record<string, unknown> = {
      appId,
      updatedAt: FieldValue.serverTimestamp(),
      updatedBy: auth.admin.userHash,
    };
    if (body.categorySlug !== undefined) updates.categorySlug = categorySlug;
    if (tags !== undefined) updates.tags = tags;
    if (body.hidden !== undefined) updates.hidden = body.hidden === true;

    await db.collection("app_overrides").doc(appId).set(updates, { merge: true });
    return NextResponse.json({ success: true });
  } catch (error) {
    return adminError(error);
  }
}
