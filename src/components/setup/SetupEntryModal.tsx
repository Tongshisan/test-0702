import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { SETUPS, SetupId } from "@/components/setup/data";
import { SavedSetup, loadAllLoadProfiles, getActiveLoadProfileId, setActiveLoadProfileId, SavedLoadProfile } from "@/pages/rig-hub/loads/data";
import { loadAllSystemsAsync } from "@/lib/systemData";
import { supabase } from "@/lib/supabase";
import {
  normalizeSavedSetup,
} from "@/lib/loadsSchema";
import { safeParseJson } from "@/lib/safeStorage";

const STORAGE_KEY_ACTIVE = "offgrid_active_setup_id";
const STORAGE_KEY_LAST_DEST = "offgrid_last_destination";

// ── Fetch setups from Supabase (preferred) or localStorage fallback ──────────
async function fetchSavedSetups(): Promise<SavedSetup[]> {
  try {
    const { data: rows, error } = await supabase
      .from("saved_systems")
      .select("*")
      .order("created_at", { ascending: true });
    if (error) throw error;
    if (rows && rows.length > 0) {
      // Map OffGridSystem → SavedSetup shape that the modal expects
      return rows.map((r) => normalizeSavedSetup({
        id: r.id, name: r.name, setupType: r.system_type, setupLabel: r.system_label,
        setupColor: r.system_color, voltage: r.voltage_num, selectedSeasons: r.selected_seasons ?? [],
        avgSunHours: r.avg_sun_hours ?? null, locationName: r.location_name ?? "",
        locationLat: r.location_lat ?? null, locationLon: r.location_lon ?? null,
        locationCountry: r.location_country ?? null, savedAt: r.updated_at ?? r.created_at,
        autonomyDays: r.autonomy_days ?? 2,
      }));
    }
  } catch { /* ignore */ }
  // Fallback: localStorage
  try {
    const raw = safeParseJson(localStorage.getItem("offgrid_saved_systems"), [] as unknown[]);
    return raw.map((item) => normalizeSavedSetup(item));
  } catch { return []; }
}

function formatRelativeDate(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (mins < 2) return "just now";
  if (mins < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days === 1) return "yesterday";
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

type Destination = "setup" | "loads" | "wizard";

interface ProfileStripProps {
  isOpen: boolean;
  color: string;
  profiles: SavedLoadProfile[];
  selectedProfileId: string | null;
  onProfileChange: (id: string) => void;
  onCreateClick: () => void;
}

function ProfileStrip({ isOpen, color, profiles, selectedProfileId, onProfileChange, onCreateClick }: ProfileStripProps) {
  const innerRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);

  useEffect(() => {
    if (innerRef.current) {
      setHeight(isOpen ? innerRef.current.scrollHeight : 0);
    }
  }, [isOpen, profiles]);

  return (
    <div
      className="overflow-hidden ml-5"
      style={{
        maxHeight: height,
        transition: "max-height 220ms cubic-bezier(0.4,0,0.2,1)",
      }}
    >
      <div
        ref={innerRef}
        className="border-l border-b border-r rounded-b-xl px-3 py-2 flex items-center gap-2"
        style={{ borderColor: `${color}25`, backgroundColor: `${color}07` }}
      >
        <i className="ri-bookmark-fill text-[9px] flex-shrink-0" style={{ color }} />
        {profiles.length > 0 ? (
          <>
            <span className="text-[9px] text-white/35 whitespace-nowrap flex-shrink-0">Profile:</span>
            <select
              value={selectedProfileId ?? ""}
              onChange={(e) => onProfileChange(e.target.value)}
              className="flex-1 min-w-0 bg-transparent text-[10px] font-medium border-none outline-none cursor-pointer truncate"
              style={{ color }}
            >
              {profiles.map((p) => {
                const pWh = [...p.dcLoads.filter((l) => l.enabled), ...p.acLoads.filter((l) => l.enabled)]
                  .reduce((acc, l) => acc + l.watts * l.hoursPerDay * l.qty, 0);
                return (
                  <option key={p.id} value={p.id} className="bg-[#1a1a1a] text-white">
                    {p.name}{pWh > 0 ? ` · ${pWh >= 1000 ? `${(pWh / 1000).toFixed(1)}kWh` : `${Math.round(pWh)}Wh`}` : ""}
                  </option>
                );
              })}
            </select>
          </>
        ) : (
          <>
            <span className="text-[9px] text-white/30 flex-1">No load profiles saved</span>
            <button
              onClick={onCreateClick}
              className="text-[9px] font-semibold cursor-pointer whitespace-nowrap"
              style={{ color }}
            >
              Create →
            </button>
          </>
        )}
      </div>
    </div>
  );
}

interface SetupEntryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function SetupEntryModal({ isOpen, onClose }: SetupEntryModalProps) {
  const navigate = useNavigate();
  const [savedSetups, setSavedSetups] = useState<SavedSetup[]>([]);
  const [mode, setMode] = useState<"existing" | "new" | null>(null);
  const [selectedExistingId, setSelectedExistingId] = useState<string | null>(null);
  const [selectedNewType, setSelectedNewType] = useState<SetupId | null>(null);
  const [destination, setDestination] = useState<Destination | null>(null);
  const [showAllSetups, setShowAllSetups] = useState(false);
  const [setAsActiveFeedback, setSetAsActiveFeedback] = useState(false);
  const [setupProfiles, setSetupProfiles] = useState<SavedLoadProfile[]>([]);
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);
  // Pre-loaded profiles for every setup so collapsed rows can show the active profile name
  const [allProfilesMap, setAllProfilesMap] = useState<Record<string, SavedLoadProfile[]>>({});
  const [loadingSetups, setLoadingSetups] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setLoadingSetups(true);

      fetchSavedSetups().then((setups) => {
        setSavedSetups(setups);
        setLoadingSetups(false);

        if (setups.length > 0) {
          setMode("existing");
          const storedActiveId = localStorage.getItem(STORAGE_KEY_ACTIVE);
          const activeExists = storedActiveId && setups.find((s) => s.id === storedActiveId);
          const initialId = activeExists ? storedActiveId : setups[0].id;
          setSelectedExistingId(initialId);
          const allProfiles = loadAllLoadProfiles();
          const profileMap: Record<string, SavedLoadProfile[]> = {};
          setups.forEach((s) => {
            profileMap[s.id] = allProfiles.filter((p) => p.setupId === s.id);
          });
          setAllProfilesMap(profileMap);
          const profs = profileMap[initialId] ?? [];
          setSetupProfiles(profs);
          const activeProfileId = getActiveLoadProfileId(initialId);
          setSelectedProfileId(activeProfileId ?? (profs[0]?.id ?? null));
        } else {
          setMode("new");
        }
      }).catch(() => {
        setLoadingSetups(false);
        setMode("new");
      });

      setSelectedNewType(null);
      const lastDest = localStorage.getItem(STORAGE_KEY_LAST_DEST) as Destination | null;
      setDestination(lastDest ?? null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const sortedSetups = [...savedSetups].sort(
    (a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime()
  );
  const visibleSetups = showAllSetups ? sortedSetups : sortedSetups.slice(0, 3);
  const hasMore = sortedSetups.length > 3;

  const selectedSetup = savedSetups.find((s) => s.id === selectedExistingId) ?? null;
  const selectedSetupDef = selectedSetup ? SETUPS.find((s) => s.id === selectedSetup.setupType) : null;
  const selectedNewDef = selectedNewType ? SETUPS.find((s) => s.id === selectedNewType) : null;

  const hasSelection = mode === "existing" ? !!selectedExistingId : !!selectedNewType;

  const destinations: { id: Destination; icon: string; label: string }[] = [
    { id: "setup", icon: "ri-settings-3-line", label: "Setup" },
    { id: "loads", icon: "ri-plug-2-line", label: "Loads" },
    { id: "wizard", icon: "ri-stack-line", label: "Components" },
  ];

  const handleSetAsActive = () => {
    if (!selectedExistingId) return;
    localStorage.setItem(STORAGE_KEY_ACTIVE, selectedExistingId);
    setSetAsActiveFeedback(true);
    setTimeout(() => setSetAsActiveFeedback(false), 2000);
  };

  const handleContinue = () => {
    if (!canContinue) return;

    if (mode === "new") {
      if (!selectedNewType) return;
      onClose();
      navigate(`/new-rig`);
      return;
    }

    if (!selectedExistingId || !destination) return;

    // Set as active when loading
    localStorage.setItem(STORAGE_KEY_ACTIVE, selectedExistingId);
    // Persist selected load profile
    if (selectedProfileId) {
      setActiveLoadProfileId(selectedExistingId, selectedProfileId);
    }
    // Remember last-used destination for next time
    localStorage.setItem(STORAGE_KEY_LAST_DEST, destination);

    onClose();

    if (destination === "setup") {
      navigate(`/rigs`);
    } else if (destination === "loads") {
      navigate(`/rigs/${selectedExistingId}?tab=loads`);
    } else if (destination === "wizard") {
      navigate(`/components?setup=${selectedExistingId}&t=${Date.now()}`);
    }
  };

  const canContinue = hasSelection && destination !== null && !(mode === "new" && destination !== "setup");

  const activeColor = mode === "existing"
    ? (selectedSetupDef?.color ?? "var(--color-warning)")
    : (selectedNewDef?.color ?? "var(--color-warning)");

  // Check which setup is currently set as active
  const currentActiveId = localStorage.getItem(STORAGE_KEY_ACTIVE);
  const isSelectedAlreadyActive = selectedExistingId === currentActiveId;

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/75 backdrop-blur-sm px-4 py-6"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-[#141414] border border-white/10 rounded-2xl w-full max-w-xl flex flex-col max-h-[calc(100vh-3rem)] overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-5 pb-3.5 border-b border-white/8 flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg bg-[#f97316]/15 border border-[#f97316]/30">
              <i className="ri-settings-3-line text-[#f97316] text-sm" />
            </div>
            <div>
              <h2 className="text-white font-bold text-sm">System Setup Guide</h2>
              <p className="text-white/35 text-[11px]">Choose your setup and destination</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center rounded-lg text-white/30 hover:text-white hover:bg-white/8 transition-all cursor-pointer"
          >
            <i className="ri-close-line text-sm" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto flex-1">

          {/* ── STEP 1: Mode toggle ── */}
          <div>
            <p className="text-[10px] font-bold text-white/30 uppercase tracking-widest mb-2.5">
              Step 1 — Choose your setup
            </p>
            <div className="flex gap-2 mb-3">
              <button
                onClick={() => {
                  setMode("existing");
                  setSelectedNewType(null);
                  if (savedSetups.length > 0 && !selectedExistingId) setSelectedExistingId(savedSetups[0].id);
                }}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border transition-all cursor-pointer whitespace-nowrap ${
                  mode === "existing"
                    ? "bg-[#f97316]/15 border-[#f97316]/40 text-[#f97316]"
                    : "bg-white/4 border-white/10 text-white/40 hover:text-white/70 hover:border-white/20"
                }`}
              >
                <i className="ri-folder-open-line text-sm" />
                Load Existing
                {savedSetups.length > 0 && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-white/10 text-white/50">
                    {savedSetups.length}
                  </span>
                )}
              </button>
              <button
                onClick={() => { setMode("new"); setSelectedExistingId(null); }}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border transition-all cursor-pointer whitespace-nowrap ${
                  mode === "new"
                    ? "bg-[#f97316]/15 border-[#f97316]/40 text-[#f97316]"
                    : "bg-white/4 border-white/10 text-white/40 hover:text-white/70 hover:border-white/20"
                }`}
              >
                <i className="ri-add-circle-line text-sm" />
                Start New Setup
              </button>
            </div>

            {/* Loading state */}
            {loadingSetups && mode !== "new" && (
              <div className="flex items-center justify-center py-8 gap-2 text-white/30">
                <i className="ri-loader-4-line animate-spin text-sm" />
                <span className="text-xs">Loading your systems...</span>
              </div>
            )}

            {/* Existing setups list */}
            {!loadingSetups && mode === "existing" && (
              <div className="space-y-2">
                {savedSetups.length === 0 ? (
                  <div className="text-center py-6 border border-dashed border-white/10 rounded-xl">
                    <p className="text-white/30 text-sm">No saved setups yet</p>
                    <button
                      onClick={() => setMode("new")}
                      className="mt-2 text-xs text-[#f97316] hover:text-[#fb923c] transition-colors cursor-pointer"
                    >
                      Start a new one →
                    </button>
                  </div>
                ) : (
                  <div className="space-y-1">
                    {visibleSetups.map((s) => {
                      const def = SETUPS.find((d) => d.id === s.setupType);
                      const isSelected = s.id === selectedExistingId;
                      const c = def?.color ?? "var(--color-warning)";
                      const isCurrentActive = s.id === currentActiveId;
                      const rowProfiles = isSelected ? setupProfiles : (allProfilesMap[s.id] ?? []);
                      // Active profile name for the collapsed subtitle
                      const activeProfileIdForRow = getActiveLoadProfileId(s.id);
                      const activeProfileForRow = rowProfiles.find((p) => p.id === activeProfileIdForRow) ?? rowProfiles[0] ?? null;
                      return (
                        <div key={s.id}>
                          <button
                            onClick={() => {
                              setSelectedExistingId(s.id);
                              const allProfiles = loadAllLoadProfiles();
                              const profs = allProfiles.filter((p) => p.setupId === s.id);
                              setSetupProfiles(profs);
                              setAllProfilesMap((prev) => ({ ...prev, [s.id]: profs }));
                              const activeProfileId = getActiveLoadProfileId(s.id);
                              setSelectedProfileId(activeProfileId ?? (profs[0]?.id ?? null));
                            }}
                            className="w-full flex items-center gap-2.5 px-3 py-2.5 border transition-all cursor-pointer text-left"
                            style={
                              isSelected
                                ? {
                                    backgroundColor: `${c}12`,
                                    borderColor: `${c}40`,
                                    borderRadius: "12px 12px 0 0",
                                  }
                                : {
                                    backgroundColor: "rgba(255,255,255,0.02)",
                                    borderColor: "rgba(255,255,255,0.07)",
                                    borderRadius: "12px",
                                  }
                            }
                          >
                            {/* Radio */}
                            <div
                              className="w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all"
                              style={{ borderColor: isSelected ? c : "rgba(255,255,255,0.2)" }}
                            >
                              {isSelected && <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: c }} />}
                            </div>

                            {/* Icon */}
                            <div
                              className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0"
                              style={{ backgroundColor: `${c}20` }}
                            >
                              <i className={`${def?.icon ?? "ri-settings-3-line"} text-xs`} style={{ color: c }} />
                            </div>

                            {/* Name + subtitle */}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <p className="text-xs font-semibold text-white truncate">{s.name}</p>
                                {isCurrentActive && (
                                  <span className="text-[8px] font-bold px-1 py-0.5 rounded-full flex-shrink-0 leading-none" style={{ backgroundColor: `${c}20`, color: c }}>
                                    ACTIVE
                                  </span>
                                )}
                              </div>
                              {/* Second line: setup meta when selected, profile name when collapsed */}
                              {isSelected ? (
                                <p className="text-[10px] text-white/30 truncate">
                                  {def?.label} · {typeof s.voltage === "string" ? s.voltage.replace(/V+$/, "V") : `${s.voltage}V`}{s.locationName ? ` · ${s.locationName}` : ""}
                                </p>
                              ) : (
                                <p className="text-[10px] truncate" style={{ color: activeProfileForRow ? `${c}99` : "rgba(255,255,255,0.2)" }}>
                                  {activeProfileForRow
                                    ? <><i className="ri-bookmark-fill mr-0.5" />{activeProfileForRow.name}</>
                                    : `${def?.label} · ${typeof s.voltage === "string" ? s.voltage.replace(/V+$/, "V") : `${s.voltage}V`}${s.locationName ? ` · ${s.locationName}` : ""}`
                                  }
                                </p>
                              )}
                            </div>

                            {/* Time + star button */}
                            <div className="flex items-center gap-1.5 flex-shrink-0">
                              <span className="text-[10px] text-white/20">{formatRelativeDate(s.savedAt)}</span>
                              {isSelected && !isCurrentActive && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleSetAsActive();
                                  }}
                                  className="w-6 h-6 flex items-center justify-center rounded-md transition-all"
                                  style={{
                                    backgroundColor: setAsActiveFeedback ? "rgba(34,197,94,0.15)" : `${c}15`,
                                  }}
                                  title="Set as active"
                                >
                                  <i className={`${setAsActiveFeedback ? "ri-check-line" : "ri-star-fill"} text-xs`} style={{ color: setAsActiveFeedback ? "var(--color-success)" : c }} />
                                </button>
                              )}
                              {isSelected && isCurrentActive && (
                                <div className="w-6 h-6 flex items-center justify-center rounded-full" style={{ backgroundColor: c }}>
                                  <i className="ri-check-line text-white text-[9px]" />
                                </div>
                              )}
                            </div>
                          </button>

                          {/* Animated profile strip — slides open when selected */}
                          <ProfileStrip
                            isOpen={isSelected}
                            color={c}
                            profiles={rowProfiles}
                            selectedProfileId={selectedProfileId}
                            onProfileChange={setSelectedProfileId}
                            onCreateClick={() => {
                              localStorage.setItem("offgrid_active_setup_id", s.id);
                              setDestination("loads");
                            }}
                          />
                        </div>
                      );
                    })}

                    {/* Show more / less toggle */}
                    {hasMore && (
                      <button
                        onClick={() => setShowAllSetups((v) => !v)}
                        className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-dashed border-white/10 text-xs text-white/30 hover:text-white/50 hover:border-white/20 transition-all cursor-pointer"
                      >
                        <i className={showAllSetups ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} />
                        {showAllSetups ? "Show less" : `Show ${sortedSetups.length - 3} more setup${sortedSetups.length - 3 > 1 ? "s" : ""}`}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* New setup type cards */}
            {mode === "new" && (
              <div className="grid grid-cols-3 gap-2">
                {SETUPS.map((s) => {
                  const isSelected = selectedNewType === s.id;
                  return (
                    <button
                      key={s.id}
                      onClick={() => setSelectedNewType(s.id)}
                      className="flex flex-col items-center gap-2 p-3 rounded-xl border transition-all cursor-pointer text-center"
                      style={isSelected ? { backgroundColor: `${s.color}15`, borderColor: `${s.color}45` } : { backgroundColor: "rgba(255,255,255,0.03)", borderColor: "rgba(255,255,255,0.08)" }}
                    >
                      <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ backgroundColor: `${s.color}20` }}>
                        <i className={`${s.icon} text-lg`} style={{ color: s.color }} />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-white leading-tight">{s.label}</p>
                        <p className="text-[9px] text-white/30 mt-0.5 leading-tight">{s.tagline.split(" — ")[1] ?? s.tagline}</p>
                      </div>
                      {isSelected && (
                        <div className="w-4 h-4 flex items-center justify-center rounded-full" style={{ backgroundColor: s.color }}>
                          <i className="ri-check-line text-white text-[9px]" />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* ── STEP 2: Compact Destination Tabs ── */}
          <div className={`transition-all duration-200 ${hasSelection ? "opacity-100" : "opacity-40 pointer-events-none"}`}>
            <p className="text-[10px] font-bold text-white/30 uppercase tracking-widest mb-2.5">
              Step 2 — Destination
            </p>
            <div className="flex gap-1 p-1 rounded-xl bg-white/5 border border-white/8">
              {destinations.map((d) => {
                const isDisabled = mode === "new" && d.id !== "setup";
                const isSelected = destination === d.id && !isDisabled;
                return (
                  <button
                    key={d.id}
                    onClick={() => !isDisabled && setDestination(d.id)}
                    disabled={isDisabled}
                    className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                      isDisabled ? "opacity-30 cursor-not-allowed text-white/30" : isSelected ? "text-white" : "text-white/50 hover:text-white/70"
                    }`}
                    style={isSelected ? { backgroundColor: activeColor } : {}}
                  >
                    <i className={`${d.icon} text-sm`} />
                    {d.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* ── Footer actions — sticky ── */}
        <div className="flex items-center justify-between px-5 py-4 border-t border-white/8 flex-shrink-0">
          <button onClick={onClose} className="px-4 py-2 rounded-xl text-sm font-medium text-white/35 hover:text-white/60 transition-colors cursor-pointer whitespace-nowrap">
            Cancel
          </button>
          <button
            onClick={handleContinue}
            disabled={!canContinue}
            className="flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-bold text-white transition-all cursor-pointer whitespace-nowrap disabled:opacity-30 disabled:cursor-not-allowed"
            style={canContinue ? { backgroundColor: activeColor } : { backgroundColor: "var(--color-warning)" }}
          >
            Continue
            <i className="ri-arrow-right-line text-sm" />
          </button>
        </div>
      </div>
    </div>
  );
}
