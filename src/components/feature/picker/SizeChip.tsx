interface SizeChipProps {
  size: number;
  unit: string;
  active: boolean;
  onClick: () => void;
}

export default function SizeChip({ size, unit, active, onClick }: SizeChipProps) {
  return (
    <button
      onClick={onClick}
      className="flex-shrink-0 text-[11px] font-semibold px-3 py-1.5 rounded-full border cursor-pointer whitespace-nowrap transition-all"
      style={{
        borderColor: active ? "var(--color-learn)" : "var(--color-surface-border)",
        background: active ? "color-mix(in srgb, var(--color-learn) 12%, var(--color-surface-alt))" : "var(--color-surface-alt)",
        color: active ? "var(--color-learn)" : "var(--color-ink-muted)",
      }}
    >
      {size}{unit}
    </button>
  );
}