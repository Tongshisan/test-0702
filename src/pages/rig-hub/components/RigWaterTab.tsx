import { useAuth } from "@/contexts/AuthContext";
import type { OffGridSystem } from "@/lib/systemData";
import type { Season } from "@/hooks/useSeasonalProfile";
import TankManagerPanel from "./TankManagerPanel";
import TempMonitorPanel from "./TempMonitorPanel";
import AskWattTabSection from "./AskWattTabSection";
import RigTabShell from "./RigTabShell";

interface Props {
  systemId: string;
  system: OffGridSystem;
  season?: Season;
}

const PREVIEW_EMAIL = "jontycollinssa@gmail.com";

export default function RigWaterTab({ systemId, system, season }: Props) {
  const { user } = useAuth();
  const isPreviewUser = user?.email === PREVIEW_EMAIL;

  if (isPreviewUser) {
    return (
      <RigTabShell
        icon="ri-drop-line"
        title="Water / Gas"
        description="Track tank levels and see how long your supply will last."
        color="var(--color-learn)"
      >
        <TankManagerPanel systemId={systemId} />
        <div className="mt-5">
          <TempMonitorPanel systemId={systemId} />
        </div>
        <div className="mt-5">
          <AskWattTabSection
            system={system}
            season={season}
            prompts={[
              { icon: "ri-drop-line", label: "How long will water last?", question: "How long will my water supply last with my {name} for a typical trip?" },
              { icon: "ri-fire-line", label: "Need a water heater?", question: "Do I need a water heater for {season} camping with my {name}?" },
              { icon: "ri-scales-line", label: "How much water to carry?", question: "How much water should I carry for a weekend trip with my {name}?" },
              { icon: "ri-lightbulb-line", label: "Water conservation tips?", question: "What are the best water conservation tips for off-grid camping with my {name}?" },
            ]}
          />
        </div>
      </RigTabShell>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-20 px-6 text-center">
      {/* Animated icon cluster */}
      <div className="relative mb-8">
        <div
          className="w-24 h-24 flex items-center justify-center rounded-3xl"
          style={{ background: "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))", border: "2px solid color-mix(in srgb, var(--color-learn) 25%, transparent)" }}
        >
          <i className="ri-drop-line text-5xl" style={{ color: "var(--color-learn)" }} />
        </div>
        <div
          className="absolute -bottom-2 -right-2 w-10 h-10 flex items-center justify-center rounded-xl"
          style={{ background: "color-mix(in srgb, var(--color-warning) 15%, var(--color-surface))", border: "2px solid color-mix(in srgb, var(--color-warning) 30%, transparent)" }}
        >
          <i className="ri-fire-line text-lg" style={{ color: "var(--color-warning)" }} />
        </div>
      </div>

      <div
        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full mb-4"
        style={{ background: "color-mix(in srgb, var(--color-learn) 10%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 25%, transparent)" }}
      >
        <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: "var(--color-learn)" }} />
        <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "var(--color-learn)" }}>Coming Soon</span>
      </div>

      <h2 className="text-2xl font-black mb-3" style={{ color: "var(--color-ink)" }}>
        Water / Gas Tracking
      </h2>
      <p className="text-sm max-w-md mx-auto leading-relaxed mb-6" style={{ color: "var(--color-ink-muted)" }}>
        Track your water tanks, gas cylinders, and fluid levels all in one place. Know exactly how long your supplies will last before your next refill.
      </p>

      {/* Feature preview cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-lg w-full mb-8">
        {[
          { icon: "ri-water-flash-line", label: "Tank Levels", desc: "Fresh, grey & black water tanks with fill percentage", color: "var(--color-learn)" },
          { icon: "ri-fire-line", label: "Gas Monitoring", desc: "Track LPG, propane & fuel canisters by weight or days", color: "var(--color-warning)" },
          { icon: "ri-time-line", label: "Autonomy Estimates", desc: "How long until you need to resupply based on your usage", color: "var(--color-success)" },
        ].map((f) => (
          <div
            key={f.label}
            className="flex flex-col items-center gap-2 p-4 rounded-2xl border text-center"
            style={{ background: "var(--color-card)", borderColor: "var(--color-border-light)" }}
          >
            <div
              className="w-10 h-10 flex items-center justify-center rounded-xl"
              style={{ background: `color-mix(in srgb, ${f.color} 12%, transparent)` }}
            >
              <i className={`${f.icon} text-lg`} style={{ color: f.color }} />
            </div>
            <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>{f.label}</p>
            <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>{f.desc}</p>
          </div>
        ))}
      </div>

      <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
        In the meantime, ask Watt about your water and gas needs below.
      </p>

      <div className="mt-6 w-full max-w-lg">
        <AskWattTabSection
          system={system}
          season={season}
          prompts={[
            { icon: "ri-drop-line", label: "How much water for my trip?", question: "How much water should I carry for a weekend trip with my {name}?" },
            { icon: "ri-fire-line", label: "LPG for camping?", question: "How much LPG do I need for cooking on a week-long trip in {name}?" },
            { icon: "ri-scales-line", label: "Water conservation tips?", question: "What are the best water conservation tips for off-grid camping with my {name}?" },
            { icon: "ri-lightbulb-line", label: "Tank sizing guide?", question: "What water tank size do I need for my {name} for trips of 5-7 days?" },
          ]}
        />
      </div>
    </div>
  );
}