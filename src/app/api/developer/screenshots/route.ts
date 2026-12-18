import { NextResponse } from "next/server";
import { fetchDeveloperApps } from "@/lib/onepass-server";
import { authorizeDeveloper, badRequest, developerError, forbidden, requestOrigin } from "@/lib/developer-api";
import { claimListing, readOwnership } from "@/lib/listings-server";
import { processListingImage, storeListingImage } from "@/lib/media-server";
import { isAppId, normalizeText } from "@/lib/listing";
import { slugify } from "@/lib/utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function asFile(value: FormDataEntryValue | null): File | null {
  if (value === null || typeof value === "string") return null;
  return typeof value.arrayBuffer === "function" ? value : null;
}

/**
 * POST /api/developer/screenshots — multipart { clientId, file, caption? }
 *
 * The image is decoded and re-encoded as WebP quality 83, capped at 1280px,
 * with EXIF/GPS/XMP dropped (sharp writes pixels, not metadata). Stored on the
 * App Center's own CDN; OnePass never receives third-party files.
 */
export async function POST(request: Request) {
  const auth = await authorizeDeveloper(request);
  if (!auth.ok) return auth.response;

  try {
    const form = await request.formData().catch(() => null);
    if (!form) return badRequest("Send the image as multipart/form-data.");
    const clientIdValue = form.get("clientId");
    const clientId = typeof clientIdValue === "string" ? clientIdValue.trim() : "";
    if (!isAppId(clientId)) return badRequest("clientId is missing or malformed.");

    const file = asFile(form.get("file"));
    if (!file) return badRequest("Attach the image in the `file` field.");

    const requestedName = normalizeText(form.get("appName"), 120);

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
            message: "OnePass did not confirm your apps, so uploads are paused.",
          },
          { status: 502 },
        );
      }
      if (!apps.some((app) => app.clientId === clientId)) {
        return forbidden("Only the app's OnePass owner can upload screenshots.");
      }
      const claimed = await claimListing(clientId, auth.user.userHash);
      if (!claimed.ok) return forbidden("This listing is already claimed by another developer.");
    }

    let appName = requestedName ?? "";
    if (appName === "") {
      const { ok, apps } = await fetchDeveloperApps(auth.token).catch(() => ({ ok: false, status: 0, apps: [] }));
      if (ok) appName = apps.find((app) => app.clientId === clientId)?.name ?? "";
    }
    if (slugify(appName) === "") appName = clientId;

    const processed = await processListingImage(file);
    const url = await storeListingImage(appName, clientId, processed, requestOrigin(request));

    return NextResponse.json(
      {
        success: true,
        data: {
          url,
          width: processed.width,
          height: processed.height,
          bytes: processed.buffer.byteLength,
          contentType: processed.contentType,
          caption: normalizeText(form.get("caption"), 120),
        },
      },
      { status: 201 },
    );
  } catch (error) {
    return developerError(error);
  }
}
