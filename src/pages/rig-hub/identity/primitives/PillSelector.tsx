import { P } from "../constants";
import type { PillPrimitiveProps } from "../types";

export default function PillSelector<T extends string>({
  value,
  options,
  onChange,
  nullable = true,
}: PillPrimitiveProps<T>) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {nullable && (
        <button
          onClick={() => onChange(null)}
          className="px-2.5 py-1.5 rounded-full text-[11px] font-bold border cursor-pointer transition-all"
          style={
            value === null
              ? { background: P.a, borderColor: P.a, color: "#fff" }
              : { background: P.surface, borderColor: P.border, color: P.inkMuted }
          }
        >
          Not sure
        </button>
      )}
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <button
            key={opt.value}
            onClick={() =>
              onChange(active ? (nullable ? null : opt.value) : opt.value)
            }
            className="px-2.5 py-1.5 rounded-full text-[11px] font-bold border cursor-pointer transition-all whitespace-nowrap"
            style={
              active
                ? { background: P.a, borderColor: P.a, color: "#fff" }
                : { background: P.surface, borderColor: P.border, color: P.inkMuted }
            }
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}