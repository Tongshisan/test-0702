import { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { loadAllSystemsAsync, getActiveSystemId } from "@/lib/systemData";

interface Props {
  campsiteId: string;
  campsiteName: string;
  onClose: () => void;
  onSubmitted: () => void;
}

const SHADE_OPTIONS = [
  { value: "full_sun", label: "Full Sun", icon: "ri-sun-line", desc: "Panels in direct sun all day" },
  { value: "partial", label: "Partial Shade", icon: "ri-sun-cloudy-line", desc: "Some shade during the day" },
  { value: "heavy", label: "Heavy Shade", icon: "ri-cloud-line", desc: "Mostly shaded" },
];

const ROAD_OPTIONS = [
  { value: "sealed", label: "Sealed Road", icon: "ri-route-line" },
  { value: "gravel", label: "Gravel / Dirt", icon: "ri-subtract-line" },
  { value: "4wd_recommended", label: "4WD Recommended", icon: "ri-car-line" },
  { value: "4wd_required", label: "4WD Required", icon: "ri-car-fill" },
];

export default function SubmitCampsiteReportModal({ campsiteId, campsiteName, onClose, onSubmitted }: Props) {
  const { user } = useAuth();
  const [systemOptions, setSystemOptions] = useState<{ id: string; name: string; panelWatts: number; batteryAh: number }[]>([]);
  const [selectedSystemId, setSelectedSystemId] = useState<string | null>(null);

  // Form fields
  const [stayedFrom, setStayedFrom] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 2);
    return d.toISOString().split("T")[0];
  });
  const [stayedTo, setStayedTo] = useState<string>(() => new Date().toISOString().split("T")[0]);
  const [yieldPct, setYieldPct] = useState<number>(80);
  const [shadeLevel, setShadeLevel] = useState<string>("full_sun");
  const [roadCondition, setRoadCondition] = useState<string>("sealed");
  const [signalBars, setSignalBars] = useState<number>(3);
  const [signalCarrier, setSignalCarrier] = useState<string>("");
  const [starlinkOk, setStarlinkOk] = useState<boolean | null>(null);
  const [notes, setNotes] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Solar selfie photo
  const [solarPhoto, setSolarPhoto] = useState<File | null>(null);
  const [solarPhotoPreview, setSolarPhotoPreview] = useState<string | null>(null);
  const [showSolarUpload, setShowSolarUpload] = useState(false);
  const solarPhotoRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadAllSystemsAsync().then((systems) => {
      const activeId = getActiveSystemId();
      const opts = systems.map((s) => {
        const ec = s.existingComponents;
        const panelWatts = ec.panels ? ec.panels.watts * ec.panels.qty : 0;
        const batteryAh = ec.battery ? ec.battery.ah * ec.battery.qty : 0;
        return { id: s.id, name: s.name, panelWatts, batteryAh };
      });
      setSystemOptions(opts);
      const active = opts.find((o) => o.id === activeId) ?? opts[0] ?? null;
      if (active) setSelectedSystemId(active.id);
    });
  }, []);

  const selectedSystem = systemOptions.find((s) => s.id === selectedSystemId) ?? null;

  const handleSolarPhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 10 * 1024 * 1024) {
      setError("Solar photo must be under 10MB");
      return;
    }
    setSolarPhoto(f);
    setSolarPhotoPreview(URL.createObjectURL(f));
    setError(null);
  };

  const handleSubmit = async () => {
    if (!user) return;
    setSaving(true);
    setError(null);

    let solarPhotoUrl: string | null = null;

    // Upload solar selfie if present
    if (solarPhoto) {
      try {
        const fileName = `campsite-photos/${campsiteId}/${user.id}/solar-${Date.now()}-${solarPhoto.name}`;
        const { error: uploadError } = await supabase.storage
          .from("campsite-photos")
          .upload(fileName, solarPhoto, { upsert: false });
        if (!uploadError) {
          const { data: urlData } = supabase.storage.from("campsite-photos").getPublicUrl(fileName);
          solarPhotoUrl = urlData.publicUrl;
        }
      } catch (err) {
        console.error("Solar photo upload error:", err);
      }
    }

    const payload = {
      campsite_id: campsiteId,
      user_id: user.id,
      system_id: selectedSystemId ?? null,
      panel_watts: selectedSystem?.panelWatts ?? null,
      battery_ah: selectedSystem?.batteryAh ?? null,
      yield_pct: yieldPct,
      stayed_from: stayedFrom || null,
      stayed_to: stayedTo || null,
      signal_bars: signalBars,
      signal_carrier: signalCarrier.trim() || null,
      starlink_ok: starlinkOk,
      road_condition: roadCondition,
      shade_level: shadeLevel,
      notes: notes.trim() || null,
      photos: solarPhotoUrl ? JSON.stringify([{ url: solarPhotoUrl, type: "solar_setup" }]) : null,
    };

    const { data: reportData, error: dbError } = await supabase.from("campsite_reports").insert(payload).select("id").single();

    // Also insert into campsite_photos as a solar_setup photo
    if (solarPhotoUrl && reportData) {
      await supabase.from("campsite_photos").insert({
        campsite_id: campsiteId,
        report_id: reportData.id,
        url: solarPhotoUrl,
        photo_type: "solar_setup",
        label: "Solar Setup",
        source: "community",
        yield_pct: yieldPct,
        panel_watts: selectedSystem?.panelWatts ?? null,
        battery_ah: selectedSystem?.batteryAh ?? null,
        uploaded_by: user.id,
        status: "pending",
      });
    }

    setSaving(false);

    if (dbError) {
      setError("Couldn\u2019t save your report. Please try again.");
    } else {
      setSaved(true);
      setTimeout(() => { onSubmitted(); onClose(); }, 1200);
    }
  };

  if (saved) {
    return (
      <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" style={{ background: "color-mix(in srgb, #0000.4)", backdropFilter: "blur(4px)" }}>
        <div className="w-full max-w-sm rounded-3xl p-8 flex flex-col items-center text-center gap-4" style={{ background: "white" }}>
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center" style={{ background: "rgba(34,197,94,0.10)" }}>
            <i className="ri-checkbox-circle-line text-3xl" style={{ color: "var(--color-success)" }} />
          </div>
          <div>
            <p className="text-base font-black" style={{ color: "var(--color-ink)" }}>Report submitted!</p>
            <p className="text-sm mt-1" style={{ color: "#7a8a7c" }}>Thanks for helping the community.</p>
            {solarPhoto && <p className="text-[11px] mt-1" style={{ color: "var(--color-warning)" }}>Your solar selfie is pending review.</p>}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" style={{ background: "color-mix(in srgb, #0000.4)", backdropFilter: "blur(4px)" }} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="w-full sm:max-w-md rounded-3xl overflow-hidden flex flex-col" style={{ background: "#faf8f4", maxHeight: "90vh" }}>
        {/* Header */}
        <div className="flex items-center gap-3 px-5 py-4 flex-shrink-0" style={{ borderBottom: "1px solid #e8e3da" }}>
          <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(34,197,94,0.10)" }}>
            <i className="ri-map-pin-add-line text-base" style={{ color: "var(--color-success)" }} />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Report your stay</h3>
            <p className="text-[11px] truncate" style={{ color: "#9a9a8a" }}>{campsiteName}</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full cursor-pointer" style={{ background: "#f0ece4" }}>
            <i className="ri-close-line text-sm" style={{ color: "#7a8a7c" }} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-4">
          {/* Sign-in prompt */}
          {!user && (
            <div className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "rgba(249,115,22,0.06)", border: "1px solid rgba(249,115,22,0.20)" }}>
              <i className="ri-information-line text-sm" style={{ color: "var(--color-warning)" }} />
              <p className="text-sm" style={{ color: "var(--color-ink)" }}>Sign in to submit a report and help the community.</p>
            </div>
          )}

          {/* System picker */}
          {systemOptions.length > 0 && (
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "#a0b0a4" }}>Your system (optional)</p>
              <div className="flex flex-col gap-1.5">
                {systemOptions.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => setSelectedSystemId(s.id === selectedSystemId ? null : s.id)}
                    className="flex items-center gap-3 p-3 rounded-xl cursor-pointer text-left transition-all"
                    style={selectedSystemId === s.id
                      ? { background: "rgba(34,197,94,0.08)", border: "1.5px solid rgba(34,197,94,0.30)" }
                      : { background: "color-mix(in srgb, #0000.02)", border: "1.5px solid color-mix(in srgb, #0000.06)" }
                    }
                  >
                    <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: selectedSystemId === s.id ? "rgba(34,197,94,0.12)" : "#f0ece4" }}>
                      <i className="ri-stack-line text-xs" style={{ color: selectedSystemId === s.id ? "var(--color-success)" : "#7a8a7c" }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold leading-tight truncate" style={{ color: "var(--color-ink)" }}>{s.name}</p>
                      <p className="text-[10px]" style={{ color: "#9a9a8a" }}>
                        {s.panelWatts > 0 ? `${s.panelWatts}W panels` : "No panels"}{s.batteryAh > 0 ? ` \u00b7 ${s.batteryAh}Ah battery` : ""}
                      </p>
                    </div>
                    {selectedSystemId === s.id && <i className="ri-check-line text-xs flex-shrink-0" style={{ color: "var(--color-success)" }} />}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Dates */}
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "#a0b0a4" }}>When did you stay?</p>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-semibold block mb-1" style={{ color: "#7a8a7c" }}>Arrived</label>
                <input type="date" value={stayedFrom} onChange={(e) => setStayedFrom(e.target.value)} className="w-full px-3 py-2 rounded-xl text-sm border outline-none" style={{ background: "#fff", borderColor: "#e8e3da", color: "#1c2b1e" }} />
              </div>
              <div>
                <label className="text-[10px] font-semibold block mb-1" style={{ color: "#7a8a7c" }}>Departed</label>
                <input type="date" value={stayedTo} onChange={(e) => setStayedTo(e.target.value)} className="w-full px-3 py-2 rounded-xl text-sm border outline-none" style={{ background: "#fff", borderColor: "#e8e3da", color: "#1c2b1e" }} />
              </div>
            </div>
          </div>

          {/* Solar yield */}
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "#a0b0a4" }}>Solar yield \u2014 how well did panels perform?</p>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>
                {yieldPct >= 90 ? "Excellent \u2014 nearly full potential" : yieldPct >= 70 ? "Good \u2014 solid performance" : yieldPct >= 50 ? "Moderate \u2014 some shade or cloud" : "Poor \u2014 heavy shade or bad weather"}
              </span>
              <span className="text-lg font-black" style={{ color: yieldPct >= 70 ? "var(--color-success)" : yieldPct >= 50 ? "var(--color-warning)" : "#f43f5e" }}>{yieldPct}%</span>
            </div>
            <input type="range" min={10} max={100} step={5} value={yieldPct} onChange={(e) => setYieldPct(parseInt(e.target.value))} className="w-full" />
            <div className="flex justify-between mt-1">
              <span className="text-[9px]" style={{ color: "#d1cfc8" }}>Poor</span>
              <span className="text-[9px]" style={{ color: "#d1cfc8" }}>Excellent</span>
            </div>
          </div>

          {/* Solar Selfie */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "#a0b0a4" }}>Solar Selfie (optional)</p>
              <span className="text-[9px] px-1.5 py-0.5 rounded-full" style={{ background: "rgba(249,115,22,0.10)", color: "var(--color-warning)" }}>New!</span>
            </div>
            <p className="text-[10px] mb-2" style={{ color: "#9a9a8a" }}>
              Upload a photo of your solar setup at this campsite \u2014 panels deployed, monitor reading, the whole thing. This becomes the most authentic proof of solar performance.
            </p>
            {!showSolarUpload ? (
              <button
                onClick={() => setShowSolarUpload(true)}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold border cursor-pointer whitespace-nowrap transition-all"
                style={{ background: "rgba(249,115,22,0.06)", borderColor: "rgba(249,115,22,0.20)", color: "var(--color-warning)" }}
              >
                <i className="ri-camera-line text-sm" />Add solar setup photo
              </button>
            ) : (
              <div className="flex flex-col gap-2">
                {solarPhotoPreview ? (
                  <div className="relative rounded-xl overflow-hidden" style={{ aspectRatio: "4/3" }}>
                    <img src={solarPhotoPreview} alt="Solar setup preview" className="w-full h-full object-cover object-top" loading="lazy" />
                    <button
                      onClick={() => { setSolarPhoto(null); setSolarPhotoPreview(null); }}
                      className="absolute top-2 right-2 w-7 h-7 flex items-center justify-center rounded-full cursor-pointer"
                      style={{ background: "color-mix(in srgb, #0000.5)" }}
                    >
                      <i className="ri-close-line text-white text-xs" />
                    </button>
                    <div className="absolute bottom-2 left-2 flex items-center gap-1 px-2 py-0.5 rounded-full" style={{ background: "rgba(34,197,94,0.85)" }}>
                      <i className="ri-sun-line text-[8px] text-white" />
                      <span className="text-[9px] font-bold text-white">{yieldPct}% yield</span>
                    </div>
                  </div>
                ) : (
                  <button
                    onClick={() => solarPhotoRef.current?.click()}
                    className="w-full flex flex-col items-center justify-center gap-2 py-6 rounded-xl border-2 border-dashed cursor-pointer"
                    style={{ borderColor: "#e8e3da" }}
                  >
                    <i className="ri-sun-line text-2xl" style={{ color: "var(--color-warning)" }} />
                    <span className="text-[11px] font-semibold" style={{ color: "#7a8a7c" }}>Tap to add your solar setup photo</span>
                    <span className="text-[9px]" style={{ color: "#c0c8c2" }}>Show panels, monitor reading, campsite in background</span>
                  </button>
                )}
                <input ref={solarPhotoRef} type="file" accept="image/*" className="hidden" onChange={handleSolarPhotoSelect} />
                <button
                  onClick={() => { setShowSolarUpload(false); setSolarPhoto(null); setSolarPhotoPreview(null); }}
                  className="text-[10px] font-semibold cursor-pointer self-start"
                  style={{ color: "#9a9a8a" }}
                >
                  Skip solar selfie
                </button>
              </div>
            )}
          </div>

          {/* Shade level */}
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "#a0b0a4" }}>Shade at this site</p>
            <div className="flex flex-col gap-1.5">
              {SHADE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setShadeLevel(opt.value)}
                  className="flex items-center gap-3 p-3 rounded-xl cursor-pointer text-left transition-all"
                  style={shadeLevel === opt.value
                    ? { background: "rgba(249,115,22,0.08)", border: "1.5px solid rgba(249,115,22,0.25)" }
                    : { background: "color-mix(in srgb, #0000.02)", border: "1.5px solid color-mix(in srgb, #0000.06)" }
                  }
                >
                  <i className={`${opt.icon} text-sm flex-shrink-0`} style={{ color: shadeLevel === opt.value ? "var(--color-warning)" : "#a0b0a4" }} />
                  <div className="flex-1 min-w-0">
                    <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{opt.label}</span>
                    <span className="text-[10px] ml-1.5" style={{ color: "#9a9a8a" }}>{opt.desc}</span>
                  </div>
                  {shadeLevel === opt.value && <i className="ri-check-line text-xs flex-shrink-0" style={{ color: "var(--color-warning)" }} />}
                </button>
              ))}
            </div>
          </div>

          {/* Road condition */}
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "#a0b0a4" }}>Road condition</p>
            <div className="grid grid-cols-2 gap-1.5">
              {ROAD_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setRoadCondition(opt.value)}
                  className="flex items-center gap-2 p-2.5 rounded-xl cursor-pointer transition-all"
                  style={roadCondition === opt.value
                    ? { background: "rgba(34,197,94,0.08)", border: "1.5px solid rgba(34,197,94,0.25)" }
                    : { background: "color-mix(in srgb, #0000.02)", border: "1.5px solid color-mix(in srgb, #0000.06)" }
                  }
                >
                  <i className={`${opt.icon} text-xs flex-shrink-0`} style={{ color: roadCondition === opt.value ? "var(--color-success)" : "#a0b0a4" }} />
                  <span className="text-[11px] font-semibold" style={{ color: "var(--color-ink)" }}>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Signal */}
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "#a0b0a4" }}>Mobile signal</p>
            <div className="flex items-center gap-3 mb-2">
              <div className="flex items-end gap-0.5 h-5">
                {[1,2,3,4,5].map((bar) => (
                  <button
                    key={bar}
                    onClick={() => setSignalBars(bar)}
                    className="cursor-pointer transition-all rounded-sm"
                    style={{
                      width: 8,
                      height: 4 + bar * 3,
                      background: bar <= signalBars ? "var(--color-success)" : "#e8e3da",
                    }}
                  />
                ))}
              </div>
              <span className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
                {signalBars === 0 ? "No signal" : signalBars <= 2 ? "Weak" : signalBars <= 3 ? "OK" : signalBars <= 4 ? "Good" : "Excellent"}
              </span>
            </div>
            <input
              type="text"
              placeholder="Carrier (e.g. Telstra, Optus)"
              value={signalCarrier}
              onChange={(e) => setSignalCarrier(e.target.value)}
              className="w-full px-3 py-2 rounded-xl text-sm border outline-none"
              style={{ background: "#fff", borderColor: "#e8e3da", color: "#1c2b1e" }}
            />
          </div>

          {/* Starlink */}
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "#a0b0a4" }}>Starlink tested?</p>
            <div className="flex gap-2">
              {[{ val: true, label: "Works great" }, { val: false, label: "Didn\u2019t work / N/A" }, { val: null, label: "Didn\u2019t test" }].map((opt) => (
                <button
                  key={String(opt.val)}
                  onClick={() => setStarlinkOk(opt.val)}
                  className="flex-1 py-2 rounded-xl text-[11px] font-semibold cursor-pointer transition-all"
                  style={starlinkOk === opt.val
                    ? { background: "rgba(34,197,94,0.10)", border: "1.5px solid rgba(34,197,94,0.30)", color: "var(--color-success)" }
                    : { background: "color-mix(in srgb, #0000.02)", border: "1.5px solid color-mix(in srgb, #0000.06)", color: "#7a8a7c" }
                  }
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Notes */}
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "#a0b0a4" }}>Notes (optional)</p>
            <textarea
              value={notes}
              onChange={(e) => { if (e.target.value.length <= 500) setNotes(e.target.value); }}
              placeholder="Anything else worth knowing \u2014 access, hazards, tips..."
              rows={3}
              className="w-full px-3 py-2 rounded-xl text-sm border outline-none resize-none"
              style={{ background: "#fff", borderColor: "#e8e3da", color: "#1c2b1e" }}
            />
            <p className="text-[10px] text-right mt-0.5" style={{ color: "#c0c8c2" }}>{notes.length}/500</p>
          </div>

          {error && (
            <div className="flex items-center gap-2 p-3 rounded-xl" style={{ background: "rgba(239,68,68,0.06)", border: "1px solid rgba(239,68,68,0.20)" }}>
              <i className="ri-error-warning-line text-sm" style={{ color: "var(--color-danger)" }} />
              <p className="text-sm" style={{ color: "var(--color-danger)" }}>{error}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-2 px-5 pb-8 pt-3 flex-shrink-0" style={{ borderTop: "1px solid #e8e3da" }}>
          <button onClick={onClose} className="px-5 py-3 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap" style={{ background: "#f0ece4", color: "#7a8a7c" }}>
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={saving || !user}
            className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-50 transition-all"
            style={{ background: "var(--color-success)" }}
          >
            {saving
              ? <><i className="ri-loader-4-line animate-spin text-sm" />Saving...</>
              : <><i className="ri-map-pin-add-line text-sm" />{user ? "Submit Report" : "Sign in to report"}</>
            }
          </button>
        </div>
      </div>
    </div>
  );
}