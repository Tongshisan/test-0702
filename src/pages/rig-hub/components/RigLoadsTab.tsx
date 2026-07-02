/**
 * RigLoadsTab — Uses LoadPlannerRig (V2 system) for the rig hub loads tab.
 *
 * Clean, decoupled from the wizard internals. Loads are stored as LoadInstance[]
 * and persisted to load_profiles via Supabase.
 */

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { type OffGridSystem, SYSTEM_TYPE_META } from "@/lib/systemData";
import { supabase } from "@/lib/supabase";
import { type SeasonKey } from "@/lib/seasonDetect";
import LoadPlannerRig from "@/components/feature/loadPlannerV2/LoadPlannerRig";
import { type LoadInstance } from "@/components/feature/loadPlannerV2/types";
import { loadItemsToInstances, instancesToLoadItems } from "@/components/feature/loadPlannerV2/bridge";
import { type StandbyOverride } from "@/pages/rig-hub/loads/data";
import StandbyConfigModal from "@/pages/rig-hub/loads/components/StandbyConfigModal";
import AILoadAssistant, { type LoadSuggestion } from "@/pages/rig-hub/loads/components/AILoadAssistant";
import AskWattTabSection from "./AskWattTabSection";
import RigTabShell from "./RigTabShell";
import PageHelpDrawer, { HelpButton } from "@/components/feature/PageHelpDrawer";
import { RIG_HUB_TAB_HELP } from "./RigHubHelpTab";
import { computeParasiticDraw } from "@/lib/parasiticDraw";

interface Props {
  system: OffGridSystem;
  loadProfile: import("@/pages/rig-hub/loads/data").SavedLoadProfile | null;
  locationProfile?: import("@/lib/systemData").LocationProfile | null;
  /** Active season from dashboard — keeps Loads tab and Power Planner in sync with Season Overview */
  activeSeason?: import("@/lib/seasonDetect").SeasonKey;
  /** Called when the real concurrent peak changes — for inverter/battery sizing */
  onPeakChange?: (peakW: number) => void;
  /** AC-only concurrent peak from Power Planner — time-aware */
  acConcurrentPeakW?: number;
  totalConcurrentPeakW?: number;
  /** Sum of all enabled AC loads regardless of scheduling — worst-case unscheduled peak */
  acUnscheduledPeakW?: number;
  /** Optional callback when loads change (for wizard integration) */
  onLoadsChange?: (loads: LoadInstance[]) => void;
}

export default function RigLoadsTab({ system, loadProfile, locationProfile, activeSeason, onPeakChange, acConcurrentPeakW, acUnscheduledPeakW, totalConcurrentPeakW, onLoadsChange }: Props) {
  const meta = SYSTEM_TYPE_META[system.type];
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [loads, setLoads] = useState<LoadInstance[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [profileId, setProfileId] = useState<string | null>(null);
  const [standbyOverrides, setStandbyOverrides] = useState<Record<string, StandbyOverride>>({});
  const [inverterOffInStandby, setInverterOffInStandby] = useState(true);
  const [standbyModalOpen, setStandbyModalOpen] = useState(false);
  const [aiAssistantOpen, setAiAssistantOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const helpContent = RIG_HUB_TAB_HELP.loads;

  // Auto-open standby modal when ?standby=1 is in the URL (e.g. from dashboard Configure button)
  useEffect(() => {
    if (searchParams.get("standby") === "1") {
      setStandbyModalOpen(true);
      // Clear the param so refresh doesn't reopen
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.delete("standby");
        return next;
      }, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  // Use a ref for the external callback so handleLoadsChange stays stable
  const onLoadsChangeRef = useRef(onLoadsChange);
  onLoadsChangeRef.current = onLoadsChange;

  // Seasons from location profile
  const selectedSeasons = useMemo((): SeasonKey[] => {
    const raw = locationProfile?.selectedSeasons ?? [];
    const valid = (Array.isArray(raw) ? raw : []).filter((s): s is SeasonKey =>
      ["summer", "autumn", "winter", "spring"].includes(s as string)
    );
    return valid.length > 0 ? valid : ["summer", "autumn", "winter", "spring"];
  }, [locationProfile?.selectedSeasons]);

  const sunHours = locationProfile?.avgSunHours ?? 5;
  const autonomyDays = locationProfile?.autonomyDays ?? 2;

  // Load from Supabase or props
  useEffect(() => {
    const load = async () => {
      if (!user) {
        if (loadProfile) {
          setLoads(loadItemsToInstances(loadProfile.dcLoads, loadProfile.acLoads));
          setProfileId(loadProfile.id);
          setStandbyOverrides(loadProfile.standbyOverrides ?? {});
          setInverterOffInStandby(loadProfile.inverterOffInStandby ?? true);
        }
        setLoading(false);
        return;
      }
      try {
        const { data: rows } = await supabase
          .from("load_profiles")
          .select("*")
          .eq("user_id", user.id)
          .eq("system_id", system.id)
          .order("created_at", { ascending: true })
          .limit(1);
        const row = rows?.[0] ?? null;
        if (row) {
          setProfileId(row.id);
          const dc = (row.dc_loads ?? []) as import("@/pages/rig-hub/loads/data").LoadItem[];
          const ac = (row.ac_loads ?? []) as import("@/pages/rig-hub/loads/data").LoadItem[];
          setLoads(loadItemsToInstances(dc, ac));
          setStandbyOverrides((row.standby_overrides as Record<string, StandbyOverride>) ?? {});
          setInverterOffInStandby((row.inverter_off_in_standby as boolean) ?? true);
        } else if (loadProfile) {
          setLoads(loadItemsToInstances(loadProfile.dcLoads, loadProfile.acLoads));
          setProfileId(loadProfile.id);
          setStandbyOverrides(loadProfile.standbyOverrides ?? {});
          setInverterOffInStandby(loadProfile.inverterOffInStandby ?? true);
        }
      } catch { /* ignore */ }
      setLoading(false);
    };
    load();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, system.id]);

  // Debounced save
  const saveTimer = useMemo(() => ({ current: 0 as unknown as ReturnType<typeof setTimeout> }), []);

  // ── Standby save handler ──────────────────────────────────────────────
  const handleSaveStandby = useCallback(async (overrides: Record<string, StandbyOverride>, invOff: boolean) => {
    setStandbyOverrides(overrides);
    setInverterOffInStandby(invOff);

    if (!user) return;
    const { dcLoads, acLoads } = instancesToLoadItems(loads);
    const id = profileId ?? `profile-${system.id}-${Date.now()}`;
    if (!profileId) setProfileId(id);
    try {
      await supabase.from("load_profiles").upsert({
        id,
        user_id: user.id,
        system_id: system.id,
        name: "Default",
        dc_loads: dcLoads,
        ac_loads: acLoads,
        seasonal_overrides: {},
        standby_overrides: overrides,
        inverter_off_in_standby: invOff,
        updated_at: new Date().toISOString(),
      }, { onConflict: "id" });
    } catch {
      showToast("Couldn't save standby configuration", "error");
    }
  }, [user, system.id, profileId, loads, showToast]);

  // ── Standby summary ───────────────────────────────────────────────────

  // ── Season jump shortcut: read target season from sessionStorage (set by TripReadinessCard) ──
  const targetSeasonRef = useRef<SeasonKey | null>(null);
  if (targetSeasonRef.current === null) {
    try {
      const stored = sessionStorage.getItem("loads_target_season");
      if (stored && ["summer","autumn","winter","spring"].includes(stored)) {
        targetSeasonRef.current = stored as SeasonKey;
        sessionStorage.removeItem("loads_target_season");
      }
    } catch { /* ignore */ }
  }

  // ── Standby summary
  const standbySummary = useMemo(() => {
    const allLoadItems = (() => {
      if (loadProfile) {
        const dc = Array.isArray(loadProfile.dcLoads) ? loadProfile.dcLoads : [];
        const ac = Array.isArray(loadProfile.acLoads) ? loadProfile.acLoads : [];
        return [...dc, ...ac];
      }
      const { dcLoads, acLoads } = instancesToLoadItems(loads);
      return [...dcLoads, ...acLoads];
    })();

    // Always-on: 24/7 year-round loads
    const alwaysOn = allLoadItems.filter((l) => {
      const loadClass = l.loadClass ?? "year-round";
      return loadClass === "year-round" && l.hoursPerDay >= 24;
    });

    // Standby draw: AC loads with standbyWatts > 0 (exclude those already in always-on)
    const standbyDraw = allLoadItems.filter((l) => {
      if (l.type !== "ac") return false;
      const sw = l.standbyWatts;
      if (!sw || sw <= 0) return false;
      const loadClass = l.loadClass ?? "year-round";
      const isAlwaysOn = loadClass === "year-round" && l.hoursPerDay >= 24;
      return !isAlwaysOn;
    });

    let alwaysOnActive = 0;
    let alwaysOnWh = 0;
    let standbyDrawActive = 0;
    let standbyDrawWh = 0;

    for (const load of alwaysOn) {
      const ov = standbyOverrides[load.id];
      if (ov?.enabled === false) continue;
      // Default ON for always-on loads
      const hours = ov?.hoursPerDay ?? load.hoursPerDay;
      const wattage = load.continuousWatts ?? load.watts;
      const dutyCycle = load.loadCycle ?? 1;
      alwaysOnActive++;
      alwaysOnWh += Math.round(wattage * hours * dutyCycle * load.qty);
    }

    for (const load of standbyDraw) {
      const ov = standbyOverrides[load.id];
      if (ov?.enabled === false) continue;
      // When inverter is off in standby, AC loads don't draw phantom power
      if (inverterOffInStandby) continue;
      // Default ON for standby draw loads
      const sw = load.standbyWatts ?? 0;
      standbyDrawActive++;
      standbyDrawWh += Math.round(sw * 24 * load.qty);
    }

    const totalActive = alwaysOnActive + standbyDrawActive;
    const totalWh = alwaysOnWh + standbyDrawWh;
    const hasAnyEligible = alwaysOn.length > 0 || standbyDraw.length > 0;

    return { alwaysOnActive, standbyDrawActive, totalActive, alwaysOnWh, standbyDrawWh, totalWh, hasAnyEligible };
  }, [loadProfile, loads, standbyOverrides, inverterOffInStandby]);

  // ── Modal loads: always use reactive local state, never stale prop ──
  const { dcLoads: modalDcLoads, acLoads: modalAcLoads } = useMemo(() => {
    const items = instancesToLoadItems(loads);
    return { dcLoads: items.dcLoads, acLoads: items.acLoads };
  }, [loads]);

  const handleLoadsChange = useCallback(async (newLoads: LoadInstance[]) => {
    setLoads(newLoads);
    // Notify external consumers (e.g. wizard) without blocking the save timer
    onLoadsChangeRef.current?.(newLoads);
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      if (!user) return;
      setIsSaving(true);
      try {
        const { dcLoads, acLoads } = instancesToLoadItems(newLoads);
        const id = profileId ?? `profile-${system.id}-${Date.now()}`;
        if (!profileId) setProfileId(id);
        await supabase.from("load_profiles").upsert({
          id,
          user_id: user.id,
          system_id: system.id,
          name: "Default",
          dc_loads: dcLoads,
          ac_loads: acLoads,
          seasonal_overrides: {},
          standby_overrides: standbyOverrides,
          inverter_off_in_standby: inverterOffInStandby,
          updated_at: new Date().toISOString(),
        }, { onConflict: "id" });
      } catch {
        showToast("Couldn't save load changes", "error");
      } finally {
        setIsSaving(false);
      }
    }, 800);
  }, [user, system.id, profileId, saveTimer, showToast, standbyOverrides, inverterOffInStandby]);

  const parasiticBreakdown = useMemo(() => computeParasiticDraw(system), [system]);
  const parasiticWh = parasiticBreakdown.totalWh;

  if (loading) {
    return (
      <div className="space-y-3" data-section="loads-summary">
        <div className="flex items-center justify-between">
          <div className="h-5 w-32 rounded-lg animate-pulse" style={{ background: "var(--color-surface-muted)" }} />
          <div className="h-8 w-24 rounded-xl animate-pulse" style={{ background: "var(--color-surface-muted)" }} />
        </div>
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-14 rounded-xl animate-pulse" style={{ background: "var(--color-surface-muted)", opacity: 1 - i * 0.15 }} />
        ))}
      </div>
    );
  }

  if (!user && loads.length === 0) {
    return (
      <RigTabShell
        icon="ri-plug-line"
        title="No loads added yet"
        description="Sign in to save your loads, or set them up via the wizard."
        color="var(--color-build)"
      >
        <div
          className="flex flex-col items-center justify-center py-12 rounded-2xl border border-dashed"
          style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-subtle)" }}
        >
          <div className="w-14 h-14 flex items-center justify-center rounded-2xl mb-4" style={{ background: `color-mix(in srgb, var(--color-build) 10%, transparent)` }}>
            <i className="ri-plug-2-line text-2xl" style={{ color: "var(--color-build)" }} />
          </div>
          <p className="text-sm font-bold mb-2" style={{ color: "var(--color-ink)" }}>No loads added yet</p>
          <p className="text-xs mb-6 text-center max-w-sm px-4" style={{ color: "var(--color-ink-muted)" }}>
            Sign in to save your loads, or set them up via the wizard.
          </p>
        </div>
      </RigTabShell>
    );
  }

  return (
    <>
      <RigTabShell
      icon="ri-plug-line"
      title="What's plugged in?"
      description="Add the loads you use, set how long each runs per day, then use the Power Planner tab to drag them to the exact time of day."
      color="var(--color-build)"
      headerAction={
        <div className="flex items-center gap-2">
          <button
            onClick={() => setStandbyModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
            style={{ color: "var(--color-warning)", background: "color-mix(in srgb, var(--color-warning) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-warning) 20%, transparent)" }}
          >
            <i className="ri-pause-circle-line text-xs" />
            Configure Standby
          </button>
          <button
            onClick={() => setAiAssistantOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: meta.color }}
          >
            <i className="ri-add-line text-xs" /> Add Load
          </button>
          <HelpButton onClick={() => setHelpOpen(true)} color="var(--color-build)" />
        </div>
      }
    >
      <div data-section="loads-summary">
        {isSaving && (
          <div className="flex items-center gap-1.5 text-[10px] mb-2" style={{ color: "var(--color-ink-faint)" }}>
            <i className="ri-save-3-line text-[10px] animate-pulse" />
            Saving...
          </div>
        )}


        <LoadPlannerRig
          systemType={system.type}
          selectedSeasons={selectedSeasons}
          voltage={system.voltage}
          sunHours={sunHours}
          autonomyDays={autonomyDays}
          loads={loads}
          onLoadsChange={handleLoadsChange}
          inverterWatts={system.existingComponents?.inverter?.watts ?? undefined}
          defaultSeason={targetSeasonRef.current ?? activeSeason ?? undefined}
          parasiticWh={parasiticWh}
          hideHeader
          onPeakChange={onPeakChange}
          acConcurrentPeakW={acConcurrentPeakW}
          totalConcurrentPeakW={totalConcurrentPeakW}
          acUnscheduledPeakW={acUnscheduledPeakW}
        />

        {/* AI Load Assistant */}
        <AILoadAssistant
          isOpen={aiAssistantOpen}
          onClose={() => setAiAssistantOpen(false)}
          onAdd={(suggestion: LoadSuggestion) => {
            const hours = suggestion.configuredDurationHours ?? suggestion.hoursPerDay ?? 2;
            const startHour = suggestion.configuredStartHour ?? 8;
            const endHour = Math.min(startHour + hours, 24);
            // Normalize seasons: if all 4 are selected, treat as year-round (empty array).
            // In LoadPlannerRig, activeSeasons.length === 0 means "year-round".
            const rawSeasons = suggestion.configuredSeasons ?? ["summer", "autumn", "winter", "spring"];
            const seasons: import("@/lib/seasonDetect").SeasonKey[] =
              rawSeasons.length === 4 ? [] : rawSeasons as import("@/lib/seasonDetect").SeasonKey[];
            const timeSlot = (() => {
              if (startHour >= 5 && startHour < 8) return "morning";
              if (startHour >= 8 && startHour < 12) return "midday";
              if (startHour >= 12 && startHour < 17) return "afternoon";
              if (startHour >= 17 && startHour < 21) return "evening";
              return "night";
            })();
            const newInstance: LoadInstance = {
              id: `load-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              presetId: suggestion.isCustom ? "custom" : (suggestion.id ?? "custom"),
              label: suggestion.label,
              icon: suggestion.icon ?? "ri-plug-line",
              watts: suggestion.watts,
              hoursPerDay: hours,
              dutyCycle: suggestion.loadCycle != null ? suggestion.loadCycle : 1,
              isAc: suggestion.type === "ac",
              qty: 1,
              category: suggestion.category ?? "Other",
              enabled: true,
              activeSeasons: seasons,
              segments: [{ startHour, endHour }],
              timeSlot,
            };
            handleLoadsChange([...loads, newInstance]);
          }}
          systemType={system.type}
          selectedSeasons={selectedSeasons}
          existingLoadIds={new Set(loads.map((l) => l.id))}
        />

        {/* Standby Configuration Modal */}
        <StandbyConfigModal
          open={standbyModalOpen}
          onClose={() => setStandbyModalOpen(false)}
          dcLoads={modalDcLoads}
          acLoads={modalAcLoads}
          existingOverrides={standbyOverrides}
          existingInverterOff={inverterOffInStandby}
          onSave={handleSaveStandby}
        />
      </div>

      {/* Ask Watt — Loads-specific questions */}
      <div className="mt-5">
        <AskWattTabSection
          system={system}
          season={activeSeason}
          contextLabel="Ask Watt about your loads"
          prompts={[
            { icon: "ri-plug-line", label: "Too many loads?", question: "Do I have too many loads for my {name}'s battery capacity in {season}?" },
            { icon: "ri-flashlight-line", label: "Biggest power hog?", question: "What's the biggest power hog on my {name} and how can I reduce its impact?" },
            { icon: "ri-timer-line", label: "Stagger my loads?", question: "How should I stagger the loads on my {name} throughout the day to avoid draining the battery?" },
            { icon: "ri-add-circle-line", label: "Can I add more?", question: "Can I add more appliances to my {name} without upgrading the battery or inverter?" },
          ]}
        />
      </div>

      {/* Standby Configuration Card */}
      <div className="mt-5">
        {standbySummary.hasAnyEligible && (
          <div className="flex items-center gap-3 px-4 py-3 rounded-xl border cursor-pointer transition-all group hover:border-amber-400/30"
            style={{ borderColor: "var(--color-surface-border)", background: "var(--color-card)" }}
            onClick={() => setStandbyModalOpen(true)}
          >
            <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
              style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)" }}
            >
              <i className="ri-pause-circle-line text-sm" style={{ color: "var(--color-warning)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                Standby: {standbySummary.totalActive > 0 ? `${standbySummary.totalActive} active` : "Not configured"}
                {standbySummary.totalWh > 0 && ` · ${standbySummary.totalWh.toLocaleString()}Wh/day`}
                {` · Inverter ${inverterOffInStandby ? "OFF" : "ON"}`}
              </p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                Click to configure standby mode — what stays powered when parked
              </p>
            </div>
            <i className="ri-arrow-right-line text-sm flex-shrink-0 opacity-0 group-hover:opacity-60 transition-opacity" style={{ color: "var(--color-warning)" }} />
          </div>
        )}
      </div>
    </RigTabShell>
      <PageHelpDrawer open={helpOpen} onClose={() => setHelpOpen(false)} content={helpContent} />
    </>
  );
}