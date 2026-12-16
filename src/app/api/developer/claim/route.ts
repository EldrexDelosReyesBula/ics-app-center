import { NextResponse } from "next/server";
import { fetchDeveloperApps } from "@/lib/onepass-server";
import { authorizeDeveloper, badRequest, developerError, readJsonBody } from "@/lib/developer-api";
import { claimListing, readClaimRequestStatus, requestClaim } from "@/lib/listings-server";
import { isAppId, normalizeText } from "@/lib/listing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/developer/claim — body { clientId, note? }
 *
 * Two honest paths:
 * 1. OnePass says the caller owns the app → claim is recorded immediately.
 * 2. The caller is a collaborator or new maintainer → a claim request is
 *    queued for an App Center admin. Collaborators are visible in the public
 *    catalog but are not OAuth owners, so the server cannot confirm them.
 */
export async function POST(request: Request) {
  const auth = await authorizeDeveloper(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await readJsonBody(request);
    if (!body) return badRequest("A JSON body with clientId is required.");
    const clientId = typeof body.clientId === "string" ? body.clientId.trim() : "";
    if (!isAppId(clientId)) return badRequest("clientId is missing or malformed.");
    const note = normalizeText(body.note, 500);

    const { ok, apps } = await fetchDeveloperApps(auth.token).catch(() => ({ ok: false, status: 0, apps: [] }));
    const owned = ok && apps.some((app) => app.clientId === clientId);

    if (owned) {
      const result = await claimListing(clientId, auth.user.userHash);
      if (!result.ok) {
        return NextResponse.json(
          {
            success: false,
            error: "already_claimed",
            message:
              "Another developer already claimed this listing. Ask an App Center admin to transfer it, or send a claim request.",
          },
          { status: 409 },
        );
      }
      return NextResponse.json({
        success: true,
        data: { status: "claimed", message: "Listing claimed. You can edit the storefront copy now." },
      });
    }

    if (!ok) {
      return NextResponse.json(
        {
          success: false,
          error: "onepass_unavailable",
          message: "OnePass did not confirm your apps, so ownership cannot be verified right now. Try again shortly.",
        },
        { status: 502 },
      );
    }

    const existing = await readClaimRequestStatus(clientId, auth.user.userHash);
    if (existing === "approved") {
      return NextResponse.json({
        success: true,
        data: { status: "claimed", message: "Your claim was already approved." },
      });
    }

    const outcome = await requestClaim(clientId, auth.user.userHash, auth.user.name, note);
    return NextResponse.json(
      {
        success: true,
        data: {
          status: "requested",
          message:
            outcome === "already_requested"
              ? "Your claim request is already waiting for an App Center admin."
              : "Claim request sent. An App Center admin reviews collaborator requests; OAuth owners are verified automatically.",
        },
      },
      { status: outcome === "already_requested" ? 200 : 201 },
    );
  } catch (error) {
    return developerError(error);
  }
}
