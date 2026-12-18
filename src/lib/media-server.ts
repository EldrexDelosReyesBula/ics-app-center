import "server-only";
import { createHash } from "node:crypto";
import sharp from "sharp";
import {
  neocitiesApiKey,
  neocitiesEnabled,
  neocitiesPathPrefix,
  neocitiesSite,
} from "./env-server";
import { getAdminBucket } from "./firebase-admin";
import { MAX_SCREENSHOT_BYTES, SCREENSHOT_MIME_TYPES } from "./listing";
import { slugify } from "./utils";

/**
 * Listing screenshot pipeline (server-only).
 *
 * Every uploaded image is re-encoded as WebP at quality 83, capped at 1280px
 * wide, and written from decoded pixels only — EXIF, GPS, XMP, and any other
 * embedded metadata are dropped by construction. SVG input is rasterized
 * first, so no script or external reference survives the conversion.
 *
 * Storage target: the App Center's own Neocities site when
 * APP_CENTER_NEOCITIES_API_KEY + APP_CENTER_NEOCITIES_SITE are set, under
 * `<prefix>/<app-name>/images/<hash>.webp`; otherwise Firebase Storage,
 * streamed back through /api/media/listing/*.
 */

const MAX_DIMENSION = 1280;
const WEBP_QUALITY = 83;
export const MEDIA_PATH_PREFIX = "appcenter";

export class MediaValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MediaValidationError";
  }
}

export interface ProcessedImage {
  buffer: Buffer;
  width: number;
  height: number;
  contentType: "image/webp";
}

/** Re-encode an upload to metadata-free WebP. */
export async function processListingImage(file: File): Promise<ProcessedImage> {
  if (!SCREENSHOT_MIME_TYPES.includes(file.type as (typeof SCREENSHOT_MIME_TYPES)[number])) {
    throw new MediaValidationError("Screenshots must be PNG, JPG, WebP, or SVG.");
  }
  if (file.size <= 0) throw new MediaValidationError("The uploaded file is empty.");
  if (file.size > MAX_SCREENSHOT_BYTES) {
    throw new MediaValidationError("Screenshots must be 8 MB or smaller.");
  }

  const input = Buffer.from(await file.arrayBuffer());
  const pipeline = sharp(input, { failOn: "error", limitInputPixels: 40_000_000 })
    // rotate() applies EXIF orientation, then the re-encode discards the tag.
    .rotate()
    .resize({ width: MAX_DIMENSION, height: MAX_DIMENSION, fit: "inside", withoutEnlargement: true })
    .webp({ quality: WEBP_QUALITY, effort: 4 });

  const { data, info } = await pipeline.toBuffer({ resolveWithObject: true });
  return { buffer: data, width: info.width, height: info.height, contentType: "image/webp" };
}

function safeFolderName(appName: string, appId: string): string {
  return slugify(appName) || slugify(appId) || "app";
}

/** Content-addressed object path: identical uploads collapse to one file. */
export function objectPathFor(appName: string, appId: string, image: Buffer): string {
  const digest = createHash("sha256").update(image).digest("hex").slice(0, 24);
  return `${MEDIA_PATH_PREFIX}/${safeFolderName(appName, appId)}/images/${digest}.webp`;
}

function neocitiesPrefix(): string {
  return neocitiesPathPrefix.replace(/^\/+|\/+$/g, "") || MEDIA_PATH_PREFIX;
}

function neocitiesRelative(path: string): string {
  const prefix = neocitiesPrefix();
  const stripped = path.replace(new RegExp(`^${MEDIA_PATH_PREFIX}/`), "");
  return `${prefix}/${stripped}`;
}

function neocitiesHost(): string {
  return neocitiesSite.replace(/^https?:\/\//, "").replace(/\/$/, "");
}

async function uploadToNeocities(path: string, image: Buffer): Promise<string | null> {
  if (!neocitiesEnabled) return null;
  const relative = neocitiesRelative(path);
  const form = new FormData();
  form.append(relative, new Blob([new Uint8Array(image)], { type: "image/webp" }), relative.split("/").pop() ?? "screenshot.webp");
  try {
    const response = await fetch("https://neocities.org/api/upload", {
      method: "POST",
      headers: { Authorization: `Bearer ${neocitiesApiKey}` },
      body: form,
    });
    if (!response.ok) return null;
    const body = (await response.json().catch(() => null)) as { result?: string } | null;
    if (body && body.result && body.result !== "success") return null;
    return `https://${neocitiesHost()}/${relative}`;
  } catch {
    return null;
  }
}

async function uploadToStorage(path: string, image: Buffer): Promise<void> {
  await getAdminBucket().file(path).save(image, {
    resumable: false,
    contentType: "image/webp",
    metadata: { cacheControl: "public, max-age=31536000, immutable", contentType: "image/webp" },
  });
}

/**
 * Store a processed screenshot and return its public HTTPS URL.
 * `origin` is used to build the App Center media URL when Firebase Storage is
 * the target, so the stored listing always carries absolute URLs.
 */
export async function storeListingImage(
  appName: string,
  appId: string,
  image: ProcessedImage,
  origin: string,
): Promise<string> {
  const path = objectPathFor(appName, appId, image.buffer);
  const neocitiesUrl = await uploadToNeocities(path, image.buffer);
  if (neocitiesUrl) return neocitiesUrl;
  await uploadToStorage(path, image.buffer);
  const relative = path.replace(`${MEDIA_PATH_PREFIX}/`, "");
  return new URL(`/api/media/listing/${relative}`, origin).toString();
}

async function deleteFromNeocities(relativePath: string): Promise<boolean> {
  if (!neocitiesEnabled) return false;
  const body = new URLSearchParams();
  body.append("filenames[]", relativePath);
  try {
    const response = await fetch("https://neocities.org/api/delete", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${neocitiesApiKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: body.toString(),
    });
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * Delete one listing image owned by the App Center (Neocities or Firebase
 * Storage). Only URLs on our configured Neocities site or our own
 * /api/media/listing/* route are touched — developer-provided external URLs
 * are never deleted. Best-effort: returns false instead of throwing.
 */
export async function deleteListingImage(url: string): Promise<boolean> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }

  const site = neocitiesHost();
  if (site && parsed.hostname.toLowerCase() === site.toLowerCase()) {
    const relative = decodeURIComponent(parsed.pathname.replace(/^\/+/, ""));
    if (!relative || relative.includes("..")) return false;
    return deleteFromNeocities(relative);
  }

  if (parsed.pathname.startsWith("/api/media/listing/")) {
    const relative = decodeURIComponent(parsed.pathname.slice("/api/media/listing/".length));
    if (!relative || relative.includes("..") || relative.startsWith("/")) return false;
    try {
      await getAdminBucket().file(`${MEDIA_PATH_PREFIX}/${relative}`).delete({ ignoreNotFound: true });
      return true;
    } catch {
      return false;
    }
  }

  return false;
}

/** Delete a set of removed screenshots (deduplicated, best-effort). */
export async function deleteListingImages(urls: string[]): Promise<void> {
  const unique = Array.from(new Set(urls.filter((url) => typeof url === "string" && url !== "")));
  await Promise.all(unique.map((url) => deleteListingImage(url).catch(() => false)));
}

export interface StoredImage {
  body: Buffer;
  etag: string;
}

/** Read a stored screenshot back for /api/media/listing/* (Firebase Storage). */
export async function readListingImage(relativePath: string): Promise<StoredImage | null> {
  if (relativePath.includes("..") || relativePath.startsWith("/")) return null;
  const path = `${MEDIA_PATH_PREFIX}/${relativePath}`;
  try {
    const [buffer] = await getAdminBucket().file(path).download();
    if (buffer.length === 0) return null;
    return { body: buffer, etag: `"${createHash("sha256").update(buffer).digest("hex").slice(0, 32)}"` };
  } catch {
    return null;
  }
}
