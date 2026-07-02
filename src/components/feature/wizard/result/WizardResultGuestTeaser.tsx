import { cm } from "../wizardUtils";

interface WizardResultGuestTeaserProps {
  showContent: boolean;
  sizingResult: { batteryAh: number };
  displaySolarW: number;
}

export default function WizardResultGuestTeaser({
  showContent,
  sizingResult,
  displaySolarW,
}: WizardResultGuestTeaserProps) {
  const items = [
    { icon: "ri-battery-line", label: "Exact battery models", desc: "Matched to your loads" },
    { icon: "ri-sun-line", label: "Solar forecast", desc: "By destination + season" },
    { icon: "ri-route-line", label: "Trip planner", desc: "Autonomy-aware routing" },
    { icon: "ri-tools-line", label: "Component picker", desc: "Matched to your sizing" },
    { icon: "ri-customer-service-line", label: "Watt AI", desc: "Knows your exact setup" },
    { icon: "ri-group-2-line", label: "Community", desc: "Compare with similar rigs" },
  ];

  return (
    <div
      className={`rounded-2xl overflow-hidden mb-5 transition-all duration-700 ${showContent ? "metric-reveal metric-reveal-delay-3" : "opacity-0"}`}
      style={{
        background: `linear-gradient(135deg, ${cm("var(--color-learn)", 8)} 0%, ${cm("var(--color-build)", 5)} 100%)`,
        border: `1px solid ${cm("var(--color-learn)", 20)}`,
        boxShadow: "var(--shadow-sm)",
      }}
    >
      <div className="p-4 md:p-5">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: cm("var(--color-learn)", 15) }}>
            <i className="ri-vip-crown-line text-lg" style={{ color: "var(--color-learn)" }} />
          </div>
          <div>
            <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>
              Lock this in — unlock everything
            </p>
            <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>
              Free account. Your preview data carries over. No re-entering anything.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {items.map((item) => (
            <div key={item.label} className="flex items-start gap-2 p-2.5 rounded-xl" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
              <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0 mt-0.5" style={{ background: cm("var(--color-learn)", 10) }}>
                <i className={`${item.icon} text-[10px]`} style={{ color: "var(--color-learn)" }} />
              </div>
              <div>
                <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>{item.label}</p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
        <p className="text-center text-[10px] mt-3" style={{ color: "var(--color-ink-faint)" }}>
          No credit card required · Your {sizingResult.batteryAh}Ah · {displaySolarW}W preview carries over instantly
        </p>
      </div>
    </div>
  );
}