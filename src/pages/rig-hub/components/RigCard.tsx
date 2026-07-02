// ── RigCard — Rich, visual rig card with banner, health glow, and status ──
// v7 — MonitoringDial in header, health at bottom, dropdown overflow fix

import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  OffGridSystem,
  LocationProfile,
  SYSTEM_TYPE_META,
  getDisplayName,
} from "@/lib/systemData";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

// ── Type-based banner images ──
const TYPE_IMAGES: Record<string, string> = {
  van:            "https://readdy.ai/api/search-image?query=A%20cozy%20camper%20van%20parked%20on%20a%20mountain%20overlook%20at%20golden%20hour%20sunset%2C%20warm%20amber%20and%20gold%20lighting%2C%20rugged%20outdoor%20adventure%20atmosphere%2C%20soft%20bokeh%20background%20with%20earthy%20warm%20tones%2C%20artistic%20travel%20photography%20style&width=400&height=160&seq=2001&orientation=landscape",
  rv:             "https://readdy.ai/api/search-image?query=A%20modern%20motorhome%20on%20an%20open%20road%20at%20golden%20hour%2C%20warm%20amber%20sunset%20sky%2C%20freedom%20and%20adventure%20feeling%2C%20rolling%20hills%20in%20soft%20warm%20tones%2C%20travel%20photography%20with%20earthy%20palette&width=400&height=160&seq=2002&orientation=landscape",
  cabin:          "https://readdy.ai/api/search-image?query=A%20rustic%20off-grid%20cabin%20nestled%20in%20a%20pine%20forest%20at%20dawn%2C%20warm%20golden%20light%20streaming%20through%20trees%2C%20peaceful%20wilderness%20setting%2C%20simple%20earthy%20color%20palette%20with%20amber%20tones&width=400&height=160&seq=2003&orientation=landscape",
  marine:         "https://readdy.ai/api/search-image?query=A%20sailing%20boat%20anchored%20in%20a%20calm%20bay%20at%20sunset%2C%20warm%20amber%20and%20gold%20reflections%20on%20water%2C%20coastal%20off-grid%20living%2C%20soft%20warm%20lighting%20with%20earthy%20tones&width=400&height=160&seq=2004&orientation=landscape",
  shed:           "https://readdy.ai/api/search-image?query=A%20well-organized%20off-grid%20workshop%20shed%20with%20warm%20interior%20lighting%2C%20solar%20panels%20on%20roof%2C%20tools%20and%20workbench%20visible%2C%20earthy%20warm%20amber%20tones%2C%20cozy%20maker%20space%20atmosphere&width=400&height=160&seq=2005&orientation=landscape",
  ute:            "https://readdy.ai/api/search-image?query=A%20rugged%20pickup%20truck%20with%20camping%20canopy%20on%20a%20dirt%20trail%20at%20sunset%2C%20warm%20amber%20lighting%2C%20off-road%20adventure%20atmosphere%2C%20dusty%20golden%20hour%20with%20earthy%20tones&width=400&height=160&seq=2006&orientation=landscape",
  camper_trailer: "https://readdy.ai/api/search-image?query=A%20vintage%20camper%20trailer%20in%20a%20scenic%20meadow%20at%20golden%20hour%2C%20warm%20amber%20sunset%20light%2C%20wildflowers%20and%20grass%2C%20peaceful%20camping%20atmosphere%20with%20earthy%20warm%20tones&width=400&height=160&seq=2007&orientation=landscape",
  caravan:        "https://readdy.ai/api/search-image?query=A%20modern%20caravan%20parked%20by%20a%20lake%20at%20sunset%2C%20warm%20amber%20reflections%20on%20calm%20water%2C%20peaceful%20touring%20lifestyle%2C%20soft%20golden%20lighting%20with%20earthy%20tones&width=400&height=160&seq=2008&orientation=landscape",
  motorhome:      "https://readdy.ai/api/search-image?query=A%20large%20motorhome%20parked%20at%20a%20coastal%20campsite%20at%20golden%20hour%2C%20warm%20amber%20sky%20over%20the%20ocean%2C%20comfortable%20touring%20lifestyle%2C%20soft%20warm%20earthy%20tones&width=400&height=160&seq=2009&orientation=landscape",
  slide_on:         "https://readdy.ai/api/search-image?query=A%20slide-on%20camper%20on%20a%20rugged%204x4%20truck%20in%20the%20outback%20at%20sunset%2C%20warm%20amber%20and%20red%20earth%20tones%2C%20remote%20adventure%20atmosphere%2C%20golden%20hour%20lighting&width=400&height=160&seq=2010&orientation=landscape",
  rooftop_tent:     "https://readdy.ai/api/search-image?query=A%20rooftop%20tent%20on%20an%20SUV%20overlooking%20a%20mountain%20valley%20at%20dawn%2C%20warm%20golden%20light%2C%20minimalist%20camping%20adventure%2C%20soft%20amber%20and%20earthy%20tones&width=400&height=160&seq=2011&orientation=landscape",
  skoolie:          "https://readdy.ai/api/search-image?query=A%20converted%20school%20bus%20parked%20in%20a%20desert%20landscape%20at%20golden%20hour%2C%20warm%20amber%20sunset%2C%20creative%20off-grid%20living%2C%20earthy%20warm%20color%20palette%20with%20soft%20bokeh&width=400&height=160&seq=2012&orientation=landscape",
  tiny_home:        "https://readdy.ai/api/search-image?query=A%20modern%20tiny%20home%20on%20wheels%20in%20a%20forest%20clearing%20at%20dawn%2C%20warm%20golden%20light%20through%20trees%2C%20minimalist%20sustainable%20living%2C%20earthy%20warm%20tones&width=400&height=160&seq=2013&orientation=landscape",
  truck_camper:     "https://readdy.ai/api/search-image?query=A%20truck%20camper%20setup%20at%20a%20mountain%20lake%20campsite%2C%20warm%20amber%20sunset%20reflections%2C%20overland%20adventure%20style%2C%20peaceful%20wilderness%20with%20earthy%20warm%20tones&width=400&height=160&seq=2014&orientation=landscape",
  houseboat:        "https://readdy.ai/api/search-image?query=A%20cozy%20houseboat%20on%20a%20calm%20river%20at%20sunset%2C%20warm%20amber%20and%20gold%20reflections%20on%20water%2C%20floating%20off-grid%20home%2C%20peaceful%20atmosphere%20with%20earthy%20tones&width=400&height=160&seq=2015&orientation=landscape",
  narrowboat:       "https://readdy.ai/api/search-image?query=A%20traditional%20narrowboat%20on%20a%20calm%20canal%20at%20golden%20hour%2C%20warm%20amber%20light%20on%20water%2C%20peaceful%20slow%20living%2C%20soft%20warm%20earthy%20color%20palette&width=400&height=160&seq=2016&orientation=landscape",
};

function getRigImageUrl(type: string): string {
  return TYPE_IMAGES[type] ?? TYPE_IMAGES.van;
}

import { getHealthScore } from "../lib/healthScore";
import { getEffectiveComponents, systemTotalBatteryAh, systemTotalSolarW, systemHasPortableArray } from "@/lib/componentsBridge";
import type { AtomicInventory } from "@/lib/atomicComponents";
import LiveDial from "./LiveDial";

// ── API-capable monitoring detection ─────────────────────────────────────────
const API_MONITOR_BRANDS = [
  "renogy", "victron", "victronenergy", "ecoflow", "bluetti",
];
const API_MONITOR_MODELS = [
  "one core", "one m1", "cerbo", "venus", "ekrano", "quattro", "multiplus",
  "color control", "ccgx", "vrm", "bmv", "smartsolar", "delta pro",
  "delta max", "river pro", "ac300", "ac200",
];

function detectApiCapable(system: OffGridSystem): { capable: boolean; brand: string | null } {
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
  const allDevices: Array<{ brand?: string; model?: string }> = [];

  if (ai) {
    allDevices.push(
      ...ai.batteries ?? [],
      ...ai.chargeControllers ?? [],
      ...(ai.monitoringDevices ?? []),
      ...(ai.integratedSystems ?? []),
    );
  }
  const ec = system.existingComponents as Record<string, unknown> | null | undefined;
  if (ec) {
    Object.values(ec).forEach((v) => {
      if (v && typeof v === "object" && "brand" in (v as object)) {
        allDevices.push(v as { brand?: string; model?: string });
      }
    });
  }

  for (const d of allDevices) {
    const brand = (d.brand ?? "").toLowerCase();
    const model = (d.model ?? "").toLowerCase();
    if (API_MONITOR_BRANDS.some((b) => brand.includes(b)) ||
        API_MONITOR_MODELS.some((m) => model.includes(m))) {
      const displayBrand = d.brand ?? null;
      return { capable: true, brand: displayBrand };
    }
  }
  return { capable: false, brand: null };
}

// ── Component chips builder ──
function buildComponentChips(system: OffGridSystem): string[] {
  const ec = getEffectiveComponents(system);
  const chips: string[] = [];
  const totalAh = systemTotalBatteryAh(system);
  const totalSolarW = systemTotalSolarW(system);
  if (ec.battery && totalAh > 0) chips.push(`${totalAh}Ah ${ec.battery.chemistry ?? ""}`.trim());
  if (ec.panels && totalSolarW > 0) chips.push(`${totalSolarW}W solar`);
  if (ec.mppt) chips.push(`${ec.mppt.maxChargeA}A MPPT`);
  if (ec.inverter) chips.push(`${ec.inverter.watts}W ${ec.inverter.type === "inverter-charger" ? "inv/chg" : "inv"}`);
  if (ec.dcdc) chips.push(`${ec.dcdc.outputA}A DC-DC`);
  return chips;
}

// ── Category status builder ──
function buildCategories(system: OffGridSystem, locationProfile: LocationProfile | null) {
  const ec = getEffectiveComponents(system);
  return [
    { id: "battery", icon: "ri-battery-2-charge-line", has: !!ec.battery },
    { id: "panels", icon: "ri-sun-line", has: !!ec.panels },
    { id: "mppt", icon: "ri-cpu-line", has: !!ec.mppt },
    { id: "inverter", icon: "ri-flashlight-line", has: !!ec.inverter },
    { id: "dcdc", icon: "ri-car-line", has: !!ec.dcdc },
    { id: "location", icon: "ri-map-pin-line", has: !!locationProfile },
  ];
}

// ── Props ──
interface RigCardProps {
  system: OffGridSystem;
  locationProfile: LocationProfile | null;
  isActive: boolean;
  onSetActive: (e: React.MouseEvent) => void;
  onDelete: (e: React.MouseEvent) => void;
  onDuplicate: (e: React.MouseEvent) => void;
  onEditName: (e: React.MouseEvent) => void;
  menuOpenId: string | null;
  setMenuOpenId: (id: string | null) => void;
  editingNameId: string | null;
  editingNameValue: string;
  onEditingNameChange: (v: string) => void;
  onSaveName: () => void;
  onCancelEditName: () => void;
}

export default function RigCard({
  system,
  locationProfile,
  isActive,
  onSetActive,
  onDelete,
  onDuplicate,
  onEditName,
  menuOpenId,
  setMenuOpenId,
  editingNameId,
  editingNameValue,
  onEditingNameChange,
  onSaveName,
  onCancelEditName,
}: RigCardProps) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const meta = SYSTEM_TYPE_META[system.type];

  // ── API monitoring detection ──
  const apiMonitor = detectApiCapable(system);

  // ── Live SOC + voltage from most recent monitoring reading ──
  const [liveSoc, setLiveSoc] = useState<number | null>(null);
  const [liveVoltage, setLiveVoltage] = useState<number | null>(null);
  const [isApiConnected, setIsApiConnected] = useState(false);

  useEffect(() => {
    if (!user || !system.id) return;
    let cancelled = false;
    supabase
      .from("monitoring_connections")
      .select("id, is_active")
      .eq("user_id", user.id)
      .eq("system_id", system.id)
      .eq("is_active", true)
      .limit(1)
      .maybeSingle()
      .then(({ data: conn }) => {
        if (cancelled || !conn) return;
        setIsApiConnected(true);
        const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
        supabase
          .from("monitoring_readings")
          .select("soc_percent, battery_voltage, recorded_at")
          .eq("user_id", user.id)
          .eq("system_id", system.id)
          .gte("recorded_at", twoHoursAgo)
          .order("recorded_at", { ascending: false })
          .limit(1)
          .maybeSingle()
          .then(({ data: reading }) => {
            if (cancelled) return;
            if (reading?.soc_percent != null) setLiveSoc(reading.soc_percent);
            if (reading?.battery_voltage != null) setLiveVoltage(reading.battery_voltage);
          });
      });
    return () => { cancelled = true; };
  }, [user, system.id]);

  const { score, grade, color: healthColor, bg: healthBg, statusText } = getHealthScore(system, locationProfile);
  const componentChips = buildComponentChips(system);
  const categories = buildCategories(system, locationProfile);
  const configuredCount = categories.filter((c) => c.has).length;
  const menuOpen = menuOpenId === system.id;
  const isEditingName = editingNameId === system.id;
  // ── Use system.photoUrl if available, fall back to type-based banner ──
  const bannerUrl = system.photoUrl || getRigImageUrl(system.type);

  // Season and portable array data
  const selectedSeasons = (system as Record<string, unknown>).selected_seasons as string[] | undefined
    ?? (system.existingComponents ? ["summer", "autumn", "winter", "spring"] : []);
  const hasPortable = systemHasPortableArray(system);
  const alternatorData = (system as Record<string, unknown>).alternator as { amps: number; is_default?: boolean } | null;
  const isDefaultAlternator = alternatorData?.is_default === true;

  const seasonLabels: Record<string, string> = { summer: "Sum", autumn: "Aut", winter: "Win", spring: "Spr" };
  const seasonColors: Record<string, string> = { summer: "#c8860a", autumn: "#a0522d", winter: "#5a7a96", spring: "#6b8e5a" };

  return (
    // NOTE: No overflow-hidden on the outer container — needed to allow the dropdown menu to overflow.
    // The banner uses its own overflow-hidden wrapper.
    <div
      onClick={() => navigate(`/rigs/${system.id}`)}
      className="group relative rounded-2xl border cursor-pointer transition-all duration-300 hover:shadow-lg"
      style={{
        borderColor: isActive ? "var(--color-build)" : "var(--color-surface-border)",
        background: "var(--color-card)",
      }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLElement).style.borderColor = "var(--color-build)";
        (e.currentTarget as HTMLElement).style.transform = "translateY(-3px)";
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLElement).style.borderColor = isActive ? "var(--color-build)" : "var(--color-surface-border)";
        (e.currentTarget as HTMLElement).style.transform = "translateY(0)";
      }}
    >
      {/* ── Banner — separate overflow-hidden wrapper so dropdown can escape ── */}
      <div className="rounded-t-2xl h-36 overflow-hidden relative">
        <img
          src={bannerUrl}
          alt={`${meta.label} build`}
          className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-[var(--color-card)]" />

        {/* Active pill */}
        {isActive && (
          <div
            className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold"
            style={{
              background: "var(--color-build)",
              color: "var(--color-card)",
            }}
          >
            <i className="ri-check-line" />
            Active
          </div>
        )}

        {/* API capable badge (not yet connected) */}
        {apiMonitor.capable && !isApiConnected && (
          <div
            className="absolute top-3 right-3 flex items-center gap-1 px-2 py-1 rounded-lg backdrop-blur-sm"
            style={{ background: "color-mix(in srgb, var(--color-card) 88%, transparent)" }}
            title={`${apiMonitor.brand ?? "This device"} supports live API monitoring`}
          >
            <i className="ri-wifi-line text-[9px]" style={{ color: "var(--color-success)" }} />
            <span className="text-[8px] font-bold" style={{ color: "var(--color-success)" }}>API</span>
          </div>
        )}
      </div>

      {/* Live monitoring dial — positioned over banner bottom-right */}
      {isApiConnected && liveSoc !== null && (
        <div
          className="absolute right-4 top-[82px] z-10 p-2 rounded-xl backdrop-blur-sm"
          style={{ background: "color-mix(in srgb, var(--color-card) 82%, transparent)" }}
          onClick={(e) => e.stopPropagation()}
          title={`Live SOC: ${liveSoc.toFixed(1)}%`}
        >
          <LiveDial soc={liveSoc} voltage={liveVoltage} size={96} />
        </div>
      )}

      {/* Live indicator (no reading yet) — positioned over banner */}
      {isApiConnected && liveSoc === null && (
        <div className="absolute right-4 top-[90px] z-10 flex items-center gap-1 px-2.5 py-1.5 rounded-lg backdrop-blur-sm"
          style={{ background: "color-mix(in srgb, var(--color-card) 82%, transparent)" }}>
          <span className="w-1.5 h-1.5 rounded-full animate-pulse inline-block" style={{ background: "var(--color-success)" }} />
          <span className="text-[9px] font-bold" style={{ color: "var(--color-success)" }}>LIVE</span>
        </div>
      )}

      {/* ── Content ── */}
      <div className="px-5 pt-4 pb-4">
        {/* Header row */}
        <div className="flex items-start justify-between gap-2">
          {/* Left: icon + name/subtitle */}
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <div
              className="w-9 h-9 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5"
              style={{ background: `color-mix(in srgb, var(--color-build) 12%, transparent)` }}
            >
              <i className={`${meta.icon} text-sm`} style={{ color: "var(--color-build)" }} />
            </div>
            <div className="min-w-0 flex-1">
              {isEditingName ? (
                <div onClick={(e) => e.stopPropagation()}>
                  <input
                    type="text"
                    value={editingNameValue}
                    onChange={(e) => onEditingNameChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") { e.stopPropagation(); onSaveName(); }
                      if (e.key === "Escape") { e.stopPropagation(); onCancelEditName(); }
                    }}
                    onBlur={onSaveName}
                    maxLength={40}
                    autoFocus
                    className="text-sm font-bold px-2 py-1 rounded-lg border outline-none w-40"
                    style={{
                      borderColor: "var(--color-build)",
                      background: "color-mix(in srgb, var(--color-build) 6%, transparent)",
                      color: "var(--color-ink)",
                    }}
                  />
                </div>
              ) : (
                <h3 className="text-sm font-bold truncate" style={{ color: "var(--color-ink)" }}>
                  {getDisplayName(system)}
                </h3>
              )}
              <p className="text-[11px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
                {system.vehicleMake && system.vehicleModel
                  ? `${system.vehicleMake} ${system.vehicleModel} ${system.vehicleYear ?? ""}`.trim()
                  : `${meta.label} · ${system.voltage}V`}
                {locationProfile?.locationName ? ` · ${locationProfile.locationName.split(",")[0]}` : ""}
              </p>
            </div>
          </div>

          {/* Right: just menu */}
          <div className="flex items-start gap-2 flex-shrink-0">
            {/* Menu */}
            <div className="relative flex-shrink-0">
              <button
                onClick={(e) => { e.stopPropagation(); setMenuOpenId(menuOpen ? null : system.id); }}
                className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer transition-colors mt-0.5"
                style={{ color: "var(--color-ink-faint)" }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "var(--color-surface-subtle)"; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
              >
                <i className="ri-more-2-fill text-sm" />
              </button>
              {menuOpen && (
                <div
                  className="absolute right-0 top-full mt-1 z-50 rounded-xl overflow-hidden min-w-[170px]"
                  style={{
                    background: "var(--color-card)",
                    border: "1px solid var(--color-surface-border)",
                    boxShadow: "0 8px 32px rgba(0,0,0,0.12)",
                  }}
                  onMouseDown={(e) => e.stopPropagation()}
                >
                  <div className="py-1">
                    {!isActive && (
                      <button
                        onClick={(e) => { e.stopPropagation(); onSetActive(e); setMenuOpenId(null); }}
                        className="w-full flex items-center gap-2 px-3 py-2 text-left text-xs font-medium cursor-pointer"
                        style={{ color: "var(--color-ink-muted)" }}
                        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "var(--color-surface-subtle)"; }}
                        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
                      >
                        <i className="ri-check-line text-xs" style={{ color: "var(--color-build)" }} /> Set active
                      </button>
                    )}
                    <button
                      onClick={(e) => { e.stopPropagation(); onEditName(e); setMenuOpenId(null); }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-left text-xs font-medium cursor-pointer"
                      style={{ color: "var(--color-ink-muted)" }}
                      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "var(--color-surface-subtle)"; }}
                      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
                    >
                      <i className="ri-pencil-line text-xs" /> Edit name
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); navigate(`/rigs/${system.id}?tab=overview`); }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-left text-xs font-medium cursor-pointer"
                      style={{ color: "var(--color-ink-muted)" }}
                      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "var(--color-surface-subtle)"; }}
                      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
                    >
                      <i className="ri-settings-3-line text-xs" /> Edit details
                    </button>
                    <div className="my-1 border-t" style={{ borderColor: "var(--color-surface-border)" }} />
                    <button
                      onClick={(e) => { e.stopPropagation(); onDuplicate(e); setMenuOpenId(null); }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-left text-xs font-medium cursor-pointer"
                      style={{ color: "var(--color-ink-muted)" }}
                      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "var(--color-surface-subtle)"; }}
                      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
                    >
                      <i className="ri-file-copy-line text-xs" /> Duplicate
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); onDelete(e); setMenuOpenId(null); }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-left text-xs font-medium cursor-pointer"
                      style={{ color: "var(--color-danger)" }}
                      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, var(--color-danger) 8%, transparent)"; }}
                      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
                    >
                      <i className="ri-delete-bin-line text-xs" /> Delete
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Season badges */}
        {selectedSeasons.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-3">
            {selectedSeasons.length === 4 ? (
              <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}>
                All year
              </span>
            ) : (
              selectedSeasons.map((s) => (
                <span key={s} className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: `${seasonColors[s] ?? "#888"}18`, color: seasonColors[s] ?? "#888" }}>
                  {seasonLabels[s] ?? s}
                </span>
              ))
            )}
            {hasPortable && (
              <span className="text-[9px] font-bold px-2 py-0.5 rounded-full flex items-center gap-0.5" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)", color: "var(--color-warning)" }}>
                <i className="ri-tent-line text-[8px]" />
                Portable
              </span>
            )}
            {isDefaultAlternator && (SYSTEM_TYPE_META[system.type]?.hasAlternator) && (
              <span className="text-[9px] font-bold px-2 py-0.5 rounded-full flex items-center gap-0.5" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)", color: "var(--color-warning)" }}>
                <i className="ri-alert-line text-[8px]" />
                Alt. default
              </span>
            )}
          </div>
        )}

        {/* Component chips */}
        {componentChips.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-3">
            {componentChips.map((c, i) => (
              <span
                key={i}
                className="text-[10px] font-semibold px-2 py-1 rounded-md"
                style={{
                  background: "var(--color-surface-subtle)",
                  color: "var(--color-ink-muted)",
                  border: "1px solid var(--color-surface-border)",
                }}
              >
                {c}
              </span>
            ))}
          </div>
        )}

        {/* Component status dots — health badge moved to footer */}
        <div className="mt-3">
          <div className="flex items-center gap-1.5">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="w-6 h-6 flex items-center justify-center rounded-md"
                style={{
                  background: cat.has
                    ? `color-mix(in srgb, var(--color-build) 15%, transparent)`
                    : "var(--color-surface-subtle)",
                }}
                title={cat.has ? `${cat.id} ✓` : `${cat.id} — not set`}
              >
                <i
                  className={`${cat.icon} text-[10px]`}
                  style={{ color: cat.has ? "var(--color-build)" : "var(--color-ink-faint)" }}
                />
              </div>
            ))}
            <span className="text-[10px] font-semibold ml-1" style={{ color: "var(--color-ink-faint)" }}>
              {configuredCount} of {categories.length} set up
            </span>
          </div>
        </div>
      </div>

      {/* ── Footer — health badge + Open hub ── */}
      <div
        className="px-5 py-3.5 border-t flex items-center justify-between rounded-b-2xl"
        style={{ borderColor: "var(--color-surface-border)" }}
      >
        {/* System Health badge — now in footer row */}
        <span
          className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full"
          style={{
            background: `color-mix(in srgb, ${healthColor} 10%, transparent)`,
            color: healthColor,
            border: `1px solid color-mix(in srgb, ${healthColor} 20%, transparent)`,
          }}
        >
          <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: healthColor }} />
          {statusText}
        </span>

        <span
          className="flex items-center gap-1 text-[11px] font-bold group-hover:gap-1.5 transition-all"
          style={{ color: "var(--color-build)" }}
        >
          Open hub <i className="ri-arrow-right-line text-xs transition-transform group-hover:translate-x-0.5" />
        </span>
      </div>
    </div>
  );
}