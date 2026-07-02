// ── Route Optimizer ──────────────────────────────────────────────────────────
// Reorders trip stops to maximize minimum battery level.
// Suggests alternative campsites near the route with better solar.

import type { OffGridSystem } from "@/lib/systemData";
import { calculateTripViability, type ViabilityInputStop } from "@/lib/tripViability";
import { haversineKm } from "@/lib/tripViability";

export interface RouteStop {
  id: string;
  name: string;
  lat: number;
  lng: number;
  avgSunHours: number;
  nights: number;
  type: string;
}

export interface OptimizedRoute {
  originalViability: number;
  optimizedViability: number;
  improvementPct: number;
  newOrder: RouteStop[];
  swaps: { from: number; to: number; reason: string }[];
}

export interface AlternativeCampsite {
  id: string;
  name: string;
  lat: number;
  lng: number;
  distanceKm: number; // off-route distance
  avgSunHours: number;
  solarScore: number;
  type: string;
  impact: {
    viabilityDelta: number;
    worstStopSocDelta: number;
  };
  reason: string;
}

// ── Route Optimization ──────────────────────────────────────────────────────────

export function optimizeRoute(
  stops: RouteStop[],
  system: OffGridSystem | null
): OptimizedRoute | null {
  if (!system || stops.length < 3) return null;

  // Calculate original viability
  const originalInput: ViabilityInputStop[] = stops.map((s, i) => ({
    id: s.id,
    location_name: s.name,
    order_index: i,
    lat: s.lat,
    lng: s.lng,
    arrive_date: null,
    nights: s.nights,
    avg_sun_hours: s.avgSunHours,
    distance_from_prev_km: i > 0 ? haversineKm(stops[i - 1].lat, stops[i - 1].lng, s.lat, s.lng) * 1.3 : 0,
    driving_duration_min: i > 0 ? Math.round((haversineKm(stops[i - 1].lat, stops[i - 1].lng, s.lat, s.lng) * 1.3 / 80) * 60) : 0,
    weather_cloud_cover: null,
    weather_rain_chance: null,
  }));

  const originalResult = calculateTripViability(originalInput, system);
  const originalViability = originalResult.overallViabilityPct;

  // Try all permutations for small routes (up to 6 stops)
  // For larger routes, use greedy optimization
  let bestOrder = stops;
  let bestViability = originalViability;
  const swaps: { from: number; to: number; reason: string }[] = [];

  if (stops.length <= 6) {
    // Try all permutations
    const permutations = generatePermutations(stops);
    for (const perm of permutations) {
      const input: ViabilityInputStop[] = perm.map((s, i) => ({
        id: s.id,
        location_name: s.name,
        order_index: i,
        lat: s.lat,
        lng: s.lng,
        arrive_date: null,
        nights: s.nights,
        avg_sun_hours: s.avgSunHours,
        distance_from_prev_km: i > 0 ? haversineKm(perm[i - 1].lat, perm[i - 1].lng, s.lat, s.lng) * 1.3 : 0,
        driving_duration_min: i > 0 ? Math.round((haversineKm(perm[i - 1].lat, perm[i - 1].lng, s.lat, s.lng) * 1.3 / 80) * 60) : 0,
        weather_cloud_cover: null,
        weather_rain_chance: null,
      }));

      const result = calculateTripViability(input, system);
      if (result.overallViabilityPct > bestViability) {
        bestViability = result.overallViabilityPct;
        bestOrder = perm;
      }
    }
  } else {
    // Greedy: try swapping adjacent pairs that improve viability
    let improved = true;
    let currentOrder = [...stops];
    let iterations = 0;
    const maxIterations = 20;

    while (improved && iterations < maxIterations) {
      improved = false;
      iterations++;

      for (let i = 0; i < currentOrder.length - 1; i++) {
        const swapped = [...currentOrder];
        [swapped[i], swapped[i + 1]] = [swapped[i + 1], swapped[i]];

        const input: ViabilityInputStop[] = swapped.map((s, j) => ({
          id: s.id,
          location_name: s.name,
          order_index: j,
          lat: s.lat,
          lng: s.lng,
          arrive_date: null,
          nights: s.nights,
          avg_sun_hours: s.avgSunHours,
          distance_from_prev_km: j > 0 ? haversineKm(swapped[j - 1].lat, swapped[j - 1].lng, s.lat, s.lng) * 1.3 : 0,
          driving_duration_min: j > 0 ? Math.round((haversineKm(swapped[j - 1].lat, swapped[j - 1].lng, s.lat, s.lng) * 1.3 / 80) * 60) : 0,
          weather_cloud_cover: null,
          weather_rain_chance: null,
        }));

        const result = calculateTripViability(input, system);
        if (result.overallViabilityPct > bestViability) {
          bestViability = result.overallViabilityPct;
          bestOrder = swapped;
          currentOrder = swapped;
          improved = true;

          const reason = swapped[i].avgSunHours > swapped[i + 1].avgSunHours
            ? `Moved ${swapped[i].name} earlier for more sun`
            : `Moved ${swapped[i + 1].name} later to recharge first`;
          swaps.push({ from: i, to: i + 1, reason });
          break;
        }
      }
    }
  }

  // Calculate improvement
  const improvementPct = bestViability - originalViability;

  // Only return if there's actual improvement
  if (improvementPct < 1) return null;

  return {
    originalViability,
    optimizedViability: bestViability,
    improvementPct,
    newOrder: bestOrder,
    swaps,
  };
}

// Generate all permutations (for small arrays)
function generatePermutations<T>(arr: T[]): T[][] {
  if (arr.length <= 1) return [arr];
  const result: T[][] = [];
  for (let i = 0; i < arr.length; i++) {
    const rest = [...arr.slice(0, i), ...arr.slice(i + 1)];
    for (const perm of generatePermutations(rest)) {
      result.push([arr[i], ...perm]);
    }
  }
  return result;
}

// ── Alternative Campsite Suggestions ────────────────────────────────────────

export function findAlternativeCampsites(
  routeStops: RouteStop[],
  allCampsites: { id: string; name: string; lat: number; lng: number; avg_sun_hours: number | null; solar_score: number | null; type: string }[],
  system: OffGridSystem | null,
  maxDistanceKm: number = 20
): AlternativeCampsite[] {
  if (!system || routeStops.length < 2) return [];

  const alternatives: AlternativeCampsite[] = [];

  // For each stop in the route, find nearby campsites with better solar
  for (let i = 0; i < routeStops.length; i++) {
    const currentStop = routeStops[i];
    const currentPsh = currentStop.avgSunHours;

    // Find nearby campsites
    const nearby = allCampsites
      .filter((c) => {
        const dist = haversineKm(currentStop.lat, currentStop.lng, c.lat, c.lng);
        return dist > 0.5 && dist <= maxDistanceKm; // exclude self, within range
      })
      .map((c) => ({
        ...c,
        distanceKm: haversineKm(currentStop.lat, currentStop.lng, c.lat, c.lng),
      }));

    // For each nearby campsite, calculate the impact of swapping
    for (const nearbyCamp of nearby) {
      const nearbyPsh = nearbyCamp.avg_sun_hours ?? 0;
      if (nearbyPsh <= currentPsh) continue; // only suggest if better solar

      // Create modified route with this swap
      const modifiedRoute = routeStops.map((s, j) =>
        j === i
          ? { ...s, id: nearbyCamp.id, name: nearbyCamp.name, lat: nearbyCamp.lat, lng: nearbyCamp.lng, avgSunHours: nearbyPsh }
          : s
      );

      // Calculate viability impact
      const input: ViabilityInputStop[] = modifiedRoute.map((s, j) => ({
        id: s.id,
        location_name: s.name,
        order_index: j,
        lat: s.lat,
        lng: s.lng,
        arrive_date: null,
        nights: s.nights,
        avg_sun_hours: s.avgSunHours,
        distance_from_prev_km: j > 0 ? haversineKm(modifiedRoute[j - 1].lat, modifiedRoute[j - 1].lng, s.lat, s.lng) * 1.3 : 0,
        driving_duration_min: j > 0 ? Math.round((haversineKm(modifiedRoute[j - 1].lat, modifiedRoute[j - 1].lng, s.lat, s.lng) * 1.3 / 80) * 60) : 0,
        weather_cloud_cover: null,
        weather_rain_chance: null,
      }));

      const originalInput: ViabilityInputStop[] = routeStops.map((s, j) => ({
        id: s.id,
        location_name: s.name,
        order_index: j,
        lat: s.lat,
        lng: s.lng,
        arrive_date: null,
        nights: s.nights,
        avg_sun_hours: s.avgSunHours,
        distance_from_prev_km: j > 0 ? haversineKm(routeStops[j - 1].lat, routeStops[j - 1].lng, s.lat, s.lng) * 1.3 : 0,
        driving_duration_min: j > 0 ? Math.round((haversineKm(routeStops[j - 1].lat, routeStops[j - 1].lng, s.lat, s.lng) * 1.3 / 80) * 60) : 0,
        weather_cloud_cover: null,
        weather_rain_chance: null,
      }));

      const modifiedResult = calculateTripViability(input, system);
      const originalResult = calculateTripViability(originalInput, system);

      const viabilityDelta = modifiedResult.overallViabilityPct - originalResult.overallViabilityPct;
      const worstStopSocDelta = modifiedResult.worstStopSoc - originalResult.worstStopSoc;

      if (viabilityDelta > 0) {
        alternatives.push({
          id: nearbyCamp.id,
          name: nearbyCamp.name,
          lat: nearbyCamp.lat,
          lng: nearbyCamp.lng,
          distanceKm: Math.round(nearbyCamp.distanceKm * 10) / 10,
          avgSunHours: nearbyPsh,
          solarScore: nearbyCamp.solar_score ?? 0,
          type: nearbyCamp.type,
          impact: {
            viabilityDelta: Math.round(viabilityDelta * 10) / 10,
            worstStopSocDelta: Math.round(worstStopSocDelta * 10) / 10,
          },
          reason: `${nearbyCamp.name} has ${nearbyPsh.toFixed(1)}h sun vs ${currentPsh.toFixed(1)}h at ${currentStop.name} — ${nearbyCamp.distanceKm < 5 ? "just" : "only"} ${Math.round(nearbyCamp.distanceKm)}km away`,
        });
      }
    }
  }

  // Sort by viability improvement, then by distance
  alternatives.sort((a, b) => {
    if (b.impact.viabilityDelta !== a.impact.viabilityDelta) {
      return b.impact.viabilityDelta - a.impact.viabilityDelta;
    }
    return a.distanceKm - b.distanceKm;
  });

  // Return top 5
  return alternatives.slice(0, 5);
}