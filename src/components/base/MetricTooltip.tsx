import { useState, useRef, useEffect } from "react";

interface Props {
  label: string;
  explanation: string;
  children: React.ReactNode;
  color?: string;
}

export default function MetricTooltip({ label, explanation, children, color }: Props) {
  const [visible, setVisible] = useState(false);
  const [pos, setPos] = useState<"top" | "bottom">("top");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!visible || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    setPos(rect.top < 120 ? "bottom" : "top");
  }, [visible]);

  const tooltipColor = color ?? "var(--color-learn)";

  return (
    <div
      ref={ref}
      className="relative inline-flex items-center gap-1 cursor-help"
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
    >
      {children}
      <i
        className="ri-question-line text-[10px] flex-shrink-0 text-ink-faint opacity-70"
      />
      {visible && (
        <div
          className="absolute left-1/2 -translate-x-1/2 z-50 pointer-events-none"
          style={pos === "top" ? { bottom: "calc(100% + 8px)" } : { top: "calc(100% + 8px)" }}
        >
          <div
            className="px-3 py-2 rounded-xl text-[10px] leading-relaxed max-w-[220px] whitespace-normal bg-ink text-white"
            style={{ minWidth: 160 }}
          >
            <p className="font-bold mb-0.5" style={{ color: tooltipColor }}>{label}</p>
            <p className="text-white/75">{explanation}</p>
          </div>
          <div
            className="w-2 h-2 mx-auto rotate-45 bg-ink"
            style={pos === "top" ? { marginTop: -4 } : { marginBottom: -4, order: -1 }}
          />
        </div>
      )}
    </div>
  );
}
