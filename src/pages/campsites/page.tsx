import { useState, useEffect, useCallback, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import PageShell from "@/components/feature/PageShell";
import PageSEO from "@/components/base/PageSEO";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useSavedCampsites } from "@/hooks/useSavedCampsites";
import { loadAllSystemsAsync, getActiveSystemId, type OffGridSystem, SYSTEM_TYPE_META } from "@/lib/systemData";
import SubmitCampsiteReportModal from "./components/SubmitCampsiteReportModal";
import CommunityIntelSection from "./components/CommunityIntelSection";
import SkeletonCard from "@/components/base/SkeletonCard";
import SmartRecommendations from "./components/SmartRecommendations";
import MapsDeepLinks from "./components/MapsDeepLinks";
import SubmitCampsiteModal from "./components/SubmitCampsiteModal";
import SubmitDumpPointModal from "./components/SubmitDumpPointModal";
import MonthSelector from "./components/MonthSelector";
import { IntelIcons, IntelLegend } from "./components/IntelIcons";
import SolarSparkline from "./components/SolarSparkline";
import SmartReportCard from "./components/SmartReportCard";
import PhotoGallery from "./components/PhotoGallery";
import CampsitePhotoUpload from "./components/CampsitePhotoUpload";
import LegalStatusBadge from "./components/LegalStatusBadge";
import CampsiteLegalDrawer from "./components/CampsiteLegalDrawer";
import WattPageIntroBanner from "@/components/feature/WattPageIntroBanner";
import GuestPrompt from "@/components/feature/GuestPrompt";
import { safeParseJson } from "@/lib/safeStorage";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Campsite {
  id: string;
  name: string;
  lat: number;
  lng: number;
  type: "free" | "caravan_park" | "national_park" | "station" | "rest_area";
  country: string | null;
  photo_source: string | null;
  state_region: string | null;
  address: string | null;
  website: string | null;
  is_free: boolean;
  facilities: string[];
  avg_sun_hours: number | null;
  solar_score: number | null;
  elevation_m: number | null;
  verified: boolean;
  report_count: number;
  fees_per_night: number | null;
  photo_url: string | null;
  photo_urls: string[] | null;
  distance_km?: number;
  avg_yield_pct: number | null;
  legal_status: string | null;
  max_nights_limit: number | null;
  permit_required: boolean;
  night_rules: string | null;
  bylaw_source: string | null;
  permit_url: string | null;
  legal_notes: string | null;
  avg_signal_bars: number | null;
  common_shade_level: string | null;
  starlink_success_rate: number | null;
  avg_road_condition: string | null;
  booking_url: string | null;
  last_reported_at: string | null;
  // Water services (Phase 1 schema additions)
  potable_water_available?: boolean | null;
  dump_station_available?: boolean | null;
  lpg_refill_available?: boolean | null;
  // Monthly PSH (precomputed)
  psh_jan: number | null;
  psh_feb: number | null;
  psh_mar: number | null;
  psh_apr: number | null;
  psh_may: number | null;
  psh_jun: number | null;
  psh_jul: number | null;
  psh_aug: number | null;
  psh_sep: number | null;
  psh_oct: number | null;
  psh_nov: number | null;
  psh_dec: number | null;
}

const MONTH_KEYS = ["psh_jan","psh_feb","psh_mar","psh_apr","psh_may","psh_jun","psh_jul","psh_aug","psh_sep","psh_oct","psh_nov","psh_dec"] as const;

function getMonthPsh(campsite: Campsite, monthIdx: number): number | null {
  const key = MONTH_KEYS[monthIdx];
  const val = campsite[key as keyof Campsite];
  if (val != null) return val as number;
  return campsite.avg_sun_hours;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function solarScoreColor(score: number | null): string {
  if (score == null) return "#94a3b8";
  if (score >= 75) return "var(--color-success)";
  if (score >= 50) return "var(--color-warning)";
  if (score >= 30) return "var(--color-warning)";
  return "var(--color-danger)";
}

function solarScoreLabel(score: number | null): string {
  if (score == null) return "Unknown";
  if (score >= 75) return "Excellent";
  if (score >= 50) return "Good";
  if (score >= 30) return "Moderate";
  return "Low";
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function compatibilityScore(campsite: Campsite, system: OffGridSystem | null, monthPsh: number | null): { pct: number; label: string; color: string } | null {
  if (!system || !monthPsh) return null;
  const ec = system.existingComponents;
  const panelWatts = ec.panels ? ec.panels.watts * ec.panels.qty : 0;
  if (!panelWatts || !ec.battery) return null;
  const dailyYield = panelWatts * monthPsh * 0.80;
  const usable = ec.battery.chemistry === "lifepo4" ? 0.90 : 0.50;
  const usableWh = ec.battery.ah * ec.battery.qty * system.voltage * usable;
  const estimatedDailyLoad = usableWh * 0.6 / 2;
  const pct = Math.min(150, Math.round((dailyYield / estimatedDailyLoad) * 100));
  const label = pct >= 100 ? "Great fit" : pct >= 70 ? "Should work" : "Marginal";
  const color = pct >= 100 ? "var(--color-success)" : pct >= 70 ? "var(--color-warning)" : "var(--color-danger)";
  return { pct, label, color };
}

// ─── Simple Levenshtein distance for client-side fuzzy matching ───────────────
function levenshteinDistance(a: string, b: string): number {
  const matrix: number[][] = [];
  for (let i = 0; i <= b.length; i++) {
    matrix[i] = [i];
  }
  for (let j = 0; j <= a.length; j++) {
    matrix[0][j] = j;
  }
  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }
  return matrix[b.length][a.length];
}

const TYPE_META: Record<string, { label: string; icon: string; color: string }> = {
  free:          { label: "Free Camp",     icon: "ri-tent-line",        color: "var(--color-success)" },
  caravan_park:  { label: "Caravan Park",  icon: "ri-caravan-line",     color: "var(--color-warning)" },
  national_park: { label: "National Park", icon: "ri-tree-line",        color: "var(--color-success)" },
  station:       { label: "Station Stay",  icon: "ri-home-3-line",      color: "var(--color-warning)" },
  rest_area:     { label: "Rest Area",     icon: "ri-parking-box-line", color: "#94a3b8" },
};

const FACILITY_ICONS: Record<string, string> = {
  toilets: "ri-community-line",
  showers: "ri-drop-line",
  drinking_water: "ri-drop-line",
  bbq: "ri-fire-line",
  power: "ri-plug-2-line",
};

// ─── Campsite Card ────────────────────────────────────────────────────────────

function CampsiteCard({ campsite, system, onSelect, savedIds, onToggleSave, trips, onAddToTrip, selectedMonth }: {
  campsite: Campsite;
  system: OffGridSystem | null;
  onSelect: (c: Campsite) => void;
  savedIds: Set<string>;
  onToggleSave: (id: string) => void;
  trips: { id: string; name: string }[];
  onAddToTrip: (campsite: Campsite, tripId: string) => void;
  selectedMonth: number;
}) {
  const typeMeta = TYPE_META[campsite.type] ?? TYPE_META.free;
  const monthPsh = getMonthPsh(campsite, selectedMonth);
  const scoreColor = solarScoreColor(campsite.solar_score);
  const compat = compatibilityScore(campsite, system, monthPsh);
  const isSaved = savedIds.has(campsite.id);
  const [tripDropdown, setTripDropdown] = useState(false);
  const dropRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropRef.current && !dropRef.current.contains(e.target as Node)) setTripDropdown(false);
    };
    if (tripDropdown) document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [tripDropdown]);

  const photos = campsite.photo_urls?.length ? campsite.photo_urls : campsite.photo_url ? [campsite.photo_url] : [];

  // Build monthly array for sparkline
  const monthlyPsh = [
    campsite.psh_jan, campsite.psh_feb, campsite.psh_mar, campsite.psh_apr,
    campsite.psh_may, campsite.psh_jun, campsite.psh_jul, campsite.psh_aug,
    campsite.psh_sep, campsite.psh_oct, campsite.psh_nov, campsite.psh_dec,
  ];

  const photoCount = photos.length;

  return (
    <div className="flex flex-col rounded-2xl border overflow-hidden" style={{ background: "#fff", borderColor: "#e8e3da" }}>
      {/* Photo or solar bar */}
      {photos.length > 0 ? (
        <button onClick={() => onSelect(campsite)} className="relative h-36 overflow-hidden cursor-pointer block w-full">
          <img src={photos[0]} alt={campsite.name} className="w-full h-full object-cover object-top" loading="lazy" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
          {/* Solar score badge */}
          <div className="absolute top-2 right-2 flex items-center gap-1 px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, #000, transparent 40%)", backdropFilter: "blur(8px)" }}>
            <i className="ri-sun-line text-[9px] text-white" />
            <span className="text-[9px] font-bold text-white">{solarScoreLabel(campsite.solar_score)}</span>
          </div>
          {/* Photo count badge */}
          {photoCount > 1 && (
            <div className="absolute top-2 left-2 flex items-center gap-1 px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, #000, transparent 40%)", backdropFilter: "blur(8px)" }}>
              <i className="ri-image-line text-[9px] text-white" />
              <span className="text-[9px] font-bold text-white">{photoCount}</span>
            </div>
          )}
          {/* Distance badge */}
          {campsite.distance_km != null && (
            <div className="absolute bottom-2 left-2 flex items-center gap-1 px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, #000, transparent 40%)", backdropFilter: "blur(8px)" }}>
              <i className="ri-map-pin-line text-[9px] text-white" />
              <span className="text-[9px] font-bold text-white">{campsite.distance_km < 10 ? campsite.distance_km.toFixed(1) : Math.round(campsite.distance_km)} km</span>
            </div>
          )}
          {/* Dot indicators for multiple photos */}
          {photoCount > 1 && (
            <div className="absolute bottom-2 right-2 flex gap-1">
              {photos.slice(0, 5).map((_, i) => (
                <div key={i} className="w-1 h-1 rounded-full" style={{ background: i === 0 ? "#fff" : "rgba(255,255,255,0.4)" }} />
              ))}
              {photoCount > 5 && <span className="text-[7px] text-white/60">+{photoCount - 5}</span>}
            </div>
          )}
        </button>
      ) : (
        <button onClick={() => onSelect(campsite)} className="block w-full cursor-pointer">
          <div className="h-1.5 w-full" style={{ background: "var(--color-surface-muted)" }}>
            <div className="h-full transition-all" style={{ width: `${campsite.solar_score ?? 50}%`, background: scoreColor }} />
          </div>
        </button>
      )}

      <div className="p-4 flex flex-col gap-3 flex-1">
        {/* Header */}
        <button onClick={() => onSelect(campsite)} className="flex items-start gap-3 text-left cursor-pointer w-full">
          <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${typeMeta.color}12` }}>
            <i className={`${typeMeta.icon} text-sm`} style={{ color: typeMeta.color }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-black leading-tight truncate" style={{ color: "var(--color-ink)" }}>{campsite.name}</p>
            <p className="text-[10px] mt-0.5 truncate" style={{ color: "#9a9a8a" }}>
              {campsite.address ?? [campsite.state_region, campsite.country].filter(Boolean).join(", ") ?? "Location unknown"}
            </p>
          </div>
          <div className="flex flex-col items-end gap-1 flex-shrink-0">
            <div className="flex items-center gap-1 px-2 py-0.5 rounded-full" style={{ background: `${scoreColor}12` }}>
              <i className="ri-sun-line text-[9px]" style={{ color: scoreColor }} />
              <span className="text-[9px] font-bold" style={{ color: scoreColor }}>{solarScoreLabel(campsite.solar_score)}</span>
            </div>
            {campsite.is_free && (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "rgba(34,197,94,0.10)", color: "var(--color-success)" }}>Free</span>
            )}
          </div>
        </button>

        {/* Solar sparkline */}
        <SolarSparkline monthly={monthlyPsh} selectedMonth={selectedMonth} height={28} />

        {/* Intel icons row */}
        <div className="flex items-center justify-between">
          <IntelIcons
            data={{
              signalBars: campsite.avg_signal_bars,
              starlinkRate: campsite.starlink_success_rate,
              roadCondition: campsite.avg_road_condition,
              shadeLevel: campsite.common_shade_level,
            }}
            size="sm"
          />
          {campsite.verified && (
            <div className="flex items-center gap-1">
              <i className="ri-verified-badge-line text-[10px]" style={{ color: "var(--color-success)" }} />
              <span className="text-[9px] font-semibold" style={{ color: "var(--color-success)" }}>Verified</span>
            </div>
          )}
        </div>

        {/* Solar + distance */}
        {(monthPsh != null || campsite.distance_km != null) && (
          <div className="flex items-center gap-3 flex-wrap">
            {monthPsh != null && (
              <div className="flex items-center gap-1.5">
                <i className="ri-sun-line text-[11px]" style={{ color: "var(--color-warning)" }} />
                <span className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>{monthPsh.toFixed(1)}h</span>
                <span className="text-[10px]" style={{ color: "#9a9a8a" }}>sun/day</span>
              </div>
            )}
            {compat && (
              <>
                <div className="w-px h-3" style={{ background: "#e8e3da" }} />
                <div className="flex items-center gap-1">
                  <div className="w-1.5 h-1.5 rounded-full" style={{ background: compat.color }} />
                  <span className="text-[10px] font-semibold" style={{ color: compat.color }}>{compat.label}</span>
                </div>
              </>
            )}
            {campsite.distance_km != null && !photos.length && (
              <>
                <div className="w-px h-3" style={{ background: "#e8e3da" }} />
                <div className="flex items-center gap-1">
                  <i className="ri-map-pin-line text-[10px]" style={{ color: "var(--color-ink-faint)" }} />
                  <span className="text-[10px] font-semibold" style={{ color: "#7a8a7c" }}>
                    {campsite.distance_km < 10 ? campsite.distance_km.toFixed(1) : Math.round(campsite.distance_km)} km away
                  </span>
                </div>
              </>
            )}
          </div>
        )}

        {/* Facilities */}
        {campsite.facilities?.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap">
            {campsite.facilities.slice(0, 4).map((f) => (
              <div key={f} className="flex items-center gap-1 px-2 py-0.5 rounded-full" style={{ background: "#f5f2ec", border: "1px solid #e8e3da" }}>
                <i className={`${FACILITY_ICONS[f] ?? "ri-checkbox-line"} text-[9px]`} style={{ color: "#7a8a7c" }} />
                <span className="text-[9px] capitalize" style={{ color: "#7a8a7c" }}>{f.replace("_", " ")}</span>
              </div>
            ))}
            {campsite.facilities.length > 4 && (
              <span className="text-[9px]" style={{ color: "#9a9a8a" }}>+{campsite.facilities.length - 4}</span>
            )}
          </div>
        )}

        {/* Water service badges */}
        {(campsite.potable_water_available || campsite.dump_station_available || campsite.lpg_refill_available) && (
          <div className="flex items-center gap-1.5 flex-wrap">
            {campsite.potable_water_available && (
              <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-full" style={{ background: "rgba(14,165,233,0.08)", border: "1px solid rgba(14,165,233,0.2)" }}>
                <i className="ri-drop-fill text-[9px]" style={{ color: "var(--color-info)" }} />
                <span className="text-[9px] font-semibold" style={{ color: "var(--color-info)" }}>Water</span>
              </div>
            )}
            {campsite.dump_station_available && (
              <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-full" style={{ background: "rgba(120,113,108,0.08)", border: "1px solid rgba(120,113,108,0.2)" }}>
                <i className="ri-water-flash-line text-[9px]" style={{ color: "#78716c" }} />
                <span className="text-[9px] font-semibold" style={{ color: "#78716c" }}>Dump</span>
              </div>
            )}
            {campsite.lpg_refill_available && (
              <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-full" style={{ background: "rgba(249,115,22,0.08)", border: "1px solid rgba(249,115,22,0.2)" }}>
                <i className="ri-fire-line text-[9px]" style={{ color: "var(--color-warning)" }} />
                <span className="text-[9px] font-semibold" style={{ color: "var(--color-warning)" }}>LPG</span>
              </div>
            )}
          </div>
        )}

        {/* Legal status badge */}
        {campsite.legal_status && campsite.legal_status !== "unknown" && (
          <LegalStatusBadge
            legalStatus={campsite.legal_status}
            maxNights={campsite.max_nights_limit}
            permitRequired={campsite.permit_required}
            size="sm"
          />
        )}

        {/* Action row */}
        <div className="flex items-center gap-2 pt-1 border-t" style={{ borderColor: "#f0ece4" }}>
          {/* Add to trip */}
          <div className="relative flex-1" ref={dropRef}>
            <button
              onClick={(e) => { e.stopPropagation(); setTripDropdown(!tripDropdown); }}
              className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
              style={{ background: "rgba(249,115,22,0.08)", border: "1px solid rgba(249,115,22,0.25)", color: "var(--color-warning)" }}
            >
              <i className="ri-route-line text-xs" />Add to Trip
            </button>
            {tripDropdown && (
              <div className="absolute bottom-full left-0 right-0 mb-1 rounded-xl border overflow-hidden z-20" style={{ background: "#fff", borderColor: "#e8e3da", boxShadow: "0 8px 24px color-mix(in srgb, #000, transparent 12%)" }}>
                {trips.length === 0 ? (
                  <Link to="/trip-planner" className="block px-3 py-2.5 text-xs font-semibold cursor-pointer" style={{ color: "#7a8a7c" }}>
                    <i className="ri-add-line mr-1.5" />Create a trip first
                  </Link>
                ) : (
                  trips.map((t) => (
                    <button
                      key={t.id}
                      onClick={(e) => { e.stopPropagation(); onAddToTrip(campsite, t.id); setTripDropdown(false); }}
                      className="w-full px-3 py-2.5 text-left text-xs font-semibold border-b last:border-0 cursor-pointer transition-colors"
                      style={{ borderColor: "#f0ece4", color: "#1c2b1e" }}
                      onMouseEnter={(e) => (e.currentTarget as HTMLElement).style.background = "#faf8f4"}
                      onMouseLeave={(e) => (e.currentTarget as HTMLElement).style.background = "#fff"}
                    >
                      <i className="ri-route-line mr-1.5" style={{ color: "var(--color-warning)" }} />{t.name}
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Save heart */}
          <button
            onClick={(e) => { e.stopPropagation(); onToggleSave(campsite.id); }}
            className="w-8 h-8 flex items-center justify-center rounded-xl border cursor-pointer transition-all flex-shrink-0"
            style={isSaved
              ? { borderColor: "rgba(244,63,94,0.3)", color: "var(--color-danger)", background: "rgba(244,63,94,0.08)" }
              : { borderColor: "#e8e3da", color: "#c0c8c2", background: "#faf8f4" }
            }
            title={isSaved ? "Remove from saved" : "Save campsite"}
          >
            <i className={`${isSaved ? "ri-heart-fill" : "ri-heart-line"} text-sm`} />
          </button>

          {/* Report count */}
          <div className="flex items-center gap-1 flex-shrink-0">
            {campsite.report_count > 0 && (
              <span className="text-[9px]" style={{ color: "#9a9a8a" }}>{campsite.report_count}</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Detail Drawer ────────────────────────────────────────────────────────────

function CampsiteDetailDrawer({ campsite, system, onClose, onReportSubmitted, savedIds, onToggleSave, trips, onAddToTrip, selectedMonth }: {
  campsite: Campsite;
  system: OffGridSystem | null;
  onClose: () => void;
  onReportSubmitted: () => void;
  savedIds: Set<string>;
  onToggleSave: (id: string) => void;
  trips: { id: string; name: string }[];
  onAddToTrip: (campsite: Campsite, tripId: string) => void;
  selectedMonth: number;
}) {
  const typeMeta = TYPE_META[campsite.type] ?? TYPE_META.free;
  const scoreColor = solarScoreColor(campsite.solar_score);
  const monthPsh = getMonthPsh(campsite, selectedMonth);
  const compat = compatibilityScore(campsite, system, monthPsh);
  const mapsLink = `https://www.google.com/maps?q=${campsite.lat},${campsite.lng}`;
  const [reportOpen, setReportOpen] = useState(false);
  const [tripDropdown, setTripDropdown] = useState(false);
  const isSaved = savedIds.has(campsite.id);
  const photos = campsite.photo_urls?.length ? campsite.photo_urls : campsite.photo_url ? [campsite.photo_url] : [];
  const [photoIdx, setPhotoIdx] = useState(0);
  const [photoRefreshKey, setPhotoRefreshKey] = useState(0);

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm" onClick={onClose} />
      <div className="fixed top-0 right-0 bottom-0 z-50 w-full max-w-md flex flex-col border-l overflow-hidden" style={{ background: "#faf8f4", borderColor: "#e8e3da" }}>
        {/* Header */}
        <div className="flex items-start gap-3 p-5 border-b" style={{ borderColor: "#e8e3da" }}>
          <div className="w-10 h-10 flex items-center justify-center rounded-2xl flex-shrink-0" style={{ background: `${typeMeta.color}12` }}>
            <i className={`${typeMeta.icon} text-base`} style={{ color: typeMeta.color }} />
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-base font-black leading-tight" style={{ color: "var(--color-ink)" }}>{campsite.name}</h2>
            <p className="text-[11px] mt-0.5" style={{ color: "#9a9a8a" }}>
              {campsite.address ?? [campsite.state_region, campsite.country].filter(Boolean).join(", ")}
            </p>
          </div>
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              onClick={() => onToggleSave(campsite.id)}
              className="w-8 h-8 flex items-center justify-center rounded-full cursor-pointer transition-all"
              style={isSaved ? { background: "rgba(244,63,94,0.10)", borderColor: "rgba(244,63,94,0.30)", color: "var(--color-danger)" } : { background: "#f0ece4", borderColor: "#e8e3da", color: "#7a8a7c" }}
              title={isSaved ? "Saved" : "Save"}
            >
              <i className={`${isSaved ? "ri-heart-fill" : "ri-heart-line"} text-sm`} />
            </button>
            <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full cursor-pointer" style={{ background: "var(--color-surface-muted)" }}>
              <i className="ri-close-line text-sm" style={{ color: "#7a8a7c" }} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-4">
          {/* Photo Gallery — REPLACES old carousel */}
          <PhotoGallery campsiteId={campsite.id} campsiteName={campsite.name} key={photoRefreshKey} />

          {/* Add photo button */}
          <div className="flex items-center justify-between">
            <CampsitePhotoUpload
              campsiteId={campsite.id}
              campsiteName={campsite.name}
              onUploaded={() => setPhotoRefreshKey((k) => k + 1)}
            />
            {photos.length === 0 && (
              <span className="text-[10px]" style={{ color: "#c0c8c2" }}>AI photos seeding soon</span>
            )}
          </div>

          {/* Map embed — only if no photos */}
          {photos.length === 0 && (
            <div className="rounded-2xl overflow-hidden" style={{ height: 180, border: "1px solid #e8e3da" }}>
              <iframe
                title={`Map for ${campsite.name}`}
                width="100%"
                height="100%"
                style={{ border: 0 }}
                src={`https://maps.google.com/maps?q=${campsite.lat},${campsite.lng}&z=13&output=embed`}
                allowFullScreen
              />
            </div>
          )}

          {/* Solar intel */}
          <div className="rounded-2xl p-4 flex flex-col gap-3" style={{ background: `${scoreColor}08`, border: `1px solid ${scoreColor}20` }}>
            <div className="flex items-center gap-2">
              <i className="ri-sun-line text-sm" style={{ color: scoreColor }} />
              <p className="text-[11px] font-black uppercase tracking-wider" style={{ color: scoreColor }}>Solar Intelligence</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-0.5 p-3 rounded-xl" style={{ background: "rgba(255,255,255,0.8)" }}>
                <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Sun Hours</span>
                <span className="text-xl font-black" style={{ color: "var(--color-ink)" }}>{monthPsh?.toFixed(1) ?? "\u2014"}h</span>
                <span className="text-[9px]" style={{ color: "#9a9a8a" }}>for selected month</span>
              </div>
              <div className="flex flex-col gap-0.5 p-3 rounded-xl" style={{ background: "rgba(255,255,255,0.8)" }}>
                <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Solar Score</span>
                <span className="text-xl font-black" style={{ color: scoreColor }}>{campsite.solar_score ?? "\u2014"}</span>
                <span className="text-[9px]" style={{ color: scoreColor }}>{solarScoreLabel(campsite.solar_score)}</span>
              </div>
            </div>
            {compat && (
              <div className="flex items-center gap-2.5 p-3 rounded-xl" style={{ background: "rgba(255,255,255,0.8)" }}>
                <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: `${compat.color}15` }}>
                  <i className={`${SYSTEM_TYPE_META[system?.type ?? "van"].icon} text-sm`} style={{ color: compat.color }} />
                </div>
                <div>
                  <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>Your rig: <span style={{ color: compat.color }}>{compat.label}</span></p>
                  <p className="text-[10px]" style={{ color: "#9a9a8a" }}>{compat.pct}% solar coverage estimated</p>
                </div>
              </div>
            )}
          </div>

          {/* Intel icons detail */}
          <div className="rounded-2xl p-4 flex flex-col gap-3" style={{ background: "#fff", border: "1px solid #e8e3da" }}>
            <p className="text-[10px] font-black uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Site Intel</p>
            <div className="flex items-center gap-3">
              <IntelIcons
                data={{
                  signalBars: campsite.avg_signal_bars,
                  starlinkRate: campsite.starlink_success_rate,
                  roadCondition: campsite.avg_road_condition,
                  shadeLevel: campsite.common_shade_level,
                }}
                size="md"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              {campsite.avg_signal_bars != null && (
                <div className="flex items-center gap-2 p-2 rounded-lg" style={{ background: "#f5f2ec" }}>
                  <i className="ri-signal-wifi-line text-xs" style={{ color: campsite.avg_signal_bars >= 3 ? "var(--color-success)" : "var(--color-warning)" }} />
                  <span className="text-[10px]" style={{ color: "#7a8a7c" }}>{campsite.avg_signal_bars} bars signal</span>
                </div>
              )}
              {campsite.starlink_success_rate != null && (
                <div className="flex items-center gap-2 p-2 rounded-lg" style={{ background: "#f5f2ec" }}>
                  <i className="ri-radar-line text-xs" style={{ color: campsite.starlink_success_rate >= 80 ? "var(--color-success)" : campsite.starlink_success_rate >= 50 ? "var(--color-warning)" : "var(--color-danger)" }} />
                  <span className="text-[10px]" style={{ color: "#7a8a7c" }}>Starlink {campsite.starlink_success_rate}%</span>
                </div>
              )}
              {campsite.avg_road_condition && (
                <div className="flex items-center gap-2 p-2 rounded-lg" style={{ background: "#f5f2ec" }}>
                  <i className="ri-road-map-line text-xs" style={{ color: campsite.avg_road_condition === "paved" ? "var(--color-success)" : campsite.avg_road_condition === "gravel" ? "var(--color-warning)" : "var(--color-warning)" }} />
                  <span className="text-[10px] capitalize" style={{ color: "#7a8a7c" }}>{campsite.avg_road_condition} road</span>
                </div>
              )}
              {campsite.common_shade_level && (
                <div className="flex items-center gap-2 p-2 rounded-lg" style={{ background: "#f5f2ec" }}>
                  <i className="ri-cloud-line text-xs" style={{ color: campsite.common_shade_level === "no_shade" ? "var(--color-success)" : campsite.common_shade_level === "light" ? "var(--color-warning)" : "var(--color-warning)" }} />
                  <span className="text-[10px] capitalize" style={{ color: "#7a8a7c" }}>{campsite.common_shade_level.replace("_", " ")} shade</span>
                </div>
              )}
            </div>
          </div>

          {/* Details */}
          <div className="rounded-2xl p-4 flex flex-col gap-2.5" style={{ background: "#fff", border: "1px solid #e8e3da" }}>
            <p className="text-[10px] font-black uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Details</p>
            {[
              { icon: typeMeta.icon, label: "Type", value: typeMeta.label, color: typeMeta.color },
              { icon: "ri-money-dollar-circle-line", label: "Cost", value: campsite.is_free ? "Free" : campsite.fees_per_night ? `$${campsite.fees_per_night}/night` : "Fees apply", color: campsite.is_free ? "var(--color-success)" : "var(--color-warning)" },
              campsite.elevation_m ? { icon: "ri-landscape-line", label: "Elevation", value: `${campsite.elevation_m}m`, color: "#7a8a7c" } : null,
              campsite.distance_km != null ? { icon: "ri-map-pin-line", label: "Distance", value: `${campsite.distance_km < 10 ? campsite.distance_km.toFixed(1) : Math.round(campsite.distance_km)} km from you`, color: "#7a8a7c" } : null,
              campsite.website ? { icon: "ri-global-line", label: "Website", value: "Visit website", color: "#7a8a7c", href: campsite.website } : null,
            ].filter(Boolean).map((item, i) => item && (
              <div key={i} className="flex items-center gap-2.5">
                <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${item.color}12` }}>
                  <i className={`${item.icon} text-xs`} style={{ color: item.color }} />
                </div>
                <span className="text-[11px] flex-1" style={{ color: "var(--color-ink-muted)" }}>{item.label}</span>
                {item.href ? (
                  <a href={item.href} target="_blank" rel="nofollow noopener" className="text-[11px] font-semibold cursor-pointer" style={{ color: item.color }}>{item.value}</a>
                ) : (
                  <span className="text-[11px] font-semibold" style={{ color: item.color }}>{item.value}</span>
                )}
              </div>
            ))}
          </div>

          {/* Water Services */}
          {(campsite.potable_water_available || campsite.dump_station_available || campsite.lpg_refill_available) && (
            <div className="rounded-2xl p-4" style={{ background: "rgba(14,165,233,0.04)", border: "1px solid rgba(14,165,233,0.2)" }}>
              <p className="text-[10px] font-black uppercase tracking-wider mb-3" style={{ color: "var(--color-info)" }}>Water &amp; Gas Services</p>
              <div className="flex flex-wrap gap-2">
                {campsite.potable_water_available && (
                  <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full" style={{ background: "rgba(14,165,233,0.1)", border: "1px solid rgba(14,165,233,0.25)" }}>
                    <i className="ri-drop-fill text-xs" style={{ color: "var(--color-info)" }} />
                    <span className="text-[11px] font-semibold" style={{ color: "var(--color-info)" }}>Potable Water</span>
                  </div>
                )}
                {campsite.dump_station_available && (
                  <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full" style={{ background: "rgba(120,113,108,0.1)", border: "1px solid rgba(120,113,108,0.25)" }}>
                    <i className="ri-water-flash-line text-xs" style={{ color: "#78716c" }} />
                    <span className="text-[11px] font-semibold" style={{ color: "#78716c" }}>Dump Station</span>
                  </div>
                )}
                {campsite.lpg_refill_available && (
                  <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full" style={{ background: "rgba(249,115,22,0.1)", border: "1px solid rgba(249,115,22,0.25)" }}>
                    <i className="ri-fire-line text-xs" style={{ color: "var(--color-warning)" }} />
                    <span className="text-[11px] font-semibold" style={{ color: "var(--color-warning)" }}>LPG Refill</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Facilities */}
          {campsite.facilities?.length > 0 && (
            <div className="rounded-2xl p-4" style={{ background: "#fff", border: "1px solid #e8e3da" }}>
              <p className="text-[10px] font-black uppercase tracking-wider mb-3" style={{ color: "var(--color-ink-faint)" }}>Facilities</p>
              <div className="flex flex-wrap gap-2">
                {campsite.facilities.map((f) => (
                  <div key={f} className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full" style={{ background: "#f5f2ec", border: "1px solid #e8e3da" }}>
                    <i className={`${FACILITY_ICONS[f] ?? "ri-checkbox-line"} text-xs`} style={{ color: "#7a8a7c" }} />
                    <span className="text-[11px] capitalize" style={{ color: "#7a8a7c" }}>{f.replace("_", " ")}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Legal Status Detail */}
          {campsite.legal_status && (
            <div className="rounded-2xl p-4" style={{ background: "#fff", border: "1px solid #e8e3da" }}>
              <p className="text-[10px] font-black uppercase tracking-wider mb-3" style={{ color: "var(--color-ink-faint)" }}>Legal Camping Status</p>
              <CampsiteLegalDrawer
                legalStatus={campsite.legal_status}
                maxNightsLimit={campsite.max_nights_limit}
                permitRequired={campsite.permit_required}
                permitUrl={campsite.permit_url}
                bylawSource={campsite.bylaw_source}
                nightRules={campsite.night_rules}
                legalNotes={campsite.legal_notes}
              />
              {campsite.legal_status === "unknown" && (
                <p className="text-[10px] leading-relaxed mt-2" style={{ color: "var(--color-ink-faint)" }}>
                  Legal status not yet verified. Always check with local council or land manager before camping.
                </p>
              )}
            </div>
          )}

          {/* Smart Community Reports */}
          <SmartReportCard campsiteId={campsite.id} campsiteName={campsite.name} />

          {/* Booking link */}
          {campsite.booking_url && (
            <a
              href={campsite.booking_url}
              target="_blank"
              rel="nofollow noopener"
              className="flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap text-white"
              style={{ background: "var(--color-success)" }}
            >
              <i className="ri-calendar-check-line text-sm" />
              Book this campsite
            </a>
          )}

          {/* Smart Recommendations */}
          <SmartRecommendations
            currentCampsiteId={campsite.id}
            currentType={campsite.type}
            currentState={campsite.state_region}
            currentSolarScore={campsite.solar_score}
            systemType={system?.type ?? null}
          />

          {/* Community reports submit */}
          <div className="rounded-2xl p-4" style={{ background: "#fff", border: "1px solid #e8e3da" }}>
            <div className="flex items-center justify-between mb-3">
              <p className="text-[10px] font-black uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Community Reports</p>
              {campsite.report_count > 0 && (
                <span className="text-[10px] font-semibold" style={{ color: "#7a8a7c" }}>{campsite.report_count} report{campsite.report_count !== 1 ? "s" : ""}</span>
              )}
            </div>
            {campsite.report_count === 0 ? (
              <p className="text-[11px] mb-3" style={{ color: "#9a9a8a" }}>No community reports yet. Be the first to share your solar yield data!</p>
            ) : (
              <p className="text-[11px] mb-3" style={{ color: "#9a9a8a" }}>{campsite.report_count} traveller{campsite.report_count !== 1 ? "s" : ""} have reported from here.</p>
            )}
            <button
              onClick={() => setReportOpen(true)}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap transition-all"
              style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.25)", color: "var(--color-success)" }}
            >
              <i className="ri-map-pin-add-line text-sm" />Report my stay
            </button>
          </div>
        </div>

        {/* Footer actions */}
        {reportOpen && (
          <SubmitCampsiteReportModal
            campsiteId={campsite.id}
            campsiteName={campsite.name}
            onClose={() => setReportOpen(false)}
            onSubmitted={() => { setReportOpen(false); onReportSubmitted(); }}
          />
        )}
        <div className="p-4 border-t flex flex-col gap-3" style={{ borderColor: "#e8e3da" }}>
          <MapsDeepLinks lat={campsite.lat} lng={campsite.lng} name={campsite.name} />
          <div className="flex gap-2">
            <a
              href={mapsLink}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap"
              style={{ background: "#f5f2ec", color: "#7a8a7c", border: "1px solid #e8e3da" }}
            >
              <i className="ri-map-pin-line text-sm" />Open in Maps
            </a>
            {/* Add to trip dropdown */}
            <div className="relative flex-1">
              <button
                onClick={() => setTripDropdown(!tripDropdown)}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap text-white"
                style={{ background: "var(--color-build, var(--color-warning))" }}
              >
                <i className="ri-route-line text-sm" />Add to Trip
              </button>
              {tripDropdown && (
                <div className="absolute bottom-full right-0 left-0 mb-1 rounded-xl border overflow-hidden z-20" style={{ background: "#fff", borderColor: "#e8e3da", boxShadow: "0 8px 24px color-mix(in srgb, #000, transparent 12%)" }}>
                  {trips.length === 0 ? (
                    <Link to="/trip-planner" className="block px-3 py-2.5 text-xs font-semibold cursor-pointer" style={{ color: "#7a8a7c" }}>
                      <i className="ri-add-line mr-1.5" />Create a trip first
                    </Link>
                  ) : (
                    trips.map((t) => (
                      <button
                        key={t.id}
                        onClick={() => { onAddToTrip(campsite, t.id); setTripDropdown(false); }}
                        className="w-full px-3 py-2.5 text-left text-xs font-semibold border-b last:border-0 cursor-pointer"
                        style={{ borderColor: "#f0ece4", color: "#1c2b1e" }}
                        onMouseEnter={(e) => (e.currentTarget as HTMLElement).style.background = "#faf8f4"}
                        onMouseLeave={(e) => (e.currentTarget as HTMLElement).style.background = "#fff"}
                      >
                        <i className="ri-route-line mr-1.5" style={{ color: "var(--color-warning)" }} />{t.name}
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function CampsitesPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { savedIds, toggle: toggleSave } = useSavedCampsites();
  const [campsites, setCampsites] = useState<Campsite[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [selectedCampsite, setSelectedCampsite] = useState<Campsite | null>(null);
  const [activeSystem, setActiveSystem] = useState<OffGridSystem | null>(null);
  const [trips, setTrips] = useState<{ id: string; name: string }[]>([]);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [showSubmitCampsite, setShowSubmitCampsite] = useState(false);
  const [showSubmitDumpPoint, setShowSubmitDumpPoint] = useState(false);
  const [viewMode, setViewMode] = useState<"list" | "map" | "saved">("list");
  const [showGuestSave, setShowGuestSave] = useState(false);

  // Date / month selector
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth());

  // Build location for proximity sort
  const [buildLocation, setBuildLocation] = useState<{ lat: number; lng: number } | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [freeOnly, setFreeOnly] = useState(false);
  const [solarFilter, setSolarFilter] = useState<"all" | "great" | "good">("all");
  const [signalFilter, setSignalFilter] = useState<"all" | "3plus" | "4plus">("all");
  const [starlinkFilter, setStarlinkFilter] = useState<"all" | "works" | "no">("all");
  const [roadFilter, setRoadFilter] = useState<"all" | "paved" | "gravel_ok" | "4wd_ok">("all");
  const [sortBy, setSortBy] = useState<"solar_score" | "name" | "report_count" | "distance" | "build_proximity">("solar_score");
  const [legalFilter, setLegalFilter] = useState<"all" | "legal" | "no_permit">("all");
  const [page, setPage] = useState(0);
  const PAGE_SIZE = 24;

  // Fuzzy suggestion state
  const [fuzzySuggestion, setFuzzySuggestion] = useState<string | null>(null);

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 2500); };

  // Load active system + its location
  useEffect(() => {
    loadAllSystemsAsync().then(async (systems) => {
      const activeId = getActiveSystemId();
      const sys = systems.find((s) => s.id === activeId) ?? systems[0] ?? null;
      setActiveSystem(sys);
      
      // Get build location from active location profile
      if (sys?.activeLocationProfileId) {
        const { data } = await supabase
          .from("location_profiles")
          .select("lat, lon")
          .eq("id", sys.activeLocationProfileId)
          .maybeSingle();
        if (data && data.lat && data.lon) {
          setBuildLocation({ lat: data.lat as number, lng: data.lon as number });
        }
      }
    });
  }, []);

  useEffect(() => {
    if (!user) return;
    supabase.from("trips").select("id, name").eq("user_id", user.id).eq("status", "planned").order("created_at", { ascending: false })
      .then(({ data }) => { if (data) setTrips(data as { id: string; name: string }[]); });
  }, [user]);

  const fetchCampsites = useCallback(async () => {
    setLoading(true);
    setFuzzySuggestion(null);
    let query = supabase.from("campsites").select("*, campsite_photos!left(count), legal_status, max_nights_limit, permit_required, night_rules, bylaw_source, permit_url, legal_notes", { count: "exact" });
    if (search) {
      const q = search.trim().toLowerCase();
      query = query.or(
        `name.ilike.%${search}%,address.ilike.%${search}%,state_region.ilike.%${search}%,name.%${q},address.%${q},state_region.%${q},country.%${q}`
      );
    }
    if (typeFilter !== "all") query = query.eq("type", typeFilter);
    if (freeOnly) query = query.eq("is_free", true);
    if (solarFilter === "great") query = query.gte("solar_score", 75);
    if (solarFilter === "good") query = query.gte("solar_score", 50);
    if (legalFilter === "legal") query = query.in("legal_status", ["free_legal", "paid_only"]);
    if (legalFilter === "no_permit") query = query.eq("permit_required", false);
    if (signalFilter === "3plus") query = query.gte("avg_signal_bars", 3);
    if (signalFilter === "4plus") query = query.gte("avg_signal_bars", 4);
    if (starlinkFilter === "works") query = query.gte("starlink_success_rate", 70);
    if (starlinkFilter === "no") query = query.lt("starlink_success_rate", 50);
    if (roadFilter === "paved") query = query.eq("avg_road_condition", "paved");
    if (roadFilter === "gravel_ok") query = query.in("avg_road_condition", ["paved", "gravel"]);
    if (roadFilter === "4wd_ok") query = query.in("avg_road_condition", ["paved", "gravel", "rough"]);
    
    const dbSort = sortBy === "distance" || sortBy === "build_proximity" ? "solar_score" : sortBy;
    query = query.order(dbSort, { ascending: dbSort === "name" });
    query = query.range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
    const { data, count, error } = await query;
    if (!error && data) {
      let mapped = (data as Record<string, unknown>[]).map((r) => ({
        ...r,
        facilities: Array.isArray(r.facilities) ? r.facilities : (typeof r.facilities === "string" ? safeParseJson(r.facilities as string, [] as unknown[]) : []),
        photo_urls: Array.isArray(r.photo_urls) ? r.photo_urls : [],
        photo_count: (r.campsite_photos as unknown as Array<{ count: number }>)?.[0]?.count ?? 0,
      })) as Campsite[];
      
      // Attach distance if user location known
      if (userLocation) {
        mapped = mapped.map((c) => ({
          ...c,
          distance_km: Math.round(haversineKm(userLocation.lat, userLocation.lng, c.lat, c.lng) * 10) / 10,
        }));
        if (sortBy === "distance") {
          mapped.sort((a, b) => (a.distance_km ?? 9999) - (b.distance_km ?? 9999));
        }
      }
      
      // Sort by build proximity
      if (sortBy === "build_proximity" && buildLocation) {
        mapped = mapped.map((c) => ({
          ...c,
          distance_km: Math.round(haversineKm(buildLocation.lat, buildLocation.lng, c.lat, c.lng) * 10) / 10,
        }));
        mapped.sort((a, b) => (a.distance_km ?? 9999) - (b.distance_km ?? 9999));
      }
      
      // If exact search returned 0 or few results, try fuzzy suggestion
      if (search && mapped.length < 3) {
        try {
          const { data: fuzzyData } = await supabase
            .from("campsites")
            .select("name, state_region, country")
            .not("name", "is", null)
            .limit(200);
          if (fuzzyData && fuzzyData.length > 0) {
            const raw = search.toLowerCase().trim();
            let best: { name: string; score: number } | null = null;
            for (const row of fuzzyData) {
              const name = (row.name as string)?.toLowerCase() ?? "";
              const state = (row.state_region as string)?.toLowerCase() ?? "";
              const country = (row.country as string)?.toLowerCase() ?? "";
              for (const candidate of [name, state, country].filter(Boolean)) {
                const dist = levenshteinDistance(raw, candidate);
                const score = 1 - dist / Math.max(raw.length, candidate.length);
                if (score > 0.5 && (!best || score > best.score)) {
                  best = { name: row.name as string, score };
                }
              }
            }
            if (best && best.name.toLowerCase() !== raw) {
              setFuzzySuggestion(best.name);
            }
          }
        } catch {
          // silent — fuzzy suggestion is best-effort
        }
      }
      setCampsites(mapped);
      setTotal(count ?? 0);
    }
    setLoading(false);
  }, [search, typeFilter, freeOnly, solarFilter, signalFilter, starlinkFilter, roadFilter, sortBy, legalFilter, page, userLocation, buildLocation]);

  useEffect(() => { fetchCampsites(); }, [fetchCampsites]);

  const handleNearMe = () => {
    if (!navigator.geolocation) { showToast("Geolocation not supported"); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setSortBy("distance");
        setPage(0);
        setLocating(false);
        showToast("Showing campsites near you");
      },
      () => { showToast("Could not get your location"); setLocating(false); },
      { timeout: 8000 }
    );
  };

  const handleToggleSave = async (id: string) => {
    if (!user) {
      setShowGuestSave(true);
      return;
    }
    const wasSaved = savedIds.has(id);
    await toggleSave(id);
    showToast(wasSaved ? "Removed from saved" : "Saved!");
  };

  const handleAddToTrip = async (campsite: Campsite, tripId: string) => {
    const { data: existingStops } = await supabase.from("trip_stops").select("order_index").eq("trip_id", tripId).order("order_index", { ascending: false }).limit(1);
    const nextIndex = existingStops && existingStops.length > 0 ? (existingStops[0].order_index as number) + 1 : 0;
    
    // Use selected month to set arrival date (1st of that month, next year if passed)
    const now = new Date();
    let arrivalYear = now.getFullYear();
    if (selectedMonth < now.getMonth()) arrivalYear += 1;
    const arrivalDate = `${arrivalYear}-${String(selectedMonth + 1).padStart(2, "0")}-01`;
    
    const { error } = await supabase.from("trip_stops").insert({
      trip_id: tripId,
      campsite_id: campsite.id,
      location_name: campsite.name,
      lat: campsite.lat,
      lng: campsite.lng,
      order_index: nextIndex,
      nights: 2,
      arrival_date: arrivalDate,
    });
    if (!error) showToast(`Added to trip for ${["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][selectedMonth]}!`);
    else showToast("Failed to add to trip");
  };

  const totalPages = Math.ceil(total / PAGE_SIZE);

  return (
    <PageShell seoTitle="Campsite Solar Finder — Best Off-Grid Camp Sites with Solar Data" seoDescription="Browse campsites globally with real solar data." seoKeywords="off-grid camping solar, best campsites solar power, campsite power, van life campsites" canonical="/campsites">

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-2xl text-sm font-bold text-white" style={{ background: "#1c2b1e" }}>
          {toast}
        </div>
      )}

      {/* Guest save prompt */}
      {showGuestSave && (
        <GuestPrompt
          action="save campsites to your trip planner"
          benefit="Save favourite campsites, build trip itineraries, and get solar compatibility scores for your rig."
          context="modal"
          icon="ri-heart-line"
          color="var(--color-danger)"
          onDismiss={() => setShowGuestSave(false)}
        />
      )}

      <div className="pt-[72px]">
        {/* Hero */}
        <div className="relative overflow-hidden" style={{ background: "linear-gradient(135deg, #1c2b1e 0%, #2d4a32 100%)" }}>
          <div className="absolute inset-0 opacity-10">
            <div className="absolute top-0 right-0 w-96 h-96 rounded-full" style={{ background: "radial-gradient(circle, var(--color-success) 0%, transparent 70%)", transform: "translate(30%, -30%)" }} />
          </div>
          <div className="relative max-w-6xl mx-auto px-6 py-14">
            <div className="flex items-center gap-2 mb-4">
              <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full" style={{ background: "rgba(34,197,94,0.15)", color: "var(--color-success)", border: "1px solid rgba(34,197,94,0.25)" }}>
                Campsite Finder
              </span>
            </div>
            <h1 className="text-3xl font-black text-white mb-3">Find your next off-grid camp</h1>
            <p className="text-sm text-white/60 max-w-xl leading-relaxed mb-6">
              Every campsite shows real solar data — peak sun hours for your travel month, your system&apos;s compatibility score, and community yield reports. Know your power situation before you arrive.
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full" style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.12)" }}>
                <i className="ri-sun-line text-[var(--color-warning)] text-xs" />
                <span className="text-white/70 text-xs">Month-aware solar</span>
              </div>
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full" style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.12)" }}>
                <i className="ri-signal-wifi-line text-[var(--color-success)] text-xs" />
                <span className="text-white/70 text-xs">Signal &amp; Starlink intel</span>
              </div>
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full" style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.12)" }}>
                <i className="ri-heart-line text-[var(--color-danger)] text-xs" />
                <span className="text-white/70 text-xs font-semibold">Save favourites</span>
              </div>
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full" style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.12)" }}>
                <i className="ri-route-line text-[var(--color-info)] text-xs" />
                <span className="text-white/70 text-xs font-semibold">Add to trips</span>
              </div>
              <Link to="/my-campsites" className="flex items-center gap-2 px-3 py-1.5 rounded-full cursor-pointer whitespace-nowrap" style={{ background: "rgba(244,63,94,0.15)", border: "1px solid rgba(244,63,94,0.25)" }}>
                <i className="ri-heart-fill text-[var(--color-danger)] text-xs" />
                <span className="text-white/80 text-xs font-semibold">My Saved ({savedIds.size})</span>
              </Link>
              <Link
                to="/campsite-map"
                className="flex items-center gap-2 px-3 py-1.5 rounded-full cursor-pointer whitespace-nowrap"
                style={{ background: "rgba(56,189,248,0.15)", border: "1px solid rgba(56,189,248,0.25)" }}
              >
                <i className="ri-map-2-line text-[var(--color-info)] text-xs" />
                <span className="text-white/80 text-xs font-semibold">Map View</span>
              </Link>
              <button
                onClick={() => setShowSubmitCampsite(true)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-full cursor-pointer whitespace-nowrap"
                style={{ background: "rgba(34,197,94,0.15)", border: "1px solid rgba(34,197,94,0.25)" }}
              >
                <i className="ri-add-circle-line text-[var(--color-success)] text-xs" />
                <span className="text-white/80 text-xs font-semibold">Submit a Campsite</span>
              </button>
              <button
                onClick={() => setShowSubmitDumpPoint(true)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-full cursor-pointer whitespace-nowrap"
                style={{ background: "rgba(14,165,233,0.15)", border: "1px solid rgba(14,165,233,0.25)" }}
              >
                <i className="ri-map-pin-add-line text-[var(--color-info)] text-xs" />
                <span className="text-white/80 text-xs font-semibold">Submit Dump Point</span>
              </button>
            </div>
          </div>
        </div>

        {/* Did You Mean banner */}
      {fuzzySuggestion && campsites.length > 0 && search && (
        <div className="max-w-6xl mx-auto px-6 pt-4">
          <button
            onClick={() => { setSearch(fuzzySuggestion); setPage(0); setFuzzySuggestion(null); }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border cursor-pointer transition-all w-full sm:w-auto"
            style={{ background: "rgba(249,115,22,0.06)", borderColor: "rgba(249,115,22,0.2)", color: "var(--color-warning)" }}
          >
            <i className="ri-question-line" />
            <span>Showing results for <strong className="underline">{fuzzySuggestion}</strong> instead of &apos;{search}&apos;</span>
          </button>
        </div>
      )}
        <div className="max-w-6xl mx-auto px-6 pt-4">
          <div className="flex gap-1 border-b" style={{ borderColor: "#e0dbd0" }}>
            {[
              { id: "list" as const, label: "List View", icon: "ri-list-check" },
              { id: "map" as const, label: "Map View", icon: "ri-map-2-line" },
              { id: "saved" as const, label: "Saved", icon: "ri-heart-fill" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setViewMode(tab.id)}
                className="flex items-center gap-2 px-4 py-3 text-sm font-semibold border-b-2 transition-all cursor-pointer whitespace-nowrap"
                style={viewMode === tab.id
                  ? { borderColor: "var(--color-learn)", color: "var(--color-ink)" }
                  : { borderColor: "transparent", color: "#a0b0a4" }
                }
              >
                <i className={tab.icon} />{tab.label}
                {tab.id === "saved" && savedIds.size > 0 && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full font-bold" style={{ background: "var(--color-danger)15", color: "var(--color-danger)" }}>{savedIds.size}</span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* ── MAP VIEW ── */}
        {viewMode === "map" && (
          <div className="max-w-6xl mx-auto px-6 py-4">
            <div className="rounded-2xl overflow-hidden border" style={{ borderColor: "#e8e3da", height: "70vh" }}>
              <iframe
                title="Campsite Map"
                width="100%"
                height="100%"
                style={{ border: 0 }}
                loading="lazy"
                allowFullScreen
                src="https://www.google.com/maps/embed?pb=!1m14!1m12!1m3!1d14000000!2d133.7751!3d-25.2744!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!5e0!3m2!1sen!2sau!4v1700000000000!5m2!1sen!2sau"
              />
            </div>
            <div className="flex items-center justify-between mt-4">
              <p className="text-xs" style={{ color: "#9a9a8a" }}>Explore campsites visually on the map. Click a pin for details.</p>
              <Link to="/campsite-map" className="flex items-center gap-2 text-xs font-bold cursor-pointer whitespace-nowrap" style={{ color: "var(--color-learn)" }}>
                Open Full Map <i className="ri-arrow-right-line" />
              </Link>
            </div>
          </div>
        )}

        {/* ── SAVED VIEW ── */}
        {viewMode === "saved" && (
          <div className="max-w-6xl mx-auto px-6 py-4">
            {savedIds.size === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <div className="w-16 h-16 flex items-center justify-center rounded-2xl mb-4" style={{ background: "#f0ece4", border: "1px solid #e8e3da" }}>
                  <i className="ri-heart-line text-2xl" style={{ color: "#c0c8c2" }} />
                </div>
                <p className="text-lg font-black mb-2" style={{ color: "var(--color-ink)" }}>No saved campsites yet</p>
                <p className="text-sm mb-6 max-w-sm" style={{ color: "#7a8a7c" }}>Browse campsites and click the heart to save your favourites. They&apos;ll appear here.</p>
                <button onClick={() => setViewMode("list")} className="px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-learn)" }}>
                  Browse Campsites
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between mb-4">
                  <p className="text-sm font-semibold" style={{ color: "var(--color-ink-muted)" }}>{savedIds.size} saved campsite{savedIds.size !== 1 ? "s" : ""}</p>
                  <Link to="/my-campsites" className="flex items-center gap-1.5 text-xs font-bold cursor-pointer whitespace-nowrap" style={{ color: "var(--color-learn)" }}>
                    Manage Saved <i className="ri-arrow-right-line" />
                  </Link>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {campsites.filter((c) => savedIds.has(c.id)).map((c) => (
                    <CampsiteCard
                      key={c.id}
                      campsite={c}
                      system={activeSystem}
                      onSelect={setSelectedCampsite}
                      savedIds={savedIds}
                      onToggleSave={handleToggleSave}
                      trips={trips}
                      onAddToTrip={handleAddToTrip}
                      selectedMonth={selectedMonth}
                    />
                  ))}
                </div>
                {campsites.filter((c) => savedIds.has(c.id)).length === 0 && (
                  <div className="text-center py-12">
                    <p className="text-sm" style={{ color: "#9a9a8a" }}>Loading saved campsite details...</p>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* ── LIST VIEW ── */}
        {viewMode === "list" && (
        <div className="max-w-6xl mx-auto px-6 py-6">
          {/* Watt intro */}
          <WattPageIntroBanner pagePath="/campsites" />

          {/* Month selector */}
          <div className="mb-4 p-3 rounded-xl border" style={{ background: "#fff", borderColor: "#e8e3da" }}>
            <MonthSelector selectedMonth={selectedMonth} onChange={(m) => { setSelectedMonth(m); setPage(0); }} />
          </div>

          {/* Filter bar */}
          <div className="flex flex-wrap items-center gap-2.5 mb-6">
            {/* Search */}
            <div className="relative flex-1 min-w-[200px]">
              <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-sm" style={{ color: "var(--color-ink-faint)" }} />
              <input
                type="text"
                placeholder="Search campsites..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(0); }}
                className="w-full pl-9 pr-3 py-2.5 rounded-xl text-sm border outline-none"
                style={{ background: "#fff", borderColor: "#e8e3da", color: "#1c2b1e" }}
              />
            </div>

            {/* Type filter */}
            <select value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(0); }} className="px-3 py-2.5 rounded-xl text-sm border outline-none cursor-pointer" style={{ background: "#fff", borderColor: "#e8e3da", color: "#1c2b1e" }}>
              <option value="all">All types</option>
              <option value="free">Free camps</option>
              <option value="caravan_park">Caravan parks</option>
              <option value="national_park">National parks</option>
              <option value="station">Station stays</option>
            </select>

            {/* Solar filter */}
            <select value={solarFilter} onChange={(e) => { setSolarFilter(e.target.value as typeof solarFilter); setPage(0); }} className="px-3 py-2.5 rounded-xl text-sm border outline-none cursor-pointer" style={{ background: "#fff", borderColor: "#e8e3da", color: "#1c2b1e" }}>
              <option value="all">All solar</option>
              <option value="great">Excellent (75+)</option>
              <option value="good">Good (50+)</option>
            </select>

            {/* Signal filter */}
            <select value={signalFilter} onChange={(e) => { setSignalFilter(e.target.value as typeof signalFilter); setPage(0); }} className="px-3 py-2.5 rounded-xl text-sm border outline-none cursor-pointer" style={{ background: "#fff", borderColor: "#e8e3da", color: "#1c2b1e" }}>
              <option value="all">Any signal</option>
              <option value="3plus">3+ bars</option>
              <option value="4plus">4+ bars</option>
            </select>

            {/* Starlink filter */}
            <select value={starlinkFilter} onChange={(e) => { setStarlinkFilter(e.target.value as typeof starlinkFilter); setPage(0); }} className="px-3 py-2.5 rounded-xl text-sm border outline-none cursor-pointer" style={{ background: "#fff", borderColor: "#e8e3da", color: "#1c2b1e" }}>
              <option value="all">Any Starlink</option>
              <option value="works">Works (70%+)</option>
              <option value="no">Poor (&lt;50%)</option>
            </select>

            {/* Road filter */}
            <select value={roadFilter} onChange={(e) => { setRoadFilter(e.target.value as typeof roadFilter); setPage(0); }} className="px-3 py-2.5 rounded-xl text-sm border outline-none cursor-pointer" style={{ background: "#fff", borderColor: "#e8e3da", color: "#1c2b1e" }}>
              <option value="all">Any road</option>
              <option value="paved">Paved only</option>
              <option value="gravel_ok">Gravel OK</option>
              <option value="4wd_ok">4WD OK</option>
            </select>

            {/* Sort */}
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value as typeof sortBy)} className="px-3 py-2.5 rounded-xl text-sm border outline-none cursor-pointer" style={{ background: "#fff", borderColor: "#e8e3da", color: "#1c2b1e" }}>
              <option value="solar_score">Best solar first</option>
              <option value="report_count">Most reports</option>
              <option value="name">A–Z</option>
              {userLocation && <option value="distance">Nearest to me</option>}
              {buildLocation && <option value="build_proximity">Near my rig</option>}
            </select>

            {/* Free toggle */}
            <button
              onClick={() => { setFreeOnly(!freeOnly); setPage(0); }}
              className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold border cursor-pointer whitespace-nowrap transition-all"
              style={freeOnly ? { background: "rgba(34,197,94,0.10)", borderColor: "rgba(34,197,94,0.30)", color: "var(--color-success)" } : { background: "#fff", borderColor: "#e8e3da", color: "#7a8a7c" }}
            >
              <i className="ri-price-tag-3-line text-sm" />Free only
            </button>

            {/* Legal filter */}
            <select value={legalFilter} onChange={(e) => { setLegalFilter(e.target.value as typeof legalFilter); setPage(0); }} className="px-3 py-2.5 rounded-xl text-sm border outline-none cursor-pointer" style={{ background: "#fff", borderColor: "#e8e3da", color: "#1c2b1e" }}>
              <option value="all">Any legal status</option>
              <option value="legal">Verified legal</option>
              <option value="no_permit">No permit needed</option>
            </select>

            {/* Near Me */}
            <button
              onClick={handleNearMe}
              disabled={locating}
              className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold border cursor-pointer whitespace-nowrap transition-all disabled:opacity-60"
              style={userLocation ? { background: "rgba(56,189,248,0.10)", borderColor: "rgba(56,189,248,0.30)", color: "var(--color-info)" } : { background: "#fff", borderColor: "#e8e3da", color: "#7a8a7c" }}
            >
              <i className={`${locating ? "ri-loader-4-line animate-spin" : "ri-map-pin-user-line"} text-sm`} />
              {locating ? "Locating..." : userLocation ? "Near Me ✓" : "Near Me"}
            </button>

            {/* Intel legend */}
            <IntelLegend />

            {/* Count + saved link */}
            <div className="flex items-center gap-3 ml-auto">
              {savedIds.size > 0 && (
                <Link to="/my-campsites" className="flex items-center gap-1.5 text-sm font-semibold cursor-pointer whitespace-nowrap" style={{ color: "var(--color-danger)" }}>
                  <i className="ri-heart-fill text-xs" />{savedIds.size} saved
                </Link>
              )}
              <span className="text-sm whitespace-nowrap" style={{ color: "#9a9a8a" }}>
                {total.toLocaleString()} campsite{total !== 1 ? "s" : ""}
              </span>
            </div>
          </div>

          {/* Active system compat note */}
          {activeSystem && (
            <div className="flex items-center gap-2.5 p-3 rounded-xl mb-5" style={{ background: `${SYSTEM_TYPE_META[activeSystem.type].color}08`, border: `1px solid ${SYSTEM_TYPE_META[activeSystem.type].color}20` }}>
              <i className={`${SYSTEM_TYPE_META[activeSystem.type].icon} text-sm flex-shrink-0`} style={{ color: SYSTEM_TYPE_META[activeSystem.type].color }} />
              <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>
                Showing compatibility scores for <strong style={{ color: "var(--color-ink)" }}>{activeSystem.name}</strong> — based on your panels and battery
                {buildLocation && <span> · sorted by distance from your rig location</span>}
              </p>
            </div>
          )}

          {/* Grid */}
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {Array.from({ length: 12 }).map((_, i) => (
                <SkeletonCard key={i} />
              ))}
            </div>
          ) : campsites.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <div className="w-20 h-20 flex items-center justify-center rounded-2xl mb-5" style={{ background: "#f0ece4", border: "1px solid #e8e3da" }}>
                <i className="ri-tent-line text-3xl" style={{ color: "#c0c8c2" }} />
              </div>
              <p className="text-lg font-black mb-2" style={{ color: "var(--color-ink)" }}>No campsites found</p>
              <p className="text-sm mb-2 max-w-sm" style={{ color: "#7a8a7c" }}>
                {total === 0 ? "The campsite database is still seeding — check back soon." : "Try adjusting your filters or clearing your search."}
              </p>
              {total === 0 && (
                <p className="text-xs px-4 py-2 rounded-xl mb-4" style={{ background: "#f5f2ec", color: "#7a8a7c" }}>
                  Database seeding runs automatically. First batch takes ~2 minutes.
                </p>
              )}
              {userLocation && (
                <button
                  onClick={() => { setUserLocation(null); setSortBy("solar_score"); }}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border cursor-pointer whitespace-nowrap"
                  style={{ background: "#fff", borderColor: "#e8e3da", color: "#7a8a7c" }}
                >
                  <i className="ri-close-line" />Clear location filter
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {campsites.map((c) => (
                  <CampsiteCard
                    key={c.id}
                    campsite={c}
                    system={activeSystem}
                    onSelect={setSelectedCampsite}
                    savedIds={savedIds}
                    onToggleSave={handleToggleSave}
                    trips={trips}
                    onAddToTrip={handleAddToTrip}
                    selectedMonth={selectedMonth}
                  />
                ))}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-2 mt-8">
                  <button onClick={() => setPage(Math.max(0, page - 1))} disabled={page === 0} className="px-4 py-2 rounded-xl text-sm font-semibold border cursor-pointer disabled:opacity-40" style={{ background: "#fff", borderColor: "#e8e3da", color: "#7a8a7c" }}>
                    <i className="ri-arrow-left-line" />
                  </button>
                  <span className="text-sm" style={{ color: "#7a8a7c" }}>Page {page + 1} of {totalPages}</span>
                  <button onClick={() => setPage(Math.min(totalPages - 1, page + 1))} disabled={page >= totalPages - 1} className="px-4 py-2 rounded-xl text-sm font-semibold border cursor-pointer disabled:opacity-40" style={{ background: "#fff", borderColor: "#e8e3da", color: "#7a8a7c" }}>
                    <i className="ri-arrow-right-line" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
        )}

        <div className="text-center py-4">
          <p className="text-[10px]" style={{ color: "#c0c8c2" }}>
            Campsite data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="underline">OpenStreetMap contributors</a>
          </p>
        </div>
      </div>

      {/* Detail drawer */}
      {selectedCampsite && (
        <CampsiteDetailDrawer
          campsite={selectedCampsite}
          system={activeSystem}
          onClose={() => setSelectedCampsite(null)}
          onReportSubmitted={() => { setSelectedCampsite(null); fetchCampsites(); }}
          savedIds={savedIds}
          onToggleSave={handleToggleSave}
          trips={trips}
          onAddToTrip={handleAddToTrip}
          selectedMonth={selectedMonth}
        />
      )}

      {showSubmitDumpPoint && (
        <SubmitDumpPointModal
          onClose={() => setShowSubmitDumpPoint(false)}
          userId={user?.id ?? null}
        />
      )}

      {/* Submit Campsite Modal */}
      {showSubmitCampsite && (
        <SubmitCampsiteModal
          onClose={() => setShowSubmitCampsite(false)}
          onSubmitted={() => {
            setShowSubmitCampsite(false);
            showToast("Campsite submitted for review!");
          }}
        />
      )}

    </PageShell>
  );
}
