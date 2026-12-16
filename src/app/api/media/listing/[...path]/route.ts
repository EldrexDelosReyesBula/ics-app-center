import { NextResponse } from "next/server";
import { readListingImage } from "@/lib/media-server";
import { developerError } from "@/lib/developer-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/media/listing/<appId>/<hash>.webp
 *
 * Streams App Center-hosted listing screenshots when Firebase Storage is the
 * media target (Neocities URLs bypass this route). Responses are immutable and
 * content-addressed, and carry X-Robots-Tag so screenshots never surface in
 * search results on their own.
 */
export async function GET(request: Request, { params }: { params: { path: string[] } }) {
  const relative = (params.path ?? []).join("/");
  if (!relative.endsWith(".webp")) {
    return NextResponse.json({ success: false, error: "not_found" }, { status: 404 });
  }

  try {
    const image = await readListingImage(relative);
    if (!image) return NextResponse.json({ success: false, error: "not_found" }, { status: 404 });

    const ifNoneMatch = request.headers.get("if-none-match");
    if (ifNoneMatch && ifNoneMatch === image.etag) {
      return new NextResponse(null, { status: 304, headers: { ETag: image.etag } });
    }

    return new NextResponse(new Uint8Array(image.body), {
      status: 200,
      headers: {
        "Content-Type": "image/webp",
        "Content-Length": String(image.body.byteLength),
        "Cache-Control": "public, max-age=31536000, immutable",
        ETag: image.etag,
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  } catch (error) {
    return developerError(error);
  }
}
