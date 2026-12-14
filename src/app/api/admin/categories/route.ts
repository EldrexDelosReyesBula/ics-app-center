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
import { slugify } from "@/lib/utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function serialize(id: string, data: Record<string, unknown>) {
  return {
    id,
    name: typeof data.name === "string" ? data.name : id,
    slug: typeof data.slug === "string" ? data.slug : id,
    description: typeof data.description === "string" ? data.description : null,
    visibility: typeof data.visibility === "string" ? data.visibility : "all",
    sortOrder: typeof data.sortOrder === "number" ? data.sortOrder : 0,
    icon: typeof data.icon === "string" ? data.icon : null,
  };
}

/** GET: list categories (admin only; the storefront reads Firestore directly). */
export async function GET(request: Request) {
  const auth = await authorizeAdmin(request);
  if (!auth.ok) return auth.response;
  try {
    const snapshot = await getAdminDb().collection("categories").orderBy("sortOrder", "asc").get();
    return NextResponse.json({
      success: true,
      data: snapshot.docs.map((doc) => serialize(doc.id, doc.data())),
    });
  } catch (error) {
    return adminError(error);
  }
}

/** POST: create a category. Body: { name, slug?, description?, visibility, sortOrder?, icon? } */
export async function POST(request: Request) {
  const auth = await authorizeAdmin(request);
  if (!auth.ok) return auth.response;
  try {
    const body = await readJsonBody(request);
    if (!body) return badRequest("JSON body is required.");
    const name = strField(body, "name", 80);
    const visibility = visibilityField(body);
    if (!name) return badRequest("name is required (max 80 chars).");
    if (!visibility) return badRequest("visibility must be one of: all, member_only, admin_only.");

    const slug = strField(body, "slug", 60) ?? slugify(name);
    if (!SLUG_PATTERN.test(slug)) return badRequest("slug must be lowercase letters, numbers, and single hyphens.");

    const db = getAdminDb();
    const existing = await db.collection("categories").where("slug", "==", slug).limit(1).get();
    if (!existing.empty) return badRequest(`A category with slug "${slug}" already exists.`);

    const ref = await db.collection("categories").add({
      name,
      slug,
      description: strField(body, "description", 300),
      visibility,
      sortOrder: numField(body, "sortOrder") ?? 0,
      icon: strField(body, "icon", 40),
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      updatedBy: auth.admin.userHash,
    });
    const created = await ref.get();
    return NextResponse.json({ success: true, data: serialize(ref.id, created.data() ?? {}) }, { status: 201 });
  } catch (error) {
    return adminError(error);
  }
}
