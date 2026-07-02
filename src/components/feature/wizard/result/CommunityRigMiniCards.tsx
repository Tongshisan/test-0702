import { useState, useEffect } from "react";
import { RIG_TYPE_IMAGES } from "@/lib/rigTypeConfig";
import { SYSTEM_TYPE_META } from "@/lib/systemData";
import type { CommunityRigAverage } from "@/mocks/communityAutonomy";

interface CommunityRigMiniCardsProps {
  communityAvg: CommunityRigAverage | null;
  systemType: string;
}

export default function CommunityRigMiniCards({
  communityAvg,
  systemType,
}: CommunityRigMiniCardsProps) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 1200);
    return () => clearTimeout(t);
  }, []);

  if (!communityAvg) return null;

  const rigImage = RIG_TYPE_IMAGES[systemType] ?? RIG_TYPE_IMAGES.van;

  const rigs = [
    { name: `"Weekender"`, ah: Math.round(communityAvg.avgBatteryAh * 0.7), solar: Math.round(communityAvg.avgSolarW * 0.7), days: (communityAvg.avgAutonomyDays * 0.8).toFixed(1), style: "light" as const },
    { name: `"Typical"`, ah: communityAvg.avgBatteryAh, solar: communityAvg.avgSolarW, days: communityAvg.avgAutonomyDays.toFixed(1), style: "normal" as const },
    { name: `"Off-Grid"`, ah: Math.round(communityAvg.avgBatteryAh * 1.4), solar: Math.round(communityAvg.avgSolarW * 1.3), days: (communityAvg.avgAutonomyDays * 1.5).toFixed(1), style: "rugged" as const },
  ];

  const cardVisuals = {
    light: { filter: "brightness(1.05) saturate(0.75)", overlay: "linear-gradient(to top, rgba(200,134,10,0.25) 0%, rgba(200,134,10,0.05) 60%, rgba(200,134,10,0.08) 100%)", borderTint: "#c8860a", labelBg: "rgba(200,134,10,0.85)" },
    normal: { filter: "brightness(1) saturate(1)", overlay: "linear-gradient(to top, rgba(28,43,30,0.2) 0%, rgba(28,43,30,0.05) 60%, rgba(28,43,30,0.1) 100%)", borderTint: "var(--color-border)", labelBg: "rgba(28,43,30,0.6)" },
    rugged: { filter: "brightness(0.9) contrast(1.15) saturate(1.3)", overlay: "linear-gradient(to top, rgba(90,122,150,0.3) 0%, rgba(90,122,150,0.08) 60%, rgba(90,122,150,0.12) 100%)", borderTint: "#5a7a96", labelBg: "rgba(90,122,150,0.85)" },
  };

  return (
    <div className={`mb-5 transition-all duration-700 ${visible ? "metric-reveal" : "opacity-0"}`}>
      <div className="flex items-center gap-2 mb-3">
        <i className="ri-group-2-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
        <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
          See what others built
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2 md:gap-3">
        {rigs.map((rig) => {
          const visual = cardVisuals[rig.style];
          return (
            <div
              key={rig.name}
              className="rounded-xl overflow-hidden border transition-all duration-300"
              style={{ background: "var(--color-card)", borderColor: visual.borderTint, boxShadow: "var(--shadow-sm)" }}
            >
              <div className="relative w-full overflow-hidden" style={{ aspectRatio: "16 / 10" }}>
                <img src={rigImage} alt={rig.name} className="w-full h-full object-cover" style={{ filter: visual.filter }} loading="lazy" />
                <div className="absolute inset-0" style={{ background: visual.overlay }} />
                <div className="absolute bottom-1.5 left-1.5">
                  <span className="text-[9px] font-bold text-white px-1.5 py-0.5 rounded" style={{ background: visual.labelBg }}>
                    {rig.name}
                  </span>
                </div>
              </div>
              <div className="p-2 text-center">
                <span className="text-[10px] font-bold block" style={{ color: "var(--color-ink)" }}>{rig.ah}Ah · {rig.solar}W</span>
                <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{rig.days} days autonomy</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}