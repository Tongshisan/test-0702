import { useState, useEffect, useRef } from "react";

export interface WowStat {
  label: string;
  value: string | number;
  icon: string;
  detail?: string;
  trend?: "up" | "down" | "neutral";
  trendValue?: string;
}

interface Props {
  stats: WowStat[];
  hubColor: string;
}

function parseNumericValue(value: string | number): number | null {
  if (typeof value === "number") return value;
  const clean = value.replace(/[k+,\s]/g, "");
  const num = parseFloat(clean);
  if (value.includes("k")) return num * 1000;
  return isNaN(num) ? null : num;
}

function formatAnimatedValue(value: number, original: string): string {
  if (original.includes("k")) {
    const k = value / 1000;
    return k >= 1 ? `${k.toFixed(1).replace(/\.0$/, "")}k+` : `${value}+`;
  }
  if (original.includes("+")) return `${value}+`;
  return value.toLocaleString();
}

function AnimatedNumber({ value, original }: { value: string | number; original: string }) {
  const num = parseNumericValue(value);
  const [display, setDisplay] = useState(original);
  const hasAnimated = useRef(false);

  useEffect(() => {
    if (num === null || hasAnimated.current) return;
    hasAnimated.current = true;
    const duration = 1400;
    const startTime = Date.now();

    const animate = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 4);
      const current = Math.round(num * eased);
      setDisplay(formatAnimatedValue(current, original));
      if (progress < 1) requestAnimationFrame(animate);
    };

    requestAnimationFrame(animate);
  }, [num, original]);

  return <span>{display}</span>;
}

export default function WowStatsPills({ stats, hubColor }: Props) {
  return (
    <div className="grid grid-cols-2 gap-3 w-full lg:w-auto lg:min-w-[320px]">
      {stats.map((stat) => (
        <div
          key={stat.label}
          className="group relative rounded-2xl p-4 border transition-all duration-300 cursor-default overflow-hidden"
          style={{
            background: "linear-gradient(135deg, #fff 0%, rgba(255,255,255,0.95) 100%)",
            borderColor: `${hubColor}18`,
          }}
          onMouseEnter={(e) => {
            const el = e.currentTarget;
            el.style.borderColor = `${hubColor}50`;
            el.style.boxShadow = `0 8px 32px ${hubColor}12, 0 2px 8px ${hubColor}08`;
            el.style.transform = "translateY(-2px)";
          }}
          onMouseLeave={(e) => {
            const el = e.currentTarget;
            el.style.borderColor = `${hubColor}18`;
            el.style.boxShadow = "none";
            el.style.transform = "translateY(0)";
          }}
        >
          {/* Gradient blob on hover */}
          <div
            className="absolute -top-8 -right-8 w-24 h-24 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
            style={{ background: `radial-gradient(circle, ${hubColor}12 0%, transparent 70%)` }}
          />
          <div
            className="absolute -bottom-6 -left-6 w-20 h-20 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none"
            style={{ background: `radial-gradient(circle, ${hubColor}08 0%, transparent 70%)` }}
          />

          <div className="relative">
            <div className="flex items-center gap-2 mb-2">
              <div
                className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 transition-transform duration-300 group-hover:scale-110"
                style={{ background: `${hubColor}12` }}
              >
                <i className={`${stat.icon} text-sm`} style={{ color: hubColor }} />
              </div>
              <span className="text-2xl font-black tracking-tight" style={{ color: "var(--color-ink)" }}>
                <AnimatedNumber value={stat.value} original={String(stat.value)} />
              </span>
              {stat.trend && (
                <span
                  className="text-[10px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0 flex items-center gap-0.5"
                  style={{
                    background: stat.trend === "up" ? "#dcfce7" : stat.trend === "down" ? "#fee2e2" : "#f3f4f6",
                    color: stat.trend === "up" ? "#16a34a" : stat.trend === "down" ? "#dc2626" : "#6b7280",
                  }}
                >
                  <i className={stat.trend === "up" ? "ri-arrow-up-line" : stat.trend === "down" ? "ri-arrow-down-line" : "ri-subtract-line"} style={{ fontSize: 8 }} />
                  {stat.trendValue}
                </span>
              )}
            </div>
            <p className="text-[10px] uppercase tracking-wider font-bold" style={{ color: "var(--color-ink-faint)" }}>
              {stat.label}
            </p>

            {/* Hover detail */}
            {stat.detail && (
              <p
                className="text-[10px] mt-1.5 leading-relaxed max-h-0 overflow-hidden group-hover:max-h-20 transition-all duration-500"
                style={{ color: "var(--color-ink-muted)" }}
              >
                {stat.detail}
              </p>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}