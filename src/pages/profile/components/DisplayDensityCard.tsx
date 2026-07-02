import { useDisplayDensity, type DisplayDensity } from "@/hooks/useDisplayDensity";

export default function DisplayDensityCard() {
  const { density, setDensity, saving } = useDisplayDensity();

  return (
    <>
      <div className="flex items-center gap-3 px-5 py-4 border-b" style={{ borderColor: "var(--color-border)" }}>
        <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, transparent)" }}>
          <i className="ri-layout-line text-sm" style={{ color: "var(--color-learn)" }} />
        </div>
        <div>
          <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Display Density</p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Adjust spacing and sizing for your screen</p>
        </div>
      </div>
      <div className="p-5">
        <div className="flex items-center gap-3">
          <DensityOption
            value="comfortable"
            label="Comfortable"
            description="Default spacing — best for 100% scaling"
            icon="ri-layout-grid-line"
            selected={density === "comfortable"}
            onSelect={() => setDensity("comfortable")}
          />
          <DensityOption
            value="compact"
            label="Compact"
            description="Tighter spacing — best for 125-150% scaling"
            icon="ri-layout-column-line"
            selected={density === "compact"}
            onSelect={() => setDensity("compact")}
          />
        </div>
        {saving && (
          <p className="text-[10px] mt-3" style={{ color: "var(--color-ink-faint)" }}>
            <i className="ri-loader-4-line animate-spin mr-1" />Saving...
          </p>
        )}
      </div>
    </>
  );
}

function DensityOption({
  value,
  label,
  description,
  icon,
  selected,
  onSelect,
}: {
  value: DisplayDensity;
  label: string;
  description: string;
  icon: string;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      onClick={onSelect}
      className="flex-1 flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all cursor-pointer"
      style={{
        borderColor: selected ? "var(--color-learn)" : "var(--color-border)",
        background: selected ? "color-mix(in srgb, var(--color-learn) 4%, var(--color-card))" : "var(--color-card)",
      }}
    >
      <div
        className="w-10 h-10 flex items-center justify-center rounded-lg"
        style={{
          background: selected ? "color-mix(in srgb, var(--color-learn) 12%, transparent)" : "var(--color-surface-muted)",
        }}
      >
        <i className={`${icon} text-lg`} style={{ color: selected ? "var(--color-learn)" : "var(--color-ink-faint)" }} />
      </div>
      <div className="text-center">
        <p className="text-sm font-bold" style={{ color: selected ? "var(--color-learn)" : "var(--color-ink)" }}>{label}</p>
        <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>{description}</p>
      </div>
      {selected && (
        <div className="w-5 h-5 flex items-center justify-center rounded-full" style={{ background: "var(--color-learn)" }}>
          <i className="ri-check-line text-[10px] text-white" />
        </div>
      )}
    </button>
  );
}