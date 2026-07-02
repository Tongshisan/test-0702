import type { CommunityRigAverage } from "@/mocks/communityAutonomy";
import { cm } from "../wizardUtils";

interface WizardResultKeyInsightProps {
  showContent: boolean;
  days: number;
  seasonalLabel: string;
  communityAvg: CommunityRigAverage | null;
}

export default function WizardResultKeyInsight({
  showContent,
  days,
  seasonalLabel,
  communityAvg,
}: WizardResultKeyInsightProps) {
  return (
    <div
      className={`rounded-2xl p-4 mb-5 insight-punch ${showContent ? "metric-reveal metric-reveal-delay-1" : "opacity-0"}`}
      style={{
        background: cm("var(--color-learn)", 6),
        border: `1px solid ${cm("var(--color-learn)", 15)}`,
      }}
    >
      <div className="flex items-start gap-3">
        <i className="ri-lightbulb-flash-line text-lg mt-0.5 flex-shrink-0" style={{ color: "var(--color-learn)" }} />
        <div>
          <p className="text-sm md:text-base leading-relaxed" style={{ color: "var(--color-ink)" }}>
            That&apos;s enough to run your loads for{" "}
            <strong className="font-extrabold text-lg md:text-xl" style={{ color: "var(--color-learn)" }}>
              {days} day{days !== 1 ? "s" : ""}
            </strong>{" "}
            without any sun{seasonalLabel}.
          </p>
          {communityAvg && (
            <p className="text-[11px] mt-1.5" style={{ color: "var(--color-ink-muted)" }}>
              Community average: {communityAvg.avgAutonomyDays} days · You&apos;re{" "}
              {days > communityAvg.avgAutonomyDays ? "above" : days < communityAvg.avgAutonomyDays ? "below" : "right on"} average
            </p>
          )}
        </div>
      </div>
    </div>
  );
}