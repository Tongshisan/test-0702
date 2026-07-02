import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { getLatestMonitoringReading, saveJournalEntry } from "@/lib/tripJournal";
import type { TripViabilityResult } from "@/lib/tripViability";

interface Props {
  tripId: string;
  stopId: string;
  stopName: string;
  stopIndex: number;
  viabilityResult: TripViabilityResult | null;
  systemId: string;
  onClose: () => void;
  onSaved: () => void;
}

const MOODS = [
  { value: "great", label: "Great — everything worked", icon: "ri-emotion-happy-line", color: "var(--color-success)" },
  { value: "okay", label: "Okay — mostly fine", icon: "ri-emotion-normal-line", color: "var(--color-warning)" },
  { value: "tight", label: "Tight — had to be careful", icon: "ri-emotion-unhappy-line", color: "var(--color-warning)" },
  { value: "struggling", label: "Struggling — ran low", icon: "ri-emotion-sad-line", color: "var(--color-danger)" },
];

export default function TripJournalCheckIn({
  tripId,
  stopId,
  stopName,
  stopIndex,
  viabilityResult,
  systemId,
  onClose,
  onSaved,
}: Props) {
  const [actualSoc, setActualSoc] = useState<number | "">("");
  const [actualYield, setActualYield] = useState<number | "">("");
  const [actualCloud, setActualCloud] = useState<number | "">("");
  const [actualRain, setActualRain] = useState(false);
  const [mood, setMood] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [autoFilled, setAutoFilled] = useState(false);

  // Get predicted values from viability result
  const stopViability = viabilityResult?.stops[stopIndex];
  const predictedSoc = stopViability?.endingSocPct ?? null;
  const predictedYield = stopViability?.dailySolarYieldWh ?? null;
  const predictedCloud = stopViability?.forecastCloudCover ?? null;

  // Auto-fill from monitoring if available
  useEffect(() => {
    const tryAutoFill = async () => {
      const reading = await getLatestMonitoringReading(systemId);
      if (reading && reading.soc != null) {
        setActualSoc(reading.soc);
        if (reading.yieldWh != null) setActualYield(reading.yieldWh);
        setAutoFilled(true);
      }
    };
    tryAutoFill();
  }, [systemId]);

  const handleSubmit = async () => {
    if (actualSoc === "") return;
    setLoading(true);

    await saveJournalEntry(tripId, stopId, {
      actualSocDepart: typeof actualSoc === "number" ? actualSoc : undefined,
      predictedSocDepart: predictedSoc ?? undefined,
      actualYieldWh: typeof actualYield === "number" ? actualYield : undefined,
      predictedYieldWh: predictedYield ?? undefined,
      actualCloudCover: typeof actualCloud === "number" ? actualCloud : undefined,
      actualRain,
      notes: notes || undefined,
      mood: mood || undefined,
      source: autoFilled ? "monitoring" : "manual",
    });

    setLoading(false);
    onSaved();
    onClose();
  };

  const socDiff = predictedSoc != null && typeof actualSoc === "number"
    ? actualSoc - predictedSoc
    : null;

  const yieldDiff = predictedYield != null && typeof actualYield === "number" && predictedYield > 0
    ? Math.round(((actualYield - predictedYield) / predictedYield) * 100)
    : null;

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-3xl overflow-hidden max-h-[90vh] overflow-y-auto" style={{ background: "#fff" }} onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-5 pb-3">
          <div>
            <p className="text-base font-black" style={{ color: "var(--color-ink)" }}>Check In</p>
            <p className="text-[11px] mt-0.5" style={{ color: "#9a9a8a" }}>{stopName} · Stop {stopIndex + 1}</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full cursor-pointer" style={{ background: "#f0ece4" }}>
            <i className="ri-close-line text-sm" style={{ color: "#7a8a7c" }} />
          </button>
        </div>

        <div className="px-5 pb-5 flex flex-col gap-4">
          {/* Predicted vs Actual banner */}
          {predictedSoc != null && (
            <div className="p-3 rounded-xl" style={{ background: "#f8f6f1", border: "1px solid #e8e3da" }}>
              <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>What we predicted</p>
              <div className="flex items-center gap-4">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[10px]" style={{ color: "#9a9a8a" }}>Depart SOC</span>
                  <span className="text-sm font-black" style={{ color: "var(--color-ink)" }}>{predictedSoc}%</span>
                </div>
                {predictedYield != null && (
                  <>
                    <div className="w-px h-6" style={{ background: "#e8e3da" }} />
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[10px]" style={{ color: "#9a9a8a" }}>Daily yield</span>
                      <span className="text-sm font-black" style={{ color: "var(--color-ink)" }}>{predictedYield.toLocaleString()}Wh</span>
                    </div>
                  </>
                )}
                {predictedCloud != null && (
                  <>
                    <div className="w-px h-6" style={{ background: "#e8e3da" }} />
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[10px]" style={{ color: "#9a9a8a" }}>Cloud cover</span>
                      <span className="text-sm font-black" style={{ color: "var(--color-ink)" }}>{predictedCloud}%</span>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {autoFilled && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: "rgba(34,197,94,0.06)", border: "1px solid rgba(34,197,94,0.15)" }}>
              <i className="ri-bluetooth-line text-xs" style={{ color: "var(--color-success)" }} />
              <span className="text-[10px]" style={{ color: "var(--color-success)" }}>Auto-filled from your monitoring device</span>
            </div>
          )}

          {/* Actual SOC */}
          <div>
            <label className="text-xs font-bold mb-2 block" style={{ color: "var(--color-ink-faint)" }}>
              Actual battery when you left (SOC %)
            </label>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={0}
                max={100}
                value={typeof actualSoc === "number" ? actualSoc : 50}
                onChange={(e) => setActualSoc(parseInt(e.target.value))}
                className="flex-1"
              />
              <input
                type="number"
                min={0}
                max={100}
                value={actualSoc}
                onChange={(e) => setActualSoc(e.target.value === "" ? "" : Math.min(100, Math.max(0, parseInt(e.target.value) || 0)))}
                className="w-16 px-2 py-2 rounded-xl text-sm text-center border outline-none"
                style={{ background: "#faf8f4", borderColor: "#e8e3da", color: "#1c2b1e" }}
              />
              <span className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>%</span>
            </div>
            {socDiff != null && (
              <p className="text-[10px] mt-1" style={{ color: socDiff >= 0 ? "var(--color-success)" : "var(--color-danger)" }}>
                {socDiff >= 0 ? "+" : ""}{socDiff}% vs predicted
              </p>
            )}
          </div>

          {/* Actual yield */}
          <div>
            <label className="text-xs font-bold mb-2 block" style={{ color: "var(--color-ink-faint)" }}>
              Actual solar yield (Wh) — optional
            </label>
            <input
              type="number"
              value={actualYield}
              onChange={(e) => setActualYield(e.target.value === "" ? "" : parseInt(e.target.value) || 0)}
              placeholder="e.g. 1200"
              className="w-full px-3 py-2.5 rounded-xl text-sm border outline-none"
              style={{ background: "#faf8f4", borderColor: "#e8e3da", color: "#1c2b1e" }}
            />
            {yieldDiff != null && (
              <p className="text-[10px] mt-1" style={{ color: yieldDiff >= 0 ? "var(--color-success)" : "var(--color-danger)" }}>
                {yieldDiff >= 0 ? "+" : ""}{yieldDiff}% vs predicted
              </p>
            )}
          </div>

          {/* Weather */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold mb-2 block" style={{ color: "var(--color-ink-faint)" }}>Cloud cover (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                value={actualCloud}
                onChange={(e) => setActualCloud(e.target.value === "" ? "" : Math.min(100, Math.max(0, parseInt(e.target.value) || 0)))}
                placeholder="0-100"
                className="w-full px-3 py-2.5 rounded-xl text-sm border outline-none"
                style={{ background: "#faf8f4", borderColor: "#e8e3da", color: "#1c2b1e" }}
              />
            </div>
            <div>
              <label className="text-xs font-bold mb-2 block" style={{ color: "var(--color-ink-faint)" }}>Did it rain?</label>
              <button
                onClick={() => setActualRain(!actualRain)}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold border cursor-pointer transition-all"
                style={actualRain
                  ? { background: "rgba(56,189,248,0.10)", borderColor: "rgba(56,189,248,0.30)", color: "#0ea5e9" }
                  : { background: "#faf8f4", borderColor: "#e8e3da", color: "#9a9a8a" }
                }
              >
                <i className={actualRain ? "ri-rainy-line" : "ri-sun-line"} />
                {actualRain ? "Yes, it rained" : "No rain"}
              </button>
            </div>
          </div>

          {/* Mood */}
          <div>
            <label className="text-xs font-bold mb-2 block" style={{ color: "var(--color-ink-faint)" }}>How did it go?</label>
            <div className="grid grid-cols-2 gap-2">
              {MOODS.map((m) => (
                <button
                  key={m.value}
                  onClick={() => setMood(m.value)}
                  className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-[11px] font-bold border cursor-pointer transition-all"
                  style={mood === m.value
                    ? { background: `${m.color}10`, borderColor: `${m.color}40`, color: m.color }
                    : { background: "#faf8f4", borderColor: "#e8e3da", color: "#7a8a7c" }
                  }
                >
                  <i className={m.icon} />
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="text-xs font-bold mb-2 block" style={{ color: "var(--color-ink-faint)" }}>Notes — what happened?</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value.slice(0, 500))}
              placeholder="e.g. Portable panel saved us, or the fridge ran more than expected..."
              rows={3}
              maxLength={500}
              className="w-full px-3 py-2.5 rounded-xl text-sm border outline-none resize-none"
              style={{ background: "#faf8f4", borderColor: "#e8e3da", color: "#1c2b1e" }}
            />
            <p className="text-[10px] mt-1 text-right" style={{ color: "#c0c8c2" }}>{notes.length}/500</p>
          </div>

          {/* Submit */}
          <button
            onClick={handleSubmit}
            disabled={actualSoc === "" || loading}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl text-sm font-bold text-white cursor-pointer disabled:opacity-40"
            style={{ background: "var(--color-build, var(--color-warning))" }}
          >
            {loading ? (
              <><i className="ri-loader-4-line animate-spin" />Saving...</>
            ) : (
              <><i className="ri-check-line" />Save Check-In</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}