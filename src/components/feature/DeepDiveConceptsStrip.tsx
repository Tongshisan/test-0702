interface Concept {
  label: string;
  sectionId: string;
  icon: string;
}

const CONCEPTS: Concept[] = [
  { label: "Electrical Units", sectionId: "fundamentals", icon: "ri-flashlight-line" },
  { label: "Formulas", sectionId: "formulas", icon: "ri-calculator-line" },
  { label: "Cable Sizing", sectionId: "cable-sizing", icon: "ri-git-branch-line" },
  { label: "Batteries", sectionId: "batteries", icon: "ri-battery-2-charge-line" },
  { label: "MPPT vs PWM", sectionId: "charge-controllers", icon: "ri-cpu-line" },
  { label: "System Sizing", sectionId: "system-sizing", icon: "ri-ruler-line" },
  { label: "Fuse Hierarchy", sectionId: "fuse-types", icon: "ri-shield-line" },
  { label: "Common Mistakes", sectionId: "common-mistakes", icon: "ri-error-warning-line" },
];

/**
 * Horizontal pill strip of quick-jump links to the most-referenced sections
 * in the Electrical Deep Dive page.
 */
export default function DeepDiveConceptsStrip() {
  const handleJump = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 100, behavior: "smooth" });
    }
  };

  return (
    <div className="border-b border-stone-200 bg-white">
      <div className="max-w-7xl mx-auto px-4 md:px-6 py-2.5">
        <div className="flex items-center gap-2 overflow-x-auto">
          <span className="text-[10px] font-bold uppercase tracking-widest text-stone-400 whitespace-nowrap flex-shrink-0 mr-1">
            Jump to
          </span>
          {CONCEPTS.map((c) => (
            <button
              key={c.sectionId}
              onClick={() => handleJump(c.sectionId)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap flex-shrink-0 cursor-pointer transition-all border hover:border-stone-300 hover:bg-stone-50"
              style={{ color: "#5a6b5c", borderColor: "#e0dbd0", background: "#faf8f4" }}
            >
              <i className={`${c.icon} text-[10px]`} style={{ color: "var(--color-learn)" }} />
              {c.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
