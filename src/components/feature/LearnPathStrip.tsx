import { Link } from "react-router-dom";

interface PathStep {
  step: number;
  label: string;
  to: string;
  icon: string;
  sub: string;
}

const LEARN_PATH: PathStep[] = [
  { step: 1, label: "Electrical 101", to: "/electrical-basics", icon: "ri-seedling-line", sub: "Start here — beginner friendly" },
  { step: 2, label: "Electrical Deep Dive", to: "/electrical-deep-dive", icon: "ri-microscope-line", sub: "Complete technical reference" },
  { step: 3, label: "How-To Guides", to: "/guides", icon: "ri-hammer-line", sub: "Step-by-step build instructions" },
];

interface Props {
  currentStep: 1 | 2 | 3;
}

export default function LearnPathStrip({ currentStep }: Props) {
  const current = LEARN_PATH[currentStep - 1];
  const next = LEARN_PATH[currentStep] ?? null;
  const prev = currentStep > 1 ? LEARN_PATH[currentStep - 2] : null;

  return (
    <div className="border-b border-stone-200 bg-white">
      <div className="max-w-7xl mx-auto px-4 md:px-6 py-2.5">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          {/* Left: breadcrumb position */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-bold uppercase tracking-widest text-stone-400 whitespace-nowrap">
              Step {currentStep} of {LEARN_PATH.length}
            </span>
            <i className="ri-arrow-right-s-line text-stone-300 text-xs" />
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap"
              style={{ background: "var(--color-learn-10)", color: "var(--color-learn)", border: "1px solid var(--color-learn-20)" }}>
              <i className={`${current.icon} text-[10px]`} />
              {current.label}
            </div>
          </div>

          {/* Right: prev / next navigation */}
          <div className="flex items-center gap-2">
            {prev && (
              <Link
                to={prev.to}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors hover:bg-stone-100"
                style={{ color: "#a0a89e" }}
                aria-label={`Previous: ${prev.label}`}
              >
                <i className="ri-arrow-left-s-line text-[10px]" />
                {prev.label}
              </Link>
            )}
            {next && (
              <Link
                to={next.to}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap transition-all"
                style={{ background: "var(--color-learn-10)", color: "var(--color-learn)", border: "1px solid var(--color-learn-20)" }}
                aria-label={`Next: ${next.label}`}
              >
                Next: {next.label}
                <i className="ri-arrow-right-s-line text-[10px]" />
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
