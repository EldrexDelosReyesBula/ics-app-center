import { NextResponse } from "next/server";
import { adminError, authorizeAdmin, badRequest, readJsonBody } from "@/lib/admin-api";
import { resolveCategoryRequest } from "@/lib/listings-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/admin/category-requests/[id] — body { action: "approve" | "reject" }
 *
 * Approval creates the category (when the slug is new) and assigns it to the
 * requesting app's storefront listing. Nothing in OnePass is changed.
 */
export async function POST(request: Request, { params }: { params: { id: string } }) {
  const auth = await authorizeAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await readJsonBody(request);
    const action = body?.action;
    if (action !== "approve" && action !== "reject") {
      return badRequest('action must be "approve" or "reject".');
    }
    const result = await resolveCategoryRequest(params.id, action, auth.admin.userHash);
    if (!result.ok) {
      if (result.reason === "not_found") {
        return NextResponse.json({ success: false, error: "not_found", message: "Category request not found." }, { status: 404 });
      }
      return badRequest("This category request was already resolved.");
    }
    return NextResponse.json({
      success: true,
      data: {
        status: result.status,
        categorySlug: result.categorySlug,
        message:
          action === "approve"
            ? `Category approved${result.categorySlug ? ` and assigned (${result.categorySlug})` : ""}.`
            : "Category request rejected.",
      },
    });
  } catch (error) {
    return adminError(error);
  }
}
