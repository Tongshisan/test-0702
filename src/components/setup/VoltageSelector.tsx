import { VoltageOption } from "@/components/setup/data";

interface Props {
  options: VoltageOption[];
  selected: VoltageOption;
  onChange: (v: VoltageOption) => void;
  note?: string;
  color: string;
  isCabin: boolean;
}

export default function VoltageSelector({ options, selected, onChange, note, color, isCabin }: Props) {
  return (
    <div className="bg-[#1a1a1a] border border-white/10 rounded-xl p-5">
      <div className="flex items-center gap-2 mb-4">
        <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ backgroundColor: `${color}20` }}>
          <i className="ri-flashlight-line text-sm" style={{ color }} />
        </div>
        <h3 className="text-base font-bold text-white">System Voltage</h3>
      </div>

      <div className="flex gap-3 mb-4">
        {options.map((v) => (
          <button
            key={v}
            onClick={() => onChange(v)}
            className={`flex-1 py-3 rounded-xl text-sm font-bold border transition-all cursor-pointer whitespace-nowrap ${
              selected === v ? "text-white" : "bg-transparent text-white/40 hover:text-white/70 border-white/10"
            }`}
            style={selected === v ? { backgroundColor: `${color}20`, borderColor: `${color}50`, color } : {}}
          >
            {v}
          </button>
        ))}
      </div>

      {note && (
        <div className="flex items-start gap-2">
          <div className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
            <i className="ri-information-line text-yellow-400 text-xs" />
          </div>
          <p className="text-xs text-white/45 leading-relaxed">{note}</p>
        </div>
      )}

      {isCabin && (
        <div className="mt-3 flex items-start gap-2 bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)] rounded-lg p-3">
          <div className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
            <i className="ri-alert-line text-[var(--color-warning)] text-xs" />
          </div>
          <p className="text-xs text-[color-mix(in_srgb,var(--color-warning)_70%,transparent)]/80 leading-relaxed">
            <strong className="text-[color-mix(in_srgb,var(--color-warning)_70%,transparent)]">Need 48V?</strong> 48V systems are outside the scope of this platform. If your load requirements point toward 48V, we recommend consulting a qualified off-grid solar professional — they can design and size a 48V system safely.
          </p>
        </div>
      )}
    </div>
  );
}
