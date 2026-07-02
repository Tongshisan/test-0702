import ShareableResultCard from "../ShareableResultCard";

interface WizardResultActionsProps {
  showContent: boolean;
  isGuest: boolean;
  onGoToSignup: () => void;
  onGoToDashboard: () => void;
  sizingResult: { batteryAh: number; solarW: number; dailyWh: number; sunHours: number };
  displaySolarW: number;
  selectedRegion: { label: string; id: string } | null;
  rigLabel: string;
  seasonName: string | null;
  rigName: string;
}

export default function WizardResultActions({
  showContent,
  isGuest,
  onGoToSignup,
  onGoToDashboard,
  sizingResult,
  displaySolarW,
  selectedRegion,
  rigLabel,
  seasonName,
  rigName,
}: WizardResultActionsProps) {
  return (
    <div className={`flex flex-col gap-3 mb-5 transition-all duration-700 ${showContent ? "metric-reveal metric-reveal-delay-3" : "opacity-0"}`}>
      {isGuest ? (
        <>
          <button
            onClick={onGoToSignup}
            className="w-full flex items-center justify-center gap-2 px-6 py-4 rounded-xl text-base font-black text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
            style={{
              background: "var(--color-learn)",
              boxShadow: "0 4px 20px color-mix(in srgb, var(--color-learn) 30%, transparent), 0 0 0 1px color-mix(in srgb, var(--color-learn) 40%, transparent)",
            }}
          >
            <i className="ri-user-add-line text-lg" />
            Lock in my exact rig — free account
          </button>
          <div className="flex items-center gap-2 justify-center">
            <ShareableResultCard
              sizingResult={sizingResult}
              regionLabel={selectedRegion?.label ?? "Unknown"}
              rigLabel={rigLabel}
              seasonLabel={seasonName ?? "Year-round"}
              rigName={rigName || "My Rig"}
            />
          </div>
          <p className="text-center text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
            No credit card required · Your {sizingResult.batteryAh}Ah · {displaySolarW}W preview carries over instantly
          </p>
        </>
      ) : (
        <div className="flex items-center gap-2">
          <button
            onClick={onGoToDashboard}
            className="flex-1 flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90 action-glow"
            style={{ background: "var(--color-learn)" }}
          >
            <i className="ri-dashboard-line" />
            See My Rig Dashboard
          </button>
          <ShareableResultCard
            sizingResult={sizingResult}
            regionLabel={selectedRegion?.label ?? "Unknown"}
            rigLabel={rigLabel}
            seasonLabel={seasonName ?? "Year-round"}
            rigName={rigName || "My Rig"}
          />
        </div>
      )}
    </div>
  );
}