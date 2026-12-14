/**
 * Download the official OnePass trust-badge artwork and render optimized
 * PNG seals for the App Center.
 *
 * Source artwork (same files OnePass core references in
 * OAuthClient::getTrustBadgeInfo()):
 *   https://ebula.neocities.org/onepass/assets/badges/official_tool_badge.svg
 *   https://ebula.neocities.org/onepass/assets/badges/verified_app_by_ics_badge.svg
 *   https://ebula.neocities.org/onepass/assets/badges/pending_review_badge.svg
 *   https://ebula.neocities.org/onepass/assets/badges/suspended_badge.svg
 *   https://ebula.neocities.org/onepass/assets/badges/unverified_revoked_badge.svg
 *
 * The source SVGs embed full-resolution rasters (~2 MB each). Seals render
 * at ≤48px in the UI, so each is rasterized to a 256px palette PNG
 * (transparent corners preserved) — visually identical, ~100x smaller.
 *
 * Re-run after artwork changes:  node scripts/process-badges.mjs
 */
import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "public", "badges");

const BADGES = [
  ["official", "official_tool_badge.svg"],
  ["verified", "verified_app_by_ics_badge.svg"],
  ["pending", "pending_review_badge.svg"],
  ["suspended", "suspended_badge.svg"],
  ["revoked", "unverified_revoked_badge.svg"],
];

await mkdir(outDir, { recursive: true });

for (const [type, file] of BADGES) {
  const url = `https://ebula.neocities.org/onepass/assets/badges/${file}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch ${url}: HTTP ${res.status}`);
  const svg = Buffer.from(await res.arrayBuffer());
  const out = path.join(outDir, `${type}.png`);
  const result = await sharp(svg)
    .resize(256, 256)
    .png({ palette: true, quality: 92, compressionLevel: 9 })
    .toFile(out);
  console.log(`${type}.png: ${result.width}x${result.height}, ${(result.size / 1024).toFixed(0)} KB (source ${(svg.length / 1024).toFixed(0)} KB)`);
}
