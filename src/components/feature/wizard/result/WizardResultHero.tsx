import type { SeasonKey } from "@/lib/seasonDetect";

interface WizardResultHeroProps {
  showContent: boolean;
  sealVisible: boolean;
  heroImage: string;
  rigLabel: string;
  modeHeadline: string;
  selectedRegion: { label: string; id: string } | null;
  seasonName: string | null;
  selectedLoads: Set<string>;
  sizingResult: { sunHours: number };
}

export default function WizardResultHero({
  showContent,
  sealVisible,
  heroImage,
  rigLabel,
  modeHeadline,
  selectedRegion,
  seasonName,
  selectedLoads,
  sizingResult,
}: WizardResultHeroProps) {
  return (
    <div
      className={`relative rounded-2xl overflow-hidden mb-6 transition-all duration-700 ${showContent ? "result-reveal" : "opacity-0"}`}
    >
      <div className="relative w-full" style={{ aspectRatio: "16 / 8", maxHeight: "260px" }}>
        <img
          src={heroImage}
          alt={`${rigLabel} sized`}
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          className="absolute inset-0"
          style={{
            background: "linear-gradient(to top, rgba(28,43,30,0.35) 0%, rgba(28,43,30,0.12) 40%, rgba(28,43,30,0.04) 70%, rgba(28,43,30,0.18) 100%)",
          }}
        />
        <div className="absolute top-4 left-4 md:top-5 md:left-5 z-10">
          <div className="relative w-14 h-14 md:w-16 md:h-16">
            <div
              className="absolute inset-0 rounded-full"
              style={{ background: "rgba(34,197,94,0.2)", border: "2px solid rgba(34,197,94,0.5)" }}
            />
            {sealVisible && (
              <div className="absolute inset-0 flex items-center justify-center seal-slam">
                <i className="ri-check-double-line text-2xl md:text-3xl" style={{ color: "#22c55e" }} />
              </div>
            )}
          </div>
        </div>
        <div className="absolute top-4 right-4 md:top-5 md:right-5 z-10">
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider backdrop-blur-sm"
            style={{
              background: "rgba(255,255,255,0.12)",
              color: "rgba(255,255,255,0.85)",
              border: "1px solid rgba(255,255,255,0.15)",
            }}
          >
            <i className="ri-map-pin-line" />
            {selectedRegion?.label ?? "Your region"}
            {seasonName && (
              <>
                <span className="mx-0.5">·</span>
                <i className="ri-calendar-line" />
                {seasonName}
              </>
            )}
          </span>
        </div>
        <div className="absolute bottom-0 left-0 right-0 p-4 md:p-6 z-10">
          <h2 className="text-xl md:text-3xl font-black mb-1.5 text-white leading-tight drop-shadow-lg">
            {modeHeadline}
          </h2>
          <p className="text-xs md:text-sm text-white/70">
            Based on {selectedLoads.size} loads in {selectedRegion?.label ?? "your region"} with{" "}
            {sizingResult.sunHours} peak sun hours
          </p>
        </div>
      </div>
    </div>
  );
}