import { NextResponse } from "next/server";
import { fetchDeveloperApps } from "@/lib/onepass-server";
import { authorizeDeveloper, badRequest, developerError, forbidden, readJsonBody } from "@/lib/developer-api";
import { categoryExists, claimListing, readListing, readOwnership, requestCategory } from "@/lib/listings-server";
import { isAppId, normalizeText } from "@/lib/listing";
import { slugify } from "@/lib/utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/developer/category-requests — body { clientId, name, description? }
 *
 * A developer can assign any existing storefront category from Developer
 * Studio. When the category they need does not exist yet they file a request
 * here; an App Center admin reviews and approves it in the admin console.
 */
export async function POST(request: Request) {
  const auth = await authorizeDeveloper(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await readJsonBody(request);
    if (!body) return badRequest("A JSON body is required.");
    const clientId = typeof body.clientId === "string" ? body.clientId.trim() : "";
    if (!isAppId(clientId)) return badRequest("clientId is missing or malformed.");

    const name = normalizeText(body.name, 80);
    if (!name) return badRequest("Category name is required.");
    const slug = slugify(name);
    if (!slug) return badRequest("Category name must include letters or numbers.");
    if (await categoryExists(slug)) {
      return badRequest("That category already exists. Pick it from the category list instead.");
    }
    const description = normalizeText(body.description, 300);

    const ownership = await readOwnership(clientId);
    if (ownership && ownership.ownerHash !== auth.user.userHash) {
      return forbidden("This listing is claimed by another developer.");
    }
    if (!ownership) {
      const { ok, apps } = await fetchDeveloperApps(auth.token).catch(() => ({ ok: false, status: 0, apps: [] }));
      if (!ok) {
        return NextResponse.json(
          {
            success: false,
            error: "onepass_unavailable",
            message: "OnePass did not confirm your apps, so the request could not be filed.",
          },
          { status: 502 },
        );
      }
      if (!apps.some((app) => app.clientId === clientId)) {
        return forbidden("Only the app's OnePass owner can request a category for it.");
      }
      const claimed = await claimListing(clientId, auth.user.userHash);
      if (!claimed.ok) return forbidden("This listing is already claimed by another developer.");
      // A fresh claim creates a minimal listing doc; make sure readListing is safe.
      await readListing(clientId, new URL(request.url).origin).catch(() => null);
    }

    const result = await requestCategory({
      appId: clientId,
      requesterHash: auth.user.userHash,
      requesterName: auth.user.name,
      name,
      description,
    });

    return NextResponse.json(
      {
        success: true,
        data: {
          status: result.status,
          request: result.request,
          message:
            result.status === "already_requested"
              ? "You already have a pending category request with this name or app."
              : "Category request sent. An App Center admin will review it.",
        },
      },
      { status: result.status === "already_requested" ? 200 : 201 },
    );
  } catch (error) {
    return developerError(error);
  }
}
