import { useState, useCallback, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useCurrentLocation, type LocationResult } from "@/hooks/useCurrentLocation";
import { useAuth } from "@/contexts/AuthContext";
import { useSocHistory } from "@/hooks/useSocHistory";
import { useToast } from "@/contexts/ToastContext";
import UnifiedLocationPicker from "@/components/feature/UnifiedLocationPicker";

interface Props {
  rigId: string | null;
  currentSoc: number | null;
  open: boolean;
  onClose: () => void;
  onSaved?: () => void;
  locationName?: string | null;
}

// ── Compact location picker overlay ──────────────────────────────────────
function LocationPickerOverlay({
  currentName,
  onSelect,
  onClose,
}: {
  currentName: string;
  onSelect: (r: LocationResult) => void;
  onClose: () => void;
}) {
  const [selectedResult, setSelectedResult] = useState<LocationResult | null>(null);

  return (
    <div
      className="absolute inset-0 z-20 flex flex-col rounded-2xl overflow-hidden"
      style={{ background: "var(--color-card)" }}
    >
      {/* Header */}
      <div
        className="flex items-center gap-3 px-4 py-3 border-b"
        style={{ borderColor: "var(--color-border-light)" }}
      >
        <button
          onClick={onClose}
          className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer flex-shrink-0"
          style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
        >
          <i className="ri-arrow-left-line text-sm" />
        </button>
        <div className="flex-1">
          <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Change Location</p>
        </div>
      </div>

      {/* Current location (quick pick) */}
      <div className="px-4 pt-3 pb-1">
        <p className="text-[9px] font-bold uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-faint)" }}>
          Current location
        </p>
        <button
          onClick={() => onClose()}
          className="flex items-center gap-2.5 w-full px-3 py-2.5 rounded-xl text-left cursor-pointer transition-colors border"
          style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-border-light)" }}
        >
          <div
            className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
            style={{ background: "color-mix(in srgb, var(--color-primary) 10%, transparent)" }}
          >
            <i className="ri-map-pin-2-fill text-xs" style={{ color: "var(--color-primary)" }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold truncate" style={{ color: "var(--color-ink)" }}>
              {currentName}
            </p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
              Keep this location
            </p>
          </div>
          <i className="ri-check-line text-sm" style={{ color: "var(--color-primary)" }} />
        </button>
      </div>

      {/* Unified Location Picker */}
      <div className="flex-1 overflow-y-auto px-4 pt-3 pb-4">
        <p className="text-[9px] font-bold uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-faint)" }}>
          Search for a new location
        </p>
        <UnifiedLocationPicker
          mode="compact"
          value={selectedResult}
          onSelect={(result) => {
            setSelectedResult(result);
            onSelect(result);
          }}
          onClear={() => setSelectedResult(null)}
          placeholder="Search suburb, city, postcode..."
          accentColor="var(--color-primary, #f97316)"
          showTypeLabels={true}
          showGPS={true}
          autoFocus={true}
        />
      </div>
    </div>
  );
}

// ── SOC color helper ──────────────────────────────────────────────────────
function getSocColor(soc: number): string {
  if (soc >= 70) return "var(--color-success)";
  if (soc >= 40) return "var(--color-warning)";
  return "var(--color-danger)";
}

function getSocLabel(soc: number): string {
  if (soc >= 80) return "Charged up";
  if (soc >= 60) return "Good charge";
  if (soc >= 40) return "Getting low";
  if (soc >= 20) return "Low — charge soon";
  return "Critical";
}

// ── SOC arc SVG ───────────────────────────────────────────────────────────
function SocArc({ soc, color }: { soc: number; color: string }) {
  const r = 40;
  const cx = 52;
  const cy = 52;
  const circumference = 2 * Math.PI * r;
  const strokeDash = (soc / 100) * circumference;

  return (
    <svg width="104" height="104" viewBox="0 0 104 104" className="absolute inset-0">
      {/* Track */}
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="none"
        stroke="var(--color-surface-muted)"
        strokeWidth="7"
      />
      {/* Fill */}
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth="7"
        strokeLinecap="round"
        strokeDasharray={`${strokeDash} ${circumference}`}
        strokeDashoffset={circumference / 4}
        style={{ transition: "stroke-dasharray 0.4s cubic-bezier(0.22, 1, 0.36, 1)" }}
        transform={`rotate(-90, ${cx}, ${cy})`}
      />
    </svg>
  );
}

// ── Main modal ────────────────────────────────────────────────────────────
export default function SocCheckInModal({
  rigId,
  currentSoc,
  open,
  onClose,
  onSaved,
  locationName,
}: Props) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { saveCheckIn } = useSocHistory(rigId ?? "", 14);
  const { setManualLocation } = useCurrentLocation();

  const [soc, setSoc] = useState<number>(currentSoc ?? 80);
  const [notes, setNotes] = useState("");
  const [selectedLocation, setSelectedLocation] = useState<LocationResult | null>(null);
  const [showLocationPicker, setShowLocationPicker] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setSoc(currentSoc ?? 50);
      setNotes("");
      setSelectedLocation(null);
      setShowLocationPicker(false);
      setSaving(false);
    }
  }, [open, currentSoc]);

  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (showLocationPicker) setShowLocationPicker(false);
        else onClose();
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open, onClose, showLocationPicker]);

  const handleSave = useCallback(async () => {
    if (!rigId || !user) {
      showToast("No rig selected", "error");
      onClose();
      return;
    }
    setSaving(true);

    const noteParts: string[] = [];
    if (notes.trim()) noteParts.push(notes.trim());
    if (selectedLocation) noteParts.push(`Location: ${selectedLocation.name}`);
    const combinedNotes = noteParts.length > 0 ? noteParts.join(" · ") : undefined;

    const ok = await saveCheckIn({
      system_id: rigId,
      user_id: user.id,
      soc_percent: Math.max(0, Math.min(100, Math.round(soc))),
      notes: combinedNotes,
    });

    if (ok) {
      showToast(`Check-in saved — ${Math.round(soc)}%`, "success");
      onSaved?.();
      onClose();
    } else {
      showToast("Failed to save check-in", "error");
    }
    setSaving(false);
  }, [rigId, user, soc, notes, selectedLocation, saveCheckIn, showToast, onClose, onSaved]);

  if (!open) return null;

  const socColor = getSocColor(soc);
  const socLabel = getSocLabel(soc);
  const effectiveLocation = selectedLocation?.name ?? locationName ?? "Unknown location";

  return (
    <div
      className="fixed inset-0 z-[300] flex items-end sm:items-center justify-center"
      style={{
        background: "rgba(0,0,0,0.45)",
        backdropFilter: "blur(4px)",
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !showLocationPicker) onClose();
      }}
    >
      {/* Sheet */}
      <div
        className="relative w-full max-w-sm mx-auto rounded-t-3xl sm:rounded-2xl overflow-hidden"
        style={{
          background: "var(--color-card)",
          border: "1px solid var(--color-border-light)",
          maxHeight: "95dvh",
        }}
      >
        {/* Location picker overlay (slides over the modal) */}
        {showLocationPicker && (
          <LocationPickerOverlay
            currentName={effectiveLocation}
            onSelect={(r) => {
              setSelectedLocation(r);
              // Immediately sync to dashboard widgets — no need to wait for save
              setManualLocation({
                name: r.name,
                lat: r.lat,
                lon: r.lon,
                country: r.country ?? null,
                state: r.state ?? null,
                postcode: r.postcode ?? null,
              });
              setShowLocationPicker(false);
            }}
            onClose={() => setShowLocationPicker(false)}
          />
        )}

        {/* Drag handle (mobile) */}
        <div className="flex justify-center pt-3 pb-1 sm:hidden">
          <div className="w-10 h-1 rounded-full" style={{ background: "var(--color-surface-muted)" }} />
        </div>

        {/* Header strip */}
        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <div>
            <p className="text-base font-extrabold" style={{ color: "var(--color-ink)" }}>Battery Check-In</p>
            <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>Log your current charge level</p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-xl cursor-pointer"
            style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
          >
            <i className="ri-close-line text-sm" />
          </button>
        </div>

        {/* SOC circle + slider */}
        <div className="flex flex-col items-center px-5 pt-3 pb-4">
          {/* Circular gauge */}
          <div className="relative w-[104px] h-[104px] mb-4">
            <SocArc soc={soc} color={socColor} />
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span
                className="text-3xl font-black tabular-nums leading-none"
                style={{ color: socColor }}
              >
                {Math.round(soc)}
              </span>
              <span className="text-xs font-semibold" style={{ color: "var(--color-ink-faint)" }}>%</span>
            </div>
          </div>

          <p className="text-xs font-bold mb-4" style={{ color: socColor }}>
            {socLabel}
          </p>

          {/* Slider */}
          <div className="w-full mb-3">
            <input
              type="range"
              min={0}
              max={100}
              value={soc}
              onChange={(e) => setSoc(Number(e.target.value))}
              className="w-full h-2 rounded-full appearance-none cursor-pointer"
              style={{
                background: `linear-gradient(to right, ${socColor} 0%, ${socColor} ${soc}%, var(--color-surface-muted) ${soc}%, var(--color-surface-muted) 100%)`,
                accentColor: socColor,
              }}
            />
            <div className="flex justify-between mt-1">
              <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>0%</span>
              <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>100%</span>
            </div>
          </div>

          {/* Quick preset buttons */}
          <div className="flex gap-1.5 mb-4 w-full">
            {[20, 40, 60, 80, 100].map((p) => (
              <button
                key={p}
                onClick={() => setSoc(p)}
                className="flex-1 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer whitespace-nowrap transition-all"
                style={{
                  background: soc === p ? `color-mix(in srgb, ${getSocColor(p)} 15%, transparent)` : "var(--color-surface-muted)",
                  color: soc === p ? getSocColor(p) : "var(--color-ink-muted)",
                  border: `1.5px solid ${soc === p ? `color-mix(in srgb, ${getSocColor(p)} 40%, transparent)` : "var(--color-border-light)"}`,
                }}
              >
                {p}%
              </button>
            ))}
          </div>

          {/* Number input */}
          <div className="flex items-center gap-2 w-full mb-4">
            <label className="text-xs font-bold shrink-0" style={{ color: "var(--color-ink-muted)" }}>
              Exact %
            </label>
            <input
              type="number"
              min={0}
              max={100}
              value={soc}
              onChange={(e) => setSoc(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
              className="flex-1 px-3 py-2 rounded-xl text-sm font-bold text-center border outline-none"
              style={{
                background: "var(--color-surface-muted)",
                borderColor: "var(--color-border-light)",
                color: "var(--color-ink)",
              }}
            />
          </div>
        </div>

        {/* Location row */}
        <div className="px-5 pb-4">
          <button
            onClick={() => setShowLocationPicker(true)}
            className="flex items-center gap-3 w-full px-3.5 py-2.5 rounded-xl cursor-pointer transition-all border"
            style={{
              background: "var(--color-surface-muted)",
              borderColor: "var(--color-border-light)",
            }}
            onMouseEnter={(e) => (e.currentTarget.style.borderColor = "var(--color-primary)")}
            onMouseLeave={(e) => (e.currentTarget.style.borderColor = "var(--color-border-light)")}
          >
            <div
              className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
              style={{ background: "color-mix(in srgb, var(--color-primary) 10%, transparent)" }}
            >
              <i className="ri-map-pin-2-line text-xs" style={{ color: "var(--color-primary)" }} />
            </div>
            <div className="flex-1 min-w-0 text-left">
              <p className="text-[10px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>Location</p>
              <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>
                {effectiveLocation}
              </p>
            </div>
            <i className="ri-pencil-line text-xs flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
          </button>
        </div>

        {/* Notes */}
        <div className="px-5 pb-4">
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value.slice(0, 120))}
            placeholder="Add a note (optional) — e.g. &quot;ran heater all night&quot;"
            rows={2}
            className="w-full px-3 py-2.5 rounded-xl text-xs border outline-none resize-none"
            style={{
              background: "var(--color-surface-muted)",
              borderColor: "var(--color-border-light)",
              color: "var(--color-ink)",
            }}
          />
          {notes.length > 0 && (
            <p className="text-[9px] mt-1 text-right" style={{ color: "var(--color-ink-faint)" }}>
              {notes.length}/120
            </p>
          )}
        </div>

        {/* Actions */}
        <div
          className="flex gap-3 px-5 pb-6 sm:pb-5 pt-1"
          style={{ borderTop: "1px solid var(--color-border-light)" }}
        >
          <button
            onClick={onClose}
            className="flex-1 px-4 py-3 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap transition-all"
            style={{
              border: "1px solid var(--color-border-light)",
              color: "var(--color-ink-muted)",
              background: "transparent",
            }}
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex-1 px-4 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-60 flex items-center justify-center gap-2 transition-all"
            style={{ background: socColor }}
          >
            {saving ? (
              <>
                <i className="ri-loader-4-line animate-spin" />
                Saving…
              </>
            ) : (
              <>
                <i className="ri-check-line" />
                Save {Math.round(soc)}%
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}