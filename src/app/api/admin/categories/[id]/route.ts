import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase-admin";
import {
  SLUG_PATTERN,
  adminError,
  authorizeAdmin,
  badRequest,
  numField,
  readJsonBody,
  strField,
  visibilityField,
} from "@/lib/admin-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** PATCH: update name/description/visibility/sortOrder/icon/slug. Body keys optional. */
export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const auth = await authorizeAdmin(request);
  if (!auth.ok) return auth.response;
  try {
    const body = await readJsonBody(request);
    if (!body) return badRequest("JSON body is required.");
    const db = getAdminDb();
    const ref = db.collection("categories").doc(params.id);
    const current = await ref.get();
    if (!current.exists) return NextResponse.json({ success: false, error: "not_found", message: "Category not found." }, { status: 404 });

    const updates: Record<string, unknown> = {
      updatedAt: FieldValue.serverTimestamp(),
      updatedBy: auth.admin.userHash,
    };
    const name = strField(body, "name", 80);
    if (name !== null) updates.name = name;
    const description = strField(body, "description", 300);
    if (description !== null) updates.description = description;
    const icon = strField(body, "icon", 40);
    if (icon !== null) updates.icon = icon;
    const visibility = visibilityField(body);
    if (body.visibility !== undefined) {
      if (!visibility) return badRequest("visibility must be one of: all, member_only, admin_only.");
      updates.visibility = visibility;
    }
    const sortOrder = numField(body, "sortOrder");
    if (sortOrder !== null) updates.sortOrder = sortOrder;
    const slug = strField(body, "slug", 60);
    if (slug !== null) {
      if (!SLUG_PATTERN.test(slug)) return badRequest("slug must be lowercase letters, numbers, and single hyphens.");
      const clash = await db.collection("categories").where("slug", "==", slug).limit(1).get();
      if (!clash.empty && clash.docs[0].id !== params.id) return badRequest(`Slug "${slug}" is already in use.`);
      updates.slug = slug;
    }

    await ref.update(updates);
    const saved = await ref.get();
    const data = saved.data() ?? {};
    return NextResponse.json({
      success: true,
      data: {
        id: params.id,
        name: typeof data.name === "string" ? data.name : null,
        slug: typeof data.slug === "string" ? data.slug : null,
        description: typeof data.description === "string" ? data.description : null,
        visibility: typeof data.visibility === "string" ? data.visibility : "all",
        sortOrder: typeof data.sortOrder === "number" ? data.sortOrder : 0,
        icon: typeof data.icon === "string" ? data.icon : null,
      },
    });
  } catch (error) {
    return adminError(error);
  }
}

/** DELETE: remove a category. Apps assigned to it fall back to OnePass visibility. */
export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  const auth = await authorizeAdmin(request);
  if (!auth.ok) return auth.response;
  try {
    const ref = getAdminDb().collection("categories").doc(params.id);
    const current = await ref.get();
    if (!current.exists) return NextResponse.json({ success: false, error: "not_found", message: "Category not found." }, { status: 404 });
    await ref.delete();
    return NextResponse.json({ success: true });
  } catch (error) {
    return adminError(error);
  }
}
