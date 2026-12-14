/**
 * Process the ICS App Center logo artwork into web assets.
 *
 * Two sources, two jobs:
 *   public/ics-app-center-logo.png (1254x1254, transparent)
 *     -> public/logo.png  transparent, trimmed, max 1024px (header/footer/OG;
 *        the transparent mark works on light and dark chrome)
 *   public/icon.svg (app-icon presentation of the same artwork: white
 *     rounded tile, squirrel centered)
 *     -> public/icon-512.png        512px (favicon fallback / PWA)
 *        public/icon-192.png        192px (PWA)
 *        public/apple-touch-icon.png 180px, flattened on white (iOS)
 *
 * The PNG source ships with a soft semi-transparent glow/shadow. Faint glow
 * pixels (alpha < 64) are cut, solid artwork alpha is normalized to fully
 * opaque, and the result is trimmed to the artwork bounds.
 *
 * Re-run after replacing artwork:  node scripts/process-logo.mjs
 */
import sharp from "sharp";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = path.join(root, "public", "ics-app-center-logo.png");
const ICON_SVG = path.join(root, "public", "icon.svg");
const GLOW_CUT = 64;

const { data, info } = await sharp(await readFile(SOURCE)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const px = new Uint8Array(data);
for (let i = 3; i < px.length; i += 4) {
  const a = px[i];
  if (a < GLOW_CUT) {
    px[i] = 0;
    px[i - 3] = 0;
    px[i - 2] = 0;
    px[i - 1] = 0;
  } else if (a >= 200) {
    px[i] = 255; // normalize solid artwork (source tops out around 253)
  }
  // Mid-alpha edge pixels (64–199) are kept for anti-aliased edges.
}

const cleaned = await sharp(Buffer.from(px), {
  raw: { width: info.width, height: info.height, channels: 4 },
})
  .png()
  .toBuffer();

async function writeSized(outName, size, maxOnly = false) {
  const pipeline = sharp(cleaned).trim({ threshold: 10 });
  if (maxOnly) pipeline.resize(size, size, { fit: "inside", withoutEnlargement: true });
  else pipeline.resize(size, size, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } });
  const out = path.join(root, "public", outName);
  const result = await pipeline.png({ palette: true, quality: 92, compressionLevel: 9 }).toFile(out);
  console.log(`${outName}: ${result.width}x${result.height}, ${(result.size / 1024).toFixed(0)} KB`);
}

await writeSized("logo.png", 1024, true);

if (existsSync(ICON_SVG)) {
  // Rasterize the app-icon SVG so favicon/PWA consumers get small PNGs
  // instead of downloading the full embedded-raster SVG every time.
  const svg = await readFile(ICON_SVG);
  async function writeIcon(outName, size, flattenWhite = false) {
    let pipeline = sharp(svg).resize(size, size);
    if (flattenWhite) pipeline = pipeline.flatten({ background: "#ffffff" });
    const out = path.join(root, "public", outName);
    const result = await pipeline.png({ palette: true, quality: 92, compressionLevel: 9 }).toFile(out);
    console.log(`${outName}: ${result.width}x${result.height}, ${(result.size / 1024).toFixed(0)} KB`);
  }
  await writeIcon("icon-512.png", 512);
  await writeIcon("icon-192.png", 192);
  await writeIcon("apple-touch-icon.png", 180, true);
} else {
  await writeSized("icon-512.png", 512, false);
  console.log("No public/icon.svg found — icon-512.png fell back to the PNG source.");
}
console.log("Logo processing complete (transparent logo.png + app-icon PNG set).");
