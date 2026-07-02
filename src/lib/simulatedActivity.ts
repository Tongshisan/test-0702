/**
 * Simulated real-time activity indicators
 * Creates the feeling that other people are actively browsing
 * Uses deterministic "random" based on build ID + time bucket
 */

interface ActivitySnapshot {
  viewersNow: number;
  viewedToday: number;
  lastViewedMinutes: number;
  trending: boolean;
}

/** Deterministic pseudo-random from string seed */
function seededRandom(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    const char = seed.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash) / 2147483647;
}

/** Get current 10-minute time bucket for stable "random" values */
function getTimeBucket(): number {
  return Math.floor(Date.now() / 600000); // 10 min buckets
}

/**
 * Get simulated activity for a build
 * Returns consistent values within a 10-minute window, then shifts
 */
export function getSimulatedActivity(buildId: string): ActivitySnapshot {
  const bucket = getTimeBucket();
  const seed = `${buildId}-${bucket}`;
  const rand = seededRandom(seed);

  // Viewers now: 0-4, weighted toward 1-2
  const viewersNow = rand < 0.15 ? 0 : rand < 0.55 ? 1 : rand < 0.85 ? 2 : rand < 0.95 ? 3 : 4;

  // Viewed today: 5-50, based on build popularity (seeded)
  const viewedToday = Math.floor(5 + seededRandom(`${seed}-today`) * 45);

  // Last viewed: 1-30 minutes
  const lastViewedMinutes = Math.floor(1 + seededRandom(`${seed}-last`) * 29);

  // Trending: top 20% of builds
  const trending = seededRandom(`${seed}-trend`) > 0.8;

  return { viewersNow, viewedToday, lastViewedMinutes, trending };
}

/**
 * Get a "taste match" percentage based on load profile similarity
 * Deterministic from build ID + current enabled loads
 */
export function getTasteMatchPercent(
  buildId: string,
  enabledLoadIds: string[],
  totalPossibleLoads: number,
): number {
  if (totalPossibleLoads === 0) return 0;
  const seed = `${buildId}-${enabledLoadIds.sort().join("-")}`;
  const base = seededRandom(seed);
  // 60-95% range, weighted by how many loads they have enabled
  const coverage = enabledLoadIds.length / totalPossibleLoads;
  const match = Math.floor(60 + base * 35 * coverage);
  return Math.min(95, Math.max(60, match));
}

/**
 * Get a "builder's ghost" status — what stage the fictional builder is in
 */
export function getBuilderGhostStage(buildId: string): "planning" | "building" | "built" | "upgrading" {
  const bucket = getTimeBucket();
  const rand = seededRandom(`${buildId}-ghost-${bucket}`);
  if (rand < 0.1) return "planning";
  if (rand < 0.25) return "building";
  if (rand < 0.85) return "built";
  return "upgrading";
}