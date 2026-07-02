import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import PageSEO from "@/components/base/PageSEO";
import { loadAllSystemsAsync, getActiveSystemId, type OffGridSystem } from "@/lib/systemData";
import { loadAllLoadProfiles } from "@/pages/rig-hub/loads/data";
import PageShell from "@/components/feature/PageShell";
import { ContentHero } from "@/components/feature/HeroShell";
import { fetchSolarProfile } from "@/lib/solarApi";
import CompactRigBar from "@/components/feature/CompactRigBar";
import { safeParseJson } from "@/lib/safeStorage";

// ── Types ────────────────────────────────────────────────────────────────────

interface TripStopCost {
  name: string;
  lat: number;
  lng: number;
  nights: number;
  campsiteType: "free" | "national_park" | "caravan_park" | "station" | "rest_area";
  estimatedFeePerNight: number;
  solarHours: number | null;
  distanceFromPrevKm: number;
}

interface CostResult {
  totalFuelCost: number;
  totalCampFees: number;
  totalFoodEstimate: number;
  totalVehicleCosts: number;
  grandTotal: number;
  totalDistanceKm: number;
  totalLitres: number;
  avgEconomyL100: number | null;
  fuelBreakdown: { leg: string; km: number; litres: number; cost: number }[];
  campBreakdown: { stop: string; nights: number; feePerNight: number; total: number }[];
}

const CAMPSITE_FEES: Record<string, { min: number; max: number; default: number }> = {
  free:          { min: 0,   max: 0,   default: 0 },
  national_park: { min: 0,   max: 25,  default: 10 },
  caravan_park:  { min: 25,  max: 80,  default: 45 },
  station:       { min: 15,  max: 40,  default: 25 },
  rest_area:     { min: 0,   max: 0,   default: 0 },
};

const FUEL_PRICE_DEFAULT = 1.85; // AUD/L, adjustable
const FOOD_PER_DAY = 55; // AUD/day rough estimate

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatCurrency(amount: number, currency = "AUD"): string {
  return new Intl.NumberFormat("en-AU", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
}

// ── Sample trip for demo ────────────────────────────────────────────────────
const SAMPLE_STOPS: TripStopCost[] = [
  { name: "Melbourne", lat: -37.81, lng: 144.96, nights: 1, campsiteType: "caravan_park", estimatedFeePerNight: 45, solarHours: 5.1, distanceFromPrevKm: 0 },
  { name: "Apollo Bay", lat: -38.76, lng: 143.67, nights: 2, campsiteType: "national_park", estimatedFeePerNight: 12, solarHours: 4.8, distanceFromPrevKm: 185 },
  { name: "Twelve Apostles", lat: -38.66, lng: 143.10, nights: 1, campsiteType: "free", estimatedFeePerNight: 0, solarHours: 4.2, distanceFromPrevKm: 95 },
  { name: "Warrnambool", lat: -38.38, lng: 142.48, nights: 2, campsiteType: "caravan_park", estimatedFeePerNight: 40, solarHours: 4.9, distanceFromPrevKm: 110 },
];

// ── Cost Donut Chart ─────────────────────────────────────────────────────────
function CostDonutChart({ fuel, camp, food, vehicle }: { fuel: number; camp: number; food: number; vehicle: number }) {
  const total = fuel + camp + food + vehicle;
  if (total === 0) return null;
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const pct = (val: number) => (val / total) * circumference;
  const offset = (prev: number) => -prev;
  let running = 0;
  const segments = [
    { label: "Fuel", value: fuel, color: "#f59e0b" },
    { label: "Camping", value: camp, color: "var(--color-success)" },
    { label: "Food", value: food, color: "var(--color-warning)" },
    { label: "Vehicle", value: vehicle, color: "#38bdf8" },
  ];

  return (
    <div className="flex flex-col items-center">
      <svg width="140" height="140" viewBox="0 0 140 140">
        <circle cx="70" cy="70" r={radius} fill="none" stroke="#f0ece4" strokeWidth="14" />
        {segments.map((seg) => {
          const segLen = pct(seg.value);
          const segOffset = offset(running);
          running += segLen;
          return (
            <circle
              key={seg.label}
              cx="70" cy="70" r={radius} fill="none" stroke={seg.color}
              strokeWidth="14" strokeDasharray={`${segLen} ${circumference}`}
              strokeDashoffset={segOffset}
              strokeLinecap="round"
              transform="rotate(-90 70 70)"
            />
          );
        })}
        <text x="70" y="66" textAnchor="middle" className="text-[11px] font-black" fill="#1c2b1e">
          {formatCurrency(total)}
        </text>
        <text x="70" y="80" textAnchor="middle" className="text-[8px]" fill="#a0b0a4">
          total est.
        </text>
      </svg>
      <div className="flex flex-wrap gap-3 mt-3 justify-center">
        {segments.filter((s) => s.value > 0).map((seg) => (
          <div key={seg.label} className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full" style={{ background: seg.color }} />
            <span className="text-[10px] font-semibold" style={{ color: "#6b7c6e" }}>{seg.label}</span>
            <span className="text-[10px] font-bold" style={{ color: "#1c2b1e" }}>{formatCurrency(seg.value)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Stop editor card ─────────────────────────────────────────────────────────
function StopCostCard({
  stop, index, onChange, onRemove, canRemove,
}: {
  stop: TripStopCost; index: number; onChange: (s: TripStopCost) => void; onRemove: () => void; canRemove: boolean;
}) {
  const feeMeta = CAMPSITE_FEES[stop.campsiteType] ?? CAMPSITE_FEES.free;
  return (
    <div className="rounded-xl border p-4 flex flex-col gap-3" style={{ background: "#fff", borderColor: "#e8e3da" }}>
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 text-xs font-black" style={{ background: "#f0ece4", color: "#6b7c6e" }}>
          {index + 1}
        </div>
        <input
          value={stop.name}
          onChange={(e) => onChange({ ...stop, name: e.target.value })}
          className="flex-1 text-sm font-bold outline-none bg-transparent"
          style={{ color: "#1c2b1e" }}
          placeholder="Stop name"
        />
        {canRemove && (
          <button onClick={onRemove} className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "#ef4444" }}>
            <i className="ri-delete-bin-line text-xs" />
          </button>
        )}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div>
          <label className="text-[9px] font-bold uppercase tracking-wider block mb-1" style={{ color: "#a0b0a4" }}>Nights</label>
          <input type="number" min={0} max={30} value={stop.nights} onChange={(e) => onChange({ ...stop, nights: parseInt(e.target.value) || 0 })}
            className="w-full px-2 py-1.5 rounded-lg border text-xs outline-none" style={{ borderColor: "#e8e3da", background: "#faf8f4", color: "#1c2b1e" }} />
        </div>
        <div>
          <label className="text-[9px] font-bold uppercase tracking-wider block mb-1" style={{ color: "#a0b0a4" }}>Type</label>
          <select value={stop.campsiteType} onChange={(e) => onChange({ ...stop, campsiteType: e.target.value as TripStopCost["campsiteType"], estimatedFeePerNight: CAMPSITE_FEES[e.target.value]?.default ?? 0 })}
            className="w-full px-2 py-1.5 rounded-lg border text-xs outline-none cursor-pointer" style={{ borderColor: "#e8e3da", background: "#faf8f4", color: "#1c2b1e" }}>
            <option value="free">Free camp</option>
            <option value="national_park">National Park</option>
            <option value="caravan_park">Caravan Park</option>
            <option value="station">Station Stay</option>
            <option value="rest_area">Rest Area</option>
          </select>
        </div>
        <div>
          <label className="text-[9px] font-bold uppercase tracking-wider block mb-1" style={{ color: "#a0b0a4" }}>Fee/night</label>
          <input type="number" min={0} step={1} value={stop.estimatedFeePerNight} onChange={(e) => onChange({ ...stop, estimatedFeePerNight: parseFloat(e.target.value) || 0 })}
            className="w-full px-2 py-1.5 rounded-lg border text-xs outline-none" style={{ borderColor: "#e8e3da", background: "#faf8f4", color: "#1c2b1e" }} />
        </div>
        <div>
          <label className="text-[9px] font-bold uppercase tracking-wider block mb-1" style={{ color: "#a0b0a4" }}>Dist. (km)</label>
          <input type="number" min={0} value={stop.distanceFromPrevKm} onChange={(e) => onChange({ ...stop, distanceFromPrevKm: parseFloat(e.target.value) || 0 })}
            className="w-full px-2 py-1.5 rounded-lg border text-xs outline-none" style={{ borderColor: "#e8e3da", background: "#faf8f4", color: "#1c2b1e" }} />
        </div>
      </div>
      <div className="flex items-center gap-2 text-[9px]" style={{ color: "#a0b0a4" }}>
        <i className="ri-money-dollar-circle-line" />
        Fee range: {formatCurrency(feeMeta.min)} – {formatCurrency(feeMeta.max)}
      </div>
    </div>
  );
}

// ── Main Page ────────────────────────────────────────────────────────────────

export default function TripCostPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const tripId = searchParams.get("trip");
  const [systems, setSystems] = useState<OffGridSystem[]>([]);
  const [selectedSystemId, setSelectedSystemId] = useState<string | null>(null);
  const [stops, setStops] = useState<TripStopCost[]>([]);
  const [fuelPrice, setFuelPrice] = useState(FUEL_PRICE_DEFAULT);
  const [economyL100, setEconomyL100] = useState<number | null>(12);
  const [foodPerDay, setFoodPerDay] = useState(FOOD_PER_DAY);
  const [vehicleCostsPerDay, setVehicleCostsPerDay] = useState(0);
  const [result, setResult] = useState<CostResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [tripName, setTripName] = useState("My Trip");
  const [systemsLoading, setSystemsLoading] = useState(true);
  const [hasFuelHistory, setHasFuelHistory] = useState(false);

  const selectedSystem = systems.find((s) => s.id === selectedSystemId) ?? null;

  // Load systems + try to infer economy from fuel history
  useEffect(() => {
    setSystemsLoading(true);
    loadAllSystemsAsync().then((all) => {
      setSystems(all);
      const activeId = getActiveSystemId() ?? all[0]?.id ?? null;
      setSelectedSystemId(activeId);
      setSystemsLoading(false);

      // Try to load fuel economy from maintenance data
      if (activeId && user) {
        const key = `offgrid_maintenance_v2_${activeId}`;
        try {
          const raw = localStorage.getItem(key);
          if (raw) {
            const data = safeParseJson(raw, {} as Record<string, unknown>);
            const fuelEntries = (data.fuelEntries as unknown[]) ?? [];
            if (fuelEntries.length >= 2) {
              setHasFuelHistory(true);
              const sorted = fuelEntries.filter((e: { odometer?: number; full_tank: boolean }) => e.odometer && e.full_tank).sort((a: { odometer: number }, b: { odometer: number }) => a.odometer - b.odometer);
              if (sorted.length >= 2) {
                const last = sorted[sorted.length - 1];
                const prev = sorted[sorted.length - 2];
                const km = last.odometer - prev.odometer;
                if (km > 0) {
                  const l100 = (last.litres / km) * 100;
                  setEconomyL100(Math.round(l100 * 10) / 10);
                }
              }
            }
          }
        } catch { /* ignore */ }
      }
    });
  }, [user]);

  // Load trip stops if tripId provided
  useEffect(() => {
    if (!tripId || !user) return;
    supabase.from("trip_stops").select("location_name, lat, lng, nights, arrival_date, distance_from_prev_km").eq("trip_id", tripId).order("order_index").then(({ data }) => {
      if (!data) return;
      const loaded: TripStopCost[] = data.map((s: Record<string, unknown>) => ({
        name: (s.location_name as string) || "Unknown",
        lat: (s.lat as number) || 0,
        lng: (s.lng as number) || 0,
        nights: (s.nights as number) || 1,
        campsiteType: "caravan_park" as const,
        estimatedFeePerNight: 45,
        solarHours: null,
        distanceFromPrevKm: (s.distance_from_prev_km as number) || 0,
      }));
      setStops(loaded);
    });
    supabase.from("trips").select("name").eq("id", tripId).maybeSingle().then(({ data }) => {
      if (data) setTripName(data.name as string);
    });
  }, [tripId, user]);

  // Solar hours lookup
  const lookupSolarHours = useCallback(async (stopsToLookup: TripStopCost[]) => {
    const updated = [...stopsToLookup];
    for (let i = 0; i < updated.length; i++) {
      const stop = updated[i];
      if (!stop.lat || !stop.lng) continue;
      try {
        const profile = await fetchSolarProfile(stop.lat, stop.lng, 15, 180);
        const month = new Date().getMonth() + 1;
        const monthData = profile.monthly.find((m) => m.month === month) ?? profile.monthly[0];
        updated[i] = { ...stop, solarHours: monthData.psh };
      } catch { /* ignore */ }
    }
    return updated;
  }, []);

  const handleCalculate = async () => {
    if (stops.length === 0) return;
    setLoading(true);
    const stopsWithSolar = await lookupSolarHours(stops);
    setStops(stopsWithSolar);

    const eff = economyL100 ?? 12;
    const fuelBreakdown: CostResult["fuelBreakdown"] = [];
    let totalFuelCost = 0;
    let totalDistance = 0;
    let totalLitres = 0;

    for (let i = 0; i < stopsWithSolar.length; i++) {
      const stop = stopsWithSolar[i];
      const km = stop.distanceFromPrevKm;
      if (km <= 0 && i > 0) continue;
      const litres = (km / 100) * eff;
      const cost = litres * fuelPrice;
      totalDistance += km;
      totalLitres += litres;
      totalFuelCost += cost;
      if (km > 0) {
        fuelBreakdown.push({
          leg: i === 0 ? "Start" : `${stopsWithSolar[i - 1].name} → ${stop.name}`,
          km,
          litres: Math.round(litres * 10) / 10,
          cost: Math.round(cost * 100) / 100,
        });
      }
    }

    const campBreakdown: CostResult["campBreakdown"] = [];
    let totalCampFees = 0;
    let totalNights = 0;
    for (const stop of stopsWithSolar) {
      const total = stop.nights * stop.estimatedFeePerNight;
      totalCampFees += total;
      totalNights += stop.nights;
      campBreakdown.push({ stop: stop.name, nights: stop.nights, feePerNight: stop.estimatedFeePerNight, total });
    }

    const totalFood = totalNights * foodPerDay;
    const totalVehicle = totalNights * vehicleCostsPerDay;
    const grandTotal = totalFuelCost + totalCampFees + totalFood + totalVehicle;

    setResult({
      totalFuelCost: Math.round(totalFuelCost * 100) / 100,
      totalCampFees: Math.round(totalCampFees * 100) / 100,
      totalFoodEstimate: Math.round(totalFood * 100) / 100,
      totalVehicleCosts: Math.round(totalVehicle * 100) / 100,
      grandTotal: Math.round(grandTotal * 100) / 100,
      totalDistanceKm: Math.round(totalDistance * 10) / 10,
      totalLitres: Math.round(totalLitres * 10) / 10,
      avgEconomyL100: eff,
      fuelBreakdown,
      campBreakdown,
    });
    setLoading(false);
  };

  const handleAddStop = () => {
    const prev = stops[stops.length - 1];
    setStops([...stops, {
      name: "New Stop",
      lat: prev?.lat ?? 0,
      lng: prev?.lng ?? 0,
      nights: 1,
      campsiteType: "caravan_park",
      estimatedFeePerNight: 45,
      solarHours: null,
      distanceFromPrevKm: 0,
    }]);
  };

  const updateStop = (index: number, updated: TripStopCost) => {
    const next = [...stops];
    next[index] = updated;
    setStops(next);
  };

  const removeStop = (index: number) => {
    setStops(stops.filter((_, i) => i !== index));
  };

  return (
    <PageShell
      seoTitle="Trip Cost Estimator — Fuel + Camping Fees Calculator"
      seoDescription="Estimate your total trip cost — fuel, campsite fees, food, and vehicle costs. Plan your off-grid adventure budget before you hit the road."
      seoKeywords="trip cost calculator, van life budget, fuel cost camping, off-grid travel budget"
      canonical="/trip-cost"
      hero={
        <ContentHero
          breadcrumbs={[{ label: "Home", to: "/" }, { label: "Travel Hub", to: "/travel-hub" }, { label: "Trip Cost" }]}
          title="Know Your Trip Cost Before You Go"
          subtitle="Estimate fuel, campsite fees, food and vehicle costs for any multi-stop trip. Uses your real fuel economy from logged fill-ups."
          badge={{ label: "Trip Cost Estimator", color: "#f59e0b", icon: "ri-gas-station-line" }}
        />
      }
    >
      <div className="max-w-4xl mx-auto py-8">
          {/* System selector */}
          <div className="mb-6">
            <label className="text-[10px] font-black uppercase tracking-widest mb-2 block" style={{ color: "#a0b0a4" }}>Your Build</label>
            <CompactRigBar
              systems={systems}
              selectedSystemId={selectedSystemId}
              onSelect={setSelectedSystemId}
              isDemoMode={false}
              onSelectDemo={() => {}}
              loading={systemsLoading}
              accentColor="#f59e0b"
            />
            {hasFuelHistory && economyL100 && (
              <div className="flex items-center gap-1.5 mt-2">
                <i className="ri-gas-station-line text-[9px]" style={{ color: "var(--color-success)" }} />
                <span className="text-[10px]" style={{ color: "var(--color-success)" }}>Auto-loaded your real fuel economy: {economyL100}L/100km from fuel log</span>
              </div>
            )}
          </div>

          {/* Trip name */}
          <div className="mb-6">
            <label className="text-[10px] font-black uppercase tracking-widest mb-2 block" style={{ color: "#a0b0a4" }}>Trip Name</label>
            <input
              value={tripName}
              onChange={(e) => setTripName(e.target.value)}
              className="w-full max-w-sm px-3 py-2.5 rounded-xl text-sm border outline-none"
              style={{ background: "#fff", borderColor: "#e8e3da", color: "#1c2b1e" }}
              placeholder="e.g. Great Ocean Road Adventure"
            />
          </div>

          {/* Global inputs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
            <div className="rounded-xl border p-3" style={{ background: "#fff", borderColor: "#e8e3da" }}>
              <label className="text-[9px] font-bold uppercase tracking-wider block mb-1" style={{ color: "#a0b0a4" }}>Fuel Price /L</label>
              <div className="flex items-center gap-1">
                <span className="text-sm font-bold" style={{ color: "#a0b0a4" }}>$</span>
                <input type="number" step="0.01" min={0.5} max={5} value={fuelPrice} onChange={(e) => setFuelPrice(parseFloat(e.target.value) || 0)}
                  className="w-full text-sm font-bold outline-none bg-transparent" style={{ color: "#1c2b1e" }} />
              </div>
            </div>
            <div className="rounded-xl border p-3" style={{ background: "#fff", borderColor: "#e8e3da" }}>
              <label className="text-[9px] font-bold uppercase tracking-wider block mb-1" style={{ color: "#a0b0a4" }}>Economy L/100km</label>
              <input type="number" step="0.1" min={1} max={50} value={economyL100 ?? ""} onChange={(e) => setEconomyL100(parseFloat(e.target.value) || null)}
                className="w-full text-sm font-bold outline-none bg-transparent" style={{ color: "#1c2b1e" }} />
            </div>
            <div className="rounded-xl border p-3" style={{ background: "#fff", borderColor: "#e8e3da" }}>
              <label className="text-[9px] font-bold uppercase tracking-wider block mb-1" style={{ color: "#a0b0a4" }}>Food /day</label>
              <div className="flex items-center gap-1">
                <span className="text-sm font-bold" style={{ color: "#a0b0a4" }}>$</span>
                <input type="number" step={1} min={0} max={200} value={foodPerDay} onChange={(e) => setFoodPerDay(parseFloat(e.target.value) || 0)}
                  className="w-full text-sm font-bold outline-none bg-transparent" style={{ color: "#1c2b1e" }} />
              </div>
            </div>
            <div className="rounded-xl border p-3" style={{ background: "#fff", borderColor: "#e8e3da" }}>
              <label className="text-[9px] font-bold uppercase tracking-wider block mb-1" style={{ color: "#a0b0a4" }}>Vehicle /day</label>
              <div className="flex items-center gap-1">
                <span className="text-sm font-bold" style={{ color: "#a0b0a4" }}>$</span>
                <input type="number" step={1} min={0} max={200} value={vehicleCostsPerDay} onChange={(e) => setVehicleCostsPerDay(parseFloat(e.target.value) || 0)}
                  className="w-full text-sm font-bold outline-none bg-transparent" style={{ color: "#1c2b1e" }} />
              </div>
            </div>
          </div>

          {/* Stops */}
          <div className="mb-4">
            <div className="flex items-center justify-between mb-3">
              <label className="text-[10px] font-black uppercase tracking-widest" style={{ color: "#a0b0a4" }}>Trip Stops ({stops.length})</label>
              <button onClick={handleAddStop} className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "#f59e0b" }}>
                <i className="ri-add-line" />Add Stop
              </button>
            </div>
            <div className="flex flex-col gap-3">
              {stops.length === 0 && (
                <div className="flex flex-col items-center justify-center py-10 rounded-2xl border-2 border-dashed text-center" style={{ borderColor: "#e8e3da" }}>
                  <i className="ri-map-pin-add-line text-2xl mb-2" style={{ color: "#c0c8c2" }} />
                  <p className="text-xs font-bold" style={{ color: "#1c2b1e" }}>No stops yet</p>
                  <p className="text-[10px] mb-3" style={{ color: "#a0b0a4" }}>Add your trip stops to estimate costs.</p>
                  <button onClick={handleAddStop} className="px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "#f59e0b" }}>Add First Stop</button>
                </div>
              )}
              {stops.map((stop, i) => (
                <StopCostCard
                  key={i}
                  index={i}
                  stop={stop}
                  onChange={(s) => updateStop(i, s)}
                  onRemove={() => removeStop(i)}
                  canRemove={stops.length > 1}
                />
              ))}
            </div>
          </div>

          {/* Calculate */}
          <button
            onClick={handleCalculate}
            disabled={stops.length === 0 || loading}
            className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-50 whitespace-nowrap mb-8"
            style={{ background: "linear-gradient(135deg, #f59e0b 0%, #d97706 100%)" }}
          >
            {loading ? (
              <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Calculating...</>
            ) : (
              <><i className="ri-calculator-line" />Estimate Trip Cost</>
            )}
          </button>

          {/* Results */}
          {result && (
            <div className="flex flex-col gap-6">
              {/* Summary card */}
              <div className="rounded-2xl border overflow-hidden" style={{ background: "#fff", borderColor: "#e8e3da" }}>
                <div className="px-5 py-4 border-b flex items-center justify-between" style={{ borderColor: "#f0ece4", background: "#faf8f4" }}>
                  <div>
                    <p className="text-sm font-black" style={{ color: "#1c2b1e" }}>{tripName} — Cost Estimate</p>
                    <p className="text-[10px]" style={{ color: "#a0b0a4" }}>{stops.length} stops · {Math.round(result.totalDistanceKm)}km · {result.totalLitres.toFixed(1)}L fuel</p>
                  </div>
                  <CostDonutChart fuel={result.totalFuelCost} camp={result.totalCampFees} food={result.totalFoodEstimate} vehicle={result.totalVehicleCosts} />
                </div>
                <div className="p-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { label: "Fuel", value: result.totalFuelCost, icon: "ri-gas-station-line", color: "#f59e0b" },
                    { label: "Camping", value: result.totalCampFees, icon: "ri-tent-line", color: "var(--color-success)" },
                    { label: "Food", value: result.totalFoodEstimate, icon: "ri-restaurant-line", color: "var(--color-warning)" },
                    { label: "Vehicle", value: result.totalVehicleCosts, icon: "ri-car-line", color: "#38bdf8" },
                  ].map((item) => (
                    <div key={item.label} className="p-3 rounded-xl border" style={{ background: "#faf8f4", borderColor: "#e8e3da" }}>
                      <div className="flex items-center gap-1.5 mb-1">
                        <i className={`${item.icon} text-xs`} style={{ color: item.color }} />
                        <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "#a0b0a4" }}>{item.label}</span>
                      </div>
                      <p className="text-lg font-black" style={{ color: "#1c2b1e" }}>{formatCurrency(item.value)}</p>
                    </div>
                  ))}
                </div>
                <div className="px-5 py-4 border-t flex items-center justify-between" style={{ borderColor: "#f0ece4", background: "#faf8f4" }}>
                  <span className="text-sm font-bold" style={{ color: "#a0b0a4" }}>Grand Total Estimate</span>
                  <span className="text-2xl font-black" style={{ color: "#f59e0b" }}>{formatCurrency(result.grandTotal)}</span>
                </div>
              </div>

              {/* Fuel breakdown */}
              {result.fuelBreakdown.length > 0 && (
                <div className="rounded-2xl border overflow-hidden" style={{ background: "#fff", borderColor: "#e8e3da" }}>
                  <div className="px-5 py-3 border-b" style={{ borderColor: "#f0ece4", background: "#faf8f4" }}>
                    <p className="text-xs font-black" style={{ color: "#1c2b1e" }}>Fuel Breakdown</p>
                  </div>
                  <div className="divide-y" style={{ borderColor: "#f0ece4" }}>
                    {result.fuelBreakdown.map((leg, i) => (
                      <div key={i} className="flex items-center justify-between px-5 py-3">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded" style={{ background: "#f0ece4", color: "#6b7c6e" }}>{leg.km}km</span>
                          <span className="text-xs" style={{ color: "#1c2b1e" }}>{leg.leg}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-[10px]" style={{ color: "#a0b0a4" }}>{leg.litres.toFixed(1)}L</span>
                          <span className="text-sm font-bold" style={{ color: "#f59e0b" }}>{formatCurrency(leg.cost)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Camp breakdown */}
              {result.campBreakdown.length > 0 && (
                <div className="rounded-2xl border overflow-hidden" style={{ background: "#fff", borderColor: "#e8e3da" }}>
                  <div className="px-5 py-3 border-b" style={{ borderColor: "#f0ece4", background: "#faf8f4" }}>
                    <p className="text-xs font-black" style={{ color: "#1c2b1e" }}>Campsite Fees</p>
                  </div>
                  <div className="divide-y" style={{ borderColor: "#f0ece4" }}>
                    {result.campBreakdown.map((c, i) => (
                      <div key={i} className="flex items-center justify-between px-5 py-3">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded" style={{ background: "#f0ece4", color: "#6b7c6e" }}>{c.nights}n</span>
                          <span className="text-xs" style={{ color: "#1c2b1e" }}>{c.stop}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-[10px]" style={{ color: "#a0b0a4" }}>${c.feePerNight}/night</span>
                          <span className="text-sm font-bold" style={{ color: "var(--color-success)" }}>{formatCurrency(c.total)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Tips */}
              <div className="rounded-xl border p-4" style={{ background: "rgba(245,158,11,0.04)", borderColor: "rgba(245,158,11,0.2)" }}>
                <div className="flex items-center gap-2 mb-2">
                  <i className="ri-lightbulb-line text-sm" style={{ color: "#f59e0b" }} />
                  <p className="text-xs font-bold" style={{ color: "#1c2b1e" }}>Money-saving tips</p>
                </div>
                <ul className="flex flex-col gap-1">
                  {result.totalCampFees > 0 && (
                    <li className="text-[11px]" style={{ color: "#6b7c6e" }}>Switch some stops to free camps to save {formatCurrency(result.totalCampFees * 0.6)}</li>
                  )}
                  {result.totalFuelCost > result.totalCampFees * 2 && (
                    <li className="text-[11px]" style={{ color: "#6b7c6e" }}>Fuel is your biggest cost — slower driving (80km/h vs 110km/h) can improve economy by 15%</li>
                  )}
                  {result.totalFoodEstimate > 200 && (
                    <li className="text-[11px]" style={{ color: "#6b7c6e" }}>Cooking your own meals cuts food costs by ~40% vs eating out</li>
                  )}
                </ul>
              </div>
            </div>
          )}
        </div>
    </PageShell>
  );
}