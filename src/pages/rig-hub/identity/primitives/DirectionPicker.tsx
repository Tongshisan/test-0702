import { P, DIRECTIONS } from "../constants";

export default function DirectionPicker({
  value,
  onChange,
  compact = false,
}: {
  value: number | null;
  onChange: (deg: number | null) => void;
  compact?: boolean;
}) {
  const active = (deg: number) => value === deg;
  const btn = (
    d: (typeof DIRECTIONS)[number],
    col: string,
  ) => (
    <button
      key={d.label}
      onClick={() => onChange(active(d.deg) ? null : d.deg)}
      className={`flex items-center justify-center rounded-full cursor-pointer transition-all border ${compact ? "w-10 h-10 text-[11px]" : "w-12 h-12 text-sm"} font-bold`}
      style={
        active(d.deg)
          ? { background: P.a, borderColor: P.a, color: "#fff" }
          : { background: P.surface, borderColor: P.border, color: P.inkMuted }
      }
    >
      {d.label}
    </button>
  );

  return (
    <div>
      <p
        className="text-[10px] font-bold uppercase tracking-widest mb-2"
        style={{ color: P.inkFaint }}
      >
        Which way do your panels face?
      </p>
      {/* 3×3 compass grid */}
      <div className="inline-grid grid-cols-3 gap-2">
        {btn(DIRECTIONS[7], "NW") /* NW */}
        {btn(DIRECTIONS[0], "N")  /* N  */}
        {btn(DIRECTIONS[1], "NE") /* NE */}
        {btn(DIRECTIONS[6], "W")  /* W  */}
        {/* Center — subtle compass rose dot */}
        <div className="flex items-center justify-center">
          <div
            className="w-3 h-3 rounded-full"
            style={{
              background:
                value != null
                  ? "radial-gradient(circle, " + P.a + " 30%, transparent 70%)"
                  : P.border,
            }}
          />
        </div>
        {btn(DIRECTIONS[2], "E")  /* E  */}
        {btn(DIRECTIONS[5], "SW") /* SW */}
        {btn(DIRECTIONS[4], "S")  /* S  */}
        {btn(DIRECTIONS[3], "SE") /* SE */}
      </div>
      {value != null && (
        <p className="text-[10px] mt-2" style={{ color: P.inkMuted }}>
          {value}° — {DIRECTIONS.find((d) => d.deg === value)?.label}
        </p>
      )}
    </div>
  );
}