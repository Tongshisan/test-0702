import { useState, useRef, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { loadAllSystemsAsync, getActiveSystemId } from "@/lib/systemData";
import Portal from "@/components/base/Portal";
import ComponentSearchAnimation, { TRIP_PHASES } from "@/components/base/ComponentSearchAnimation";

interface GeneratedStop {
  location_name: string;
  lat: number;
  lng: number;
  nights: number;
  arrival_date: string;
  notes: string;
  solar_rationale: string;
  estimated_psh: number;
  campsite_type: string;
  is_free: boolean;
  matched_campsite_id?: string;
}

interface GeneratedTrip {
  trip_name: string;
  trip_description: string;
  stops: GeneratedStop[];
  total_nights: number;
  total_distance_km: number;
  solar_summary: string;
  ai_tips: string[];
  matched_campsites: Array<{ stop_index: number; campsite_id: string; campsite_name: string }>;
}

interface AITripBuilderProps {
  onTripCreated: (tripId: string) => void;
  onClose: () => void;
}

const EXAMPLE_PROMPTS = [
  "2 weeks around Queensland's outback, maximising solar, free camps preferred",
  "10 days from Sydney to Melbourne via the coast, mix of free and caravan parks",
  "A week in the South Island of New Zealand, high solar score stops only",
  "3 weeks through the Kimberley in WA, 4WD capable, remote camps",
  "Weekend trip from Perth to Margaret River, solar-optimised",
  "Month-long loop through South Africa's Garden Route and Drakensberg",
];

const COUNTRY_OPTIONS = [
  { value: "AU", label: "Australia" },
  { value: "NZ", label: "New Zealand" },
  { value: "ZA", label: "South Africa" },
  { value: "US", label: "United States" },
  { value: "CA", label: "Canada" },
  { value: "EU", label: "Europe" },
];

export default function AITripBuilder({ onTripCreated, onClose }: AITripBuilderProps) {
  const [prompt, setPrompt] = useState("");
  const [country, setCountry] = useState("AU");
  const [nights, setNights] = useState<number | "">("");
  const [preferFree, setPreferFree] = useState(true);
  const [minSolar, setMinSolar] = useState<number | "">("");
  const [startDate, setStartDate] = useState(new Date().toISOString().split("T")[0]);
  const [generating, setGenerating] = useState(false);
  const [generatedTrip, setGeneratedTrip] = useState<GeneratedTrip | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<"input" | "preview">("input");
  const [streamText, setStreamText] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [prompt]);

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    setGenerating(true);
    setError(null);
    setStreamText("Thinking about your trip...");

    try {
      // Get system context
      const systems = await loadAllSystemsAsync();
      const activeId = getActiveSystemId();
      const sys = systems.find((s) => s.id === activeId) ?? systems[0] ?? null;
      const ec = sys?.existingComponents;

      const systemContext = ec ? {
        panelWatts: ec.panels ? ec.panels.watts * ec.panels.qty : undefined,
        batteryAh: ec.battery ? ec.battery.ah * ec.battery.qty : undefined,
        batteryChemistry: ec.battery?.chemistry,
        voltage: sys?.voltage,
        vehicleType: sys?.type,
      } : undefined;

      setStreamText("Searching for the best campsites...");

      const { data, error: fnError } = await supabase.functions.invoke("ai-trip-builder", {
        body: {
          prompt: prompt.trim(),
          userId: (await supabase.auth.getUser()).data.user?.id,
          systemContext,
          preferences: {
            country,
            preferFree,
            minSolarScore: minSolar || undefined,
            startDate,
            nights: nights || undefined,
          },
        },
      });

      if (fnError) throw new Error(fnError.message);
      if (data?.error) throw new Error(data.error);

      setGeneratedTrip(data as GeneratedTrip);
      setStep("preview");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setGenerating(false);
      setStreamText("");
    }
  };

  const handleSaveTrip = async () => {
    if (!generatedTrip) return;
    setSaving(true);
    setError(null);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not logged in");

      // Create the trip
      const { data: trip, error: tripErr } = await supabase
        .from("trips")
        .insert({
          user_id: user.id,
          name: generatedTrip.trip_name,
          description: generatedTrip.trip_description,
          status: "planned",
          start_date: generatedTrip.stops[0]?.arrival_date ?? startDate,
          total_nights: generatedTrip.total_nights,
          is_public: false,
        })
        .select("id")
        .maybeSingle();

      if (tripErr || !trip) throw new Error(tripErr?.message ?? "Failed to create trip");

      // Insert stops
      const stopRows = generatedTrip.stops.map((stop, idx) => ({
        trip_id: trip.id,
        order_index: idx,
        location_name: stop.location_name,
        lat: stop.lat,
        lng: stop.lng,
        nights: stop.nights,
        arrival_date: stop.arrival_date,
        notes: stop.notes,
        campsite_id: stop.matched_campsite_id ?? null,
      }));

      const { error: stopsErr } = await supabase.from("trip_stops").insert(stopRows);
      if (stopsErr) throw new Error(stopsErr.message);

      onTripCreated(trip.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const solarColor = (psh: number) => {
    if (psh >= 7) return "var(--color-success)";
    if (psh >= 5) return "var(--color-warning)";
    if (psh >= 3.5) return "var(--color-warning)";
    return "var(--color-danger)";
  };

  return (
    <Portal>
    <div className="fixed inset-0 z-[500] flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.45)", backdropFilter: "blur(8px)" }}>
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-3xl overflow-hidden" style={{ background: "#faf8f4", border: "1px solid #e8e3da" }}>
        {/* Header */}
        <div className="flex items-center gap-3 p-5 border-b" style={{ borderColor: "#e8e3da", background: "linear-gradient(135deg, #1c2b1e 0%, #2d4a32 100%)" }}>
          <div className="w-10 h-10 flex items-center justify-center rounded-2xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
            <i className="ri-sparkling-2-line text-base" style={{ color: "var(--color-warning)" }} />
          </div>
          <div className="flex-1">
            <h2 className="text-base font-black text-white">AI Trip Builder</h2>
            <p className="text-[11px] text-white/60">Describe your dream trip — Off-Grid Advisor will plan it around your solar system</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full cursor-pointer" style={{ background: "rgba(255,255,255,0.10)" }}>
            <i className="ri-close-line text-sm text-white" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {step === "input" ? (
            <div className="p-5 flex flex-col gap-5">
              {/* Prompt */}
              <div className="flex flex-col gap-2">
                <label className="text-[11px] font-black uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Describe your trip</label>
                <textarea
                  ref={textareaRef}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="e.g. 2 weeks around Queensland's outback, maximising solar, free camps preferred, starting from Brisbane..."
                  className="w-full px-4 py-3 rounded-2xl text-sm border outline-none resize-none min-h-[100px]"
                  style={{ background: "#fff", borderColor: "#e8e3da", color: "#1c2b1e" }}
                  rows={3}
                />
                {/* Example prompts */}
                <div className="flex flex-wrap gap-1.5">
                  {EXAMPLE_PROMPTS.slice(0, 3).map((ex) => (
                    <button
                      key={ex}
                      onClick={() => setPrompt(ex)}
                      className="text-[10px] px-2.5 py-1 rounded-full border cursor-pointer transition-all whitespace-nowrap"
                      style={{ background: "#f5f2ec", borderColor: "#e8e3da", color: "#7a8a7c" }}
                    >
                      {ex.length > 50 ? ex.slice(0, 50) + "…" : ex}
                    </button>
                  ))}
                </div>
              </div>

              {/* Options grid */}
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-bold" style={{ color: "#7a8a7c" }}>Country / Region</label>
                  <select
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="px-3 py-2.5 rounded-xl text-sm border outline-none cursor-pointer"
                    style={{ background: "#fff", borderColor: "#e8e3da", color: "#1c2b1e" }}
                  >
                    {COUNTRY_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-bold" style={{ color: "#7a8a7c" }}>Start Date</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="px-3 py-2.5 rounded-xl text-sm border outline-none"
                    style={{ background: "#fff", borderColor: "#e8e3da", color: "#1c2b1e" }}
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-bold" style={{ color: "#7a8a7c" }}>Total Nights (optional)</label>
                  <input
                    type="number"
                    value={nights}
                    onChange={(e) => setNights(e.target.value ? parseInt(e.target.value) : "")}
                    placeholder="e.g. 14"
                    min={1}
                    max={90}
                    className="px-3 py-2.5 rounded-xl text-sm border outline-none"
                    style={{ background: "#fff", borderColor: "#e8e3da", color: "#1c2b1e" }}
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-bold" style={{ color: "#7a8a7c" }}>Min Solar Score (optional)</label>
                  <input
                    type="number"
                    value={minSolar}
                    onChange={(e) => setMinSolar(e.target.value ? parseInt(e.target.value) : "")}
                    placeholder="e.g. 60"
                    min={0}
                    max={100}
                    className="px-3 py-2.5 rounded-xl text-sm border outline-none"
                    style={{ background: "#fff", borderColor: "#e8e3da", color: "#1c2b1e" }}
                  />
                </div>
              </div>

              {/* Free camps toggle */}
              <button
                onClick={() => setPreferFree(!preferFree)}
                className="flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all text-left"
                style={preferFree
                  ? { background: "color-mix(in srgb, var(--color-success) 6%, transparent)", borderColor: "color-mix(in srgb, var(--color-success) 25%, transparent)" }
                  : { background: "#fff", borderColor: "#e8e3da" }
                }
              >
                <div className="w-5 h-5 rounded flex items-center justify-center flex-shrink-0" style={{ background: preferFree ? "var(--color-success)" : "#e8e3da" }}>
                  {preferFree && <i className="ri-check-line text-[10px] text-white" />}
                </div>
                <div>
                  <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Prefer free camps</p>
                  <p className="text-[11px]" style={{ color: "#9a9a8a" }}>Prioritise free campsites over paid parks</p>
                </div>
              </button>

              {error && (
                <div className="flex items-start gap-2 p-3 rounded-xl" style={{ background: "color-mix(in srgb, var(--color-danger) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
                  <i className="ri-error-warning-line text-sm flex-shrink-0" style={{ color: "var(--color-danger)" }} />
                  <p className="text-xs" style={{ color: "var(--color-danger)" }}>{error}</p>
                </div>
              )}

              {generating && (
                <div className="py-2">
                  <ComponentSearchAnimation phaseTexts={TRIP_PHASES} phaseDuration={1600} />
                </div>
              )}
            </div>
          ) : generatedTrip ? (
            <div className="p-5 flex flex-col gap-5">
              {/* Trip overview */}
              <div className="rounded-2xl p-4" style={{ background: "linear-gradient(135deg, #1c2b1e 0%, #2d4a32 100%)" }}>
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 flex items-center justify-center rounded-2xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
                    <i className="ri-route-line text-base" style={{ color: "var(--color-warning)" }} />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-base font-black text-white">{generatedTrip.trip_name}</h3>
                    <p className="text-[11px] text-white/60 mt-1 leading-relaxed">{generatedTrip.trip_description}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4 mt-4 pt-4 border-t" style={{ borderColor: "rgba(255,255,255,0.10)" }}>
                  <div className="flex items-center gap-1.5">
                    <i className="ri-moon-line text-xs text-white/60" />
                    <span className="text-xs font-bold text-white">{generatedTrip.total_nights} nights</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <i className="ri-map-pin-line text-xs text-white/60" />
                    <span className="text-xs font-bold text-white">{generatedTrip.stops.length} stops</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <i className="ri-car-line text-xs text-white/60" />
                    <span className="text-xs font-bold text-white">{generatedTrip.total_distance_km?.toLocaleString() ?? "—"} km</span>
                  </div>
                </div>
              </div>

              {/* Solar summary */}
              <div className="flex items-start gap-3 p-4 rounded-2xl" style={{ background: "color-mix(in srgb, var(--color-warning) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
                <i className="ri-sun-line text-sm flex-shrink-0" style={{ color: "var(--color-warning)" }} />
                <p className="text-[11px] leading-relaxed" style={{ color: "#7a8a7c" }}>{generatedTrip.solar_summary}</p>
              </div>

              {/* Stops */}
              <div className="flex flex-col gap-3">
                <p className="text-[10px] font-black uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Itinerary</p>
                {generatedTrip.stops.map((stop, idx) => {
                  const matched = generatedTrip.matched_campsites.find((m) => m.stop_index === idx);
                  return (
                    <div key={idx} className="flex gap-3">
                      {/* Timeline dot */}
                      <div className="flex flex-col items-center flex-shrink-0">
                        <div className="w-7 h-7 flex items-center justify-center rounded-full text-xs font-black text-white" style={{ background: "var(--color-warning)" }}>
                          {idx + 1}
                        </div>
                        {idx < generatedTrip.stops.length - 1 && (
                          <div className="w-px flex-1 mt-1" style={{ background: "#e8e3da", minHeight: 20 }} />
                        )}
                      </div>

                      {/* Stop card */}
                      <div className="flex-1 pb-3">
                        <div className="rounded-2xl border p-4" style={{ background: "#fff", borderColor: "#e8e3da" }}>
                          <div className="flex items-start justify-between gap-2 mb-2">
                            <div>
                              <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>{stop.location_name}</p>
                              <p className="text-[10px] mt-0.5" style={{ color: "#9a9a8a" }}>
                                {new Date(stop.arrival_date).toLocaleDateString("en", { weekday: "short", month: "short", day: "numeric" })}
                                {" · "}{stop.nights} night{stop.nights !== 1 ? "s" : ""}
                              </p>
                            </div>
                            <div className="flex flex-col items-end gap-1 flex-shrink-0">
                              <div className="flex items-center gap-1 px-2 py-0.5 rounded-full" style={{ background: `color-mix(in srgb, ${solarColor(stop.estimated_psh)} 7%, transparent)` }}>
                                <i className="ri-sun-line text-[9px]" style={{ color: solarColor(stop.estimated_psh) }} />
                                <span className="text-[9px] font-bold" style={{ color: solarColor(stop.estimated_psh) }}>{stop.estimated_psh.toFixed(1)}h PSH</span>
                              </div>
                              {stop.is_free && (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}>Free</span>
                              )}
                            </div>
                          </div>

                          <p className="text-[11px] leading-relaxed mb-2" style={{ color: "var(--color-ink-muted)" }}>{stop.notes}</p>

                          <div className="flex items-start gap-1.5 p-2 rounded-lg" style={{ background: "#f8f6f1" }}>
                            <i className="ri-sun-line text-[10px] flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
                            <p className="text-[10px] leading-relaxed" style={{ color: "#9a9a8a" }}>{stop.solar_rationale}</p>
                          </div>

                          {matched && (
                            <div className="flex items-center gap-1.5 mt-2">
                              <i className="ri-verified-badge-line text-[10px]" style={{ color: "var(--color-success)" }} />
                              <span className="text-[10px] font-semibold" style={{ color: "var(--color-success)" }}>Matched: {matched.campsite_name}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* AI Tips */}
              {generatedTrip.ai_tips.length > 0 && (
                <div className="rounded-2xl p-4 border" style={{ background: "#fff", borderColor: "#e8e3da" }}>
                  <p className="text-[10px] font-black uppercase tracking-wider mb-3" style={{ color: "var(--color-ink-faint)" }}>AI Tips for this route</p>
                  <div className="flex flex-col gap-2">
                    {generatedTrip.ai_tips.map((tip, i) => (
                      <div key={i} className="flex items-start gap-2.5">
                        <div className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0 mt-0.5" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)" }}>
                          <i className="ri-lightbulb-line text-[9px]" style={{ color: "var(--color-warning)" }} />
                        </div>
                        <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{tip}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {error && (
                <div className="flex items-start gap-2 p-3 rounded-xl" style={{ background: "color-mix(in srgb, var(--color-danger) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
                  <i className="ri-error-warning-line text-sm flex-shrink-0" style={{ color: "var(--color-danger)" }} />
                  <p className="text-xs" style={{ color: "var(--color-danger)" }}>{error}</p>
                </div>
              )}
            </div>
          ) : null}
        </div>

        {/* Footer actions */}
        <div className="p-4 border-t flex items-center gap-3" style={{ borderColor: "#e8e3da" }}>
          {step === "input" ? (
            <>
              <button onClick={onClose} className="px-4 py-2.5 rounded-xl text-sm font-bold border cursor-pointer whitespace-nowrap" style={{ background: "#f5f2ec", borderColor: "#e8e3da", color: "#7a8a7c" }}>
                Cancel
              </button>
              <button
                onClick={handleGenerate}
                disabled={!prompt.trim() || generating}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-40 whitespace-nowrap"
                style={{ background: "linear-gradient(135deg, var(--color-warning) 0%, var(--color-warning) 100%)" }}
              >
                {generating ? (
                  <><i className="ri-loader-4-line animate-spin" />Building your trip...</>
                ) : (
                  <><i className="ri-sparkling-2-line" />Build Trip with AI</>
                )}
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => { setStep("input"); setGeneratedTrip(null); setError(null); }}
                className="px-4 py-2.5 rounded-xl text-sm font-bold border cursor-pointer whitespace-nowrap"
                style={{ background: "#f5f2ec", borderColor: "#e8e3da", color: "#7a8a7c" }}
              >
                <i className="ri-arrow-left-line mr-1.5" />Regenerate
              </button>
              <button
                onClick={handleSaveTrip}
                disabled={saving}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-40 whitespace-nowrap"
                style={{ background: "linear-gradient(135deg, var(--color-success) 0%, var(--color-success) 100%)" }}
              >
                {saving ? (
                  <><i className="ri-loader-4-line animate-spin" />Saving...</>
                ) : (
                  <><i className="ri-save-line" />Save this Trip</>
                )}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
    </Portal>
  );
}