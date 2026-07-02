/**
 * RigDefaultsChecklist — Dashboard card showing wizard defaults for user review
 *
 * V4:
 * - ALL solar arrays shown until individually verified (not just unconfigured ones)
 * - Broad location has NO Accept button — only Edit which opens UnifiedLocationPicker
 * - Alternator shown by default; auto-removed once make/model/year + alt size confirmed
 * - Every wizard-default item tagged "wizard default · needs validation"
 */

import { useState, useCallback, useEffect, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import type { OffGridSystem, LocationProfile } from "@/lib/systemData";
import { SYSTEM_TYPE_META, upsertLocationProfileAsync, generateId } from "@/lib/systemData";
import type { AtomicInventory, AtomicSolarArray } from "@/lib/atomicComponents";
import SolarArrayConfigPanel from "@/components/feature/wizard/wiring/SolarArrayConfigPanel";
import UnifiedLocationPicker from "@/components/feature/UnifiedLocationPicker";
import type { LocationResult } from "@/components/feature/UnifiedLocationPicker";

// ── Types ─────────────────────────────────────────────────────────────────

type SeasonKey = "summer" | "autumn" | "winter" | "spring";

interface VerifiedDefaults {
  [key: string]: boolean;
}

interface DefaultItem {
  id: string;
  icon: string;
  label: string;
  value: string;
  subValue?: string;
  isAuto: boolean;
  color: string;
  editModalTitle: string;
  editRoute?: { tab: string; section: string };
}

// ── Helpers ───────────────────────────────────────────────────────────────

function getSoilingLabel(soiling: string | null | undefined): string {
  const map: Record<string, string> = {
    clean: "Clean", coastal: "Coastal", moderate: "Moderate", heavy: "Heavy",
  };
  return map[soiling ?? ""] ?? soiling ?? "Moderate";
}

function getMountLabel(mount: string | null | undefined): string {
  const map: Record<string, string> = {
    flat: "Flat mount", tilt: "Tilt mount", standoff: "Standoff mount",
    portable: "Portable mount", fixed: "Fixed mount",
  };
  return map[mount ?? ""] ?? mount ?? "Mount not set";
}

function getShadeLabel(shade: string | null | undefined): string {
  const map: Record<string, string> = {
    none: "No shade", light: "Light shade", moderate: "Moderate shade", heavy: "Heavy shade",
  };
  return map[shade ?? ""] ?? shade ?? "Shade not set";
}

function getAgeLabel(age: string | null | undefined): string {
  const map: Record<string, string> = {
    new: "New panels", "1-3": "1–3 years old", "3-5": "3–5 years old", "5+": "5+ years old",
  };
  return map[age ?? ""] ?? age ?? "Age unknown";
}

function getSeasonLabels(seasons: string[]): string {
  if (seasons.length === 0) return "Not set";
  if (seasons.length === 4) return "All year";
  const map: Record<string, string> = { summer: "Summer", autumn: "Autumn", winter: "Winter", spring: "Spring" };
  return seasons.map((s) => map[s] ?? s).join(", ");
}

function getAutonomyLabel(days: number | null | undefined): string {
  if (days == null) return "Not set";
  if (days === 1) return "1 day (weekend trips)";
  if (days === 2) return "2 days (week trips)";
  if (days === 3) return "3 days (full-time)";
  return `${days} days`;
}

function isLocationBroad(profile: LocationProfile | null): boolean {
  if (!profile) return true;
  if (profile.lat == null || profile.lon == null) return true;
  const name = profile.locationName ?? "";
  const broadNames = ["victoria", "queensland", "new south wales", "western australia", "south australia", "tasmania", "northern territory", "act", "canberra"];
  return broadNames.some((n) => name.toLowerCase() === n);
}

function getArraySummary(arr: AtomicSolarArray): string {
  const tilt = arr.tiltAngle != null ? `${arr.tiltAngle}° tilt` : "tilt not set";
  const az = arr.azimuth != null ? `${arr.azimuth}°` : "azimuth not set";
  const soil = arr.soilingLevel ? getSoilingLabel(arr.soilingLevel) : "soiling not set";
  const mount = arr.mountType ? getMountLabel(arr.mountType) : "mount not set";
  const shade = arr.shadeLevel ? getShadeLabel(arr.shadeLevel) : "shade not set";
  const age = arr.panelAge ? getAgeLabel(arr.panelAge) : "age unknown";
  return `${tilt} · ${az} · ${soil} · ${mount} · ${shade} · ${age}`;
}

// ── Season selector ────────────────────────────────────────────────────────

const SEASON_CONFIG: Array<{ key: SeasonKey; label: string; icon: string; color: string }> = [
  { key: "summer", label: "Summer", icon: "ri-sun-line", color: "#c8860a" },
  { key: "autumn", label: "Autumn", icon: "ri-leaf-line", color: "#a0522d" },
  { key: "winter", label: "Winter", icon: "ri-snowflake-line", color: "#5a7a96" },
  { key: "spring", label: "Spring", icon: "ri-flower-line", color: "#6b8e5a" },
];

function SeasonSelector({ value, onChange }: { value: SeasonKey[]; onChange: (seasons: SeasonKey[]) => void }) {
  const toggle = (s: SeasonKey) => {
    const has = value.includes(s);
    onChange(has ? value.filter((x) => x !== s) : [...value, s]);
  };
  return (
    <div>
      <p className="text-[10px] font-bold uppercase tracking-wider mb-3" style={{ color: "var(--color-ink-faint)" }}>
        Which seasons do you travel?
      </p>
      <div className="grid grid-cols-2 gap-2">
        {SEASON_CONFIG.map((s) => {
          const active = value.includes(s.key);
          return (
            <button
              key={s.key}
              onClick={() => toggle(s.key)}
              className="flex items-center gap-2.5 px-3 py-3 rounded-xl border text-left cursor-pointer transition-all"
              style={{
                background: active ? `color-mix(in srgb, ${s.color} 10%, var(--color-surface))` : "var(--color-surface-subtle)",
                borderColor: active ? s.color : "var(--color-surface-border)",
                borderWidth: active ? 2 : 1,
              }}
            >
              <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: active ? `color-mix(in srgb, ${s.color} 15%, transparent)` : "var(--color-surface-muted)" }}>
                <i className={`${s.icon} text-sm`} style={{ color: active ? s.color : "var(--color-ink-faint)" }} />
              </div>
              <div>
                <p className="text-xs font-bold" style={{ color: active ? s.color : "var(--color-ink)" }}>{s.label}</p>
                {active && <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Selected</p>}
              </div>
              {active && (
                <div className="ml-auto w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: s.color }}>
                  <i className="ri-check-line text-[9px] text-white" />
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── Autonomy selector ─────────────────────────────────────────────────────

const AUTONOMY_OPTIONS = [
  { days: 1, label: "Weekend", desc: "1 day — leave home full, back before empty" },
  { days: 2, label: "Week trips", desc: "2 days — ride out a few cloudy days" },
  { days: 3, label: "Full-time", desc: "3 days — survive extended overcast stretches" },
];

function AutonomySelector({ value, onChange }: { value: number; onChange: (d: number) => void }) {
  return (
    <div>
      <p className="text-[10px] font-bold uppercase tracking-wider mb-3" style={{ color: "var(--color-ink-faint)" }}>
        Autonomy days (days of battery without solar)
      </p>
      <div className="flex flex-col gap-2">
        {AUTONOMY_OPTIONS.map((opt) => {
          const active = value === opt.days;
          return (
            <button
              key={opt.days}
              onClick={() => onChange(opt.days)}
              className="flex items-center gap-3 px-4 py-3 rounded-xl border text-left cursor-pointer transition-all"
              style={{
                background: active ? "color-mix(in srgb, var(--color-build) 8%, var(--color-surface))" : "var(--color-surface-subtle)",
                borderColor: active ? "var(--color-build)" : "var(--color-surface-border)",
                borderWidth: active ? 2 : 1,
              }}
            >
              <div className="w-9 h-9 flex items-center justify-center rounded-xl text-base font-black flex-shrink-0" style={{ background: active ? "color-mix(in srgb, var(--color-build) 15%, transparent)" : "var(--color-surface-muted)", color: active ? "var(--color-build)" : "var(--color-ink-faint)" }}>
                {opt.days}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold" style={{ color: active ? "var(--color-build)" : "var(--color-ink)" }}>{opt.label}</p>
                <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>{opt.desc}</p>
              </div>
              {active && <i className="ri-checkbox-circle-line text-base flex-shrink-0" style={{ color: "var(--color-build)" }} />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── Simple modal shell ────────────────────────────────────────────────────

function SimpleEditModal({ title, icon, color, onClose, children, onSave, saving }: {
  title: string; icon: string; color: string; onClose: () => void;
  children: React.ReactNode; onSave?: () => void; saving?: boolean;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl overflow-hidden" style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)", maxHeight: "85vh", display: "flex", flexDirection: "column" }}>
        <div className="flex items-center justify-between px-5 py-4 flex-shrink-0" style={{ borderBottom: "1px solid var(--color-border)" }}>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: `color-mix(in srgb, ${color} 10%, var(--color-surface))` }}>
              <i className={`${icon} text-sm`} style={{ color }} />
            </div>
            <h3 className="text-sm font-black" style={{ color: "var(--color-ink)" }}>{title}</h3>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "var(--color-ink-faint)", background: "var(--color-surface-subtle)" }}>
            <i className="ri-close-line text-sm" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1">{children}</div>
        {onSave && (
          <div className="flex items-center gap-3 px-5 py-4 flex-shrink-0" style={{ borderTop: "1px solid var(--color-border)" }}>
            <button onClick={onClose} className="flex-1 py-3 rounded-xl text-sm font-bold cursor-pointer border whitespace-nowrap" style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}>
              Cancel
            </button>
            <button onClick={onSave} disabled={saving} className="flex-1 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-60" style={{ background: color }}>
              {saving ? <><i className="ri-loader-4-line animate-spin mr-1.5" />Saving...</> : <><i className="ri-check-line mr-1.5" />Save & verify</>}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ── SolarArrayConfigPanel modal wrapper ───────────────────────────────────

function SolarArrayModal({ array, systemVoltage, locationProfile, allArrays, onSave, onClose }: {
  array: AtomicSolarArray;
  systemVoltage: number;
  locationProfile: LocationProfile | null;
  allArrays: AtomicSolarArray[];
  onSave: (updated: AtomicSolarArray) => Promise<void>;
  onClose: () => void;
}) {
  const [pending, setPending] = useState<AtomicSolarArray>(array);
  const [saving, setSaving] = useState(false);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-2xl overflow-hidden" style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)", maxHeight: "90vh", display: "flex", flexDirection: "column" }}>
        <div className="overflow-y-auto flex-1">
          <SolarArrayConfigPanel
            array={pending}
            systemVoltage={systemVoltage}
            onChange={setPending}
            onLiveChange={setPending}
            onClose={onClose}
            isPreAdd={false}
            isInsideModal={true}
            locationLat={locationProfile?.lat ?? null}
            regionId={null}
            rigType={null}
          />
        </div>
        <div className="flex items-center gap-3 px-5 py-4 flex-shrink-0" style={{ borderTop: "1px solid var(--color-border)" }}>
          <button onClick={onClose} className="flex-1 py-3 rounded-xl text-sm font-bold cursor-pointer border whitespace-nowrap" style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}>
            Cancel
          </button>
          <button
            onClick={async () => {
              setSaving(true);
              await onSave(pending);
              setSaving(false);
              onClose();
            }}
            disabled={saving}
            className="flex-1 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-60"
            style={{ background: "var(--color-build)" }}
          >
            {saving ? <><i className="ri-loader-4-line animate-spin mr-1.5" />Saving...</> : <><i className="ri-check-line mr-1.5" />Save & verify</>}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────

interface Props {
  system: OffGridSystem;
  locationProfile: LocationProfile | null;
  onSystemChanged?: () => void;
  onEditChecklistItem?: (type: string) => void;
  onOpenLocationWizard?: () => void;
}

export default function RigDefaultsChecklist({ system, locationProfile, onSystemChanged, onEditChecklistItem }: Props) {
  const { user } = useAuth();
  const [dismissed, setDismissed] = useState(() => {
    try { return localStorage.getItem(`defaults_dismissed_${system.id}`) === "1"; } catch { return false; }
  });
  const [confirmDismiss, setConfirmDismiss] = useState(false);
  const [verifiedDefaults, setVerifiedDefaults] = useState<VerifiedDefaults>(() => {
    const cast = system as Record<string, unknown>;
    return (
      (cast.verified_defaults as VerifiedDefaults | null) ??
      (cast.verifiedDefaults as VerifiedDefaults | null) ??
      {}
    );
  });
  const [editingItem, setEditingItem] = useState<DefaultItem | null>(null);
  const [editingArrayId, setEditingArrayId] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(true);
  // forceReview: when all items are verified, clicking Review → forces the list to show again
  const [forceReview, setForceReview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [locationPickerOpen, setLocationPickerOpen] = useState(false);
  const [pendingLocation, setPendingLocation] = useState<LocationResult | null>(null);

  // Seasons/autonomy edit state — must be declared before any early returns
  const systemCast = system as Record<string, unknown>;
  const [seasons, setSeasons] = useState<SeasonKey[]>(
    ((systemCast.selected_seasons as SeasonKey[] | undefined) ?? [])
  );
  const [autonomy, setAutonomy] = useState<number>(system.autonomyDays ?? 1);

  // Keep local state in sync if system prop changes
  useEffect(() => {
    const cast = system as Record<string, unknown>;
    const vd = (
      (cast.verified_defaults as VerifiedDefaults | null) ??
      (cast.verifiedDefaults as VerifiedDefaults | null)
    );
    setVerifiedDefaults(vd ?? {});
  }, [system]);

  const meta = SYSTEM_TYPE_META[system.type];
  const hasAlternator = meta?.hasAlternator ?? ["van", "rv", "truck", "marine", "skoolie"].includes(system.type);

  const isGuestOrDemo = !!(system.rigOrigin === "guest" || system.isDemo);
  const isWizardBuilt = !isGuestOrDemo && !!system.rigOrigin;

  const ai = (
    (systemCast.atomicInventory as AtomicInventory | null | undefined) ??
    (systemCast.atomic_inventory as AtomicInventory | null | undefined)
  );
  const atomicArrays = ai?.solarArrays ?? [];

  // ── Solar items — ALL arrays shown until individually verified ──────────
  const solarItems: DefaultItem[] = useMemo(() => {
    if (atomicArrays.length === 0) {
      const legacyTilt = systemCast.tilt as number | null | undefined;
      const legacyAzimuth = systemCast.roof_direction as number | null | undefined;
      const legacySoiling = systemCast.soiling_level as string | null | undefined;
      if (legacyTilt != null || legacyAzimuth != null || legacySoiling != null) {
        const dir = legacyAzimuth == null ? "Not set" : legacyAzimuth === 0 ? "North" : legacyAzimuth === 180 ? "South" : `${legacyAzimuth}°`;
        return [{
          id: "solar_legacy",
          icon: "ri-sun-line",
          label: "Solar panel configuration",
          value: `${legacyTilt ?? 0}° tilt · ${dir} · ${getSoilingLabel(legacySoiling)}`,
          subValue: "Add panels via Components tab for per-array configuration",
          isAuto: true,
          color: "var(--color-build)",
          editModalTitle: "Configure solar panels",
          editRoute: { tab: "components", section: "solarArrays" },
        }];
      }
      return [];
    }
    // ALL arrays — each shows until individually verified
    return atomicArrays.map((arr) => ({
      id: `solar_array_${arr.id}`,
      icon: "ri-sun-line",
      label: arr.name || `${arr.brand} ${arr.model}`,
      value: `${arr.qty}× ${arr.wattsPerPanel}W · ${getArraySummary(arr)}`,
      subValue: "Wizard default — confirm tilt, direction and soiling for accurate solar forecasts",
      isAuto: true,
      color: "var(--color-build)",
      editModalTitle: `Configure ${arr.name || "solar array"}`,
    }));
  }, [atomicArrays, systemCast]);

  // ── Non-solar items ──────────────────────────────────────────────────────
  const nonSolarItems: DefaultItem[] = useMemo(() => {
    const list: DefaultItem[] = [];

    // Location — shown if missing or broad
    const hasLocation = !!locationProfile;
    const locationBroad = isLocationBroad(locationProfile);
    if (!hasLocation) {
      list.push({
        id: "location",
        icon: "ri-map-pin-line",
        label: "Home base location",
        value: "Not configured",
        subValue: "Location is needed for accurate solar estimates",
        isAuto: false,
        color: "var(--color-travel)",
        editModalTitle: "Set location",
      });
    } else if (locationBroad) {
      list.push({
        id: "location",
        icon: "ri-map-pin-line",
        label: "Home base location",
        value: `${locationProfile!.locationName} (broad region)`,
        subValue: "Refine to your town for 15–30% better solar accuracy",
        isAuto: true,
        color: "var(--color-travel)",
        editModalTitle: "Refine location",
      });
    }

    // Seasons — only for guest/demo rigs
    if (isGuestOrDemo) {
      const s = (systemCast.selected_seasons as string[] | undefined) ?? [];
      list.push({
        id: "seasons",
        icon: "ri-calendar-2-line",
        label: "Travel seasons",
        value: getSeasonLabels(s),
        isAuto: true,
        color: "#6b8e5a",
        editModalTitle: "Edit travel seasons",
      });
    }

    // Autonomy — only for guest/demo rigs
    if (isGuestOrDemo) {
      list.push({
        id: "autonomy",
        icon: "ri-battery-line",
        label: "Autonomy days",
        value: getAutonomyLabel(system.autonomyDays),
        subValue: "Days of battery without sun",
        isAuto: true,
        color: "var(--color-build)",
        editModalTitle: "Edit autonomy days",
        editRoute: { tab: "rig", section: "autonomy" },
      });
    }

    // Alternator — shown by default for rig types that have alternators.
    // Auto-removed when: vehicle make+model+year confirmed AND alternator size is non-default.
    if (hasAlternator) {
      const alt = systemCast.alternator as Record<string, unknown> | null | undefined;
      const altAmps = (alt?.amps as number | undefined) ?? (alt?.alternatorAmps as number | undefined) ?? null;
      const isDefault = (alt?.is_default as boolean | undefined) ?? false;
      const vehicleConfirmed = !!(system.vehicleMake && system.vehicleModel && system.vehicleYear);
      const altSizeConfirmed = altAmps != null && !isDefault;

      if (!vehicleConfirmed || !altSizeConfirmed) {
        list.push({
          id: "alternator",
          icon: "ri-car-line",
          label: "Alternator",
          value: altAmps != null ? `${altAmps}A${isDefault ? " (factory estimate)" : ""}` : "Not configured",
          subValue: !vehicleConfirmed
            ? "Add your vehicle make, model and year first, then confirm alternator size"
            : isDefault
              ? "Verify your vehicle's actual alternator size"
              : "Confirm alternator size",
          isAuto: true,
          color: "#7c5cbf",
          editModalTitle: "Edit alternator size",
          editRoute: { tab: "rig", section: "alternator" },
        });
      }
    }

    return list;
  }, [
    locationProfile,
    isGuestOrDemo,
    system.autonomyDays,
    system.vehicleMake,
    system.vehicleModel,
    system.vehicleYear,
    systemCast,
    hasAlternator,
  ]);

  const items = useMemo(() => [...solarItems, ...nonSolarItems], [solarItems, nonSolarItems]);
  const allVerified = items.every((item) => verifiedDefaults[item.id]);
  const verifiedCount = items.filter((item) => verifiedDefaults[item.id]).length;

  const handleAccept = useCallback(async (itemId: string) => {
    const next = { ...verifiedDefaults, [itemId]: true };
    setVerifiedDefaults(next);
    if (user) {
      await supabase
        .from("saved_systems")
        .update({ verified_defaults: next })
        .eq("id", system.id)
        .eq("user_id", user.id);
    }
    onSystemChanged?.();
  }, [verifiedDefaults, user, system.id, onSystemChanged]);

  const handleSaveArrayConfig = useCallback(async (updatedArray: AtomicSolarArray) => {
    if (!user || !ai) return;
    const newAi: AtomicInventory = { ...ai, solarArrays: ai.solarArrays.map((a) => a.id === updatedArray.id ? updatedArray : a) };
    const itemId = `solar_array_${updatedArray.id}`;
    const nextVerified = { ...verifiedDefaults, [itemId]: true };
    setVerifiedDefaults(nextVerified);
    await supabase
      .from("saved_systems")
      .update({ atomic_inventory: newAi, verified_defaults: nextVerified })
      .eq("id", system.id)
      .eq("user_id", user.id);
    onSystemChanged?.();
  }, [user, ai, system.id, verifiedDefaults, onSystemChanged]);

  const handleSaveOther = useCallback(async (updates: Record<string, unknown>) => {
    if (!user) return;
    const itemId = editingItem?.id;
    const nextVerified = itemId ? { ...verifiedDefaults, [itemId]: true } : verifiedDefaults;
    setVerifiedDefaults(nextVerified);
    await supabase
      .from("saved_systems")
      .update({ ...updates, verified_defaults: nextVerified })
      .eq("id", system.id)
      .eq("user_id", user.id);
    onSystemChanged?.();
  }, [user, system.id, verifiedDefaults, editingItem, onSystemChanged]);

  const handleSaveLocation = useCallback(async (result: LocationResult) => {
    if (!user) return;
    const now = new Date().toISOString();
    const profile: LocationProfile = {
      id: generateId("loc"),
      systemId: system.id,
      name: result.name,
      locationName: result.name,
      lat: result.lat,
      lon: result.lon,
      country: result.country ?? null,
      selectedSeasons: (systemCast.selected_seasons as string[] | undefined) ?? [],
      avgSunHours: null,
      tilt: null,
      roofDirection: null,
      shadeRisk: "medium",
      selectedMount: "flat",
      selectedCharging: [],
      installationZones: [],
      autonomyDays: system.autonomyDays ?? 2,
      createdAt: now,
      updatedAt: now,
    };
    await upsertLocationProfileAsync(profile);
    const nextVerified = { ...verifiedDefaults, location: true };
    setVerifiedDefaults(nextVerified);
    await supabase
      .from("saved_systems")
      .update({ verified_defaults: nextVerified })
      .eq("id", system.id)
      .eq("user_id", user.id);
    onSystemChanged?.();
  }, [user, system.id, system.autonomyDays, systemCast, verifiedDefaults, onSystemChanged]);

  const handleEditItem = useCallback((item: DefaultItem) => {
    if (item.id === "location") {
      setEditingItem(item);
      setLocationPickerOpen(true);
      return;
    }
    if (item.id.startsWith("solar_array_")) {
      const arrId = item.id.replace("solar_array_", "");
      setEditingArrayId(arrId);
      return;
    }
    if (item.id === "solar_legacy" || item.editRoute) {
      onEditChecklistItem?.(item.id === "solar_legacy" ? "solar" : item.id);
      return;
    }
    setEditingItem(item);
  }, [onEditChecklistItem]);

  const handleDismiss = useCallback(() => {
    try { localStorage.setItem(`defaults_dismissed_${system.id}`, "1"); } catch { /* noop */ }
    setDismissed(true);
    setConfirmDismiss(false);
  }, [system.id]);

  if (!user || items.length === 0 || dismissed) return null;

  const editingArray = editingArrayId ? atomicArrays.find((a) => a.id === editingArrayId) ?? null : null;

  if (allVerified && !forceReview) {
    return (
      <>
        <div
          className="rounded-2xl border overflow-hidden"
          style={{
            background: "var(--color-card)",
            borderColor: "var(--color-surface-border)",
          }}
        >
          <div className="px-4 py-3.5">
            <div className="flex items-center gap-2 mb-1.5">
              <i className="ri-check-line text-xs flex-shrink-0" style={{ color: "var(--color-success)" }} />
              <p className="text-xs font-semibold" style={{ color: "var(--color-ink-muted)" }}>All defaults verified</p>
            </div>
            <p className="text-[11px] leading-relaxed mb-3" style={{ color: "var(--color-ink-faint)" }}>
              Your rig settings are confirmed — solar forecasts are using accurate data.
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => { setForceReview(true); setExpanded(true); }}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-[10px] font-semibold cursor-pointer whitespace-nowrap border"
                style={{ color: "var(--color-ink-muted)", borderColor: "var(--color-surface-border)", background: "var(--color-surface-subtle)" }}
              >
                <i className="ri-eye-line text-[10px]" />
                Review
              </button>
              <button
                onClick={() => setConfirmDismiss(true)}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-[10px] font-semibold cursor-pointer whitespace-nowrap border"
                style={{ color: "var(--color-ink-faint)", borderColor: "var(--color-surface-border)", background: "var(--color-surface-subtle)" }}
              >
                <i className="ri-close-line text-[10px]" />
                Dismiss
              </button>
            </div>
          </div>
        </div>

        {/* Dismiss confirmation modal */}
        {confirmDismiss && (
          <div
            className="fixed z-[200] p-4 bg-black/30 backdrop-blur-sm"
            style={{ top: 0, left: 0, right: 0, bottom: 0, display: "flex", alignItems: "center", justifyContent: "center" }}
          >
            <div
              className="w-full max-w-sm rounded-2xl overflow-hidden"
              style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}
            >
              <div className="px-5 py-4 border-b" style={{ borderColor: "var(--color-border)" }}>
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)" }}>
                    <i className="ri-information-line text-sm" style={{ color: "var(--color-warning)" }} />
                  </div>
                  <h3 className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Dismiss this panel?</h3>
                </div>
                <p className="text-[12px] leading-relaxed mt-2" style={{ color: "var(--color-ink-muted)" }}>
                  This will permanently hide the &ldquo;Verify your defaults&rdquo; sidebar card for this rig. Your verified settings will still be saved — you just won&apos;t see this prompt again.
                </p>
                <p className="text-[11px] mt-1.5" style={{ color: "var(--color-ink-faint)" }}>
                  You can always re-check your solar array settings in the Components tab.
                </p>
              </div>
              <div className="flex items-center gap-3 px-5 py-4">
                <button
                  onClick={() => setConfirmDismiss(false)}
                  className="flex-1 py-2.5 rounded-xl text-sm font-bold cursor-pointer border whitespace-nowrap"
                  style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
                >
                  Cancel
                </button>
                <button
                  onClick={handleDismiss}
                  className="flex-1 py-2.5 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap"
                  style={{ background: "var(--color-warning)", color: "#fff" }}
                >
                  Yes, dismiss it
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <>
      <div
        className="rounded-2xl border overflow-hidden"
        style={{ 
          background: "var(--color-card)", 
          borderColor: "var(--color-surface-border)",
          borderLeft: "3px solid var(--color-build)",
        }}
      >
        {/* Header */}
        <button
          onClick={() => {
            const next = !expanded;
            setExpanded(next);
            if (!next) setForceReview(false);
          }}
          className="w-full flex items-center gap-3 px-4 py-3.5 cursor-pointer"
          style={{ background: "var(--color-card)" }}
        >
          <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-build) 10%, transparent)" }}>
            <i className="ri-shield-check-line text-sm" style={{ color: "var(--color-build)" }} />
          </div>
          <div className="flex-1 min-w-0 text-left">
            <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Verify your defaults</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
              {verifiedCount} of {items.length} confirmed
              {isWizardBuilt ? " — wizard settings need your confirmation" : " — auto-set, please verify"}
            </p>
          </div>
          <div className="relative w-12 h-12 flex-shrink-0">
            <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
              <circle cx="18" cy="18" r="15" fill="none" stroke="var(--color-surface-muted)" strokeWidth="3" />
              <circle
                cx="18" cy="18" r="15" fill="none"
                stroke="var(--color-build)" strokeWidth="3"
                strokeDasharray={`${items.length > 0 ? (verifiedCount / items.length) * 94 : 0} 94`}
                strokeLinecap="round"
              />
            </svg>
            <span className="absolute inset-0 flex items-center justify-center text-[9px] font-black" style={{ color: "var(--color-build)" }}>
              {verifiedCount}/{items.length}
            </span>
          </div>
          <i className={`${expanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-sm flex-shrink-0`} style={{ color: "var(--color-ink-faint)" }} />
        </button>

        {expanded && (
          <div style={{ borderTop: "1px solid var(--color-surface-border)" }}>
            <div className="px-4 py-3" style={{ background: "color-mix(in srgb, var(--color-build) 4%, var(--color-surface))", borderBottom: "1px solid var(--color-surface-border)" }}>
              <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                <i className="ri-information-line mr-1" style={{ color: "var(--color-build)" }} />
                {isWizardBuilt
                  ? "These settings were estimated during the wizard. Confirm each one matches your actual setup before relying on solar forecasts."
                  : "These defaults were auto-calculated. Confirm or edit each one to match your actual setup."}
              </p>
            </div>

            {items.map((item, idx) => {
              const isVerified = verifiedDefaults[item.id];
              const isLast = idx === items.length - 1;
              const isSolarArray = item.id.startsWith("solar_array_");
              const isLocationItem = item.id === "location";
              const isBroadLocation = isLocationItem && isLocationBroad(locationProfile);
              // Split details: " · " separated into individual lines
              const detailLines = item.value ? item.value.split(" · ").map((s) => s.trim()).filter(Boolean) : [];

              return (
                <div
                  key={item.id}
                  style={{
                    borderBottom: isLast ? "none" : "1px solid var(--color-surface-border)",
                    background: isVerified ? "color-mix(in srgb, var(--color-success) 3%, var(--color-surface))" : "transparent",
                  }}
                >
                  {/* ── Item header row ── */}
                  <div className="flex items-center gap-2.5 px-4 pt-3 pb-1">
                    {/* Tick */}
                    <button
                      onClick={() => !isVerified && handleAccept(item.id)}
                      className="flex-shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center cursor-pointer transition-all"
                      style={{
                        borderColor: isVerified ? "var(--color-success)" : "var(--color-surface-border)",
                        background: isVerified ? "var(--color-success)" : "transparent",
                      }}
                      title={isVerified ? "Verified" : "Click to verify"}
                    >
                      {isVerified && <i className="ri-check-line text-[9px] text-white" />}
                    </button>

                    {/* Icon */}
                    <div
                      className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0"
                      style={{ background: `color-mix(in srgb, ${item.color} 12%, transparent)` }}
                    >
                      <i className={`${item.icon} text-[10px]`} style={{ color: item.color }} />
                    </div>

                    {/* Group name */}
                    <p
                      className="text-[11px] font-extrabold flex-1 min-w-0 truncate"
                      style={{ color: isVerified ? "var(--color-ink-faint)" : "var(--color-ink)" }}
                    >
                      {item.label}
                    </p>

                    {/* Actions */}
                    {!isVerified && (
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <button
                          onClick={() => handleEditItem(item)}
                          className="w-6 h-6 flex items-center justify-center rounded-md cursor-pointer transition-all hover:opacity-80 flex-shrink-0"
                          style={{ color: "var(--color-ink-muted)", background: "var(--color-surface-subtle)" }}
                          title={isSolarArray ? "Configure" : "Edit"}
                        >
                          <i className="ri-edit-line text-[10px]" />
                        </button>
                        {!isBroadLocation && (
                          <button
                            onClick={() => handleAccept(item.id)}
                            className="w-6 h-6 flex items-center justify-center rounded-md cursor-pointer transition-all hover:opacity-90 flex-shrink-0"
                            style={{ background: item.color }}
                            title="Accept"
                          >
                            <i className="ri-check-line text-[10px] text-white" />
                          </button>
                        )}
                      </div>
                    )}
                    {isVerified && (
                      <button
                        onClick={() => handleEditItem(item)}
                        className="w-6 h-6 flex items-center justify-center rounded-md cursor-pointer transition-all opacity-40 hover:opacity-80 flex-shrink-0"
                        style={{ color: "var(--color-ink-faint)", background: "var(--color-surface-subtle)" }}
                        title={isSolarArray ? "Configure" : "Edit"}
                      >
                        <i className="ri-edit-line text-[10px]" />
                      </button>
                    )}
                  </div>

                  {/* ── Detail lines ── */}
                  <div className="pl-14 pr-4 pb-3 flex flex-col gap-0.5">
                    {detailLines.map((line, li) => (
                      <p key={li} className="text-[10px] leading-snug" style={{ color: isVerified ? "var(--color-ink-faint)" : "var(--color-ink-muted)" }}>
                        {line}
                      </p>
                    ))}
                    {item.subValue && !isVerified && (
                      <p className="text-[9px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>{item.subValue}</p>
                    )}
                    {item.isAuto && !isVerified && (
                      <div className="flex items-center gap-1 mt-1 flex-wrap">
                        <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-ink-faint) 10%, transparent)", color: "var(--color-ink-faint)" }}>
                          wizard default
                        </span>
                        <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, transparent)", color: "var(--color-warning)" }}>
                          needs validation
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Solar array config modal */}
      {editingArray && (
        <SolarArrayModal
          array={editingArray}
          systemVoltage={system.voltage ?? 12}
          locationProfile={locationProfile}
          allArrays={atomicArrays}
          onSave={handleSaveArrayConfig}
          onClose={() => setEditingArrayId(null)}
        />
      )}

      {/* Universal location picker modal */}
      {locationPickerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl overflow-hidden" style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)", maxHeight: "85vh", display: "flex", flexDirection: "column" }}>
            <div className="flex items-center justify-between px-5 py-4 flex-shrink-0" style={{ borderBottom: "1px solid var(--color-border)" }}>
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-travel) 10%, var(--color-surface))" }}>
                  <i className="ri-map-pin-line text-sm" style={{ color: "var(--color-travel)" }} />
                </div>
                <div>
                  <h3 className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Refine Location</h3>
                  <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Search for your specific town or suburb</p>
                </div>
              </div>
              <button onClick={() => { setLocationPickerOpen(false); setPendingLocation(null); }} className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "var(--color-ink-faint)", background: "var(--color-surface-subtle)" }}>
                <i className="ri-close-line text-sm" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex-1">
              <UnifiedLocationPicker
                mode="full"
                value={pendingLocation ? { name: pendingLocation.name, lat: pendingLocation.lat, lon: pendingLocation.lon, country: pendingLocation.country } : null}
                onSelect={(result: LocationResult) => setPendingLocation(result)}
                onClear={() => setPendingLocation(null)}
                placeholder="Search city, suburb, postcode..."
                accentColor="var(--color-travel)"
                showTypeLabels={true}
                showGPS={true}
                autoFocus={true}
              />
              {pendingLocation && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl border mt-3" style={{ background: "color-mix(in srgb, var(--color-travel) 8%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-travel) 30%, transparent)" }}>
                  <div className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-travel) 20%, transparent)" }}>
                    <i className="ri-map-pin-fill text-xs" style={{ color: "var(--color-travel)" }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold truncate" style={{ color: "var(--color-ink)" }}>{pendingLocation.name}</p>
                    <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{pendingLocation.lat.toFixed(2)}°, {pendingLocation.lon.toFixed(2)}°</p>
                  </div>
                  <i className="ri-checkbox-circle-fill text-sm" style={{ color: "var(--color-travel)" }} />
                </div>
              )}
            </div>

            <div className="flex items-center gap-3 px-5 py-4 flex-shrink-0" style={{ borderTop: "1px solid var(--color-border)" }}>
              <button
                onClick={() => { setLocationPickerOpen(false); setPendingLocation(null); }}
                className="flex-1 py-3 rounded-xl text-sm font-bold cursor-pointer border whitespace-nowrap"
                style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  if (!pendingLocation) return;
                  setSaving(true);
                  await handleSaveLocation(pendingLocation);
                  setSaving(false);
                  setLocationPickerOpen(false);
                  setPendingLocation(null);
                  setEditingItem(null);
                }}
                disabled={!pendingLocation || saving}
                className="flex-1 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-60"
                style={{ background: "var(--color-travel)" }}
              >
                {saving ? <><i className="ri-loader-4-line animate-spin mr-1.5" />Saving...</> : <><i className="ri-check-line mr-1.5" />Save & Verify</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Seasons edit modal */}
      {editingItem?.id === "seasons" && (
        <SimpleEditModal
          title="Travel seasons"
          icon="ri-calendar-2-line"
          color="#6b8e5a"
          onClose={() => setEditingItem(null)}
          onSave={async () => {
            setSaving(true);
            await handleSaveOther({ selected_seasons: seasons });
            setSaving(false);
            setEditingItem(null);
          }}
          saving={saving}
        >
          <SeasonSelector value={seasons} onChange={setSeasons} />
        </SimpleEditModal>
      )}

      {/* Autonomy edit modal */}
      {editingItem?.id === "autonomy" && (
        <SimpleEditModal
          title="Autonomy days"
          icon="ri-battery-line"
          color="var(--color-build)"
          onClose={() => setEditingItem(null)}
          onSave={async () => {
            setSaving(true);
            await handleSaveOther({ autonomy_days: autonomy });
            setSaving(false);
            setEditingItem(null);
          }}
          saving={saving}
        >
          <AutonomySelector value={autonomy} onChange={setAutonomy} />
        </SimpleEditModal>
      )}
    </>
  );
}