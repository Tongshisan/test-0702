/**
 * Feature Flags — runtime toggle system for A/B rollout, kill-switches and gradual releases
 *
 * This is SEPARATE from tier-based FeatureGate. Use this for:
 *   - Gradual feature rollouts (e.g., 10% of users)
 *   - Kill-switches to disable a feature without deploying
 *   - A/B test buckets
 *   - Environment-based gating (staging vs prod)
 *
 * Priority (highest wins):
 *   1. localStorage override (for dev/testing)
 *   2. URL param (?ff_new_ui=true)
 *   3. Remote config (from Supabase feature_status table)
 *   4. Default value
 */

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
export interface FeatureFlagDef {
  key: string;
  defaultValue: boolean;
  /** Percentage of users (0-100) for gradual rollout. null = all or none */
  rolloutPercent?: number | null;
  /** A/B test bucket name. Users are deterministically assigned based on userId hash */
  abBucket?: string | null;
  /** Only enable in non-production environments */
  devOnly?: boolean;
  /** Description for admin dashboard */
  description: string;
}

// ── Flag registry — add new flags here ───────────────────────────────────────
export const FEATURE_FLAGS: Record<string, FeatureFlagDef> = {
  new_rig_wizard_v3: {
    key: "new_rig_wizard_v3",
    defaultValue: false,
    rolloutPercent: null,
    description: "New rig wizard with merged season/lifestyle step",
  },
  ai_trip_builder_v2: {
    key: "ai_trip_builder_v2",
    defaultValue: true,
    rolloutPercent: 100,
    description: "Enhanced AI trip builder with campsite auto-suggest",
  },
  watt_memory_v2: {
    key: "watt_memory_v2",
    defaultValue: false,
    rolloutPercent: 25,
    description: "Watt long-term memory with thread summarisation",
  },
  community_feed_algo_v2: {
    key: "community_feed_algo_v2",
    defaultValue: false,
    rolloutPercent: 10,
    abBucket: "feed_algo_2026_05",
    description: "New community feed ranking algorithm",
  },
  monitoring_victron_real: {
    key: "monitoring_victron_real",
    defaultValue: false,
    devOnly: true,
    description: "Real Victron VRM integration (currently mock data)",
  },
  dark_mode_beta: {
    key: "dark_mode_beta",
    defaultValue: false,
    rolloutPercent: 5,
    description: "Full dark mode across all pages",
  },
  pricing_australian: {
    key: "pricing_australian",
    defaultValue: true,
    rolloutPercent: 100,
    description: "Australian dollar pricing display",
  },
};

// ── Hash a string to a 0-99 integer (deterministic) ─────────────────────────
function hashToPercent(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash << 5) - hash + input.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash) % 100;
}

// ── Check if environment is production ───────────────────────────────────────
function isProduction(): boolean {
  return window.location.hostname !== "localhost" &&
    !window.location.hostname.includes("staging") &&
    !window.location.hostname.includes("preview") &&
    !window.location.hostname.includes("readdy");
}

// ── Core flag check (synchronous) ───────────────────────────────────────────
export function isFlagEnabled(flagKey: string, userId?: string): boolean {
  const flag = FEATURE_FLAGS[flagKey];
  if (!flag) {
    console.warn(`[FeatureFlag] Unknown flag: ${flagKey}`);
    return false;
  }

  // 1. localStorage override
  try {
    const override = localStorage.getItem(`ff_override_${flagKey}`);
    if (override !== null) return override === "true";
  } catch { /* ignore */ }

  // 2. URL param
  try {
    const params = new URLSearchParams(window.location.search);
    const paramVal = params.get(`ff_${flagKey}`);
    if (paramVal !== null) return paramVal === "true" || paramVal === "1";
  } catch { /* ignore */ }

  // 3. Dev-only gate
  if (flag.devOnly && isProduction()) return false;

  // 4. A/B bucket assignment
  if (flag.abBucket && userId) {
    const bucket = hashToPercent(`${flag.abBucket}:${userId}`);
    const half = bucket < 50;
    return half;
  }

  // 5. Rollout percentage
  if (flag.rolloutPercent !== null && flag.rolloutPercent !== undefined) {
    if (!userId) return flag.rolloutPercent >= 100 ? flag.defaultValue : false;
    const userBucket = hashToPercent(`${flagKey}:${userId}`);
    return userBucket < flag.rolloutPercent;
  }

  // 6. Default
  return flag.defaultValue;
}

// ── Batch check multiple flags ────────────────────────────────────────────────
export function getFlagsState(flagKeys: string[], userId?: string): Record<string, boolean> {
  const result: Record<string, boolean> = {};
  for (const key of flagKeys) {
    result[key] = isFlagEnabled(key, userId);
  }
  return result;
}

// ── React hook ───────────────────────────────────────────────────────────────
export function useFeatureFlag(flagKey: string): boolean {
  const { user } = useAuth();
  const userId = user?.id;
  const [enabled, setEnabled] = useState(() => isFlagEnabled(flagKey, userId));

  useEffect(() => {
    setEnabled(isFlagEnabled(flagKey, userId));

    const handler = (e: StorageEvent) => {
      if (e.key === `ff_override_${flagKey}`) {
        setEnabled(isFlagEnabled(flagKey, userId));
      }
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, [flagKey, userId]);

  return enabled;
}

// ── Dev override utilities ───────────────────────────────────────────────────
export function setFlagOverride(flagKey: string, value: boolean): void {
  try {
    localStorage.setItem(`ff_override_${flagKey}`, String(value));
    window.dispatchEvent(new StorageEvent("storage", { key: `ff_override_${flagKey}`, newValue: String(value) }));
  } catch { /* ignore */ }
}

export function clearFlagOverride(flagKey: string): void {
  try {
    localStorage.removeItem(`ff_override_${flagKey}`);
    window.dispatchEvent(new StorageEvent("storage", { key: `ff_override_${flagKey}`, newValue: null }));
  } catch { /* ignore */ }
}

export function getAllOverrides(): Record<string, boolean | null> {
  const overrides: Record<string, boolean | null> = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith("ff_override_")) {
        const flagKey = key.replace("ff_override_", "");
        const val = localStorage.getItem(key);
        overrides[flagKey] = val === "true" ? true : val === "false" ? false : null;
      }
    }
  } catch { /* ignore */ }
  return overrides;
}

export function clearAllOverrides(): void {
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith("ff_override_")) keys.push(key);
    }
    keys.forEach((k) => localStorage.removeItem(k));
    window.dispatchEvent(new StorageEvent("storage", { key: null, newValue: null }));
  } catch { /* ignore */ }
}