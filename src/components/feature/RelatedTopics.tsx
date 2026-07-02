import { Link } from "react-router-dom";
import { SEARCH_INDEX, TAG_STYLES } from "@/mocks/searchIndex";

// ── Key Terms per page ────────────────────────────────────────────────────────
// Each entry: { term: display label, slug: URL slug for /glossary?term=:slug }

const PAGE_KEY_TERMS: Record<string, { term: string; slug: string; icon: string }[]> = {
  "electrical-basics": [
    { term: "Volt (V)", slug: "volt", icon: "ri-flashlight-line" },
    { term: "Amp-hour (Ah)", slug: "amp-hour", icon: "ri-battery-2-charge-line" },
    { term: "Voltage Drop", slug: "voltage-drop", icon: "ri-git-branch-line" },
    { term: "Ohm's Law", slug: "ohms-law", icon: "ri-calculator-line" },
  ],
  "electrical-deep-dive": [
    { term: "MPPT", slug: "mppt", icon: "ri-cpu-line" },
    { term: "C-rate", slug: "c-rate", icon: "ri-battery-2-charge-line" },
    { term: "Peukert Effect", slug: "peukert-effect", icon: "ri-line-chart-line" },
    { term: "Coulombic Efficiency", slug: "coulombic-efficiency", icon: "ri-percent-line" },
  ],
  "guides": [
    { term: "Ampacity", slug: "ampacity", icon: "ri-git-branch-line" },
    { term: "Class T Fuse", slug: "class-t-fuse", icon: "ri-shield-check-line" },
    { term: "MC4 Connector", slug: "mc4-connector", icon: "ri-plug-2-line" },
    { term: "String Fusing", slug: "string-fusing", icon: "ri-sun-line" },
  ],
  "troubleshooting": [
    { term: "Voltage Drop", slug: "voltage-drop", icon: "ri-git-branch-line" },
    { term: "BMS", slug: "bms", icon: "ri-cpu-line" },
    { term: "Inrush Current", slug: "inrush-current", icon: "ri-flashlight-line" },
    { term: "Parasitic Drain", slug: "parasitic-drain", icon: "ri-battery-low-line" },
  ],
  "regulations": [
    { term: "AS/NZS 5033", slug: "as-nzs-5033", icon: "ri-shield-check-line" },
    { term: "RCD", slug: "rcd", icon: "ri-plug-2-line" },
    { term: "Solar DC Isolator", slug: "solar-dc-isolator", icon: "ri-switch-line" },
    { term: "PV1-F Cable", slug: "pv1-f-cable", icon: "ri-git-branch-line" },
  ],
  "glossary": [],
  "buyers-guide": [
    { term: "LiFePO4", slug: "lifepo4", icon: "ri-battery-2-charge-line" },
    { term: "MPPT", slug: "mppt", icon: "ri-cpu-line" },
    { term: "Pure Sine Wave", slug: "pure-sine-wave", icon: "ri-plug-2-line" },
    { term: "Cycle Life", slug: "cycle-life", icon: "ri-refresh-line" },
  ],
};

const PAGE_RELATED: Record<string, string[]> = {
  "electrical-basics": [
    "/electrical-deep-dive#fundamentals",
    "/electrical-deep-dive#batteries",
    "/electrical-deep-dive#charge-controllers",
    "/electrical-deep-dive#common-mistakes",
    "/troubleshooting",
    "/regulations",
  ],
  "electrical-deep-dive": [
    "/electrical-basics#s1-units",
    "/electrical-basics#s2-batteries",
    "/electrical-basics#s2-controllers",
    "/electrical-basics#common-mistakes",
    "/regulations",
    "/faq",
  ],
  "guides": [
    "/electrical-basics#s1-equipment",
    "/electrical-deep-dive#equipment",
    "/electrical-basics#s1-cable-sizing",
    "/troubleshooting",
    "/faq",
    "/cable-checker",
  ],
  "troubleshooting": [
    "/electrical-basics#common-mistakes",
    "/electrical-deep-dive#common-mistakes",
    "/electrical-deep-dive#monitoring-safety",
    "/faq",
    "/cable-checker",
    "/components",
  ],
  "regulations": [
    "/electrical-basics#s1-units",
    "/electrical-deep-dive#monitoring-safety",
    "/faq",
    "/glossary",
    "/troubleshooting",
    "/cable-checker",
  ],
  "glossary": [
    "/electrical-basics#s1-units",
    "/electrical-basics#s1-cable-sizing",
    "/electrical-deep-dive#fundamentals",
    "/electrical-deep-dive#batteries",
    "/regulations",
    "/faq",
  ],
  "buyers-guide": [
    "/electrical-basics#s2-solar",
    "/electrical-basics#s2-batteries",
    "/electrical-basics#s2-controllers",
    "/electrical-basics#s2-inverters",
    "/electrical-deep-dive#batteries",
    "/troubleshooting",
  ],
};

const TAG_LABELS: Record<string, string> = {
  "101":      "Electrical 101",
  "Deep":     "Deep Dive",
  "Guide":    "Guide",
  "Fix":      "Fix",
  "FAQ":      "FAQ",
  "Glossary": "Glossary",
  "Buy":      "Buy",
  "Regs":     "Regs",
  "Tool":     "Tool",
};

interface Props {
  currentPage: "electrical-basics" | "electrical-deep-dive" | "guides" | "troubleshooting" | "regulations" | "glossary" | "buyers-guide";
}

export default function RelatedTopics({ currentPage }: Props) {
  const relatedTos = PAGE_RELATED[currentPage] ?? [];
  const keyTerms = PAGE_KEY_TERMS[currentPage] ?? [];

  const items = relatedTos
    .map((to) => SEARCH_INDEX.find((s) => s.to === to))
    .filter(Boolean) as typeof SEARCH_INDEX;

  if (items.length === 0 && keyTerms.length === 0) return null;

  return (
    <div className="border-t border-stone-200 bg-stone-50 px-6 py-10">
      <div className="max-w-5xl mx-auto">

        {/* Related pages */}
        {items.length > 0 && (
          <>
            <div className="flex items-center gap-3 mb-6">
              <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "var(--color-learn-10)" }}>
                <i className="ri-compass-3-line text-sm" style={{ color: "var(--color-learn)" }} />
              </div>
              <h3 className="text-sm font-bold text-stone-800">You might also like</h3>
              <div className="flex-1 h-px bg-stone-200" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {items.map((item) => {
                const [path, hash] = item.to.split("#");
                const href = hash ? `${path}#${hash}` : path;
                return (
                  <Link
                    key={item.to}
                    to={href}
                    className="flex items-start gap-3 bg-white border border-stone-200 rounded-xl p-4 hover:border-stone-300 hover:bg-stone-50 transition-all group cursor-pointer"
                  >
                    <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 transition-colors" style={{ background: "var(--color-learn-10)" }}>
                      <i className={`${item.icon} text-sm`} style={{ color: "var(--color-learn)" }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-stone-700 group-hover:text-stone-900 transition-colors leading-snug mb-1">{item.title}</p>
                      <p className="text-[10px] text-stone-400 leading-relaxed line-clamp-2">{item.desc}</p>
                      <span className={`inline-block mt-2 text-[9px] font-bold px-1.5 py-0.5 rounded-full ${TAG_STYLES[item.tag]}`}>
                        {TAG_LABELS[item.tag]}
                      </span>
                    </div>
                    <div className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <i className="ri-arrow-right-line text-stone-300 group-hover:text-stone-500 text-xs transition-colors" />
                    </div>
                  </Link>
                );
              })}
            </div>
          </>
        )}

        {/* Key Terms — glossary deep links */}
        {keyTerms.length > 0 && (
          <div className={items.length > 0 ? "mt-8 pt-8 border-t border-stone-200" : ""}>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-7 h-7 flex items-center justify-center rounded-lg bg-[var(--color-accent)]/8">
                <i className="ri-book-open-line text-sm text-[var(--color-accent)]" />
              </div>
              <h3 className="text-sm font-bold text-stone-800">Key Terms</h3>
              <div className="flex-1 h-px bg-stone-200" />
              <Link
                to="/glossary"
                className="text-[10px] font-semibold text-stone-400 hover:text-stone-600 transition-colors whitespace-nowrap flex items-center gap-1"
              >
                Full glossary <i className="ri-arrow-right-line text-[10px]" />
              </Link>
            </div>
            <div className="flex flex-wrap gap-2">
              {keyTerms.map((kt) => (
                <Link
                  key={kt.slug}
                  to={`/glossary?term=${kt.slug}`}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-stone-200 hover:border-[var(--color-accent)]/30 hover:bg-[var(--color-accent)]/5 transition-all group cursor-pointer"
                >
                  <div className="w-3.5 h-3.5 flex items-center justify-center flex-shrink-0">
                    <i className={`${kt.icon} text-[10px] text-[var(--color-accent)]/60 group-hover:text-[var(--color-accent)] transition-colors`} />
                  </div>
                  <span className="text-xs font-semibold text-stone-600 group-hover:text-[var(--color-accent)] transition-colors whitespace-nowrap">{kt.term}</span>
                  <div className="w-3 h-3 flex items-center justify-center flex-shrink-0">
                    <i className="ri-arrow-right-line text-[9px] text-stone-300 group-hover:text-[var(--color-accent)]/60 transition-colors" />
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
