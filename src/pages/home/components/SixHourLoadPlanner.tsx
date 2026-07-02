/**
 * SixHourLoadPlanner — Dashboard "Next 6 Hours" power command centre
 *
 * Features:
 *   - Rolling [now-1h, now+6h] window of loads from seasonal plan
 *   - Drag-to-reschedule: grab a bar and slide it left/right
 *   - Skip loads with one tap (undo available for 8s)
 *   - Overrides stored in Supabase (sync across devices) with localStorage fallback
 *   - Battery SOC projection line: "Battery ~X% by Ypm"
 *   - Solar mini-strip showing production for the window
 *   - Smart suggestions based on solar + battery state
 */

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import type { RigBriefingState } from "@/hooks/useRigBriefing";
import type { LoadItem } from "@/pages/rig-hub/loads/data";
import type { SeasonKey } from "@/lib/seasonDetect";
import { fmtHour } from "@/components/feature/wizard/loads/utils";
import { useLoadScheduleOverrides } from "@/hooks/useLoadScheduleOverrides";
import { useRigTime } from "@/hooks/useRigTime";
import { computeRemainingLoadWh } from "@/components/feature/DarkMonitorDashboard";

// ── Types ─────────────────────────────────────────────────────────────────────

interface WindowedLoad {
  id: string;
  label: string;
  icon: string;
  watts: number;
  color: string;
  type: "dc" | "ac";
  startHour: number;
  endHour: number;
  isAlwaysOn: boolean;
  state: "past" | "running" | "future";
  isOverridden?: boolean;
  segmentIndex?: number;
  segmentCount?: number;
}

interface SocProjectionPoint {
  hour: number;         // absolute 0-24 (may wrap)
  displayHour: number;  // hour for display (0-24)
  soc: number;          // 0-100
}

interface SmartSuggestion {
  id: string;
  icon: string;
  text: string;
  severity: "info" | "warning" | "success";
}

// ── Load icon map ──────────────────────────────────────────────────────────────

function iconForLoad(label: string): string {
  const l = label.toLowerCase();
  if (l.includes("fridge") || l.includes("cool")) return "ri-temp-cold-line";
  if (l.includes("light") || l.includes("lamp") || l.includes("led")) return "ri-lightbulb-line";
  if (l.includes("fan") || l.includes("vent")) return "ri-windy-line";
  if (l.includes("heat") || l.includes("diesel")) return "ri-fire-line";
  if (l.includes("pump") || l.includes("water")) return "ri-drop-line";
  if (l.includes("tv") || l.includes("screen")) return "ri-tv-line";
  if (l.includes("laptop") || l.includes("computer")) return "ri-computer-line";
  if (l.includes("coffee") || l.includes("kettle")) return "ri-cup-line";
  if (l.includes("phone") || l.includes("charg")) return "ri-smartphone-line";
  if (l.includes("router") || l.includes("wifi") || l.includes("starlink")) return "ri-wifi-line";
  if (l.includes("air") || l.includes("ac ")) return "ri-snowflake-line";
  if (l.includes("micro") || l.includes("cook") || l.includes("induct") || l.includes("fryer")) return "ri-restaurant-line";
  return "ri-plug-line";
}

const LOAD_COLORS = [
  "#e67e22", "#e74c3c", "#2ecc71", "#3498db", "#9b59b6",
  "#1abc9c", "#f39c12", "#e91e63", "#00bcd4", "#8bc34a",
];
function colorForLoad(idx: number): string { return LOAD_COLORS[idx % LOAD_COLORS.length]; }

function isAlwaysOnLoad(label: string): boolean {
  const l = label.toLowerCase();
  // Starlink is NOT always-on — it has scheduled hours and should appear as a scheduled bar
  return l.includes("fridge") || l.includes("router") || l.includes("wifi") ||
    l.includes("bilge") || l.includes("vhf") ||
    l.includes("security") || l.includes("gps");
}

function projectLoadToHours(load: LoadItem): Array<{ startHour: number; endHour: number }> {
  // Explicit scheduledSegments from the load planner take priority over heuristics
  if (load.scheduledSegments && load.scheduledSegments.length > 0) {
    return load.scheduledSegments;
  }
  const label = load.label.toLowerCase();
  const hrs = load.hoursPerDay;
  if (isAlwaysOnLoad(load.label) || hrs >= 22) return [{ startHour: 0, endHour: 24 }];
  if (label.includes("heater") || label.includes("heat")) return [{ startHour: 18, endHour: (18 + hrs) % 24 }];
  if (label.includes("ac ") || label.includes("air con") || label.includes("cool")) return [{ startHour: 11, endHour: (11 + hrs) % 24 }];
  if (label.includes("light") || label.includes("lamp") || label.includes("led")) return [{ startHour: 19, endHour: (19 + hrs) % 24 }];
  if (label.includes("coffee") || label.includes("kettle") || label.includes("toast")) return [{ startHour: 7, endHour: (7 + hrs) % 24 }];
  if (label.includes("micro") || label.includes("induct") || label.includes("fryer")) return [{ startHour: 18, endHour: (18 + hrs) % 24 }];
  if (label.includes("tv") || label.includes("screen") || label.includes("projector")) return [{ startHour: 19, endHour: (19 + hrs) % 24 }];
  if (label.includes("laptop") || label.includes("computer")) return [{ startHour: 8, endHour: (8 + hrs) % 24 }];
  if (label.includes("pump") || label.includes("water")) return [{ startHour: 7, endHour: (7 + hrs) % 24 }];
  if (label.includes("phone") || label.includes("charg")) return [{ startHour: 21, endHour: (21 + hrs) % 24 }];
  if (label.includes("fan") || label.includes("vent")) return [{ startHour: 21, endHour: (21 + hrs) % 24 }];
  return [{ startHour: 8, endHour: Math.min(24, 8 + hrs) }];
}

function overlapsWindow(sh: number, eh: number, ws: number, we: number): boolean {
  const wrapsLoad = eh < sh;
  const wrapsWin = we < ws;
  if (!wrapsLoad && !wrapsWin) return sh < we && eh > ws;
  if (wrapsLoad) return sh < we || eh > ws;
  return overlapsWindow(sh, eh, ws, 24) || overlapsWindow(sh, eh, 0, we);
}

function getLoadState(sh: number, eh: number, now: number): "past" | "running" | "future" {
  const wraps = eh < sh;
  if (wraps) {
    if (now >= sh || now < eh) return "running";
    if (now < sh && now >= eh) return "past";
    return "future";
  }
  if (now >= eh) return "past";
  if (now >= sh) return "running";
  return "future";
}

function hourToPct(hour: number, ws: number, we: number): number {
  const span = we > ws ? we - ws : (24 - ws) + we;
  let h = hour;
  if (hour < ws && we < ws) h += 24;
  const offset = h - ws;
  return Math.max(0, Math.min(100, (offset / span) * 100));
}

function clampToWindow(hour: number, ws: number, we: number): number {
  if (we > ws) return Math.max(ws, Math.min(we, hour));
  if (hour >= ws) return Math.min(24, hour);
  return Math.min(we, hour);
}

// ── Drag state ────────────────────────────────────────────────────────────────

interface DragState {
  loadId: string;
  trackEl: HTMLDivElement;
  startX: number;
  origStartHour: number;
  origEndHour: number;
  duration: number;
}

// ── Component ─────────────────────────────────────────────────────────────────

interface Props {
  briefing: RigBriefingState;
}

export default function SixHourLoadPlanner({ briefing }: Props) {
  const navigate = useNavigate();
  const { rig, loadProfile, solarHourlyToday, panelWatts, latestSoc, batteryWh, standbyActive, standbyLoadsCount } = briefing;

  const rigTime = useRigTime(briefing.locationProfile?.timezone ?? null);
  const nowHour = rigTime.hourFloat;

  const {
    overrides,
    upsertOverride,
    removeOverride,
    resetAll,
    isSkipped,
    getReschedule,
  } = useLoadScheduleOverrides(rig?.id ?? null);

  const [undoLoad, setUndoLoad] = useState<{ id: string; label: string } | null>(null);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Drag state
  const dragRef = useRef<DragState | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverride, setDragOverride] = useState<{ loadId: string; sh: number; eh: number } | null>(null);

  // (tick handled by useRigTime — no manual interval needed)

  const windowStart = useMemo(() => { const r = nowHour - 1; return r < 0 ? r + 24 : r; }, [nowHour]);
  const windowEnd = useMemo(() => { const r = nowHour + 6; return r >= 24 ? r - 24 : r; }, [nowHour]);

  // Current season
  const currentSeason = useMemo((): SeasonKey => {
    const lat = briefing.locationProfile?.lat ?? -33;
    const m = new Date().getMonth() + 1;
    const isN = lat > 0;
    if (isN) {
      if (m >= 3 && m <= 5) return "spring";
      if (m >= 6 && m <= 8) return "summer";
      if (m >= 9 && m <= 11) return "autumn";
      return "winter";
    } else {
      if (m >= 3 && m <= 5) return "autumn";
      if (m >= 6 && m <= 8) return "winter";
      if (m >= 9 && m <= 11) return "spring";
      return "summer";
    }
  }, [briefing.locationProfile?.lat]);

  // Build windowed loads — in standby mode, only show standby loads
  const windowedLoads = useMemo<WindowedLoad[]>(() => {
    if (!loadProfile) return [];

    // Determine which load IDs are active in standby
    const standbyOverrides = loadProfile.standbyOverrides ?? {};
    const inverterOff = loadProfile.inverterOffInStandby ?? true;

    const items: Array<{ item: LoadItem; type: "dc" | "ac" }> = [
      ...(loadProfile.dcLoads ?? []).filter(l => l.enabled).map(l => ({ item: l, type: "dc" as const })),
      ...(loadProfile.acLoads ?? []).filter(l => l.enabled).map(l => ({ item: l, type: "ac" as const })),
    ];
    const result: WindowedLoad[] = [];
    let colorIdx = 0;
    for (const { item, type } of items) {
      // In standby mode, only show loads that are on in standby
      if (standbyActive) {
        // If inverter is off, skip AC loads
        if (inverterOff && type === "ac") continue;
        // Check standby overrides — if explicitly set to 0 hours, skip
        const override = standbyOverrides[item.id];
        if (override && !override.enabled) continue;
        if (override && typeof override.hoursPerDay === "number" && override.hoursPerDay === 0) continue;
        // If no override and not always-on, skip non-essential loads
        if (!override && !isAlwaysOnLoad(item.label)) continue;
      }

      if (isSkipped(item.id)) continue;
      const segments = projectLoadToHours(item);
      const rescheduled = getReschedule(item.id);
      const alwaysOn = isAlwaysOnLoad(item.label);
      const loadColor = colorForLoad(colorIdx++);

      for (let segIdx = 0; segIdx < segments.length; segIdx++) {
        let { startHour, endHour } = segments[segIdx];
        // Only apply single-override to single-segment loads (drag reschedule)
        if (rescheduled && segments.length === 1) {
          startHour = rescheduled.newStartHour;
          endHour = rescheduled.newEndHour;
        }
        if (!alwaysOn && !overlapsWindow(startHour, endHour, windowStart, windowEnd)) continue;
        const state = getLoadState(startHour, endHour, nowHour);
        result.push({
          id: item.id,
          label: item.label,
          icon: iconForLoad(item.label),
          watts: item.watts,
          color: loadColor,
          type,
          startHour,
          endHour,
          isAlwaysOn: alwaysOn,
          state,
          isOverridden: !!rescheduled,
          segmentIndex: segIdx,
          segmentCount: segments.length,
        });
      }
    }
    return result.sort((a, b) => {
      const o = { running: 0, future: 1, past: 2 };
      if (o[a.state] !== o[b.state]) return o[a.state] - o[b.state];
      return a.startHour - b.startHour;
    });
  }, [loadProfile, overrides, nowHour, windowStart, windowEnd, isSkipped, getReschedule, standbyActive]);

  // ── Battery SOC projection ────────────────────────────────────────────────
  const socProjection = useMemo<SocProjectionPoint[]>(() => {
    if (latestSoc === null || !batteryWh) return [];
    const startSoc = latestSoc;
    const points: SocProjectionPoint[] = [];
    const STEP = 0.5; // 30-min intervals
    const totalSpan = windowEnd > windowStart ? windowEnd - windowStart : (24 - windowStart) + windowEnd;
    const steps = Math.ceil(totalSpan / STEP);

    let soc = startSoc;
    for (let i = 0; i <= steps; i++) {
      const rawHour = windowStart + i * STEP;
      const displayHour = rawHour >= 24 ? rawHour - 24 : rawHour;

      // Solar contribution at this hour
      const solarSlotIdx = Math.floor(displayHour) % 24;
      const solarW = solarHourlyToday[solarSlotIdx]?.solarW ?? 0;
      const solarWh = solarW * STEP;

      // Load contribution at this hour
      let loadW = 0;
      for (const load of windowedLoads) {
        const sh = load.startHour;
        const eh = load.endHour;
        const wraps = eh < sh;
        let active = false;
        if (wraps) {
          active = displayHour >= sh || displayHour < eh;
        } else {
          active = displayHour >= sh && displayHour < eh;
        }
        if (active) loadW += load.watts;
      }
      const loadWh = loadW * STEP;

      // Net delta
      const netWh = solarWh - loadWh;
      const socDelta = (netWh / batteryWh) * 100;
      soc = Math.max(0, Math.min(100, soc + socDelta));

      points.push({ hour: rawHour, displayHour, soc: Math.round(soc * 10) / 10 });
    }
    return points;
  }, [latestSoc, batteryWh, windowStart, windowEnd, windowedLoads, solarHourlyToday]);

  // ── Remaining load today (same computation as both dashboards) ──────────
  const remainingLoadTodayWh = useMemo(() => {
    if (!loadProfile) return null;
    const nowH = Math.floor(nowHour);
    return computeRemainingLoadWh(loadProfile, nowH, briefing.dailyLoadWh);
  }, [loadProfile, nowHour, briefing.dailyLoadWh]);

  // Projection chip: SOC at ~8pm tonight (or end of window if 8pm not in window)
  const projectionChip = useMemo(() => {
    if (socProjection.length < 2) return null;
    const last = socProjection[socProjection.length - 1];
    const eveTarget = 20; // 8pm = hour 20
    // Find the point closest to 8pm within the window
    const evePoint = socProjection.find(p => Math.abs(p.displayHour - eveTarget) < 0.4);
    const target = evePoint ?? last;
    const hour = target.displayHour;
    const label = (() => {
      const h = Math.floor(hour);
      const ampm = h >= 12 ? "pm" : "am";
      const hr = h % 12 || 12;
      return `${hr}${ampm}`;
    })();
    return {
      soc: Math.round(target.soc),
      label,
      isLow: target.soc < 25,
      isGood: target.soc >= 60,
    };
  }, [socProjection]);

  // Smart suggestions
  const suggestions = useMemo<SmartSuggestion[]>(() => {
    const list: SmartSuggestion[] = [];
    if (solarHourlyToday.length > 0) {
      const ni = Math.floor(nowHour);
      const solarNow = solarHourlyToday[ni]?.solarW ?? 0;
      const solar2h = solarHourlyToday[Math.min(ni + 2, 23)]?.solarW ?? 0;
      if (solarNow > 100 && solar2h < solarNow * 0.3) {
        list.push({ id: "solar-drop", icon: "ri-sun-foggy-line", text: `Solar dropping fast — ${Math.round(solarNow)}W now, ~${Math.round(solar2h)}W in 2h. Run high-draw loads now.`, severity: "warning" });
      }
    }
    if (latestSoc !== null && latestSoc < 30) {
      const heavy = windowedLoads.filter(l => l.watts > 300 && l.state === "future");
      if (heavy.length > 0) {
        list.push({ id: "low-bat", icon: "ri-battery-low-line", text: `Battery at ${Math.round(latestSoc)}%. ${heavy[0].label} (${heavy[0].watts}W) is scheduled — consider skipping.`, severity: "warning" });
      }
    }
    if (projectionChip?.isLow) {
      list.push({ id: "proj-low", icon: "ri-battery-line", text: `Projected ${projectionChip.soc}% by ${projectionChip.label} — limit high-draw loads tonight.`, severity: "warning" });
    }
    const quiet = windowedLoads.filter(l => l.state === "future" && l.watts > 50 && l.startHour <= nowHour + 2);
    if (quiet.length === 0 && latestSoc !== null && latestSoc >= 60) {
      list.push({ id: "all-good", icon: "ri-check-double-line", text: `All quiet for the next 2h. Battery at ${Math.round(latestSoc)}%. Good time to run high-draw loads.`, severity: "success" });
    }
    return list.slice(0, 2);
  }, [windowedLoads, solarHourlyToday, latestSoc, nowHour, projectionChip]);

  // ── Skip / undo ───────────────────────────────────────────────────────────
  const skipLoad = useCallback((loadId: string, label: string) => {
    upsertOverride({ loadId, action: "skip" });
    setUndoLoad({ id: loadId, label });
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    undoTimerRef.current = setTimeout(() => setUndoLoad(null), 8000);
  }, [upsertOverride]);

  const undoSkip = useCallback((loadId: string) => {
    removeOverride(loadId, "skip");
    setUndoLoad(null);
  }, [removeOverride]);

  // ── Drag-to-reschedule ────────────────────────────────────────────────────
  const handleDragStart = useCallback(
    (e: React.MouseEvent | React.TouchEvent, load: WindowedLoad, trackEl: HTMLDivElement) => {
      if (load.state === "past") return;
      const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
      dragRef.current = {
        loadId: load.id,
        trackEl,
        startX: clientX,
        origStartHour: load.startHour,
        origEndHour: load.endHour,
        duration: load.endHour >= load.startHour
          ? load.endHour - load.startHour
          : (24 - load.startHour) + load.endHour,
      };
      setDraggingId(load.id);
    },
    []
  );

  useEffect(() => {
    const onMove = (e: MouseEvent | TouchEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const clientX = "touches" in e ? (e as TouchEvent).touches[0].clientX : (e as MouseEvent).clientX;
      const rect = d.trackEl.getBoundingClientRect();
      const trackW = rect.width;
      if (trackW === 0) return;

      const span = windowEnd > windowStart ? windowEnd - windowStart : (24 - windowStart) + windowEnd;
      const hoursPerPx = span / trackW;
      const deltaX = clientX - d.startX;
      const deltaHours = deltaX * hoursPerPx;

      // Snap to 30-min intervals
      const snapped = Math.round(deltaHours * 2) / 2;
      let newSh = d.origStartHour + snapped;
      let newEh = newSh + d.duration;

      // Wrap to 0-24 range
      newSh = ((newSh % 24) + 24) % 24;
      newEh = ((newEh % 24) + 24) % 24;

      setDragOverride({ loadId: d.loadId, sh: newSh, eh: newEh });
    };

    const onUp = async () => {
      const d = dragRef.current;
      if (!d) return;
      if (dragOverride && dragOverride.loadId === d.loadId) {
        // Only save if meaningfully moved (>= 30min)
        const origSh = d.origStartHour;
        const diff = Math.abs(dragOverride.sh - origSh);
        if (diff >= 0.5) {
          await upsertOverride({
            loadId: d.loadId,
            action: "reschedule",
            originalStartHour: d.origStartHour,
            originalEndHour: d.origEndHour,
            newStartHour: dragOverride.sh,
            newEndHour: dragOverride.eh,
          });
        }
      }
      dragRef.current = null;
      setDraggingId(null);
      setDragOverride(null);
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("mouseup", onUp);
    window.addEventListener("touchend", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("mouseup", onUp);
      window.removeEventListener("touchend", onUp);
    };
  }, [windowStart, windowEnd, dragOverride, upsertOverride]);

  // Window label
  const windowLabel = useMemo(() => {
    const fmt = (h: number) => {
      const ampm = h >= 12 ? "pm" : "am";
      const hr = Math.floor(h) % 12 || 12;
      const min = Math.round((h % 1) * 60);
      return min === 0 ? `${hr}${ampm}` : `${hr}:${min.toString().padStart(2, "0")}${ampm}`;
    };
    return `${fmt(windowStart)} — ${fmt(windowEnd)}`;
  }, [windowStart, windowEnd]);

  // ── Render ────────────────────────────────────────────────────────────────
  if (!loadProfile || (loadProfile.dcLoads.length === 0 && loadProfile.acLoads.length === 0)) {
    return (
      <div className="p-4 text-center space-y-3">
        <div className="w-10 h-10 flex items-center justify-center rounded-xl mx-auto" style={{ background: "var(--color-surface-muted)" }}>
          <i className="ri-plug-line text-lg" style={{ color: "var(--color-ink-faint)" }} />
        </div>
        <p className="text-sm font-semibold" style={{ color: "var(--color-ink-muted)" }}>No loads configured</p>
        <button onClick={() => navigate("/rigs")} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap" style={{ background: "var(--color-learn)", color: "#fff" }}>
          <i className="ri-settings-3-line" /> Set up loads
        </button>
      </div>
    );
  }

  const alwaysOnLoads = windowedLoads.filter(l => l.isAlwaysOn);
  const scheduledLoads = windowedLoads.filter(l => !l.isAlwaysOn);

  // SOC projection SVG
  const hasSocProjection = socProjection.length >= 2;
  const projectionSvg = hasSocProjection ? (() => {
    const minSoc = Math.min(...socProjection.map(p => p.soc));
    const maxSoc = Math.max(...socProjection.map(p => p.soc), 100);
    const socRange = maxSoc - Math.max(0, minSoc - 10);
    const h = 36;
    const pts = socProjection.map((p, i) => {
      const x = (i / (socProjection.length - 1)) * 100;
      const y = h - ((p.soc - Math.max(0, minSoc - 10)) / socRange) * h;
      return `${x},${y}`;
    }).join(" ");
    const isLow = minSoc < 25;
    return { pts, isLow, h };
  })() : null;

  return (
    <div className="p-4 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <div className="flex items-center gap-2">
            <i className="ri-time-line text-sm" style={{ color: "var(--color-ink-faint)" }} />
            <span className="text-[10px] font-bold" style={{ color: "var(--color-ink-faint)" }}>Next 6 hours</span>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full capitalize" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)", border: "1px solid var(--color-border)" }}>
              {currentSeason}
            </span>
          </div>
          <p className="text-xs font-bold mt-0.5" style={{ color: "var(--color-ink)" }}>{windowLabel}</p>
        </div>
        <div className="flex items-center gap-2">
          {overrides.length > 0 && (
            <button onClick={resetAll} className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-semibold cursor-pointer whitespace-nowrap" style={{ color: "var(--color-ink-faint)", background: "var(--color-surface-muted)", border: "1px solid var(--color-border)" }}>
              <i className="ri-refresh-line" /> Reset
            </button>
          )}
          <button onClick={() => navigate("/rigs")} className="text-[10px] font-bold cursor-pointer whitespace-nowrap" style={{ color: "var(--color-secondary)" }}>
            Manage →
          </button>
        </div>
      </div>

      {/* Smart suggestions */}
      {suggestions.length > 0 && (
        <div className="space-y-1.5">
          {suggestions.map(s => (
            <div
              key={s.id}
              className="flex items-start gap-2.5 px-3 py-2.5 rounded-xl"
              style={{
                background: s.severity === "warning" ? "color-mix(in srgb, var(--color-warning) 6%, var(--color-surface))" : s.severity === "success" ? "color-mix(in srgb, var(--color-success) 6%, var(--color-surface))" : "var(--color-surface-muted)",
                border: s.severity === "warning" ? "1px solid color-mix(in srgb, var(--color-warning) 18%, var(--color-border))" : s.severity === "success" ? "1px solid color-mix(in srgb, var(--color-success) 18%, var(--color-border))" : "1px solid var(--color-border)",
              }}
            >
              <i className={`${s.icon} text-sm flex-shrink-0 mt-0.5`} style={{ color: s.severity === "warning" ? "var(--color-warning)" : s.severity === "success" ? "var(--color-success)" : "var(--color-ink-faint)" }} />
              <p className="text-[10px] leading-relaxed flex-1 min-w-0" style={{ color: "var(--color-ink-muted)" }}>{s.text}</p>
            </div>
          ))}
        </div>
      )}

      {/* Timeline */}
      <div>
        {/* Time ruler */}
        <div className="relative h-5 mb-1">
          {Array.from({ length: 8 }).map((_, i) => {
            const rawH = windowStart + i;
            const dH = rawH >= 24 ? rawH - 24 : rawH;
            return (
              <span key={i} className="absolute text-[9px] font-bold transform -translate-x-1/2" style={{ left: `${(i / 7) * 100}%`, color: "var(--color-ink-faint)" }}>
                {fmtHour(dH)}
              </span>
            );
          })}
          {/* Now marker */}
          <div className="absolute top-0 bottom-0" style={{ left: `${hourToPct(nowHour, windowStart, windowEnd)}%`, transform: "translateX(-50%)", width: "2px", background: "var(--color-danger)" }} />
        </div>

        <div className="relative">
          {/* Past fade */}
          <div className="absolute top-0 bottom-0 left-0 z-20 pointer-events-none rounded-l-lg" style={{ width: `${Math.max(0, hourToPct(nowHour, windowStart, windowEnd))}%`, background: "linear-gradient(to right, rgba(0,0,0,0.06) 0%, transparent 100%)" }} />
          {/* Now line */}
          <div className="absolute top-0 bottom-0 z-20 pointer-events-none" style={{ left: `${hourToPct(nowHour, windowStart, windowEnd)}%`, width: "2px", background: "var(--color-danger)", transform: "translateX(-50%)" }} />

          {/* Always-on loads */}
          {alwaysOnLoads.length > 0 && (
            <div className="space-y-1 mb-2">
              {alwaysOnLoads.map(load => (
                <div key={load.id} className="flex items-center gap-2">
                  <div className="w-20 flex-shrink-0">
                    <div className="flex items-center gap-1"><i className={`${load.icon} text-[9px]`} style={{ color: load.color }} /><span className="text-[9px] font-semibold truncate" style={{ color: "var(--color-ink-faint)" }}>{load.label}</span></div>
                    <span className="text-[8px]" style={{ color: load.color }}>{load.watts}W</span>
                  </div>
                  <div className="flex-1 relative h-2.5">
                    <div className="absolute inset-0 rounded-full" style={{ background: load.color, opacity: 0.3, border: `1px dashed ${load.color}` }} />
                  </div>
                  <div className="w-5 flex-shrink-0" />
                </div>
              ))}
            </div>
          )}

          {/* Scheduled loads with drag */}
          {scheduledLoads.length > 0 && (
            <div className="space-y-1">
              {scheduledLoads.map(load => {
                const isDragging = draggingId === load.id;
                let sh = load.startHour;
                let eh = load.endHour;
                if (isDragging && dragOverride) { sh = dragOverride.sh; eh = dragOverride.eh; }

                const cStart = clampToWindow(sh, windowStart, windowEnd);
                const cEnd = clampToWindow(eh, windowStart, windowEnd);
                const leftPct = hourToPct(cStart, windowStart, windowEnd);
                const rightPct = hourToPct(cEnd, windowStart, windowEnd);
                const widthPct = Math.max(rightPct - leftPct, 3);
                const isPast = load.state === "past" && !isDragging;
                // Disable drag for multi-segment loads (override system only supports one window)
                const canDrag = load.state !== "past" && (load.segmentCount ?? 1) <= 1;

                let trackRef: HTMLDivElement | null = null;

                return (
                  <div key={`${load.id}-seg-${load.segmentIndex ?? 0}`} className="flex items-center gap-2">
                    {/* Label */}
                    <div className="w-20 flex-shrink-0">
                      <div className="flex items-center gap-1 min-w-0">
                        <i className={`${load.icon} text-[9px] flex-shrink-0`} style={{ color: isPast ? "var(--color-ink-faint)" : load.color }} />
                        <span className="text-[9px] font-semibold truncate" style={{ color: isPast ? "var(--color-ink-faint)" : "var(--color-ink-muted)" }}>{load.label}</span>
                        {(load.segmentCount ?? 1) > 1 && (
                          <span className="text-[7px] font-bold px-1 rounded-full flex-shrink-0" style={{ background: `${load.color}25`, color: load.color }}>
                            {load.segmentIndex! + 1}/{load.segmentCount}
                          </span>
                        )}
                        {load.state === "running" && <span className="w-1.5 h-1.5 rounded-full flex-shrink-0 animate-pulse" style={{ background: "var(--color-success)" }} />}
                      </div>
                      <span className="text-[8px]" style={{ color: isPast ? "var(--color-ink-faint)" : load.color }}>{load.watts}W{load.isOverridden ? " ✎" : ""}</span>
                    </div>

                    {/* Track — drag target */}
                    <div
                      className="flex-1 relative h-5 select-none"
                      ref={el => { trackRef = el; }}
                    >
                      {/* Background */}
                      <div className="absolute inset-0 rounded-md" style={{ background: "var(--color-surface-muted)" }} />

                      {/* Bar */}
                      <div
                        className="absolute top-0 h-full rounded-md transition-colors"
                        style={{
                          left: `${leftPct}%`,
                          width: `${widthPct}%`,
                          background: isPast ? `${load.color}40` : load.color,
                          opacity: isPast ? 0.4 : isDragging ? 0.85 : 1,
                          cursor: canDrag ? (isDragging ? "grabbing" : "grab") : "default",
                          boxShadow: isDragging ? `0 2px 8px ${load.color}50` : "none",
                          transition: isDragging ? "none" : "all 0.15s ease",
                          userSelect: "none",
                        }}
                        onMouseDown={canDrag ? (e) => {
                          if (trackRef) handleDragStart(e, load, trackRef);
                        } : undefined}
                        onTouchStart={canDrag ? (e) => {
                          if (trackRef) handleDragStart(e, load, trackRef);
                        } : undefined}
                      >
                        {load.state === "running" && !isDragging && (
                          <span className="absolute inset-0 flex items-center justify-center text-[8px] font-bold text-white z-10 pointer-events-none">NOW</span>
                        )}
                        {isPast && widthPct > 8 && (
                          <span className="absolute inset-0 flex items-center justify-center text-[7px] font-bold z-10 pointer-events-none" style={{ color: "var(--color-ink-faint)" }}>done</span>
                        )}
                        {isDragging && (
                          <span className="absolute inset-0 flex items-center justify-center text-[8px] font-bold text-white z-10 pointer-events-none">
                            {fmtHour(dragOverride?.sh ?? sh)}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Skip button */}
                    <div className="w-5 flex-shrink-0 flex items-center justify-center">
                      {!isPast && (
                        <button
                          onClick={() => skipLoad(load.id, load.label)}
                          className="w-4 h-4 flex items-center justify-center rounded cursor-pointer transition-all hover:opacity-100 opacity-40"
                          style={{ color: "var(--color-ink-faint)" }}
                          title={`Skip ${load.label} today`}
                        >
                          <i className="ri-close-line text-[10px]" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {scheduledLoads.length === 0 && alwaysOnLoads.length === 0 && (
            <p className="text-center text-xs py-4" style={{ color: "var(--color-ink-faint)" }}>No loads in this window</p>
          )}
        </div>
      </div>

      {/* Solar mini strip */}
      {panelWatts > 0 && solarHourlyToday.length > 0 && (
        <div>
          <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>
            <i className="ri-sun-line mr-0.5" /> Solar
          </p>
          <div className="relative h-6 flex gap-px overflow-hidden rounded-md">
            {Array.from({ length: 7 }).map((_, i) => {
              const hr = Math.floor(windowStart + i);
              const slot = solarHourlyToday[hr % 24];
              const solarW = slot?.solarW ?? 0;
              const heightPct = Math.min(100, (solarW / panelWatts) * 100);
              return (
                <div key={i} className="flex-1 flex items-end rounded-sm overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
                  <div className="w-full rounded-sm" style={{ height: `${heightPct}%`, background: heightPct > 0 ? "var(--color-warning)" : "transparent", opacity: 0.6, minHeight: heightPct > 0 ? "2px" : undefined }} />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Battery SOC bar */}
      {latestSoc !== null && batteryWh > 0 && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)" }}>
          <i className="ri-battery-2-charge-line text-sm" style={{ color: latestSoc >= 60 ? "var(--color-success)" : latestSoc >= 30 ? "var(--color-warning)" : "var(--color-danger)" }} />
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between mb-0.5">
              <span className="text-[10px] font-bold" style={{ color: "var(--color-ink)" }}>Battery {Math.round(latestSoc)}%</span>
              <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>~{Math.round(batteryWh * (latestSoc / 100))}Wh available</span>
            </div>
            <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--color-border)" }}>
              <div className="h-full rounded-full transition-all" style={{ width: `${latestSoc}%`, background: latestSoc >= 60 ? "var(--color-success)" : latestSoc >= 30 ? "var(--color-warning)" : "var(--color-danger)" }} />
            </div>
          </div>
        </div>
      )}

      {/* Undo toast */}
      {undoLoad && (
        <div className="flex items-center justify-between px-3 py-2.5 rounded-xl" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
          <span className="text-[10px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>
            <i className="ri-close-circle-line mr-1" style={{ color: "var(--color-ink-faint)" }} />
            {undoLoad.label} skipped today
          </span>
          <button onClick={() => undoSkip(undoLoad.id)} className="text-[10px] font-bold cursor-pointer whitespace-nowrap" style={{ color: "var(--color-learn)" }}>
            Undo
          </button>
        </div>
      )}

      {/* Footer stats */}
      <div className="flex items-center gap-3 pt-1 border-t flex-wrap" style={{ borderColor: "var(--color-border)" }}>
        <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
          <span className="font-bold" style={{ color: "var(--color-ink-muted)" }}>{windowedLoads.filter(l => l.state === "running").length}</span> running
        </span>
        <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
          <span className="font-bold" style={{ color: "var(--color-ink-muted)" }}>{windowedLoads.filter(l => l.state === "future").length}</span> upcoming
        </span>
        {remainingLoadTodayWh !== null && remainingLoadTodayWh > 0 && (
          <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
            <i className="ri-plug-2-line mr-0.5" />{Math.round(remainingLoadTodayWh)}Wh left today
          </span>
        )}
        {overrides.length > 0 && (
          <span className="text-[10px]" style={{ color: "var(--color-warning)" }}>
            <i className="ri-edit-2-line mr-0.5" />{overrides.length} override{overrides.length !== 1 ? "s" : ""} today
          </span>
        )}
        {draggingId && (
          <span className="text-[10px] font-semibold" style={{ color: "var(--color-learn)" }}>
            <i className="ri-drag-move-2-line mr-0.5" /> Drag to reschedule
          </span>
        )}
      </div>
    </div>
  );
}