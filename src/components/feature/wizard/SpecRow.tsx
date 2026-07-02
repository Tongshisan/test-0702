/**
 * SpecRow — reusable spec display row for the confirmSpec step.
 */

interface SpecRowProps {
  icon: string;
  label: string;
  color: string;
  value: string;
  sub: string;
}

export default function SpecRow({ icon, label, color, value, sub }: SpecRowProps) {
  return (
    <div className="flex items-center gap-3 px-3 py-3 rounded-xl border" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
      <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `color-mix(in srgb, ${color} 8%, var(--color-surface))` }}>
        <i className={`${icon} text-sm`} style={{ color }} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-muted)" }}>{label}</p>
        <p className="text-sm font-semibold" style={{ color: "var(--color-ink)" }}>{value}</p>
        <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{sub}</p>
      </div>
    </div>
  );
}