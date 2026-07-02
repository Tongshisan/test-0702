import { cm } from "../wizardUtils";

interface WizardResultHowSizedProps {
  showContent: boolean;
  selectedLoads: Set<string>;
  rigLabel: string;
  seasonName: string | null;
  selectedRegion: { label: string; id: string } | null;
  sizingResult: { sunHours: number };
}

export default function WizardResultHowSized({
  showContent,
  selectedLoads,
  rigLabel,
  seasonName,
  selectedRegion,
  sizingResult,
}: WizardResultHowSizedProps) {
  return (
    <div
      className={`rounded-2xl p-4 mb-5 transition-all duration-700 ${showContent ? "metric-reveal metric-reveal-delay-1" : "opacity-0"}`}
      style={{
        background: cm("var(--color-learn)", 6),
        border: `1px solid ${cm("var(--color-learn)", 15)}`,
      }}
    >
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: cm("var(--color-learn)", 10) }}>
          <i className="ri-lightbulb-line text-sm" style={{ color: "var(--color-learn)" }} />
        </div>
        <div>
          <p className="text-xs font-bold mb-1.5" style={{ color: "var(--color-ink)" }}>
            How we sized your rig
          </p>
          <p className="text-[11px] leading-relaxed mb-2" style={{ color: "var(--color-ink-muted)" }}>
            We started with your <strong>{selectedLoads.size} loads</strong>, applied real duty cycles, sized your battery for <strong>your chosen autonomy days</strong>, then calculated solar to replenish everything in <strong>{sizingResult.sunHours} peak sun hours</strong> — using ERA5 satellite data for {selectedRegion?.label ?? "your region"}. Panel temperature, soiling, tilt and shade losses are all factored in.
          </p>
          <div className="flex items-center gap-1.5 flex-wrap">
            {[
              { icon: "ri-map-pin-line", label: selectedRegion?.label ?? "Location", color: "var(--color-learn)" },
              { icon: "ri-car-line", label: rigLabel, color: "var(--color-build)" },
              { icon: "ri-calendar-line", label: seasonName ?? "Year-round", color: "#f97316" },
              { icon: "ri-plug-2-line", label: `${selectedLoads.size} loads`, color: "#22c55e" },
            ].map((chip) => (
              <span
                key={chip.label}
                className="text-[9px] font-bold px-2 py-0.5 rounded-full"
                style={{
                  background: cm(chip.color, 10),
                  color: chip.color,
                  border: `1px solid ${cm(chip.color, 20)}`,
                }}
              >
                <i className={`${chip.icon} mr-0.5`} />{chip.label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}