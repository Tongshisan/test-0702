import { P, TILT_PRESETS } from "../constants";

export default function TiltSelector({
  value,
  onChange,
}: {
  value: number | null;
  onChange: (deg: number | null) => void;
}) {
  return (
    <div>
      <p
        className="text-[10px] font-bold uppercase tracking-widest mb-2"
        style={{ color: P.inkFaint }}
      >
        Panel tilt angle
      </p>
      <div className="flex gap-2">
        {TILT_PRESETS.map((t) => {
          const active = value === t.deg;
          return (
            <button
              key={t.deg}
              onClick={() => onChange(active ? null : t.deg)}
              className="flex-1 flex flex-col items-center gap-1 px-2 py-2.5 rounded-xl border cursor-pointer transition-all"
              style={
                active
                  ? { background: P.a, borderColor: P.a, color: "#fff" }
                  : { background: P.surface, borderColor: P.border, color: P.inkMuted }
              }
            >
              <div
                className="w-4 h-4 border-l border-b"
                style={{
                  borderColor: active ? "#fff" : P.inkMuted,
                  transform: `rotate(${-t.deg}deg)`,
                  opacity: 0.6,
                }}
              />
              <span className="text-[10px] font-bold">{t.label}</span>
              <span className="text-[9px] opacity-70">{t.desc}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}