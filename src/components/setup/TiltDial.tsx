import { useRef, useCallback } from "react";

interface Props {
  value: number;
  min: number;
  max: number;
  onChange: (val: number) => void;
  color: string;
  label: string;
  unit?: string;
  note?: string;
}

function getTiltLabel(deg: number): string {
  if (deg === 0) return "Flat — minimal tilt, highest wind resistance loss";
  if (deg <= 10) return "Very low tilt — good for mobile/marine setups";
  if (deg <= 20) return "Low tilt — suitable for vans and RVs";
  if (deg <= 30) return "Moderate tilt — good year-round balance";
  if (deg <= 40) return "Good tilt — near-optimal for mid-latitudes";
  if (deg <= 50) return "High tilt — optimal for winter in higher latitudes";
  if (deg <= 60) return "Very high tilt — best for high-latitude winter";
  return "Steep — maximises low-angle winter sun";
}

export default function TiltDial({ value, min, max, onChange, color, label, unit = "°", note }: Props) {
  const trackRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const getValueFromEvent = useCallback((clientX: number) => {
    if (!trackRef.current) return value;
    const rect = trackRef.current.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    return Math.min(90, Math.round(min + ratio * (max - min)));
  }, [min, max, value]);

  const handleMouseDown = (e: React.MouseEvent) => {
    dragging.current = true;
    onChange(getValueFromEvent(e.clientX));
    const onMove = (ev: MouseEvent) => { if (dragging.current) onChange(getValueFromEvent(ev.clientX)); };
    const onUp = () => { dragging.current = false; window.removeEventListener("mousemove", onMove); window.removeEventListener("mouseup", onUp); };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    onChange(getValueFromEvent(touch.clientX));
    const onMove = (ev: TouchEvent) => onChange(getValueFromEvent(ev.touches[0].clientX));
    const onEnd = () => { window.removeEventListener("touchmove", onMove); window.removeEventListener("touchend", onEnd); };
    window.addEventListener("touchmove", onMove);
    window.addEventListener("touchend", onEnd);
  };

  const pct = ((value - min) / (max - min)) * 100;
  const tiltLabel = getTiltLabel(value);

  return (
    <div className="bg-[#141414] border border-white/10 rounded-xl p-4">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ backgroundColor: `${color}20` }}>
            <i className="ri-sun-line text-sm" style={{ color }} />
          </div>
          <p className="text-sm font-bold text-white">{label}</p>
        </div>
        <span className="text-xl font-extrabold" style={{ color }}>{value}{unit}</span>
      </div>

      {/* Slider track */}
      <div
        ref={trackRef}
        className="relative h-2.5 rounded-full mb-3 cursor-pointer"
        style={{ background: "rgba(255,255,255,0.08)" }}
        onMouseDown={handleMouseDown}
        onTouchStart={handleTouchStart}
      >
        <div
          className="absolute left-0 top-0 h-full rounded-full transition-none"
          style={{ width: `${pct}%`, backgroundColor: color, opacity: 0.8 }}
        />
        <div
          className="absolute top-1/2 -translate-y-1/2 w-5 h-5 rounded-full border-2 border-white/80 shadow-lg transition-none"
          style={{ left: `calc(${pct}% - 10px)`, backgroundColor: color }}
        />
      </div>

      {/* Min/max labels */}
      <div className="flex justify-between mb-3">
        <span className="text-[10px] text-white/25">{min}° flat</span>
        <span className="text-[10px] text-white/25">{max}° vertical</span>
      </div>

      {/* Tilt label */}
      <div
        className="rounded-lg px-3 py-2 text-xs leading-relaxed mb-2"
        style={{ backgroundColor: `${color}12`, color: `${color}cc` }}
      >
        {tiltLabel}
      </div>

      {/* Optional note */}
      {note && (
        <p className="text-[11px] text-white/35 leading-relaxed">{note}</p>
      )}
    </div>
  );
}
