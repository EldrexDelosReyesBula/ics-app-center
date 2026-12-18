import { NextResponse } from "next/server";
import { fetchDeveloperApps } from "@/lib/onepass-server";
import {
  authorizeDeveloper,
  badRequest,
  developerError,
  forbidden,
  readJsonBody,
  requestOrigin,
} from "@/lib/developer-api";
import {
  categoryExists,
  claimListing,
  readListing,
  readListingInput,
  readOwnership,
  saveListing,
} from "@/lib/listings-server";
import { deleteListingImages } from "@/lib/media-server";
import { isAppId } from "@/lib/listing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST/PUT /api/developer/listing — body { clientId, aboutMarkdown, logoOverrideUrl, screenshots }
 *
 * Writes ONLY the Firestore storefront listing: about copy, a display logo,
 * and up to four screenshots. OnePass OAuth clients, redirect URIs, scopes,
 * client secrets, teams, and official links are never touched here.
 */
async function upsertListing(request: Request) {
  const auth = await authorizeDeveloper(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await readJsonBody(request);
    if (!body) return badRequest("A JSON body is required.");
    const clientId = typeof body.clientId === "string" ? body.clientId.trim() : "";
    if (!isAppId(clientId)) return badRequest("clientId is missing or malformed.");

    const ownership = await readOwnership(clientId);
    if (ownership && ownership.ownerHash !== auth.user.userHash) {
      return forbidden("This listing is claimed by another developer. Send a claim request or contact an App Center admin.");
    }

    if (!ownership) {
      // Not claimed yet: confirm ownership with OnePass before writing.
      const { ok, apps } = await fetchDeveloperApps(auth.token).catch(() => ({ ok: false, status: 0, apps: [] }));
      if (!ok) {
        return NextResponse.json(
          {
            success: false,
            error: "onepass_unavailable",
            message: "OnePass did not confirm your apps, so ownership cannot be verified right now.",
          },
          { status: 502 },
        );
      }
      if (!apps.some((app) => app.clientId === clientId)) {
        return forbidden("Only the app's OnePass owner can edit its listing. Send a claim request to be reviewed by an admin.");
      }
      const claimed = await claimListing(clientId, auth.user.userHash);
      if (!claimed.ok) return forbidden("This listing is already claimed by another developer.");
    }

    const origin = requestOrigin(request);
    const previous = await readListing(clientId, origin).catch(() => null);
    const input = readListingInput(body, origin);
    if (input.categorySlug && !(await categoryExists(input.categorySlug))) {
      return badRequest("That category no longer exists. Pick another category or request it again.");
    }
    await saveListing(clientId, input);

    // Delete only screenshots that were removed or replaced; keep the rest.
    if (previous && previous.screenshots.length > 0) {
      const kept = new Set(input.screenshots.map((shot) => shot.url));
      const removed = previous.screenshots.map((shot) => shot.url).filter((url) => !kept.has(url));
      if (removed.length > 0) {
        await deleteListingImages(removed).catch(() => undefined);
      }
    }

    const listing = await readListing(clientId, origin);
    return NextResponse.json({ success: true, data: { listing } });
  } catch (error) {
    return developerError(error);
  }
}

export const POST = upsertListing;
export const PUT = upsertListing;
