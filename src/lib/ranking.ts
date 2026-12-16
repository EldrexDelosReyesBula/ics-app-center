import type { EnrichedApp, ReviewStats } from "./types";

/**
 * Top Apps chart ranking — the single ordering shared by the home chart,
 * the Top-10 celebration, and the detail page's Listing details:
 * highest average rating, then most reviews, then most connections,
 * then name. Apps with no signal yet still rank (by the tiebreaks), so
 * every visible listing has a current rank.
 */
export function rankApps(
  apps: EnrichedApp[],
  reviewStats: Record<string, ReviewStats>,
  connectCounts: Record<string, number>,
): EnrichedApp[] {
  return [...apps].sort(
    (a, b) =>
      (reviewStats[b.id]?.average ?? 0) - (reviewStats[a.id]?.average ?? 0) ||
      (reviewStats[b.id]?.count ?? 0) - (reviewStats[a.id]?.count ?? 0) ||
      (connectCounts[b.id] ?? 0) - (connectCounts[a.id] ?? 0) ||
      a.name.localeCompare(b.name),
  );
}

/** 1-based chart position, or null when the app is not in the chart. */
export function rankOfApp(ranked: EnrichedApp[], appId: string): number | null {
  const index = ranked.findIndex((app) => app.id === appId);
  return index === -1 ? null : index + 1;
}

/* ------------------------------------------------------------------ */
/* Daily rank snapshots (localStorage, this browser only)              */
/*                                                                     */
/* "Previous rank" = the app's position in the most recent chart day   */
/* before today. Snapshots hold app IDs + rank numbers only — no      */
/* personal data — and are pruned after two weeks.                     */
/* ------------------------------------------------------------------ */

const SNAPSHOTS_KEY = "ac:rank-snapshots";
const SNAPSHOT_RETENTION_DAYS = 14;

type RankSnapshots = Record<string, Record<string, number>>;

function todayKey(date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function readSnapshots(): RankSnapshots {
  try {
    const raw = window.localStorage.getItem(SNAPSHOTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object" ? (parsed as RankSnapshots) : {};
  } catch {
    return {};
  }
}

/** Persist today's chart (overwrites as stats settle during the day). */
export function recordRankSnapshot(ranked: EnrichedApp[]): void {
  if (ranked.length === 0 || typeof window === "undefined") return;
  try {
    const snapshots = readSnapshots();
    const today = todayKey();
    snapshots[today] = Object.fromEntries(ranked.map((app, index) => [app.id, index + 1]));
    const cutoff = todayKey(new Date(Date.now() - SNAPSHOT_RETENTION_DAYS * 24 * 60 * 60 * 1000));
    for (const day of Object.keys(snapshots)) {
      if (day < cutoff) delete snapshots[day];
    }
    window.localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(snapshots));
  } catch {
    // Storage unavailable (private mode) — previous rank simply unavailable.
  }
}

export type PreviousRank =
  | { kind: "rank"; rank: number; date: string }
  | { kind: "new" }
  | { kind: "none" };

/** Latest pre-today chart position for an app, if any history exists. */
export function previousRankOf(appId: string): PreviousRank {
  if (typeof window === "undefined") return { kind: "none" };
  const snapshots = readSnapshots();
  const today = todayKey();
  const pastDays = Object.keys(snapshots)
    .filter((day) => day < today)
    .sort()
    .reverse();
  if (pastDays.length === 0) return { kind: "none" };
  for (const day of pastDays) {
    const rank = snapshots[day]?.[appId];
    if (typeof rank === "number") return { kind: "rank", rank, date: day };
  }
  return { kind: "new" };
}
