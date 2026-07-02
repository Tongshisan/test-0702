/**
 * WattPanel — Redesigned AI assistant panel
 *
 * Architecture:
 * - WattShell (modal container)
 *   - WattHeader (status bar)
 *   - Body row:
 *     - WattThreadList (sidebar, collapsible)
 *     - Chat area (messages + composer)
 *     - WattArtifacts (optional right panel)
 */

import { useState, useRef, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useWatt } from "@/contexts/WattContext";
import { useAuth } from "@/contexts/AuthContext";
import { usePageContext } from "@/hooks/usePageContext";
import { useWattMemory, detectTopicFromText } from "@/hooks/useWattMemory";
import { useSkillProfile } from "@/hooks/useSkillProfile";
import { useBrandPreferences } from "@/hooks/useBrandPreferences";
import { supabase } from "@/lib/supabase";
import { loadAllSystemsAsync, getActiveSystem, getLocationProfilesForSystem, type LocationProfile, type OffGridSystem } from "@/lib/systemData";
import { useActiveRig } from "@/hooks/useActiveRig";
import { calculateRigHubReadiness } from "@/hooks/useRigReadiness";
import { getModelById } from "@/lib/manufacturerModels";
import { executeAction } from "@/lib/wattActions";
import { loadInbox } from "@/components/feature/GTDCaptureInbox";
import { isOnline, queueOfflineQuestion, addOnlineListener, getPendingQuestions } from "@/lib/wattOfflineQueue";
import { useWattQuota } from "@/hooks/useWattQuota";
import { soundManager } from "@/lib/soundManager";
import { hapticManager } from "@/lib/hapticManager";
import { getSavedRegion } from "@/lib/regionData";
import { safeParseJson } from "@/lib/safeStorage";
import {
  loadAllLoadProfiles,
  getActiveLoadProfileId,
} from "@/pages/rig-hub/loads/data";
import type { LoadItem } from "@/pages/rig-hub/loads/data";
import type { AtomicInventory } from "@/lib/atomicComponents";
import { formatSnapshotForContext } from "@/lib/wattSolarSnapshot";
import type { WattSolarForecastSnapshot } from "@/lib/wattSolarSnapshot";
import { buildWattRigContext } from "@/lib/wattContextBuilder";
import type { WattContextLoadSnapshot } from "@/lib/wattContextBuilder";
import { generateStandbyDefaults } from "@/lib/standbyDefaults";
import { computeParasiticDraw } from "@/lib/parasiticDraw";
import { useRigSnapshot } from "@/hooks/useRigSnapshot";
import { refreshSnapshotAndNotify } from "@/lib/wattSnapshot";
import { computeSeasonalDailyWh } from "@/components/feature/wizard/loads/calcEngine";
import { filterLinkedSolarArrays } from "@/lib/componentsBridge";

import WattShell from "./WattShell";
import WattHeader from "./WattHeader";
import WattMessage from "./WattMessage";
import WattInput from "./WattInput";
import WattThreadList from "./WattThreadList";
import WattEmpty from "./WattEmpty";
import WattArtifacts from "./WattArtifacts";
import WattMemoryManager from "./WattMemoryManager";
import WattDataUsage from "./WattDataUsage";
import WattOnboardingFlow from "./WattOnboardingFlow";
import WattManualFallback from "@/components/feature/WattManualFallback";
import { useSmartSuggestions } from "./useSmartSuggestions";
import { getExcludeUnverified } from "@/components/feature/SpecCompletenessGate";
import { canAnswerLocally, findLocalAnswer, formatLocalAnswer } from "@/lib/wattLocalAnswers";

import {
  type Thread, type ThreadMessage, type WattArtifact, type WattActionIntent,
  THREADS_KEY, MAX_THREADS,
} from "./types";
import { resolveLoadHoursForSeason, type SeasonalOverridesMap } from "@/lib/loadEngine";
import { computeArrayDerating, type PanelTechnology } from "@/lib/solarEngine";
import type { Season } from "@/hooks/useSeasonalProfile";

interface Props {
  onClose: () => void;
}

function getGuestSessionId(): string {
  try {
    const existing = sessionStorage.getItem("watt_guest_session_id");
    if (existing) return existing;
    const newId = `guest_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    sessionStorage.setItem("watt_guest_session_id", newId);
    return newId;
  } catch {
    return `guest_${Date.now()}`;
  }
}

/* ── Load snapshot helper: fetches the active load profile (localStorage first, Supabase fallback) ── */
async function getLoadSnapshotAsync(rigId: string | null): Promise<ReturnType<typeof buildLoadSnapshotFromProfile> | null> {
  if (!rigId) return null;
  // Try localStorage first (fast)
  const localProfiles = loadAllLoadProfiles();
  const activeProfileId = getActiveLoadProfileId(rigId);
  let profile = activeProfileId
    ? localProfiles.find((p) => p.id === activeProfileId)
    : localProfiles.find((p) => p.setupId === rigId);
  
  // If not in localStorage, try Supabase (logged-in users)
  if (!profile) {
    try {
      const { loadAllLoadProfilesAsync } = await import("@/pages/rig-hub/loads/data");
      const profiles = await loadAllLoadProfilesAsync(rigId);
      profile = profiles[0] ?? null;
    } catch {
      // ignore — non-critical
    }
  }
  
  if (!profile) return null;
  return buildLoadSnapshotFromProfile(profile);
}

function buildLoadSnapshotFromProfile(profile: import("@/pages/rig-hub/loads/data").SavedLoadProfile) {
  const { dcLoads, acLoads } = profile;
  return getLoadSnapshotFromProfile(dcLoads, acLoads, profile);
}

// Sync version kept for backwards compat
function getLoadSnapshot(rigId: string | null) {
  if (!rigId) return null;
  const allProfiles = loadAllLoadProfiles();
  const activeProfileId = getActiveLoadProfileId(rigId);
  const profile = activeProfileId
    ? allProfiles.find((p) => p.id === activeProfileId)
    : allProfiles.find((p) => p.setupId === rigId);
  if (!profile) return null;
  return getLoadSnapshotFromProfile(profile.dcLoads, profile.acLoads, profile);
}

function getLoadSnapshotFromProfile(
  dcLoadsRaw: import("@/pages/rig-hub/loads/data").LoadItem[],
  acLoadsRaw: import("@/pages/rig-hub/loads/data").LoadItem[],
  profile: import("@/pages/rig-hub/loads/data").SavedLoadProfile,
) {
  const dc = dcLoadsRaw.filter((l) => l.enabled);
  const ac = acLoadsRaw.filter((l) => l.enabled);

  function itemWh(item: LoadItem): number {
    const isAc = item.type === "ac";
    if (item.usageMode === "cyclic" && item.cycleCount && item.cycleDurationMinutes) {
      return computeSeasonalDailyWh(item.watts, (item.cycleCount * item.cycleDurationMinutes) / 60, 1, 1, isAc);
    }
    if (item.loadCycle != null && item.hoursPerDay === 24) {
      return computeSeasonalDailyWh(item.watts, 24, item.loadCycle, 1, isAc);
    }
    return computeSeasonalDailyWh(item.watts, item.hoursPerDay, 1, 1, isAc);
  }

  const dcWh = dc.reduce((s, l) => s + itemWh(l) * (l.qty || 1), 0);
  const acWh = ac.reduce((s, l) => s + itemWh(l) * (l.qty || 1), 0);
  const totalWh = dcWh + acWh;
  const peakAcW = ac.reduce((s, l) => s + (l.peakWatts || l.watts) * (l.qty || 1), 0);

  const itemLines = (list: LoadItem[], kind: string) =>
    list.map((l) => {
      const wh = itemWh(l) * (l.qty || 1);
      const ah = wh / 12;
      return `    ${kind} — ${l.label}: ${l.watts}W × ${l.qty || 1} × ${l.hoursPerDay}h = ${Math.round(wh)}Wh/day (~${Math.round(ah)}Ah)`;
    });

  // ── Compute seasonal demand map using the unified load engine ───────────
  const overrides = profile.seasonalOverrides ?? {};
  const allLoads = [...(profile.dcLoads ?? []), ...(profile.acLoads ?? [])].filter((l) => l.enabled);
  const seasonalDemandMap: Record<string, number> = {};
  const seasonKeys = ["summer", "autumn", "winter", "spring"] as const;
  for (const season of seasonKeys) {
    let total = 0;
    for (const load of allLoads) {
      // Mirror energy.ts loadDailyWh season filter: skip if seasonal and not in this season
      const activeSeasons = (load.activeSeasons ?? []) as string[];
      if (activeSeasons.length > 0 && !activeSeasons.includes(season)) continue;
      const hours = resolveLoadHoursForSeason(load, season, (overrides ?? {}) as SeasonalOverridesMap);
      if (hours === 0) continue;
      total += computeSeasonalDailyWh(load.watts, hours, load.loadCycle, load.qty, load.type === "ac");
    }
    // Note: parasiticWh added below when system is available
    seasonalDemandMap[season] = total > 0 ? Math.round(total) : Math.round(dcWh + acWh);
  }

  return {
    totalWh,
    dcWh,
    acWh,
    dcItems: dc.length,
    acItems: ac.length,
    peakAcW,
    seasonalOverrides: overrides,
    seasonalDemandMap,
    // structured list for the edge function to inject into prompt
    loadLines: [
      `  Daily load breakdown: ${dc.length} DC + ${ac.length} AC items = ${Math.round(totalWh)}Wh/day total`,
      ...(dc.length > 0 ? [`  DC loads (${Math.round(dcWh)}Wh/day):`, ...itemLines(dc, "DC")] : []),
      ...(ac.length > 0 ? [`  AC loads (${Math.round(acWh)}Wh/day, peak ${peakAcW}W):`, ...itemLines(ac, "AC")] : []),
    ],
  };
}

/* ── Location snapshot helper: localStorage first, Supabase fallback for logged-in users ── */
async function getLocationSnapshotAsync(system: ReturnType<typeof getActiveSystem>): Promise<LocationProfile | null> {
  if (!system) return null;
  // Fast: localStorage first
  const localProfiles = getLocationProfilesForSystem(system.id);
  const localResult = localProfiles.find((p) => p.id === system.activeLocationProfileId) ?? localProfiles[0] ?? null;
  if (localResult) return localResult;
  // Slow: Supabase (logged-in users whose profiles aren't in localStorage yet)
  try {
    const { loadLocationProfilesAsync } = await import("@/lib/systemData");
    const profiles = await loadLocationProfilesAsync(system.id);
    return profiles.find((p) => p.id === system.activeLocationProfileId) ?? profiles[0] ?? null;
  } catch {
    return null;
  }
}

function getLocationSnapshot(system: ReturnType<typeof getActiveSystem>): LocationProfile | null {
  if (!system) return null;
  const profiles = getLocationProfilesForSystem(system.id);
  if (profiles.length === 0) return null;
  return profiles.find((p) => p.id === system.activeLocationProfileId) ?? profiles[0];
}

/* ── Rig readiness snapshot: synchronous calculation for Watt payload ── */
function getRigReadinessSnapshot(system: ReturnType<typeof getActiveSystem>, locationProfile: LocationProfile | null) {
  if (!system) return null;
  try {
    const result = calculateRigHubReadiness(system, locationProfile);
    return {
      totalScore: result.totalScore,
      grade: result.grade,
      gradeLabel: result.gradeLabel,
      levelLabel: result.levelLabel,
      criticalCount: result.criticalCount,
      importantCount: result.importantCount,
      gapTitles: result.gaps.map((g) => g.title),
      topGaps: result.gaps.slice(0, 5).map((g) => ({
        id: g.id,
        severity: g.severity,
        lens: g.lens,
        title: g.title,
        message: g.message,
      })),
      snapshot: result.systemSnapshot,
    };
  } catch {
    return null;
  }
}

/* ── Auth token helper with retry for preview race condition ──────────── */
async function getAuthTokenWithRetry(maxRetries = 5, delayMs = 500): Promise<string | null> {
  for (let i = 0; i < maxRetries; i++) {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.access_token) return session.access_token;
    if (i < maxRetries - 1) await new Promise((r) => setTimeout(r, delayMs));
  }
  return null;
}
function DateSeparator({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 my-4">
      <div className="flex-1 h-px" style={{ background: "var(--color-watt-border)" }} />
      <span className="text-[10px] font-bold uppercase tracking-wider px-2" style={{ color: "var(--color-ink-faint)" }}>{label}</span>
      <div className="flex-1 h-px" style={{ background: "var(--color-watt-border)" }} />
    </div>
  );
}

function getDateLabel(ts: number): string {
  const now = new Date();
  const d = new Date(ts);
  const today = new Date(now); today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);
  if (d >= today) return "Today";
  if (d >= yesterday) return "Yesterday";
  return d.toLocaleDateString([], { month: "long", day: "numeric" });
}

/* ── Typing indicator ───────────────────────────────────────────────────── */
function TypingIndicator() {
  return (
    <div className="flex items-start gap-3">
      {/* Watt avatar — matches assistant message avatar */}
      <div
        className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0 relative"
        style={{ background: "var(--color-build)" }}
      >
        <i className="ri-robot-2-line text-sm text-white" />
        <span
          className="absolute inset-0 rounded-xl animate-ping opacity-20"
          style={{ background: "var(--color-build)" }}
        />
      </div>

      {/* Dominant thinking card */}
      <div
        className="flex-1 rounded-2xl px-5 py-4 min-h-[72px] flex flex-col justify-center gap-3"
        style={{
          background: "var(--color-watt-surface)",
          border: "1px solid var(--color-watt-border)",
        }}
      >
        {/* Waveform bars */}
        <div className="flex items-center gap-1.5">
          {[0, 60, 120, 180, 240, 300, 360, 420].map((delay, i) => (
            <span
              key={i}
              className="rounded-full"
              style={{
                width: 4,
                background: "var(--color-build)",
                opacity: 0.7,
                animationName: "wattWave",
                animationDuration: "1.2s",
                animationTimingFunction: "ease-in-out",
                animationIterationCount: "infinite",
                animationDelay: `${delay}ms`,
                height: 4 + (i % 3) * 8,
              }}
            />
          ))}
          <style>{`
            @keyframes wattWave {
              0%, 100% { transform: scaleY(0.4); opacity: 0.4; }
              50% { transform: scaleY(1); opacity: 0.9; }
            }
          `}</style>
        </div>

        {/* Status text */}
        <p
          className="text-xs font-semibold tracking-wide"
          style={{ color: "var(--color-ink-muted)" }}
        >
          Watt is thinking...
        </p>
      </div>
    </div>
  );
}

/* ── Error banner ───────────────────────────────────────────────────────── */
function ErrorBanner({ error, onRetry, onDismiss }: { error: string; onRetry: () => void; onDismiss: () => void }) {
  return (
    <div className="rounded-xl px-4 py-3" style={{ background: "rgba(239,68,68,0.05)", border: "1px solid rgba(239,68,68,0.12)" }}>
      <div className="flex items-start gap-3">
        <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(239,68,68,0.08)" }}>
          <i className="ri-error-warning-line text-sm" style={{ color: "var(--color-danger)" }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold mb-0.5" style={{ color: "var(--color-danger)" }}>Watt couldn't respond</p>
          <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{error}</p>
          <div className="flex items-center gap-2 mt-2">
            <button onClick={onRetry} className="px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap" style={{ background: "rgba(239,68,68,0.08)", color: "var(--color-danger)" }}>
              <i className="ri-restart-line mr-1" />Try again
            </button>
            <button onClick={onDismiss} className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap" style={{ color: "var(--color-ink-faint)" }}>Dismiss</button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Quota gate overlay ─────────────────────────────────────────────────── */
function QuotaGate({ onClose, onAction }: { onClose: () => void; onAction: (path: string) => void }) {
  return (
    <div className="absolute inset-x-0 bottom-[72px] z-[60] flex flex-col items-center justify-center px-6 py-8 text-center"
      style={{ background: "linear-gradient(180deg, rgba(255,255,255,0) 0%, var(--color-watt-bg) 30%)", backdropFilter: "blur(4px)" }}
    >
      <div className="max-w-sm w-full space-y-4 bg-white rounded-2xl p-6" style={{ border: "1px solid var(--color-watt-border)" }}>
        <div className="w-12 h-12 flex items-center justify-center rounded-2xl mx-auto" style={{ background: "rgba(200,134,10,0.08)" }}>
          <i className="ri-lock-unlock-line text-xl" style={{ color: "#c8860a" }} />
        </div>
        <div>
          <p className="text-base font-bold mb-1" style={{ color: "var(--color-ink)" }}>You've hit your daily limit</p>
          <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
            Upgrade for unlimited Watt access, priority responses, and full memory.
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <button onClick={() => onAction("/pricing#founding-member")} className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-success)" }}>
            <i className="ri-vip-crown-line text-sm" />Unlock Unlimited Watt
          </button>
          <button onClick={() => onAction("/signup")} className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap" style={{ color: "var(--color-ink-muted)", border: "1px solid var(--color-watt-border)" }}>
            <i className="ri-user-add-line text-sm" />Create Free Account — 5 Daily Questions
          </button>
        </div>
        <button onClick={onClose} className="text-xs cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>Maybe later</button>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   RIG NAME RESOLUTION — parse "my [rig name]" queries
   ═══════════════════════════════════════════════════════════════════════════ */

interface ResolvedRig {
  system: OffGridSystem;
  note: string;
}

/**
 * Check whether the user's query explicitly references one of their rigs by name.
 * Handles: "my Wanderer", "my 12V Going Nowhere", "the Overland rig", etc.
 *
 * Returns the matching system + a context note if found and it differs from
 * the currently active rig. Returns null if no explicit reference or if the
 * reference matches the current rig.
 */
function resolveRigFromQuery(
  query: string,
  currentSystem: OffGridSystem | null,
  allSystems: OffGridSystem[],
): ResolvedRig | null {
  if (!currentSystem || allSystems.length <= 1) return null;

  const cleanQuery = query.toLowerCase().trim();
  if (cleanQuery.length < 3) return null;

  // Rig name reference patterns — ordered by specificity
  const rigRefPatterns: Array<{ pattern: RegExp; groupIdx: number }> = [
    // "my 12V Wanderer", "our van build", "my system"
    { pattern: /\b(?:my|our)\s+(?:\d+\s*V\s+)?(.+?)(?:\s+(?:rig|system|setup|build|van|rv|caravan|motorhome|boat|cabin|ute))?(?:\s|$)/i, groupIdx: 1 },
    // "the Wanderer rig", "that Going Nowhere system"
    { pattern: /\b(?:the|that)\s+(.+?)\s+(?:rig|system|setup|build)\b/i, groupIdx: 1 },
    // "in my Wanderer", "for our van"
    { pattern: /\b(?:in|for|from|on|with)\s+(?:my|our)\s+(.+?)(?:\s+(?:rig|system|setup|build))?(?:\s|$)/i, groupIdx: 1 },
  ];

  for (const { pattern, groupIdx } of rigRefPatterns) {
    const match = cleanQuery.match(pattern);
    if (!match || !match[groupIdx]) continue;

    const mentionedName = match[groupIdx].trim();

    // Skip very short mentions or generic words that aren't rig names
    if (mentionedName.length < 3) continue;
    if (/^(rig|system|setup|build|van|rv|caravan|motorhome|boat|cabin)$/i.test(mentionedName)) continue;

    // Try exact name match first, then fuzzy (substring)
    const nameLower = mentionedName;
    let found = allSystems.find(
      (s) => (s.name ?? "").toLowerCase() === nameLower,
    );
    if (!found) {
      found = allSystems.find(
        (s) => (s.name ?? "").toLowerCase().includes(nameLower),
      );
    }

    // Return if found and different from currently active rig
    if (found && found.id !== currentSystem.id) {
      return {
        system: found,
        note: `User explicitly referenced "${found.name}" in their query. All answers below are for "${found.name}" (not the currently active rig "${currentSystem.name}").`,
      };
    }

    // If matched the current rig exactly, no resolution needed
    if (found && found.id === currentSystem.id) {
      return null;
    }
  }

  return null;
}

/* ═══════════════════════════════════════════════════════════════════════════
   MAIN PANEL
   ═══════════════════════════════════════════════════════════════════════════ */
export default function WattPanel({ onClose }: Props) {
  const { pageContext: wattPageCtx } = useWatt();
  const { user, authReady } = useAuth();
  const navigate = useNavigate();
  const pageCtx = usePageContext();
  const memory = useWattMemory();
  const { profile: skillProfile } = useSkillProfile();
  const { preferences: brandPreferences } = useBrandPreferences();
  const wattQuota = useWattQuota();
  const { activeRig } = useActiveRig();

  // Phase 1 fix: canonical rig source from useActiveRig(), with getActiveSystem() as synchronous fallback
  // Phase 2: If Watt was opened from a specific rig page (wattPageCtx.systemId), load THAT rig
  // so Watt answers about the viewed rig, not the globally active one.
  const [viewedSystem, setViewedSystem] = useState<OffGridSystem | null>(null);

  useEffect(() => {
    const systemId = wattPageCtx?.systemId;
    if (!systemId) { setViewedSystem(null); return; }
    // If we're already looking at the active rig, no need to reload
    if (activeRig?.id === systemId) { setViewedSystem(null); return; }
    // Load the viewed rig's full system data
    let cancelled = false;
    loadAllSystemsAsync(user?.id ?? null).then((systems) => {
      if (cancelled) return;
      const found = systems.find((s) => s.id === systemId) ?? null;
      if (found) setViewedSystem(found);
    });
    return () => { cancelled = true; };
  }, [wattPageCtx?.systemId, activeRig?.id, user?.id]);

  // If viewing a non-active rig, use that rig. Otherwise fallback to active rig.
  const activeSystem = viewedSystem ?? activeRig ?? getActiveSystem();

  // Pre-build rig snapshot for faster, more accurate Watt context
  const { isBuilding: isSnapshotBuilding, rebuildSnapshot } = useRigSnapshot(activeSystem?.id);

  const [threads, setThreads] = useState<Thread[]>([]);
  const [currentThreadId, setCurrentThreadId] = useState<string | null>(null);
  // Default sidebar to closed — most users start fresh, not searching history
  const [showSidebar, setShowSidebar] = useState(false);
  const [showArtifacts, setShowArtifacts] = useState(false);
  const [allArtifacts, setAllArtifacts] = useState<WattArtifact[]>([]);
  const [loading, setLoading] = useState(false);
  const [streamingText, setStreamingText] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [showManualFallback, setShowManualFallback] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const [actionInProgress, setActionInProgress] = useState<string | null>(null);
  const [showGuestIntro, setShowGuestIntro] = useState(false);
  const [onboardingMode, setOnboardingMode] = useState(false);
  const [showMemoryManager, setShowMemoryManager] = useState(false);
  const [showDataUsage, setShowDataUsage] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [pendingOfflineCount, setPendingOfflineCount] = useState(0);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const guestSessionId = useRef(getGuestSessionId());
  const sessionIdRef = useRef(`sess_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const sessionActionTakenRef = useRef(false);
  const lastTopicRef = useRef<import("@/hooks/useWattMemory").WattTopic | null>(null);
  const stallTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hardTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const questionSentRef = useRef(false);

  const storageKey = THREADS_KEY(user?.id ?? "anon");
  const currentThread = threads.find((t) => t.id === currentThreadId) ?? null;
  const messages = currentThread?.messages ?? [];
  // activeSystem is declared near useActiveRig() above — removed duplicate here
  const hasMessages = messages.length > 0;

  // Smart suggestions — rig-aware, trip-aware, etc.
  const smartSuggestions = useSmartSuggestions(activeSystem);

  // Solar snapshot updates while Watt is open — trigger a background rebuild
  // so the next question gets the latest numbers automatically.
  useEffect(() => {
    const handleSnapshotUpdate = () => {
      if (activeSystem?.id) {
        refreshSnapshotAndNotify(activeSystem.id);
      }
    };
    window.addEventListener("offgrid:solar-snapshot-updated", handleSnapshotUpdate);
    return () => window.removeEventListener("offgrid:solar-snapshot-updated", handleSnapshotUpdate);
  }, [activeSystem?.id]);

  /* ── Offline detection ── */
  useEffect(() => {
    const update = () => {
      setIsOffline(!isOnline());
      getPendingQuestions().then((p) => setPendingOfflineCount(p.length));
    };
    update();
    const cleanup = addOnlineListener(update);
    window.addEventListener("offline", update);
    return () => { cleanup(); window.removeEventListener("offline", update); };
  }, []);

  /* ── Load threads + always-fresh open ── */
  useEffect(() => {
    // Load thread history (for sidebar display)
    const saved = localStorage.getItem(storageKey);
    const parsed = safeParseJson(saved, null) as Thread[] | null;
    if (parsed && parsed.length > 0) {
      setThreads(parsed);
    }
    // Always start a NEW thread when Watt opens — so the AI gets the freshest
    // system data injected at the top of the conversation, not stale context
    // from a thread that started hours or days ago.
    createNewThread();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  /* ── Trigger fresh snapshot on every open ── */
  useEffect(() => {
    if (activeSystem?.id) {
      // Fire-and-forget: ensures the edge function has the latest rig data
      // before the user asks their first question.
      refreshSnapshotAndNotify(activeSystem.id);
    }
  // Only run on mount (activeSystem.id may change if user switches rig while open)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ── Onboarding mode ── */
  useEffect(() => {
    if (wattPageCtx?.page === "onboarding") setOnboardingMode(true);
  }, [wattPageCtx?.page]);

  /* ── Guest intro ── */
  useEffect(() => {
    if (user) return;
    try {
      if (!sessionStorage.getItem("watt_guest_intro_shown")) {
        sessionStorage.setItem("watt_guest_intro_shown", "1");
        setShowGuestIntro(true);
      }
    } catch { /* ignore */ }
  }, [user]);

  /* ── Auto-send question ── */
  useEffect(() => {
    if (!wattPageCtx?.question) { questionSentRef.current = false; return; }
    if (!currentThreadId) { questionSentRef.current = false; return; }
    if (!authReady) { questionSentRef.current = false; return; }
    if (questionSentRef.current) return;
    questionSentRef.current = true;
    handleSend(wattPageCtx.question, wattPageCtx.photoUrl);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wattPageCtx?.question, currentThreadId, authReady]);

  /* ── Prefill ── */
  useEffect(() => {
    if (!authReady) return;
    if (wattPageCtx?.prefill && currentThreadId) {
      if (wattPageCtx.autoSend) handleSend(wattPageCtx.prefill);
      else window.dispatchEvent(new CustomEvent("watt:prefill", { detail: { text: wattPageCtx.prefill } }));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wattPageCtx?.prefill, wattPageCtx?.autoSend, currentThreadId, authReady]);

  /* ── Auto-scroll: only on new message added, not while streaming ── */
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const persistThreads = useCallback((updated: Thread[]) => {
  try {
    // ── 30-day thread decay: auto-expire old unpinned threads ──
    const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
    const now = Date.now();
    const decayed = updated.filter((t) => {
      if (t.isPinned) return true; // Never expire pinned threads
      return (now - t.updatedAt) < THIRTY_DAYS_MS;
    });

    // ── Size-aware truncation: cap each thread to prevent localStorage quota exceeded ──
    const MAX_MSGS_PER_THREAD = 50;
    const MAX_MSG_LEN = 2000;
    const pruned = decayed.map((t) => {
      const msgs = t.messages;
      let finalMsgs = msgs;
      if (msgs.length > MAX_MSGS_PER_THREAD) {
        // Keep first 3 (onboarding context) + last N-3 (recent conversation)
        finalMsgs = [...msgs.slice(0, 3), ...msgs.slice(-(MAX_MSGS_PER_THREAD - 3))];
      }
      // Truncate long message content
      finalMsgs = finalMsgs.map((m) =>
        m.content.length > MAX_MSG_LEN ? { ...m, content: m.content.slice(0, MAX_MSG_LEN) + "... [truncated]" } : m,
      );
      return { ...t, messages: finalMsgs };
    });
    localStorage.setItem(storageKey, JSON.stringify(pruned.slice(-MAX_THREADS)));
  } catch (err) {
    // If quota still exceeded, drop oldest threads entirely
    const errStr = String(err);
    if (errStr.toLowerCase().includes("quota") || errStr.toLowerCase().includes("exceeded")) {
      try {
        const half = updated.slice(-Math.max(5, Math.floor(MAX_THREADS / 2)));
        localStorage.setItem(storageKey, JSON.stringify(half));
      } catch { /* ignore */ }
    }
  }
}, [storageKey]);

  // ── Monthly maintenance: run decay + compress on first open each day ──
  useEffect(() => {
    const key = `watt_last_decay_${user?.id ?? "anon"}`;
    try {
      const last = localStorage.getItem(key);
      const today = new Date().toDateString();
      if (last !== today) {
        localStorage.setItem(key, today);
        // Trigger a persist which applies 30-day decay
        setThreads((prev) => {
          if (prev.length > 0) {
            persistThreads(prev);
          }
          return prev;
        });
      }
    } catch { /* ignore */ }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const createNewThread = useCallback(() => {
    const newThread: Thread = {
      id: `watt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: "New conversation",
      folder: "general",
      isPinned: false,
      isShared: false,
      tags: [],
      messages: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    setThreads((prev) => {
      const updated = [...prev, newThread];
      persistThreads(updated);
      return updated;
    });
    setCurrentThreadId(newThread.id);
  }, [persistThreads]);

  const handleRenameThread = useCallback((id: string, title: string) => {
    setThreads((prev) => { const u = prev.map((t) => t.id === id ? { ...t, title } : t); persistThreads(u); return u; });
  }, [persistThreads]);

  const handleDeleteThread = useCallback((id: string) => {
    setThreads((prev) => {
      const u = prev.filter((t) => t.id !== id);
      persistThreads(u);
      if (currentThreadId === id) {
        if (u.length > 0) setCurrentThreadId(u[u.length - 1].id);
        else createNewThread();
      }
      return u;
    });
  }, [persistThreads, currentThreadId, createNewThread]);

  const handleDeleteAllThreads = useCallback(() => {
    if (!window.confirm("Delete all conversation history? This cannot be undone.")) return;
    setThreads([]);
    persistThreads([]);
    createNewThread();
  }, [persistThreads, createNewThread]);

  const handlePinThread = useCallback((id: string) => {
    setThreads((prev) => { const u = prev.map((t) => t.id === id ? { ...t, isPinned: !t.isPinned } : t); persistThreads(u); return u; });
  }, [persistThreads]);

  const handleFolderChange = useCallback((id: string, folder: Thread["folder"]) => {
    setThreads((prev) => { const u = prev.map((t) => t.id === id ? { ...t, folder } : t); persistThreads(u); return u; });
  }, [persistThreads]);

  const handleForgetConversation = useCallback(() => {
    if (!currentThread) return;
    const updated: Thread = { ...currentThread, messages: currentThread.messages.map((m) => m.role === "assistant" ? { ...m, forgotten: true } : m) };
    setThreads((prev) => { const u = prev.map((t) => t.id === currentThreadId ? updated : t); persistThreads(u); return u; });
  }, [currentThread, currentThreadId, persistThreads]);

  const saveToSupabase = useCallback(async (thread: Thread, userMsg: ThreadMessage, assistantMsg: ThreadMessage) => {
    if (!user) return;
    try {
      const { data: threadData } = await supabase.from("watt_threads").upsert({
        id: thread.supabaseId ?? undefined,
        user_id: user.id,
        title: thread.title,
        folder: thread.folder,
        is_pinned: thread.isPinned,
        is_shared: thread.isShared,
        tags: thread.tags,
        message_count: thread.messages.length,
        last_message_preview: assistantMsg.content.slice(0, 120),
        updated_at: new Date().toISOString(),
      }, { onConflict: "id" }).select("id").maybeSingle();
      const supabaseThreadId = threadData?.id ?? thread.supabaseId;
      if (supabaseThreadId) {
        await supabase.from("watt_messages").insert([
          { thread_id: supabaseThreadId, user_id: user.id, role: "user", content: userMsg.content, page_context: pageCtx },
          { thread_id: supabaseThreadId, user_id: user.id, role: "assistant", content: assistantMsg.content, confidence: assistantMsg.confidence, artifacts: assistantMsg.artifacts, action_intents: assistantMsg.actionIntents, related_articles: assistantMsg.relatedArticles, followups: assistantMsg.followups },
        ]);
        setThreads((prev) => { const u = prev.map((t) => t.id === thread.id ? { ...t, supabaseId: supabaseThreadId, synced: true } : t); persistThreads(u); return u; });
      }
    } catch { /* ignore */ }
  }, [user, pageCtx, persistThreads]);

  /* ── Main send handler ── */
  const handleSend = useCallback(async (text: string, imageUrl?: string) => {
    if (!text.trim() && !imageUrl) return;
    if (!currentThreadId) return;

    // Auth gate: if auth hasn't settled yet, bail immediately with helpful error
    if (!authReady) {
      setError("Watt is connecting to your account. Please wait a moment and try again.");
      return;
    }

    if (!isOnline()) {
      await queueOfflineQuestion(text.trim(), currentThreadId, imageUrl);
      setPendingOfflineCount((c) => c + 1);
      setError("You're offline. Your question is queued and will be sent when connection returns.");
      return;
    }

    // ── Local answer short-circuit: terminology/definition questions ──────
    // Answer instantly from the glossary or wizard term bank — no auth, no AI,
    // no network, no quota. Covers "what does X mean?" and similar patterns.
    const cleanQuestion = text.trim();
    if (canAnswerLocally(cleanQuestion)) {
      const local = findLocalAnswer(cleanQuestion);
      if (local) {
        const { displayText, sourceNote } = formatLocalAnswer(local);

        const localUserMsg: ThreadMessage = { role: "user", content: cleanQuestion, ts: Date.now(), imageUrl };
        const localAssistantMsg: ThreadMessage = {
          role: "assistant",
          content: displayText,
          ts: Date.now() + 1,
          streaming: false,
          confidence: "high",
          transparencyReason: sourceNote,
          relatedArticles: local.related?.map((r) => ({ title: r, url: `/glossary?term=${encodeURIComponent(r)}` })),
          followups: local.related?.slice(0, 3).map((r) => `What does "${r}" mean?`) ?? [],
        };

        const localThread: Thread = {
          ...currentThread!,
          messages: [...(currentThread?.messages ?? []), localUserMsg, localAssistantMsg],
          updatedAt: Date.now(),
        };
        const localThreads = threads.map((t) => t.id === currentThreadId ? localThread : t);
        setThreads(localThreads);
        persistThreads(localThreads);
        soundManager.play("wattMessage");
        hapticManager.trigger("wattResponse");
        if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate([10, 30, 10]);

        memory.recordInteraction(cleanQuestion, displayText, pageCtx?.page ?? wattPageCtx?.page);
        const topicAfter = detectTopicFromText(cleanQuestion);
        if (topicAfter) lastTopicRef.current = topicAfter;

        return;
      }
    }

    if (!wattQuota.isUnlimited && wattQuota.isExhausted) {
      setError("You've used all your free Watt questions. Upgrade for unlimited access.");
      return;
    }

    const q = text.trim();
    if (!wattQuota.isUnlimited) await wattQuota.incrementUsage();

    const userMsg: ThreadMessage = { role: "user", content: q, ts: Date.now(), imageUrl };
    const assistantMsg: ThreadMessage = { role: "assistant", content: "", ts: Date.now() + 1, streaming: true };

    const updatedThread: Thread = {
      ...currentThread!,
      messages: [...(currentThread?.messages ?? []), userMsg, assistantMsg],
      updatedAt: Date.now(),
    };
    const updatedThreads = threads.map((t) => t.id === currentThreadId ? updatedThread : t);
    setThreads(updatedThreads);
    persistThreads(updatedThreads);
    setLoading(true);
    setError(null);
    setRetryCount(0);
    setShowManualFallback(false);
    setStreamingText("");
    setIsStreaming(true);

    if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(15);

    const gtdInbox = loadInbox();
    const gtdState = {
      inboxCount: gtdInbox.filter((i) => !i.processed && !i.deferUntil).length,
      nextAction: gtdInbox.find((i) => i.type === "task" && !i.processed)?.text ?? null,
      waitingForCount: gtdInbox.filter((i) => i.dest === "waiting" && !i.processed).length,
      activeProjectCount: 0,
      stalledProjects: 0,
      daysSinceReview: null as number | null,
    };

    const messageHistory = updatedThread.messages
      .filter((m) => m.role === "user" || (m.role === "assistant" && m.content && !m.streaming))
      .map((m) => ({ role: m.role, content: m.imageUrl ? `[PHOTO:${m.imageUrl}] ${m.content}` : m.content }));

    const abortController = new AbortController();
    abortRef.current = abortController;

    // Use async versions so logged-in users get Supabase data, not just stale localStorage
    const [locationProfile, loadSnapshotRaw] = await Promise.all([
      getLocationSnapshotAsync(activeSystem),
      getLoadSnapshotAsync(activeSystem?.id ?? null),
    ]);
    const rigReadiness = getRigReadinessSnapshot(activeSystem, locationProfile);
    // Add parasitic overhead to each season's demand so Watt quotes the same total as the dashboard
    const systemParasiticWh = activeSystem ? computeParasiticDraw(activeSystem as import("@/lib/systemData").OffGridSystem).totalWh : 0; // eslint-disable-line @typescript-eslint/no-explicit-any
    const loadSnapshot = loadSnapshotRaw && systemParasiticWh > 0 ? {
      ...loadSnapshotRaw,
      seasonalDemandMap: Object.fromEntries(
        Object.entries(loadSnapshotRaw.seasonalDemandMap ?? {}).map(
          ([s, wh]) => [s, (wh as number) + systemParasiticWh]
        )
      ),
    } : loadSnapshotRaw;

    // ── Build an explicit load context string for questions about loads/consumption ──
    // This is injected into pageOnlyContext so the edge function has immediate access
    // even before building the full systemSnapshot from the DB.
    let loadContextStr = "";
    if (loadSnapshot && (loadSnapshot.dcItems > 0 || loadSnapshot.acItems > 0)) {
      const seasonMap = loadSnapshot.seasonalDemandMap ?? {};
      const seasonLines = Object.entries(seasonMap)
        .map(([s, wh]) => `  ${s}: ${wh}Wh/day`)
        .join("\n");
      loadContextStr = [
        `LOAD PROFILE SUMMARY (for ${activeSystem?.name ?? "this rig"}):`,
        `  Total: ${Math.round(loadSnapshot.totalWh)}Wh/day (${loadSnapshot.dcItems} DC + ${loadSnapshot.acItems} AC loads)`,
        `  DC: ${Math.round(loadSnapshot.dcWh)}Wh/day | AC: ${Math.round(loadSnapshot.acWh)}Wh/day`,
        `  Peak AC draw: ${loadSnapshot.peakAcW}W`,
        "Seasonal demand (Wh/day):",
        seasonLines,
        "Load items:",
        ...loadSnapshot.loadLines,
      ].join("\n");
    }

    // Build pageOnlyContext — includes load context so Watt can answer load questions
    // without waiting for the full DB snapshot to load.
    const pageCtxStr = pageCtx ? `Current page: ${pageCtx.page}\nPage data: ${JSON.stringify(pageCtx.data, null, 2)}` : wattPageCtx?.page ? `Current page: ${wattPageCtx.page}` : "";
    const buildCtxStr = (wattPageCtx?.buildStep || wattPageCtx?.buildPhase) ? `Build Guide context: Phase=${wattPageCtx.buildPhase ?? "unknown"}, Step=${wattPageCtx.buildStep ?? "unknown"}.` : "";
    const memoryStr = memory.recentTopics.length > 0 ? `User memory: Frequently asks about ${memory.recentTopics.slice(0, 3).join(", ")}.` : "";
    const pageOnlyContext = [pageCtxStr, buildCtxStr, memoryStr, loadContextStr]
      .filter(Boolean)
      .join("\n")
      .trim()
      .slice(0, 3000);

    // ── Pre-computed seasonal numbers (mathematically identical to dashboard) ──
    const seasonalDemandMap = loadSnapshot?.seasonalDemandMap ?? {};
    // Read real ERA5 seasonal PSH/temp data from the window cache populated by
    // useSeasonalProfile / DashboardGrid — same source as the Season Overview cards.
    // This ensures Watt quotes the exact same generation numbers as the dashboard.
    const cachedAllSeasonsData = (window as Record<string, unknown>).__rigSeasonalData__ as
      Record<string, { psh: number; tempMeanC?: number | null }> | null | undefined;
    const seasonalSolarMap = computeSeasonalSolarMap(activeSystem, locationProfile, cachedAllSeasonsData);

    // ── Solar physics snapshot (pre-computed, prevents AI hallucination) ──────
    // Read from window cache populated by DashboardGrid whenever solar data updates.
    // If the user is not on the home page, this may be null — that's fine, the
    // edge function falls back to its own rough estimate in that case.
    const solarSnap = (window as Record<string, unknown>).__wattSolarSnapshot__ as WattSolarForecastSnapshot | null | undefined;
    const solarForecastSnapshot = solarSnap?.hasData ? solarSnap : null;
    // Format as context string for injection into the prompt
    const solarForecastContext = solarSnap ? formatSnapshotForContext(solarSnap) : null;

    // ── Read standby state from localStorage ──────────────────────────
    const standbyModeRaw = safeParseJson(localStorage.getItem("offgrid_standby_mode"), { active: false });
    const standbyActive = (standbyModeRaw as { active?: boolean }).active === true;
    let standbyContext: import("@/lib/wattContextBuilder").WattContextInput["standby"] = null;
    if (loadSnapshot) {
      const normalDailyWh = loadSnapshot.totalWh || 0;
      if (standbyActive) {
        // Load the actual load profile to compute standby stats
        const allLoads = [
          ...(loadSnapshot.loadLines ?? []),
        ];
        // Use generateStandbyDefaults if no overrides configured
        // We can estimate standby from the load snapshot proportions:
        // DC-only loads that run 24/7 survive standby; AC loads are zeroed when inverter is off
        const standbyEstimateWh = Math.round(loadSnapshot.dcWh * 0.3 + loadSnapshot.acWh * 0.02); // conservative: 30% of DC + phantom draw only
        standbyContext = {
          isActive: true,
          dailyWh: Math.max(50, standbyEstimateWh), // floor at 50Wh (BMS + parasitic)
          inverterOff: true,
          activeLoadsCount: Math.max(1, Math.round(loadSnapshot.dcItems * 0.3)),
          normalDailyWh: normalDailyWh,
        };
      } else if (normalDailyWh > 0) {
        // Compute what standby WOULD be (for reference, even when not active)
        const standbyEstimateWh = Math.round(loadSnapshot.dcWh * 0.3 + loadSnapshot.acWh * 0.02);
        standbyContext = {
          isActive: false,
          dailyWh: Math.max(50, standbyEstimateWh),
          inverterOff: true,
          activeLoadsCount: Math.max(1, Math.round(loadSnapshot.dcItems * 0.3)),
          normalDailyWh: normalDailyWh,
        };
      }
    }

    // ── Build canonical rig context (Phase 2: single source of truth) ──
    // Rig name resolution: check if query references another rig by name.
    // If user says "my Wanderer" but active is "Overlander", switch context.
    let resolvedSystem = activeSystem;
    let rigNameResolutionNote: string | null = null;
    try {
      const allSystems = await loadAllSystemsAsync(user?.id ?? null);
      const resolution = resolveRigFromQuery(q, activeSystem, allSystems);
      if (resolution) {
        resolvedSystem = resolution.system;
        rigNameResolutionNote = resolution.note;
      }
    } catch {
      // Rig resolution failed silently — fall back to active rig
    }

    const canonicalContext = buildWattRigContext({
      system: resolvedSystem,
      locationProfile,
      loadSnapshot: loadSnapshot as WattContextLoadSnapshot | null,
      seasonalSolarMap,
      solarForecastSnapshot,
      cachedAllSeasonsData: cachedAllSeasonsData as Record<string, { psh: number; tempMeanC?: number | null }> | null | undefined,
      readiness: rigReadiness ? {
        totalScore: rigReadiness.totalScore,
        grade: rigReadiness.grade,
        gradeLabel: rigReadiness.gradeLabel,
        criticalCount: rigReadiness.criticalCount,
        importantCount: rigReadiness.importantCount,
        gapTitles: rigReadiness.gapTitles,
      } : null,
      brandPreferences: brandPreferences.length > 0 ? brandPreferences : null,
      standby: standbyContext,
      rigNameResolutionNote,
    });

    const payload = {
      query: q,
      mode: "direct",
      // Phase 1+2: systemContext is the canonical, dashboard-verified rig data.
      // The edge function prefers this over stale DB snapshots.
      systemContext: canonicalContext,
      systemId: resolvedSystem?.id ?? null,
      pageOnlyContext: pageOnlyContext || undefined,
      systemSnapshot: resolvedSystem,
      locationSnapshot: locationProfile ? {
        locationName: locationProfile.locationName,
        country: locationProfile.country,
        lat: locationProfile.lat,
        lon: locationProfile.lon,
        avgSunHours: locationProfile.avgSunHours,
        selectedSeasons: locationProfile.selectedSeasons,
        shadeRisk: locationProfile.shadeRisk,
        tilt: locationProfile.tilt,
        roofDirection: locationProfile.roofDirection,
        autonomyDays: locationProfile.autonomyDays,
        selectedMount: locationProfile.selectedMount,
        selectedCharging: locationProfile.selectedCharging,
      } : null,
      rigReadiness,
      messages: messageHistory,
      maxTokens: 2000,
      excludeUnverified: getExcludeUnverified(),
      contextBudget: (() => {
        // Dynamic contextBudget based on rig complexity + conversation length
        // - Base: 2000 chars
        // - Larger rigs with more components need more budget for specs
        // - Long conversations need less system context (already established)
        const rigComponentCount = [
          activeSystem?.existingComponents?.battery,
          activeSystem?.existingComponents?.panels,
          activeSystem?.existingComponents?.mppt,
          activeSystem?.existingComponents?.inverter,
          activeSystem?.existingComponents?.dcdc,
        ].filter(Boolean).length;
        const atomicCount = (
          (activeSystem?.atomicInventory as { batteries?: unknown[]; solarArrays?: unknown[]; chargeControllers?: unknown[]; inverters?: unknown[]; dcdcChargers?: unknown[] } | null)?.batteries?.length ?? 0
        ) + (
          (activeSystem?.atomicInventory as { solarArrays?: unknown[] } | null)?.solarArrays?.length ?? 0
        );
        const conversationLength = messageHistory.length;
        // More components = more budget (up to 3500)
        const rigBudget = Math.min(3500, 1500 + (rigComponentCount * 200) + (atomicCount * 150));
        // Long conversations: reduce budget (context already established)
        const conversationPenalty = Math.min(500, conversationLength * 30);
        return Math.max(800, rigBudget - conversationPenalty);
      })(),
      threadId: currentThreadId,
      generateTitle: messages.length === 0,
      pageContext: wattPageCtx?.page ?? pageCtx?.page,
      country: getSavedRegion().countryCode,
      skillProfile: skillProfile ? { skillLevel: skillProfile.skillLevel, lifeStage: skillProfile.lifeStage, weakTopics: skillProfile.weakTopics, strongTopics: skillProfile.strongTopics } : null,
      topicConfidence: memory.topicConfidence,
      wattMemory: { recentTopics: memory.recentTopics, weakTopics: memory.weakTopics, strongTopics: memory.strongTopics },
      conversationCount: memory.conversationCount,
      gtdState,
      explicitMemories: memory.explicitMemories.slice(0, 10).map((m) => ({ text: m.text, topic: m.topic, savedAt: m.savedAt })),
      repeatedTopics: memory.getRepeatedTopics().map((p) => ({ topic: p.topic, count: p.count })),
      manufacturerRig: (() => {
        if (!activeSystem?.manufacturerModelId) return null;
        const model = getModelById(activeSystem.manufacturerModelId);
        if (!model) return null;
        return { brand: model.brand, model: model.model, yearFrom: model.yearFrom, yearTo: model.yearTo, rigType: model.rigType, description: model.description, factory: model.factory, knownIssues: model.knownIssues, commonUpgrades: model.commonUpgrades, upgradeNotes: model.upgradeNotes, vehicleDefaults: model.vehicleDefaults };
      })(),
      guestSessionId: user ? undefined : guestSessionId.current,
      // Pre-computed solar physics snapshot — the edge function injects this
      // into the system context and instructs Claude to use these exact numbers.
      // This eliminates hallucinated values like "0.8W flat mount".
      solarForecastSnapshot: solarForecastSnapshot ?? undefined,
      solarForecastContext: solarForecastContext ?? undefined,
      // Pre-computed seasonal numbers (mathematically identical to dashboard — same engines)
      seasonalDemandMap,
      seasonalSolarMap,
    };

    const HARD_MS = 90000;

    // Hard timeout covers ENTIRE send flow including auth — moved before try
    hardTimeoutRef.current = setTimeout(() => {
      if (!streamAlive) return;
      streamAlive = false;
      abortController.abort();
    }, HARD_MS);

    let streamAlive = true;
    const STALL_MS = 20000;
    let fullText = "";
    let finalRelatedArticles: ThreadMessage["relatedArticles"] = [];
    let finalFollowups: string[] = [];
    let aiTitle: string | null = null;
    let finalArtifacts: WattArtifact[] = [];
    let finalActionIntents: WattActionIntent[] = [];
    let finalCitations: ThreadMessage["citations"] = [];
    let lastRequestId: string | null = null;
    let finalSpecConfidence: ThreadMessage["specConfidence"] = null;

    const clearStall = () => { if (stallTimerRef.current) { clearTimeout(stallTimerRef.current); stallTimerRef.current = null; } };
    const clearHard = () => { if (hardTimeoutRef.current) { clearTimeout(hardTimeoutRef.current); hardTimeoutRef.current = null; } };
    const resetStall = () => {
      clearStall();
      stallTimerRef.current = setTimeout(() => {
        if (!streamAlive) return;
        streamAlive = false;
        abortController.abort();
      }, STALL_MS);
    };

    try {
      const token = await getAuthTokenWithRetry();
      const url = `${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/ask-my-system`;
      const anonKey = import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY;

      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: anonKey,
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
        signal: abortController.signal,
      });

      lastRequestId = response.headers.get("X-Request-Id");

      if (response.status === 429) {
        clearHard(); clearStall();
        throw new Error("Daily limit reached");
      }
      if (!response.ok) {
        const errText = await response.text().catch(() => "");
        let errMsg = `HTTP ${response.status}`;
        try { const j = safeParseJson(errText, null) as Record<string, unknown> | null; errMsg = (j?.error as string) || (j?.message as string) || errMsg; } catch { /* ignore */ }
        throw new Error(errMsg);
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error("No response body");

      resetStall();
      const decoder = new TextDecoder();

      while (true) {
        let done: boolean;
        let value: Uint8Array | undefined;
        try {
          const r = await reader.read();
          done = r.done;
          value = r.value;
        } catch (readErr) {
          const s = String(readErr);
          if (s.toLowerCase().includes("abort") || s.includes("signal")) break;
          throw readErr;
        }
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        for (const line of chunk.split("\n")) {
          if (!line.startsWith("data: ")) continue;
          const dataStr = line.slice(6).trim();
          if (!dataStr) continue;
          try {
            const data = safeParseJson(dataStr, null) as Record<string, unknown> | null;
            if (!data) continue;
            if (data.error) throw new Error(data.error as string);
            if (data.token) {
              fullText += data.token;
              resetStall();
              const display = fullText.includes("---ACTIONS---") ? fullText.slice(0, fullText.indexOf("---ACTIONS---")).trim() : fullText.includes("---FOLLOWUPS---") ? fullText.slice(0, fullText.indexOf("---FOLLOWUPS---")).trim() : fullText;
              setStreamingText(display);
            }
            if (data.done) {
              streamAlive = false;
              clearStall(); clearHard();
              if (data.relatedArticles) finalRelatedArticles = data.relatedArticles as ThreadMessage["relatedArticles"];
              if (data.followups) finalFollowups = data.followups as string[];
              if (data.title) aiTitle = data.title as string;
              if (data.artifacts) finalArtifacts = data.artifacts as WattArtifact[];
              if (data.actionIntents) finalActionIntents = data.actionIntents as WattActionIntent[];
              if (data.citations) finalCitations = data.citations as ThreadMessage["citations"];
              if (data.specConfidence) finalSpecConfidence = data.specConfidence as ThreadMessage["specConfidence"];
              if (data.requestId) lastRequestId = data.requestId as string;
            }
          } catch (parseErr) {
            if (parseErr instanceof Error && dataStr && parseErr.message !== "Unexpected end of JSON input") throw parseErr;
          }
        }
      }

      let answerOnly = fullText;
      if (answerOnly.includes("---ACTIONS---")) answerOnly = answerOnly.slice(0, answerOnly.indexOf("---ACTIONS---")).trim();
      else if (answerOnly.includes("---FOLLOWUPS---")) answerOnly = answerOnly.slice(0, answerOnly.indexOf("---FOLLOWUPS---")).trim();

      streamAlive = false;
      clearStall(); clearHard();

      if (!answerOnly.trim()) {
        const emptyMsg: ThreadMessage = { ...assistantMsg, content: "Watt received an empty response. Please try again.", confidence: "low", streaming: false };
        const emptyThread: Thread = { ...updatedThread, messages: updatedThread.messages.map((m) => m.streaming ? emptyMsg : m), updatedAt: Date.now() };
        setThreads(updatedThreads.map((t) => t.id === currentThreadId ? emptyThread : t));
        persistThreads(updatedThreads.map((t) => t.id === currentThreadId ? emptyThread : t));
        setStreamingText(""); setIsStreaming(false); setLoading(false);
        return;
      }

      if (finalArtifacts.length > 0) { setAllArtifacts((prev) => [...prev, ...finalArtifacts]); setShowArtifacts(true); }

      const finalAssistantMsg: ThreadMessage = {
        ...assistantMsg,
        content: answerOnly,
        streaming: false,
        relatedArticles: finalRelatedArticles,
        followups: finalFollowups,
        artifacts: finalArtifacts,
        actionIntents: finalActionIntents,
        citations: finalCitations,
        specConfidence: finalSpecConfidence,
      };

      const finalThread: Thread = {
        ...updatedThread,
        messages: updatedThread.messages.map((m) => m.streaming ? finalAssistantMsg : m),
        title: aiTitle || (messages.length === 0 ? q.slice(0, 40) : currentThread?.title ?? "New conversation"),
        updatedAt: Date.now(),
      };
      const finalThreads = updatedThreads.map((t) => t.id === currentThreadId ? finalThread : t);
      setThreads(finalThreads);
      persistThreads(finalThreads);
      setStreamingText(""); setIsStreaming(false); setLoading(false);

      memory.recordInteraction(q, answerOnly, pageCtx?.page ?? wattPageCtx?.page);
      const topicAfter = detectTopicFromText(q) ?? detectTopicFromText(answerOnly);
      if (topicAfter) lastTopicRef.current = topicAfter;

      saveToSupabase(finalThread, userMsg, finalAssistantMsg);
      soundManager.play("wattMessage");
      hapticManager.trigger("wattResponse");
      if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate([10, 30, 10]);

    } catch (err) {
      streamAlive = false;
      clearStall(); clearHard();
      const errMsg = err instanceof Error ? err.message : String(err);
      const isAbort = errMsg.toLowerCase().includes("abort") || errMsg.includes("signal");
      const isAuthFailure = errMsg.includes("401") || errMsg.includes("Missing authorization") || errMsg.toLowerCase().includes("unauthorized");

      if (isAbort && fullText.length > 0) {
        const partialMsg: ThreadMessage = { ...assistantMsg, content: fullText.trim() || "(stopped)", streaming: false };
        const partialThread: Thread = { ...updatedThread, messages: updatedThread.messages.map((m) => m.streaming ? partialMsg : m), updatedAt: Date.now() };
        setThreads(updatedThreads.map((t) => t.id === currentThreadId ? partialThread : t));
        persistThreads(updatedThreads.map((t) => t.id === currentThreadId ? partialThread : t));
        setStreamingText(""); setIsStreaming(false); setLoading(false);
        return;
      }

      // Fallback: if raw fetch fails with auth, CORS, or network error, try supabase.functions.invoke()
      // which routes through Supabase's own infrastructure and bypasses browser CORS.
      const isNetworkError =
        errMsg.toLowerCase().includes("fetch") ||
        errMsg.toLowerCase().includes("network") ||
        errMsg.toLowerCase().includes("cors") ||
        errMsg.toLowerCase().includes("failed") ||
        errMsg.includes("TypeError") ||
        errMsg.includes("Failed to fetch");

      if ((isAuthFailure || isNetworkError) && !isAbort) {
        try {
          const { data, error: invokeErr } = await supabase.functions.invoke("ask-my-system", {
            body: { ...payload, stream: false, locationSnapshot: locationProfile ? payload.locationSnapshot : null, rigReadiness },
          });
          if (!invokeErr && data?.reply) {
            const answerOnly = data.reply as string;
            const fallbackAssistantMsg: ThreadMessage = {
              ...assistantMsg,
              content: answerOnly,
              streaming: false,
              relatedArticles: (data.relatedArticles as ThreadMessage["relatedArticles"]) ?? [],
              followups: (data.followups as string[]) ?? [],
              artifacts: (data.artifacts as WattArtifact[]) ?? [],
              actionIntents: (data.actionIntents as WattActionIntent[]) ?? [],
              citations: (data.citations as ThreadMessage["citations"]) ?? [],
            };
            const finalThread: Thread = {
              ...updatedThread,
              messages: updatedThread.messages.map((m) => m.streaming ? fallbackAssistantMsg : m),
              title: (data.title as string) || (messages.length === 0 ? q.slice(0, 40) : currentThread?.title ?? "New conversation"),
              updatedAt: Date.now(),
            };
            const finalThreads = updatedThreads.map((t) => t.id === currentThreadId ? finalThread : t);
            setThreads(finalThreads);
            persistThreads(finalThreads);
            setStreamingText(""); setIsStreaming(false); setLoading(false);
            memory.recordInteraction(q, answerOnly, pageCtx?.page ?? wattPageCtx?.page);
            const topicAfter = detectTopicFromText(q) ?? detectTopicFromText(answerOnly);
            if (topicAfter) lastTopicRef.current = topicAfter;
            saveToSupabase(finalThread, userMsg, fallbackAssistantMsg);
            soundManager.play("wattMessage");
            hapticManager.trigger("wattResponse");
            if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate([10, 30, 10]);
            return;
          }
        } catch { /* fallback failed, show original error below */ }
      }

      let userFacingError = `Watt hit a problem: ${errMsg.slice(0, 100)}. Try again or ask the community.`;
      if (errMsg.toLowerCase().includes("timeout") || errMsg.toLowerCase().includes("stall")) userFacingError = "Watt's response timed out. Try again in a moment.";
      else if (errMsg.toLowerCase().includes("quota") || errMsg.toLowerCase().includes("limit")) userFacingError = errMsg;
      else if (errMsg.includes("503") || errMsg.toLowerCase().includes("unavailable")) userFacingError = "Watt is temporarily unavailable. Try again shortly.";
      else if (errMsg.toLowerCase().includes("fetch") || errMsg.toLowerCase().includes("network")) userFacingError = "Network error — check your connection and try again.";
      else if (isAuthFailure) {
        // Smarter auth error: don't tell signed-in users to sign in
        if (user) {
          userFacingError = "Watt's connection dropped. This can happen when your session refreshes — try again and it should work.";
        } else {
          userFacingError = "Watt couldn't connect. Try refreshing the page or signing in.";
        }
      }

      const errorThread: Thread = { ...updatedThread, messages: updatedThread.messages.map((m) => m.streaming ? { ...m, content: userFacingError, confidence: "low" as const, streaming: false } : m), updatedAt: Date.now() };
      setThreads(updatedThreads.map((t) => t.id === currentThreadId ? errorThread : t));
      persistThreads(updatedThreads.map((t) => t.id === currentThreadId ? errorThread : t));
      setError(userFacingError + (lastRequestId ? ` (ref: ${lastRequestId})` : ""));
      setStreamingText(""); setIsStreaming(false); setLoading(false);
      soundManager.play("error");
    } finally {
      // Bulletproof cleanup: inner try/catch so setLoading(false) always fires
      try {
        abortRef.current = null;
        streamAlive = false;
        clearStall();
        clearHard();
      } catch { /* ignore cleanup errors */ }
      // GUARANTEE: always reset loading states — no path can leave Watt stuck
      setLoading(false);
      setIsStreaming(false);
    }
  }, [currentThreadId, currentThread, threads, activeSystem, pageCtx, wattPageCtx, memory, messages.length, persistThreads, saveToSupabase, wattQuota, skillProfile, authReady]);

  const handleStop = () => {
    if (abortRef.current) { abortRef.current.abort(); abortRef.current = null; }
    setIsStreaming(false); setStreamingText(""); setLoading(false);
  };

  const handleRate = useCallback((msgIndex: number, rating: "up" | "down") => {
    if (!currentThread) return;
    const newRating = currentThread.messages[msgIndex].rating === rating ? null : rating;
    const updatedMessages = currentThread.messages.map((m, i) => i === msgIndex ? { ...m, rating: newRating } : m);
    const updatedThread = { ...currentThread, messages: updatedMessages };
    const updatedThreads = threads.map((t) => t.id === currentThreadId ? updatedThread : t);
    setThreads(updatedThreads);
    persistThreads(updatedThreads);

    // Persist rating to Supabase for continuous improvement feedback loop
    if (newRating) {
      const ratedMsg = updatedMessages[msgIndex];
      const prevUserMsg = updatedMessages.slice(0, msgIndex).filter(m => m.role === "user").at(-1);
      supabase.from("watt_message_ratings").insert({
        user_id: user?.id ?? null,
        guest_session_id: user ? null : guestSessionId.current,
        thread_id: currentThread.id,
        message_id: `msg_${ratedMsg.ts}`,
        rating: newRating,
        query: prevUserMsg?.content?.slice(0, 500) ?? null,
        answer_preview: ratedMsg.content?.slice(0, 500) ?? null,
        rag_sources: null,
        created_at: new Date().toISOString(),
      }).then(({ error }) => {
        if (error) console.warn("[Watt] rating save failed:", error.message);
      });
    }
  }, [currentThread, currentThreadId, threads, persistThreads, user]);

  const handleAction = useCallback(async (actionId: string, params?: Record<string, unknown>) => {
    setActionInProgress(actionId);
    const result = await executeAction(actionId, params ?? {}, navigate, user?.id ?? null);
    setActionInProgress(null);
    if (result.success) {
      setActionFeedback("Done!");
      setTimeout(() => setActionFeedback(null), 2000);
      soundManager.play("success");
      sessionActionTakenRef.current = true;
      if (actionId !== "navigate" && actionId !== "open_ticket" && actionId !== "ask_community") onClose();
    }
  }, [navigate, onClose]);

  const handleConversionAction = useCallback((path: string) => {
    navigate(path);
    onClose();
  }, [navigate, onClose]);

  const handleClose = useCallback(() => {
    const msgCount = currentThread?.messages.length ?? 0;
    if (msgCount > 0) {
      const outcome = sessionActionTakenRef.current ? "acted" : "abandoned";
      memory.recordSessionSignal(sessionIdRef.current, outcome, lastTopicRef.current, msgCount);
    }
    onClose();
  }, [currentThread?.messages.length, memory, onClose]);

  /* ── Build date-grouped messages ── */
  const groupedMessages = (() => {
    const result: Array<{ type: "separator"; label: string } | { type: "message"; message: ThreadMessage; index: number }> = [];
    let lastLabel = "";
    messages.forEach((msg, index) => {
      const label = getDateLabel(msg.ts);
      if (label !== lastLabel) {
        result.push({ type: "separator", label });
        lastLabel = label;
      }
      result.push({ type: "message", message: msg, index });
    });
    return result;
  })();

  return (
    <>
      <WattShell onClose={handleClose}>
        <WattHeader
          isStreaming={isStreaming}
          loading={loading}
          isOffline={isOffline}
          onToggleSidebar={() => setShowSidebar((v) => !v)}
          sidebarOpen={showSidebar}
          onNewThread={createNewThread}
          onToggleArtifacts={() => setShowArtifacts((v) => !v)}
          showArtifacts={showArtifacts}
          onShowMemory={() => setShowMemoryManager(true)}
          onShowDataUsage={() => setShowDataUsage(true)}
          memoryCount={memory.explicitMemories.length}
          onClose={handleClose}
          activeSystem={activeSystem}
          onOpenRigSelector={() => navigate("/rigs")}
          quota={wattQuota.isUnlimited ? null : {
            isUnlimited: wattQuota.isUnlimited,
            isExhausted: wattQuota.isExhausted,
            isNearLimit: wattQuota.isNearLimit,
            remaining: wattQuota.remaining ?? 0,
            limit: wattQuota.limit ?? 5,
            tier: wattQuota.tier,
          }}
        />
        <div className="flex-1 flex min-h-0 relative">
          {/* Sidebar */}
          {showSidebar && (
            <WattThreadList
              threads={threads}
              currentThreadId={currentThreadId}
              activeSystem={activeSystem}
              onSwitchThread={setCurrentThreadId}
              onNewThread={createNewThread}
              onRenameThread={handleRenameThread}
              onDeleteThread={handleDeleteThread}
              onPinThread={handlePinThread}
              onFolderChange={handleFolderChange}
              onDeleteAllThreads={handleDeleteAllThreads}
            />
          )}

          {/* Onboarding */}
          {onboardingMode && (
            <div className="flex-1 flex flex-col min-w-0">
              <WattOnboardingFlow onClose={onClose} intent={wattPageCtx?.intent ?? "planning"} />
            </div>
          )}

          {/* Chat area */}
          <div className="flex-1 flex flex-col min-w-0 relative overflow-hidden">
            {/* Offline queue indicator */}
            {pendingOfflineCount > 0 && (
              <div className="mx-5 mt-3 rounded-xl px-4 py-2.5 flex items-center gap-2.5" style={{ background: "rgba(200,134,10,0.05)", border: "1px solid rgba(200,134,10,0.1)" }}>
                <i className="ri-time-line text-xs" style={{ color: "#c8860a" }} />
                <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
                  <strong style={{ color: "#c8860a" }}>{pendingOfflineCount}</strong> question{pendingOfflineCount !== 1 ? "s" : ""} queued — will sync when online
                </p>
              </div>
            )}

            {/* Solar data auto-refreshes in background — no banner needed */}

            {/* ── Empty state: centered greeting + input as a single unit ── */}
            {!hasMessages ? (
              <div className="flex-1 flex flex-col items-center justify-center px-5 md:px-6 min-h-0 overflow-y-auto">
                <div className="flex-1 flex flex-col items-center justify-center w-full max-w-2xl mx-auto">
                  <WattEmpty
                    pageContext={pageCtx}
                    onSelectSuggestion={handleSend}
                    showGuestIntro={showGuestIntro}
                    onDismissGuestIntro={() => setShowGuestIntro(false)}
                    wattPageCtx={wattPageCtx}
                    onShowDataUsage={() => setShowDataUsage(true)}
                    onShowMemory={() => setShowMemoryManager(true)}
                  />
                  <div className="w-full mt-6">
                    <WattInput
                      onSend={handleSend}
                      onStop={handleStop}
                      isStreaming={isStreaming}
                      loading={loading}
                      pageContext={pageCtx}
                      isOffline={isOffline}
                      disabled={wattQuota.isExhausted}
                      isDarkBackground={true}
                      isConversationEmpty={!hasMessages}
                      typewriterSuggestions={smartSuggestions}
                      centeredMode={true}
                      rigName={activeSystem?.name}
                    />
                  </div>
                  {/* Quick suggestion pills — Claude-style */}
                  {smartSuggestions.length > 0 && (
                    <div className="mt-5 flex flex-wrap items-center justify-center gap-2 max-w-lg">
                      {smartSuggestions.slice(0, 4).map((s, i) => (
                        <button
                          key={i}
                          onClick={() => handleSend(s)}
                          className="px-3 py-1.5 rounded-full text-[11px] font-medium cursor-pointer transition-all whitespace-nowrap"
                          style={{
                            background: "rgba(255,255,255,0.04)",
                            border: "1px solid rgba(255,255,255,0.08)",
                            color: "rgba(255,255,255,0.4)",
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.background = "rgba(255,255,255,0.08)";
                            e.currentTarget.style.color = "rgba(255,255,255,0.6)";
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.background = "rgba(255,255,255,0.04)";
                            e.currentTarget.style.color = "rgba(255,255,255,0.4)";
                          }}
                        >
                          {s.length > 40 ? `${s.slice(0, 40)}...` : s}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <>
                {/* Messages */}
                <div className="flex-1 overflow-y-auto px-5 md:px-6 py-5 flex flex-col gap-4 min-h-0 watt-scroll relative">
                  {groupedMessages.map((item, i) => {
                    if (item.type === "separator") return <DateSeparator key={`sep_${i}`} label={item.label} />;
                    const { message, index } = item;
                    const lastUserMsg = message.role === "assistant"
                      ? messages.slice(0, index).filter((m) => m.role === "user").at(-1)?.content
                      : undefined;
                    return (
                      <WattMessage
                        key={message.ts}
                        message={message}
                        index={index}
                        isLast={index === messages.length - 1}
                        streamingText={message.streaming ? streamingText : undefined}
                        onRate={(rating) => handleRate(index, rating)}
                        onSelectFollowup={handleSend}
                        onAction={handleAction}
                        lastUserMessage={lastUserMsg}
                        transparencyReason={message.transparencyReason}
                        onForgetConversation={handleForgetConversation}
                      />
                    );
                  })}

                  {loading && !isStreaming && hasMessages && <TypingIndicator />}

                  {error && !showManualFallback && (
                    <ErrorBanner
                      error={error}
                      onRetry={() => {
                        const newRetry = retryCount + 1;
                        setRetryCount(newRetry);
                        if (newRetry >= 2) {
                          setShowManualFallback(true);
                          return;
                        }
                        setError(null);
                        const lastUserMsg = messages.filter((m) => m.role === "user").at(-1);
                        if (lastUserMsg) handleSend(lastUserMsg.content, lastUserMsg.imageUrl);
                      }}
                      onDismiss={() => { setError(null); setRetryCount(0); }}
                    />
                  )}

                  {/* Manual fallback panel after repeated errors */}
                  {showManualFallback && (
                    <WattManualFallback
                      actionLabel="find an answer"
                      steps={[
                        { step: "Check the community Q&A", detail: "Search your question at /community — thousands of answered questions from builders like you." },
                        { step: "Try the relevant calculator", detail: "Loads, MPPT, Cable Checker and Battery Bank calculators work fully offline at /loads and /mppt-sizer." },
                        { step: "Browse the electrical basics guide", detail: "Step-by-step explanations at /electrical-basics cover 90% of common questions." },
                        { step: "Post your question to the community", detail: "Share your rig details and your question at /community — members usually respond within a few hours." },
                      ]}
                      onDismiss={() => { setShowManualFallback(false); setError(null); setRetryCount(0); }}
                    />
                  )}

                  <div ref={chatEndRef} />

                  {/* Quota gate */}
                  {wattQuota.isExhausted && (
                    <QuotaGate onClose={handleClose} onAction={handleConversionAction} />
                  )}
                </div>

                <WattInput
                  onSend={handleSend}
                  onStop={handleStop}
                  isStreaming={isStreaming}
                  loading={loading}
                  pageContext={pageCtx}
                  isOffline={isOffline}
                  disabled={wattQuota.isExhausted}
                  rigName={activeSystem?.name}
                  isConversationEmpty={!hasMessages}
                  typewriterSuggestions={smartSuggestions}
                  centeredMode={false}
                />
              </>
            )}
          </div>

          {/* Artifacts panel */}
          {showArtifacts && (
            <WattArtifacts artifacts={allArtifacts} onClose={() => setShowArtifacts(false)} />
          )}
        </div>

        {/* Action feedback toast */}
        {actionFeedback && (
          <div className="absolute bottom-20 left-1/2 -translate-x-1/2 px-4 py-2 rounded-xl text-xs font-bold" style={{ background: "rgba(34,197,94,0.1)", color: "var(--color-success)", border: "1px solid rgba(34,197,94,0.2)" }}>
            <i className="ri-check-line mr-1.5" />{actionFeedback}
          </div>
        )}
        {actionInProgress && (
          <div className="absolute bottom-20 left-1/2 -translate-x-1/2 px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)", border: "1px solid var(--color-surface-border)" }}>
            <div className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin" />
            Working...
          </div>
        )}
      </WattShell>

      {showMemoryManager && <WattMemoryManager onClose={() => setShowMemoryManager(false)} />}
      {showDataUsage && <WattDataUsage onClose={() => setShowDataUsage(false)} />}
    </>
  );
}

/* ── Seasonal solar map: compute per-season generation with full physics derating ──
 * Uses real ERA5 PSH values from the rig snapshot when available (same source as
 * the dashboard Season Overview cards) so Watt quotes consistent numbers.
 */
function computeSeasonalSolarMap(
  system: ReturnType<typeof getActiveSystem>,
  locationProfile: LocationProfile | null,
  allSeasonsData?: Record<string, { psh: number; tempMeanC?: number | null }> | null,
): Record<string, number> {
  const map: Record<string, number> = { summer: 0, autumn: 0, winter: 0, spring: 0 };
  if (!system) return map;

  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
  // Only count arrays linked to a solar-capable charge controller — unlinked = 0W
  const allArrays = (ai?.solarArrays ?? []).filter((a) => a.isActive !== false);
  const allControllers = ai?.chargeControllers ?? [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const arrays = filterLinkedSolarArrays(allArrays as any, allControllers as any);
  if (arrays.length === 0) return map;

  const lat = locationProfile?.lat ?? null;
  const avgSunHours = locationProfile?.avgSunHours ?? 5;

  // Prefer real ERA5 PSH from seasonal data snapshot; fall back to rough multipliers
  const seasonPshes: Record<string, number> = {
    summer: allSeasonsData?.summer?.psh ?? avgSunHours * 1.3,
    autumn: allSeasonsData?.autumn?.psh ?? avgSunHours * 0.7,
    winter: allSeasonsData?.winter?.psh ?? avgSunHours * 0.45,
    spring: allSeasonsData?.spring?.psh ?? avgSunHours * 0.85,
  };
  const seasonTemps: Record<string, number | null> = {
    summer: allSeasonsData?.summer?.tempMeanC ?? (locationProfile?.realTempMeanC != null ? locationProfile.realTempMeanC + 8 : null),
    autumn: allSeasonsData?.autumn?.tempMeanC ?? (locationProfile?.realTempMeanC != null ? locationProfile.realTempMeanC - 4 : null),
    winter: allSeasonsData?.winter?.tempMeanC ?? (locationProfile?.realTempMeanC != null ? locationProfile.realTempMeanC - 12 : null),
    spring: allSeasonsData?.spring?.tempMeanC ?? (locationProfile?.realTempMeanC != null ? locationProfile.realTempMeanC + 2 : null),
  };

  for (const season of ["summer", "autumn", "winter", "spring"] as const) {
    const psh = seasonPshes[season];
    let totalSolarWh = 0;
    for (const arr of arrays) {
      const arrW = (arr.wattsPerPanel ?? 0) * (arr.qty ?? 1);
      if (arrW <= 0) continue;
      const result = computeArrayDerating(
        {
          wattsPerPanel: arr.wattsPerPanel,
          qty: arr.qty,
          voc: arr.voc,
          vmp: arr.vmp,
          isc: arr.isc,
          imp: arr.imp,
          seriesCount: arr.seriesCount ?? 1,
          parallelCount: arr.parallelCount ?? 1,
          panelTechnology: (arr.panelTechnology as PanelTechnology) ?? "perc",
          mountType: arr.mountType ?? "standoff-brackets",
          tiltAngle: arr.tiltAngle,
          azimuth: arr.azimuth,
          shadeRisk: arr.shadeRisk ?? "light",
          soilingLevel: arr.soilingLevel ?? "average",
          panelAge: arr.panelAge ?? "new",
        },
        {
          systemType: system.type ?? "van",
          latitude: lat,
          avgSunHours: psh,
          seasonScenario: season as "summer" | "autumn" | "winter" | "spring",
          realTempMeanC: seasonTemps[season],
          systemVoltage: system.voltage,
        },
      );
      // realisticKwh is in kWh — convert to Wh
      totalSolarWh += Math.round(result.realisticKwh * 1000);
    }
    map[season] = totalSolarWh;
  }
  return map;
}