import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import type { OffGridSystem } from "@/lib/systemData";
import { systemTotalSolarW } from "@/lib/componentsBridge";

interface FirstTripCeremonyProps {
  tripId: string;
  tripName: string;
  system: OffGridSystem | null;
  stopsCount: number;
  onClose: () => void;
}

interface CampsiteSuggestion {
  id: string;
  name: string;
  lat: number;
  lng: number;
  solar_score: number | null;
  type: string;
  is_free: boolean;
  distance_km: number;
}

export default function FirstTripCeremony({ tripId, tripName, system, stopsCount, onClose }: FirstTripCeremonyProps) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [step, setStep] = useState<"confetti" | "checklist" | "campsites" | "done">("confetti");
  const [checklist, setChecklist] = useState([
    { id: "battery", label: "Charge battery to 100%", done: false, icon: "ri-battery-2-charge-line" },
    { id: "panels", label: "Clean solar panels", done: false, icon: "ri-sun-line" },
    { id: "connections", label: "Check all connections", done: false, icon: "ri-plug-2-line" },
    { id: "mppt", label: "Verify MPPT settings", done: false, icon: "ri-settings-3-line" },
    { id: "monitoring", label: "Open monitoring app", done: false, icon: "ri-dashboard-line" },
    { id: "loads", label: "Audit unnecessary loads", done: false, icon: "ri-list-check-2" },
  ]);
  const [suggestions, setSuggestions] = useState<CampsiteSuggestion[]>([]);
  const [loadingCampsites, setLoadingCampsites] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  // Auto-advance from confetti
  useEffect(() => {
    if (step === "confetti") {
      const t = setTimeout(() => setStep("checklist"), 2500);
      return () => clearTimeout(t);
    }
  }, [step]);

  // Load campsite suggestions based on trip stops
  useEffect(() => {
    if (step !== "campsites" || !tripId) return;
    setLoadingCampsites(true);
    supabase.from("trip_stops").select("lat, lng").eq("trip_id", tripId).then(async ({ data: stops }) => {
      if (!stops || stops.length === 0) { setLoadingCampsites(false); return; }
      // Find campsites near each stop
      const allSugs: CampsiteSuggestion[] = [];
      for (const stop of stops.slice(0, 3)) {
        const lat = (stop as { lat: number | null }).lat;
        const lng = (stop as { lng: number | null }).lng;
        if (!lat || !lng) continue;
        const { data: camps } = await supabase
          .from("campsites")
          .select("id, name, lat, lng, solar_score, type, is_free")
          .not("solar_score", "is", null)
          .order("solar_score", { ascending: false })
          .limit(3);
        if (camps) {
          camps.forEach((c) => {
            const clat = (c as { lat: number }).lat;
            const clng = (c as { lng: number }).lng;
            const d = haversineKm(lat, lng, clat, clng);
            allSugs.push({
              id: (c as { id: string }).id,
              name: (c as { name: string }).name,
              lat: clat,
              lng: clng,
              solar_score: (c as { solar_score: number | null }).solar_score,
              type: (c as { type: string }).type,
              is_free: (c as { is_free: boolean }).is_free,
              distance_km: Math.round(d),
            });
          });
        }
      }
      // Deduplicate and sort by solar score
      const seen = new Set<string>();
      const unique = allSugs.filter((s) => {
        if (seen.has(s.id)) return false;
        seen.add(s.id);
        return true;
      });
      setSuggestions(unique.sort((a, b) => (b.solar_score ?? 0) - (a.solar_score ?? 0)).slice(0, 4));
      setLoadingCampsites(false);
    });
  }, [step, tripId]);

  // Mark ceremony as seen
  useEffect(() => {
    if (!user || dismissed) return;
    const key = `first_trip_ceremony_${user.id}`;
    const seen = localStorage.getItem(key);
    if (seen) { onClose(); return; }
    localStorage.setItem(key, "1");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, dismissed]);

  const toggleChecklist = (id: string) => {
    setChecklist((prev) => prev.map((item) => item.id === id ? { ...item, done: !item.done } : item));
  };

  const checkedCount = checklist.filter((c) => c.done).length;
  const allChecked = checkedCount === checklist.length;

  const handleDone = useCallback(() => {
    setDismissed(true);
    onClose();
  }, [onClose]);

  if (dismissed) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "color-mix(in srgb, #000 55%, transparent)", backdropFilter: "blur(10px)" }}>
      <div className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-3xl overflow-hidden" style={{ background: "#faf8f4", border: "1px solid #e8e3da" }}>
        {/* Header */}
        <div className="relative overflow-hidden">
          <div className="px-6 pt-6 pb-4" style={{ background: "linear-gradient(135deg, #1c2b1e 0%, #2d4a32 100%)" }}>
            {/* Confetti animation */}
            {step === "confetti" && (
              <div className="absolute inset-0 overflow-hidden pointer-events-none">
                {Array.from({ length: 24 }).map((_, i) => (
                  <div
                    key={i}
                    className="absolute w-2 h-2 rounded-full animate-bounce"
                    style={{
                      left: `${Math.random() * 100}%`,
                      top: `${Math.random() * 60}%`,
                      background: ["var(--color-warning)", "var(--color-success)", "var(--color-warning)", "#38bdf8", "var(--color-danger)"][i % 5],
                      animationDelay: `${Math.random() * 1.5}s`,
                      animationDuration: `${1 + Math.random()}s`,
                    }}
                  />
                ))}
              </div>
            )}
            <div className="relative z-10 text-center">
              <div className="w-16 h-16 mx-auto flex items-center justify-center rounded-2xl mb-3" style={{ background: "rgba(249,115,22,0.20)" }}>
                <i className="ri-road-map-line text-2xl" style={{ color: "var(--color-warning)" }} />
              </div>
              <h2 className="text-xl font-black text-white mb-1">
                {step === "confetti" ? "Your First Adventure!" : tripName}
              </h2>
              <p className="text-sm text-white/60">
                {step === "confetti" && "This is the beginning of something great"}
                {step === "checklist" && `${stopsCount} stop${stopsCount !== 1 ? "s" : ""} planned · Let's get you ready`}
                {step === "campsites" && "Solar-friendly campsites near your route"}
                {step === "done" && "You're all set. Safe travels!"}
              </p>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {/* Step indicators */}
          <div className="flex items-center gap-2 mb-5">
            {(["checklist", "campsites", "done"] as const).map((s, i) => (
              <div key={s} className="flex items-center gap-2 flex-1">
                <div
                  className="w-7 h-7 flex items-center justify-center rounded-full text-[10px] font-black flex-shrink-0"
                  style={{
                    background: step === s || (s === "campsites" && step === "done") || (s === "checklist" && (step === "campsites" || step === "done"))
                      ? "var(--color-warning)" : "#e8e3da",
                    color: step === s || (s === "campsites" && step === "done") || (s === "checklist" && (step === "campsites" || step === "done"))
                      ? "#fff" : "#9a9a8a",
                  }}
                >
                  {step === s || (s === "campsites" && step === "done") || (s === "checklist" && (step === "campsites" || step === "done"))
                    ? <i className="ri-check-line text-[10px]" /> : i + 1}
                </div>
                <span className="text-[10px] font-bold hidden sm:block" style={{
                  color: step === s || (s === "campsites" && step === "done") || (s === "checklist" && (step === "campsites" || step === "done"))
                    ? "#1c2b1e" : "#9a9a8a",
                }}>
                  {s === "checklist" ? "Pre-Trip" : s === "campsites" ? "Campsites" : "Ready"}
                </span>
                {i < 2 && <div className="flex-1 h-px" style={{ background: "#e8e3da" }} />}
              </div>
            ))}
          </div>

          {/* Checklist */}
          {step === "checklist" && (
            <div className="flex flex-col gap-2">
              <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: "#a0b0a4" }}>
                Auto-Generated from Your Build
              </p>
              {system && (
                <div className="flex items-center gap-2 p-2.5 rounded-xl mb-2" style={{ background: "rgba(249,115,22,0.06)", border: "1px solid rgba(249,115,22,0.15)" }}>
                  <i className="ri-car-line text-xs" style={{ color: "var(--color-warning)" }} />
                  <span className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>
                    Based on your {system.name} — {system.voltage}V · {systemTotalSolarW(system)}W solar
                  </span>
                </div>
              )}
              {checklist.map((item) => (
                <button
                  key={item.id}
                  onClick={() => toggleChecklist(item.id)}
                  className="flex items-start gap-3 p-3 rounded-xl text-left cursor-pointer transition-all"
                  style={{
                    background: item.done ? "rgba(34,197,94,0.04)" : "#fff",
                    border: `1px solid ${item.done ? "rgba(34,197,94,0.2)" : "#e8e3da"}`,
                  }}
                >
                  <div
                    className="w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0 mt-0.5 transition-all"
                    style={{
                      background: item.done ? "var(--color-success)" : "transparent",
                      border: `2px solid ${item.done ? "var(--color-success)" : "#e8e3da"}`,
                    }}
                  >
                    {item.done && <i className="ri-check-line text-[10px] text-white" />}
                  </div>
                  <div className="flex-1">
                    <p className="text-xs font-bold" style={{ color: item.done ? "#a0b0a4" : "#1c2b1e", textDecoration: item.done ? "line-through" : "none" }}>
                      {item.label}
                    </p>
                  </div>
                  <i className={`${item.icon} text-sm flex-shrink-0`} style={{ color: item.done ? "#a0b0a4" : "#c0c8c2" }} />
                </button>
              ))}
              <div className="flex items-center gap-2 mt-2">
                <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: "#f0ece4" }}>
                  <div className="h-full rounded-full transition-all" style={{ width: `${(checkedCount / checklist.length) * 100}%`, background: allChecked ? "var(--color-success)" : "var(--color-warning)" }} />
                </div>
                <span className="text-[10px] font-bold" style={{ color: allChecked ? "var(--color-success)" : "#a0b0a4" }}>
                  {checkedCount}/{checklist.length}
                </span>
              </div>
            </div>
          )}

          {/* Campsite suggestions */}
          {step === "campsites" && (
            <div className="flex flex-col gap-3">
              <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "#a0b0a4" }}>
                Solar-Friendly Campsites Near Your Route
              </p>
              {loadingCampsites ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-20 rounded-xl animate-pulse" style={{ background: "#f0ece4" }} />
                ))
              ) : suggestions.length === 0 ? (
                <div className="text-center py-6">
                  <i className="ri-tent-line text-2xl mb-2" style={{ color: "#c0c8c2" }} />
                  <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>No campsite matches yet</p>
                  <p className="text-[11px] mt-1" style={{ color: "#9a9a8a" }}>Browse the full campsite database for more options.</p>
                </div>
              ) : (
                suggestions.map((site) => (
                  <div key={site.id} className="flex items-start gap-3 p-3 rounded-xl border" style={{ background: "#fff", borderColor: "#e8e3da" }}>
                    <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `color-mix(in srgb, ${site.solar_score && site.solar_score >= 70 ? "var(--color-success)" : site.solar_score && site.solar_score >= 50 ? "var(--color-warning)" : "var(--color-warning)"} 8%, transparent)` }}>
                      <i className="ri-tent-line text-sm" style={{ color: site.solar_score && site.solar_score >= 70 ? "var(--color-success)" : site.solar_score && site.solar_score >= 50 ? "var(--color-warning)" : "var(--color-warning)" }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>{site.name}</p>
                      <div className="flex items-center gap-2 flex-wrap mt-0.5">
                        <span className="text-[10px] font-semibold" style={{ color: site.solar_score && site.solar_score >= 70 ? "var(--color-success)" : site.solar_score && site.solar_score >= 50 ? "var(--color-warning)" : "var(--color-warning)" }}>
                          {site.solar_score ?? "—"} solar score
                        </span>
                        {site.is_free && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "rgba(34,197,94,0.10)", color: "var(--color-success)" }}>Free</span>
                        )}
                        <span className="text-[10px]" style={{ color: "#9a9a8a" }}>{site.distance_km} km from stop</span>
                      </div>
                    </div>
                    <button
                      onClick={() => navigate(`/campsites?id=${site.id}`)}
                      className="text-[10px] font-bold px-2.5 py-1.5 rounded-lg cursor-pointer whitespace-nowrap flex-shrink-0"
                      style={{ background: "#f0ece4", color: "#6b7c6e" }}
                    >
                      View
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Done */}
          {step === "done" && (
            <div className="text-center py-6">
              <div className="w-20 h-20 mx-auto flex items-center justify-center rounded-3xl mb-4" style={{ background: "rgba(34,197,94,0.10)", border: "1px solid rgba(34,197,94,0.2)" }}>
                <i className="ri-check-double-line text-3xl" style={{ color: "var(--color-success)" }} />
              </div>
              <p className="text-lg font-black mb-2" style={{ color: "var(--color-ink)" }}>You're Ready!</p>
              <p className="text-sm mb-4" style={{ color: "var(--color-ink-muted)" }}>
                {system?.name ?? "Your build"} is prepped, your route is planned, and you know where the sun shines brightest.
              </p>
              <div className="flex flex-col gap-2">
                <button
                  onClick={() => navigate(`/trip-planner?trip=${tripId}`)}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
                  style={{ background: "var(--color-warning)" }}
                >
                  <i className="ri-route-line" />Open Trip Planner
                </button>
                <button
                  onClick={() => navigate("/trip-mode")}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold border cursor-pointer whitespace-nowrap"
                  style={{ background: "#fff", borderColor: "#e8e3da", color: "#6b7c6e" }}
                >
                  <i className="ri-road-map-line" />Quick Trip Check
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        {step !== "done" && (
          <div className="p-4 border-t flex items-center gap-3" style={{ borderColor: "#e8e3da" }}>
            <button onClick={handleDone} className="px-4 py-2.5 rounded-xl text-sm font-bold border cursor-pointer whitespace-nowrap" style={{ background: "#f5f2ec", borderColor: "#e8e3da", color: "#7a8a7c" }}>
              Skip
            </button>
            <button
              onClick={() => {
                if (step === "checklist") setStep("campsites");
                else if (step === "campsites") setStep("done");
              }}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-warning)" }}
            >
              {step === "checklist" ? (
                <><i className="ri-arrow-right-line" />Next: Campsites</>
              ) : (
                <><i className="ri-check-line" />All Set!</>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}