import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import PageShell from "@/components/feature/PageShell";
import { ContentHero } from "@/components/feature/HeroShell";
import { usePageHelp } from "@/contexts/PageHelpContext";
import type { PageHelpContent } from "@/components/feature/PageHelpDrawer";
import PageSEO from "@/components/base/PageSEO";
import LearnSidebar, { type LearnSidebarSection } from "@/components/feature/LearnSidebar";
import LearnSmartSearch from "@/components/feature/LearnSmartSearch";
import LearnContinueStrip, { saveLastSection } from "@/components/feature/LearnContinueStrip";
import RelatedTopics from "@/components/feature/RelatedTopics";
import { SuggestContentButton } from "@/components/feature/LearnRequestModal";
import SectionFeedback from "@/components/feature/SectionFeedback";
import RegionAwareLearnBanner from "@/components/feature/RegionAwareLearnBanner";
import CommunityExperienceSection from "@/pages/buyers-guide/components/CommunityExperienceSection";
import ContentFreshness from "@/components/base/ContentFreshness";
import SectionAnchor from "@/components/feature/SectionAnchor";
import SectionReadMark from "@/components/feature/SectionReadMark";
import { useLearnSectionProgress } from "@/hooks/useLearnSectionProgress";

// ─────────────────────────────────────────────────────────────────────────────
// DATA
// ─────────────────────────────────────────────────────────────────────────────

const SECTION_IDS = ["intro", "batteries", "mppt", "inverters", "panels", "dcdc", "monitors", "fuses", "avoid", "brands", "community-reports"];

const SIDEBAR_SECTIONS: LearnSidebarSection[] = [
  { id: "intro",             label: "How to Use This Guide",  icon: "ri-book-open-line" },
  { id: "batteries",         label: "Batteries",              icon: "ri-battery-2-charge-line" },
  { id: "mppt",              label: "MPPT Controllers",       icon: "ri-cpu-line" },
  { id: "inverters",         label: "Inverters",              icon: "ri-plug-2-line" },
  { id: "panels",            label: "Solar Panels",           icon: "ri-sun-line" },
  { id: "dcdc",              label: "DC-DC Chargers",         icon: "ri-car-line" },
  { id: "monitors",          label: "Battery Monitors",       icon: "ri-dashboard-line" },
  { id: "fuses",             label: "Fuses & Protection",     icon: "ri-shield-line" },
  { id: "avoid",             label: "What to Avoid",          icon: "ri-close-circle-line" },
  { id: "brands",            label: "Brand Overview",         icon: "ri-building-line" },
  { id: "community-reports", label: "Community Reports",      icon: "ri-star-smile-line" },
];

const READING_TIME = 14;

const BUYERS_GUIDE_HELP: PageHelpContent = {
  title: "Component Buyer's Guide",
  subtitle: "Honest recommendations across every major component category",
  icon: "ri-book-open-line",
  color: "#f97316",
  overview: "Honest, opinionated recommendations across every major component category — batteries, MPPT, inverters, panels, DC-DC chargers, monitors, fuses, and brands.",
  steps: [
    { num: "01", icon: "ri-list-check-2", title: "Use the sidebar", desc: "Click any section in the left sidebar to jump directly to that component category." },
    { num: "02", icon: "ri-money-dollar-circle-line", title: "Filter by budget", desc: "Battery and MPPT sections have Budget / Mid-Range / Premium tabs — pick the tier that matches your build." },
    { num: "03", icon: "ri-shield-check-line", title: "Read the verdict", desc: "Each product card has a plain-language verdict, pros/cons, and a 'Best for / Avoid if' summary." },
    { num: "04", icon: "ri-building-line", title: "Check the Brand Overview", desc: "The final section gives a quick summary of every major brand and where they sit in the market." },
  ],
  tips: [
    { icon: "ri-check-line", type: "success", text: "No affiliate links — these are genuine recommendations." },
    { icon: "ri-information-line", type: "info", text: "If you're building a Victron system, lean into the full ecosystem for best integration." },
    { icon: "ri-stack-line", type: "info", text: "Use the Component Wizard to get specific recommendations matched to your setup." },
  ],
  relatedLinks: [
    { label: "Component Wizard", to: "/component-wizard", icon: "ri-stack-line" },
    { label: "Compare Products", to: "/compare", icon: "ri-scales-3-line" },
    { label: "Site Guide", to: "/site-guide", icon: "ri-map-2-line" },
  ],
};

function Tip({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl p-4 flex items-start gap-3 my-5" style={{ background: "color-mix(in srgb, var(--color-success) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-success) 20%, transparent)" }}>
      <div className="w-5 h-5 flex items-center justify-center flex-shrink-0 mt-0.5">
        <i className="ri-lightbulb-flash-line text-sm" style={{ color: "var(--color-success)" }} />
      </div>
      <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{children}</p>
    </div>
  );
}

function Warning({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl p-4 flex items-start gap-3 my-5" style={{ background: "color-mix(in srgb, var(--color-danger) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
      <div className="w-5 h-5 flex items-center justify-center flex-shrink-0 mt-0.5">
        <i className="ri-error-warning-line text-sm" style={{ color: "var(--color-danger)" }} />
      </div>
      <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{children}</p>
    </div>
  );
}

interface ProductRec {
  name: string;
  badge?: string;
  badgeColor?: string;
  price: string;
  verdict: string;
  pros: string[];
  cons: string[];
  bestFor: string;
  avoidIf?: string;
}

function ProductCard({ rec, accent }: { rec: ProductRec; accent: string }) {
  return (
    <div className="bg-white border border-stone-200 rounded-xl p-5">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div>
          <h4 className="text-sm font-bold text-stone-800">{rec.name}</h4>
          <p className="text-xs text-stone-400 mt-0.5">{rec.price}</p>
        </div>
        {rec.badge && (
          <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-full flex-shrink-0 ${rec.badgeColor ?? "border"}`} style={rec.badgeColor ? {} : { background: "color-mix(in srgb, var(--color-success) 10%, transparent)", borderColor: "color-mix(in srgb, var(--color-success) 20%, transparent)", color: "var(--color-success)" }}>
            {rec.badge}
          </span>
        )}
      </div>
      <p className="text-xs text-stone-500 leading-relaxed mb-4">{rec.verdict}</p>
      <div className="grid grid-cols-2 gap-3 mb-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-success)" }}>Pros</p>
          <div className="space-y-1">
            {rec.pros.map((p) => (
              <div key={p} className="flex items-start gap-1.5 text-xs text-stone-500">
                <i className="ri-check-line text-xs flex-shrink-0 mt-0.5" style={{ color: "var(--color-success)" }} />{p}
              </div>
            ))}
          </div>
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-danger)" }}>Cons</p>
          <div className="space-y-1">
            {rec.cons.map((c) => (
              <div key={c} className="flex items-start gap-1.5 text-xs text-stone-500">
                <i className="ri-close-line text-xs flex-shrink-0 mt-0.5" style={{ color: "var(--color-danger)" }} />{c}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="bg-stone-50 rounded-lg px-3 py-2 text-xs text-stone-500 leading-relaxed mb-3">
        <strong className={`${accent}`}>Best for: </strong>{rec.bestFor}
        {rec.avoidIf && <><br /><strong style={{ color: "var(--color-danger)" }}>Avoid if: </strong>{rec.avoidIf}</>}
      </div>
      <Link to="/rigs" className="flex items-center gap-1.5 text-[11px] font-semibold hover:opacity-80 transition-colors cursor-pointer" style={{ color: "var(--color-success)" }}>
        <i className="ri-stack-line text-[11px]" />Find in Component Wizard<i className="ri-arrow-right-line text-[10px]" />
      </Link>
    </div>
  );
}

interface AvoidItem {
  category: string;
  categoryIcon: string;
  categoryColor: string;
  product: string;
  issue: string;
  symptoms: string[];
  saferAlternative: string;
  riskLevel: "High" | "Medium" | "Low";
}

const AVOID_ITEMS: AvoidItem[] = [
  { category: "Batteries", categoryIcon: "ri-battery-2-charge-line", categoryColor: "var(--color-danger)", product: "No-name / unbranded LiFePO4 batteries (AliExpress, eBay generics)", issue: "Inflated capacity ratings — a '100Ah' battery may only deliver 60–70Ah. BMS protection is often inadequate or absent. Cell matching is poor, causing rapid capacity loss. No warranty support.", symptoms: ["Battery reaches 'full' charge in suspiciously short time", "Capacity drops significantly after 50–100 cycles", "BMS trips randomly under moderate loads", "No brand name on the BMS PCB"], saferAlternative: "Renogy Core, Epoch, or Battle Born — all have verified capacity ratings and real warranty support", riskLevel: "High" },
  { category: "Batteries", categoryIcon: "ri-battery-2-charge-line", categoryColor: "var(--color-danger)", product: "AGM batteries for full-time use", issue: "Not a safety risk, but a poor investment. 50% usable DoD means you need twice the Ah for the same usable capacity. 400–800 cycle life means replacement every 2–3 years in daily use. Heavy and slow to charge.", symptoms: ["Battery voltage drops below 12V under moderate loads", "Capacity noticeably reduced after 2 years", "Slow to charge from solar"], saferAlternative: "Any quality LiFePO4 — the lifetime cost is lower despite higher upfront cost", riskLevel: "Medium" },
  { category: "MPPT Controllers", categoryIcon: "ri-cpu-line", categoryColor: "var(--color-warning)", product: "Generic 'MPPT' controllers under $50 (often PWM mislabelled as MPPT)", issue: "Many cheap controllers labelled 'MPPT' are actually PWM controllers with MPPT branding. Even genuine cheap MPPT controllers have poor tracking accuracy — losing 10–20% of potential solar harvest daily. Some have incorrect charge profiles that damage batteries.", symptoms: ["Solar output significantly lower than expected for panel wattage", "Battery never reaches full charge despite adequate sun", "Controller runs very hot under moderate load", "No Bluetooth or monitoring capability"], saferAlternative: "Victron SmartSolar 75/15 or 100/20 — genuine MPPT with verified tracking accuracy", riskLevel: "High" },
  { category: "MPPT Controllers", categoryIcon: "ri-cpu-line", categoryColor: "var(--color-warning)", product: "PWM controllers for any system above 100W", issue: "PWM forces the panel to operate at battery voltage, wasting the power difference between panel Vmp (~18V) and battery voltage (~13V). On a 200W panel, this wastes 25–30% of potential output every day — permanently.", symptoms: ["Solar output is roughly 70% of panel wattage even in full sun", "Controller doesn't support series-wired panels"], saferAlternative: "Any genuine MPPT controller — the efficiency gain pays for the price difference within months", riskLevel: "Medium" },
  { category: "Inverters", categoryIcon: "ri-plug-2-line", categoryColor: "var(--color-danger)", product: "Modified sine wave inverters", issue: "Modified sine wave can damage motors (fridges, pumps, power tools), cause transformers to buzz and overheat, reduce battery charger efficiency by 20–30%, and fail to operate some electronics entirely. Not suitable for any serious off-grid system.", symptoms: ["Appliances run hot or make buzzing noise", "Battery chargers run inefficiently", "Some electronics refuse to start or behave erratically"], saferAlternative: "Any pure sine wave inverter — Renogy 2000W is the budget option, Victron Phoenix for quality", riskLevel: "High" },
  { category: "Inverters", categoryIcon: "ri-plug-2-line", categoryColor: "var(--color-danger)", product: "Cheap inverters with inflated watt ratings (e.g. '3000W peak' sold as 3000W continuous)", issue: "Many budget inverters are rated at peak (surge) wattage, not continuous. A '3000W' inverter may only sustain 1500W continuously. Under sustained load, they overheat, throttle output, or fail entirely.", symptoms: ["Inverter shuts down or throttles under sustained load", "Output voltage fluctuates under load", "Inverter runs very hot even at moderate loads"], saferAlternative: "Victron Phoenix or MultiPlus — continuous ratings are genuine and verified", riskLevel: "High" },
  { category: "Solar Panels", categoryIcon: "ri-sun-line", categoryColor: "var(--color-warning)", product: "Flexible panels as primary roof panels", issue: "Flexible panels have 10–15% efficiency (vs 20–22% for rigid mono), shorter lifespan (5–8 years vs 25+ for rigid), and delaminate in high heat. They also trap heat against the roof surface, reducing output further.", symptoms: ["Output significantly lower than rated wattage", "Panel surface bubbles or delaminates after 2–3 years", "Output drops noticeably in hot weather"], saferAlternative: "Rigid monocrystalline panels — Renogy 200W or Victron BlueSolar for quality", riskLevel: "Medium" },
  { category: "Wiring & Fuses", categoryIcon: "ri-git-branch-line", categoryColor: "var(--color-danger)", product: "ANL fuses on LiFePO4 battery terminals", issue: "LiFePO4 batteries can deliver 2,000–5,000A into a dead short before the BMS trips. ANL fuses have an interrupt rating of ~6,000A and are semi-slow blow — they may not clear fast enough. The fuse element can arc and weld closed, allowing fault current to continue. This is a fire risk.", symptoms: ["ANL fuse shows signs of arcing or discolouration", "Fuse doesn't clear during a fault event"], saferAlternative: "Littelfuse KLKD Class T fuse — 20,000A interrupt rating, clears in microseconds", riskLevel: "High" },
  { category: "DC-DC Chargers", categoryIcon: "ri-car-line", categoryColor: "var(--color-warning)", product: "VSR (Voltage Sensitive Relay) with modern vehicles or LiFePO4", issue: "Smart alternators (Euro 5/6, 2010+) vary output voltage — sometimes as low as 11.5V. A VSR may never trigger, leaving the leisure battery uncharged. Even when it does trigger, there's no current limiting — the alternator can be overloaded.", symptoms: ["Leisure battery not charging despite engine running", "Alternator warning light", "LiFePO4 battery not reaching full charge from alternator"], saferAlternative: "DC-DC charger (B2B) — Victron Orion-Tr Smart or REDARC BCDC series", riskLevel: "High" },
];

const RISK_COLORS: Record<string, string> = {
  High: "text-[var(--color-danger)] bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] border-[color-mix(in_srgb,var(--color-danger)_25%,transparent)]",
  Medium: "text-[var(--color-warning)] bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]",
  Low: "text-[var(--color-success)] bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] border-[color-mix(in_srgb,var(--color-success)_25%,transparent)]",
};

// ─────────────────────────────────────────────────────────────────────────────
// PAGE
// ─────────────────────────────────────────────────────────────────────────────
export default function BuyersGuidePage() {
  const [activeBatTab, setActiveBatTab] = useState<"budget" | "mid" | "premium">("mid");
  const [activeMpptTab, setActiveMpptTab] = useState<"small" | "medium" | "large">("medium");
  const [readProgress, setReadProgress] = useState(0);
  const [search, setSearch] = useState("");
  const { registerHelp, clearHelp } = usePageHelp();

  const { readSections } = useLearnSectionProgress({
    page: "/buyers-guide",
    sectionIds: SECTION_IDS,
  });

  useEffect(() => {
    registerHelp(BUYERS_GUIDE_HELP, "#f97316");
    return () => clearHelp();
  }, [registerHelp, clearHelp]);

  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      setReadProgress(docHeight > 0 ? Math.min(100, Math.round((scrollTop / docHeight) * 100)) : 0);

      // Track active section for LearnContinueStrip
      for (let i = SECTION_IDS.length - 1; i >= 0; i--) {
        const el = document.getElementById(SECTION_IDS[i]);
        if (el && el.getBoundingClientRect().top <= 200) {
          const sec = SIDEBAR_SECTIONS.find(s => s.id === SECTION_IDS[i]);
          if (sec) {
            saveLastSection({ page: "/buyers-guide", pageLabel: "Buyer's Guide", sectionId: sec.id, sectionLabel: sec.label });
          }
          break;
        }
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleSidebarNav = (id: string) => {
    const el = document.getElementById(id);
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 100, behavior: "smooth" });
  };

  const BATTERIES = {
    budget: [
      { name: "AIMS Power LiFePO4 100Ah 12V", badge: "Budget Pick", badgeColor: "bg-[var(--color-info)]/15 text-[var(--color-info)] border border-[var(--color-info)]/25", price: "~$400–500 AUD", verdict: "Decent entry-level lithium for weekend use. Adequate BMS protection, reasonable cycle life. Not the best build quality but gets the job done for low-duty applications.", pros: ["Affordable entry into lithium", "Basic BMS protection included", "Available with heating option"], cons: ["Lower cycle life than premium brands", "BMS communication limited", "Less consistent cell matching"], bestFor: "Weekend vans, budget builds, first-time lithium buyers", avoidIf: "Full-time use or critical systems" },
      { name: "Renogy Core 100Ah 12V LiFePO4", badge: "Value Pick", badgeColor: "bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)] text-[var(--color-success)] border border-[color-mix(in_srgb,var(--color-success)_25%,transparent)]", price: "~$450–600 AUD", verdict: "Renogy's value-tier lithium. Better cell quality and BMS than generic brands, with Bluetooth monitoring on newer models. Great value for money for most recreational builds.", pros: ["Good cell quality for price", "Renogy ecosystem compatibility", "Bluetooth on newer models", "Good warranty support"], cons: ["No Victron bus communication", "Moderate self-balancing speed", "Plastic housing less robust"], bestFor: "Weekend to regular use, Renogy solar system owners", avoidIf: "Need Victron integration or heating in sub-zero climates" },
    ],
    mid: [
      { name: "Battle Born 100Ah 12V LiFePO4", badge: "Editor's Pick", badgeColor: "bg-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] text-[var(--color-warning)] border border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]", price: "~$1,100–1,400 AUD", verdict: "The van life community's favourite for years. Excellent build quality, proven reliability, outstanding customer support, and a 10-year warranty. Battle Born backs their product better than almost anyone.", pros: ["10-year warranty", "Excellent customer support", "Proven 5+ year track record", "Robust all-metal housing", "Heated version available"], cons: ["Higher price point", "No built-in Bluetooth", "Heavy vs some competitors"], bestFor: "Full-time van life, boats, cabins — anywhere reliability matters", avoidIf: "Absolute budget is a constraint — cheaper options work for weekend use" },
      { name: "Epoch 100Ah 12V LiFePO4 (with Bluetooth)", badge: "Best Value Mid", badgeColor: "bg-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] text-[var(--color-warning)] border border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]", price: "~$800–1,000 AUD", verdict: "Excellent value in the mid tier. Built-in Bluetooth monitoring, high C-rate capability, and strong BMS. A newer brand but with impressive quality control and growing community support.", pros: ["Built-in Bluetooth app", "High discharge rate (1C+)", "Competitive pricing", "Heated version available", "Strong community following"], cons: ["Newer brand — less track record", "App is functional but not polished", "Support less established than Battle Born"], bestFor: "Budget-conscious full-timers, van life, any build needing Bluetooth monitoring", avoidIf: "Need 10+ year proven track record" },
    ],
    premium: [
      { name: "Victron Smart LiFePO4 100Ah 12.8V", badge: "Best Integration", badgeColor: "bg-[color-mix(in_srgb,var(--color-connect)_15%,transparent)] text-[var(--color-connect)] border border-[color-mix(in_srgb,var(--color-connect)_25%,transparent)]", price: "~$1,800–2,200 AUD", verdict: "The definitive choice if you're building a full Victron system. Integrates natively with Cerbo GX, VRM portal, and all Victron charging sources. VE.Bus communication allows intelligent multi-source charge management.", pros: ["Native Victron ecosystem integration", "VE.Bus communication with MPPT/inverter", "Top-tier BMS and cell quality", "Cerbo GX state of charge display", "Exceptional build quality"], cons: ["Highest price in class", "Only worth premium if in full Victron system", "Heavier than some competitors"], bestFor: "Full Victron system builds where seamless integration is worth the cost premium", avoidIf: "Not building a Victron ecosystem — Battle Born or Epoch gives better value" },
    ],
  } as Record<"budget" | "mid" | "premium", { name: string; badge?: string; badgeColor?: string; price: string; verdict: string; pros: string[]; cons: string[]; bestFor: string; avoidIf?: string }[]>;

  const MPPT_RECS = {
    small: [{ name: "Victron SmartSolar 75/15", badge: "Best Small", badgeColor: "bg-[#f97316]/15 text-[#f97316] border border-[#f97316]/25", price: "~$120–150 AUD", verdict: "Victron quality at an accessible price. Handles up to 200W of solar on a 12V battery. Bluetooth built-in for VictronConnect monitoring. The obvious choice for small builds.", pros: ["Victron reliability and support", "Bluetooth monitoring", "VictronConnect app integration", "Compact size"], cons: ["Limited to 200W on 12V", "75V max input — can't handle series-wired panels"], bestFor: "Small vans, campervans up to 200W solar, first-time solar builds", avoidIf: "Planning to expand beyond 200W of solar" }],
    medium: [{ name: "Victron SmartSolar 100/30", badge: "Most Popular", badgeColor: "bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)] text-[var(--color-success)] border border-[color-mix(in_srgb,var(--color-success)_25%,transparent)]", price: "~$250–300 AUD", verdict: "The most popular MPPT in the van build community. Handles up to 400W on 12V or 800W on 24V. 100V input is perfect for 2 panels in series. Victron quality with full Bluetooth and VRM integration.", pros: ["Handles 400W/12V or 800W/24V", "100V input for series panels", "Best-in-class Victron tracking accuracy", "Bluetooth + VRM portal"], cons: ["Limited to 400W on 12V (may need upgrade for large builds)", "More expensive than budget alternatives"], bestFor: "Most weekend to regular-use van builds, 200–400W solar arrays", avoidIf: "Planning a 600W+ system on 12V" }],
    large: [{ name: "Victron SmartSolar 150/70", badge: "Best Large", badgeColor: "bg-[#f97316]/15 text-[#f97316] border border-[#f97316]/25", price: "~$650–800 AUD", verdict: "1kW on 12V, 2kW on 24V. 150V input handles 3+ panels in series. The standard for large cabin and RV systems. Integrates with Cerbo GX for whole-system monitoring.", pros: ["150V input for longer series strings", "2kW on 24V for large cabin systems", "Full Victron integration", "Proven reliability at scale"], cons: ["High cost for small systems", "Large physical size"], bestFor: "Large cabin systems, serious RV builds, 600W+ solar arrays" }],
  } as Record<"small" | "medium" | "large", { name: string; badge?: string; badgeColor?: string; price: string; verdict: string; pros: string[]; cons: string[]; bestFor: string; avoidIf?: string }[]>;

  const INVERTERS: ProductRec[] = [
    { name: "Victron MultiPlus-II 12/3000/120", badge: "Best Inverter-Charger", badgeColor: "bg-[#f97316]/15 text-[#f97316] border border-[#f97316]/25", price: "~$2,200–2,800 AUD", verdict: "The gold standard for full-time van life and cabin use. 3000W pure sine wave inverter + 120A charger + shore power passthrough + RCD protection. Integrates with Cerbo GX for complete system management.", pros: ["Industry-standard reliability", "3000W inverter + 120A charger", "Shore power passthrough with <20ms switchover", "Full Victron ecosystem integration", "Built-in RCD protection (AU/NZ compliant)"], cons: ["High price", "Heavy (17kg)", "Requires proper installation with correct cable sizing"], bestFor: "Full-time van life, off-grid cabins, any serious build where reliability is non-negotiable" },
    { name: "Renogy 2000W Pure Sine Wave Inverter", badge: "Budget Pick", badgeColor: "bg-[var(--color-info)]/15 text-[var(--color-info)] border border-[var(--color-info)]/25", price: "~$350–450 AUD", verdict: "A basic standalone pure sine wave inverter. No charger or shore power. Gets the job done for occasional large AC loads — kettle, power tool, laptop. Not suitable for full-time induction cooking or sustained high loads.", pros: ["Affordable pure sine wave output", "Adequate for occasional large loads", "Simple plug-and-play"], cons: ["No charger or shore power functionality", "Higher idle draw than Victron", "Less reliable for sustained high loads"], bestFor: "Weekend use, occasional large AC loads, budget-conscious builders", avoidIf: "Full-time use, induction cooking daily, or need shore power integration" },
  ];

  const PANELS: ProductRec[] = [
    { name: "Victron BlueSolar 175W Mono", badge: "Best Rigid", badgeColor: "bg-[#f97316]/15 text-[#f97316] border border-[#f97316]/25", price: "~$300–380 AUD per panel", verdict: "Victron's own panel line. Excellent quality, consistent specifications, and native Cerbo GX/VRM integration for per-panel monitoring. The obvious choice for a full Victron build.", pros: ["Victron ecosystem integration", "Consistent, accurately-rated output", "Excellent build quality", "Aluminium frame with marine-grade hardware"], cons: ["Premium price per watt", "Not the cheapest per-watt option"], bestFor: "Victron system builds, marine installations" },
    { name: "Renogy 200W Monocrystalline Rigid", badge: "Value Pick", badgeColor: "bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)] text-[var(--color-success)] border border-[color-mix(in_srgb,var(--color-success)_25%,transparent)]", price: "~$200–280 AUD per panel", verdict: "The most popular panel for van and RV builds. Consistently rated output, good build quality, and available everywhere. Not quite Victron quality but excellent value. 200W is the sweet spot for roof-mounting.", pros: ["Excellent value per watt", "Widely available", "Consistently accurate ratings", "Good build quality"], cons: ["Less established brand", "Variable quality control"], bestFor: "Most van and RV builds — the default recommendation" },
  ];

  const DCDC: ProductRec[] = [
    { name: "Victron Orion-Tr Smart 12/12-30A", badge: "Best Overall", badgeColor: "bg-[#f97316]/15 text-[#f97316] border border-[#f97316]/25", price: "~$320–400 AUD", verdict: "The gold standard DC-DC charger for 12V van builds. 30A output, Bluetooth monitoring, smart alternator compatible, and integrates with the Victron ecosystem. The obvious choice for any serious build.", pros: ["Smart alternator compatible", "Bluetooth monitoring via VictronConnect", "Victron ecosystem integration", "Galvanic isolation", "Configurable charge profiles"], cons: ["More expensive than REDARC", "30A may limit charge rate on long drives"], bestFor: "12V van and RV builds, any Victron ecosystem build" },
    { name: "REDARC BCDC1240D 40A", badge: "AU Favourite", badgeColor: "bg-[var(--color-info)]/15 text-[var(--color-info)] border border-[var(--color-info)]/25", price: "~$550–700 AUD", verdict: "The Australian installer's go-to DC-DC charger. 40A output, MPPT solar input, smart alternator compatible, and built tough for the Australian market. Slightly more expensive than Victron but beloved by local mechanics and installers.", pros: ["40A output (vs 30A for Victron)", "Built-in MPPT solar input", "Extremely reliable (AU/NZ proven)", "Smart alternator compatible", "IP67 rating"], cons: ["More expensive than Victron equivalent", "No Bluetooth monitoring", "Larger physical size"], bestFor: "Australian 4WD and van builds, anyone who wants local support and service" },
  ];

  const MONITORS: ProductRec[] = [
    { name: "Victron SmartShunt 500A", badge: "Best Value", badgeColor: "bg-[#f97316]/15 text-[#f97316] border border-[#f97316]/25", price: "~$130–160 AUD", verdict: "The best value battery monitor on the market. Same accuracy as the BMV-712 but without the physical display — all data via VictronConnect Bluetooth app. Ideal if you want data on your phone/tablet only.", pros: ["Victron accuracy at lower price", "Bluetooth to VictronConnect", "Cerbo GX compatible", "Compact — mounts in negative cable"], cons: ["No physical display — phone required", "Can't read SoC at a glance"], bestFor: "Most van builds, anyone comfortable with phone-based monitoring" },
    { name: "Victron BMV-712 Smart", badge: "Physical Display", badgeColor: "bg-[var(--color-info)]/15 text-[var(--color-info)] border border-[var(--color-info)]/25", price: "~$230–280 AUD", verdict: "Adds a physical display to the SmartShunt. Shows SoC, voltage, current, power, and time-to-go at a glance without needing your phone. The choice if you want a dedicated display instrument.", pros: ["Physical display — glanceable SoC", "Bluetooth + display in one", "Cerbo GX compatible", "Proven reliability"], cons: ["More expensive than SmartShunt for same data", "Takes up panel space"], bestFor: "Anyone wanting a dedicated display instrument, campervan dashboards" },
  ];

  const batRecs = BATTERIES[activeBatTab];
  const mpptRecs = MPPT_RECS[activeMpptTab];

  const searchLower = search.toLowerCase();
  const visibleSections = search
    ? SIDEBAR_SECTIONS.filter(s => s.label.toLowerCase().includes(searchLower))
    : SIDEBAR_SECTIONS;

  return (
    <PageShell
      seoTitle="Off-Grid Solar Component Buyer's Guide — Honest Recommendations | DIY Off-Grid Advisor"
      seoDescription="Honest, opinionated recommendations across every major off-grid solar component — batteries, MPPT controllers, inverters, solar panels, DC-DC chargers, and what to avoid."
      seoKeywords="off-grid solar buyers guide, best LiFePO4 battery, best MPPT controller, Victron vs Renogy, off-grid component recommendations, solar inverter guide"
      canonical="/buyers-guide"
      hero={
        <ContentHero
          breadcrumbs={[{ label: "Learn", to: "/electrical-basics" }, { label: "Buyer's Guide" }]}
          title="Component Buyer's Guide"
          subtitle="Honest, opinionated recommendations across every major component category — batteries, MPPT, inverters, panels, DC-DC chargers, and what to avoid. No affiliate links."
          badge={{ label: "Opinionated Recommendations", icon: "ri-price-tag-3-line", color: "var(--color-learn)" }}
        />
      }
      sidebar={
        <LearnSidebar
          sections={visibleSections}
          pageTitle="Buyer's Guide"
          readProgress={readProgress}
          activeFilter="all"
          onFilterChange={handleSidebarNav}
          filters={[]}
        />
      }
      sidebarPosition="left"
      maxWidth="max-w-7xl"
    >
      <PageSEO
        title="Off-Grid Solar Component Buyer's Guide — Honest Recommendations | DIY Off-Grid Advisor"
        description="Honest, opinionated recommendations across every major off-grid solar component — batteries, MPPT controllers, inverters, solar panels, DC-DC chargers, and what to avoid."
        keywords="off-grid solar buyers guide, best LiFePO4 battery, best MPPT controller, Victron vs Renogy, off-grid component recommendations, solar inverter guide"
        canonical="/buyers-guide"
        ogType="article"
      />
      <LearnContinueStrip currentPage="/buyers-guide" />
      <LearnSmartSearch
            value={search}
            onChange={setSearch}
            placeholder="Search components — e.g. battery, MPPT, inverter..."
            resultCount={search ? visibleSections.length : undefined}
            resultLabel="section"
            pageContext="Component buyer's guide for off-grid solar: batteries, MPPT, inverters, panels, DC-DC chargers, monitors, fuses, and brand overview"
          />

          <RegionAwareLearnBanner contentType="general" />

          {/* ── HOW TO USE ── */}
          <section id="intro" className="py-10 border-b border-stone-200">
            <SectionAnchor id="intro" className="text-2xl font-black text-stone-800 mb-4">
              <SectionReadMark isRead={readSections.has("intro")}>How to Use This Guide</SectionReadMark>
            </SectionAnchor>
            <p className="text-stone-500 text-sm leading-relaxed mb-6">This guide gives you honest, opinionated recommendations — the components we'd actually put in our own builds, and the ones we'd avoid. It's not a comprehensive database; it's a shortlist of what genuinely works.</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              {[
                { icon: "ri-building-line", color: "var(--color-success)", bg: "color-mix(in srgb, var(--color-success) 6%, transparent)", title: "Start with the ecosystem", desc: "If you choose Victron for one component, lean into the full Victron ecosystem. The integration between MPPT, inverter, battery monitor, and GX device is genuinely worth the premium." },
                { icon: "ri-bar-chart-2-line", color: "var(--color-build)", bg: "color-mix(in srgb, var(--color-build) 6%, transparent)", title: "Size for your needs", desc: "Don't buy the biggest MPPT or battery you can afford. Buy the one that fits your actual daily energy use. Use our Setup Guide to calculate before buying." },
                { icon: "ri-tools-line", color: "var(--color-learn)", bg: "color-mix(in srgb, var(--color-learn) 6%, transparent)", title: "Budget for installation", desc: "Cable, fuses, busbars, connectors, and labour add 20–40% to component costs. Budget for these — they're not optional." },
              ].map((item) => (
                <div key={item.title} className="bg-white border border-stone-200 rounded-xl p-5">
                  <div className={`w-9 h-9 flex items-center justify-center ${item.bg} rounded-xl mb-3`}>
                    <i className={`${item.icon} ${item.color} text-base`} />
                  </div>
                  <h3 className="text-sm font-bold text-stone-800 mb-2">{item.title}</h3>
                  <p className="text-xs text-stone-500 leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
            <Tip><strong style={{ color: "var(--color-ink)" }}>Premium vs budget:</strong> Premium components cost 2–3× more than budget alternatives. But they last longer, integrate seamlessly, have better support, and are backed by larger communities. For a serious build that needs to work for 5+ years, investing in quality components is usually the right answer. For a weekend experiment, budget brands work adequately.</Tip>
          </section>

          {/* ── BATTERIES ── */}
          <section id="batteries" className="py-10 border-b border-stone-200">
            <SectionAnchor id="batteries" className="text-2xl font-black text-stone-800 mb-4">
              <SectionReadMark isRead={readSections.has("batteries")}>Batteries</SectionReadMark>
            </SectionAnchor>
            <p className="text-stone-500 text-sm leading-relaxed mb-6">LiFePO4 is the only sensible choice for any new build. The question is which brand and capacity. We've grouped by budget to keep it practical.</p>
            <div className="flex gap-2 mb-6 flex-wrap">
              {(["budget", "mid", "premium"] as const).map((tab) => (
                <button key={tab} onClick={() => setActiveBatTab(tab)} className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${activeBatTab === tab ? "border" : "bg-stone-100 border border-stone-200 text-stone-500 hover:text-stone-700"}`} style={activeBatTab === tab ? { background: "color-mix(in srgb, var(--color-success) 15%, transparent)", borderColor: "color-mix(in srgb, var(--color-success) 30%, transparent)", color: "var(--color-success)" } : {}}>
                  {tab === "budget" ? "Budget (~$400–600)" : tab === "mid" ? "Mid-Range (~$800–1,400)" : "Premium ($1,800+)"}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              {batRecs.map((rec) => <ProductCard key={rec.name} rec={rec} accent={`text-[var(--color-success)]`} />)}
            </div>
            <Warning><strong style={{ color: "var(--color-ink)" }}>Never buy AGM for a new build</strong> — unless cost is extremely constrained and you're doing weekend-only use. The 50% usable DoD, heavy weight, and short cycle life make AGM a poor investment vs LiFePO4 over any meaningful timeframe.</Warning>
            <SectionFeedback page="buyers-guide" sectionId="batteries" sectionLabel="Batteries" theme="light" />
          </section>

          {/* ── MPPT ── */}
          <section id="mppt" className="py-10 border-b border-stone-200">
            <SectionAnchor id="mppt" className="text-2xl font-black text-stone-800 mb-4">
              <SectionReadMark isRead={readSections.has("mppt")}>MPPT Charge Controllers</SectionReadMark>
            </SectionAnchor>
            <p className="text-stone-500 text-sm leading-relaxed mb-6">This is one place where quality makes a measurable difference to your daily solar harvest. A cheap MPPT with poor tracking accuracy loses 5–15% of your potential yield every day — permanently.</p>
            <div className="flex gap-2 mb-6 flex-wrap">
              {(["small", "medium", "large"] as const).map((tab) => (
                <button key={tab} onClick={() => setActiveMpptTab(tab)} className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${activeMpptTab === tab ? "border" : "bg-stone-100 border border-stone-200 text-stone-500 hover:text-stone-700"}`} style={activeMpptTab === tab ? { background: "color-mix(in srgb, var(--color-success) 15%, transparent)", borderColor: "color-mix(in srgb, var(--color-success) 30%, transparent)", color: "var(--color-success)" } : {}}>
                  {tab === "small" ? "Small (under 300W)" : tab === "medium" ? "Medium (300–700W)" : "Large (700W+)"}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              {mpptRecs.map((rec) => <ProductCard key={rec.name} rec={rec} accent={`text-[var(--color-success)]`} />)}
            </div>
            <Tip><strong style={{ color: "var(--color-ink)" }}>MPPT tracking accuracy matters:</strong> Premium MPPT controllers use more sophisticated tracking algorithms that outperform budget models in real-world conditions — especially in partial shade, variable cloud, and morning/evening low-light. This efficiency difference compounds every day over the life of the system.</Tip>
          </section>

          {/* ── INVERTERS ── */}
          <section id="inverters" className="py-10 border-b border-stone-200">
            <SectionAnchor id="inverters" className="text-2xl font-black text-stone-800 mb-4">
              <SectionReadMark isRead={readSections.has("inverters")}>Inverters</SectionReadMark>
            </SectionAnchor>
            <p className="text-stone-500 text-sm leading-relaxed mb-6">Always pure sine wave. Always. The only decision is whether you need an inverter-charger (shore power integration) or a standalone inverter.</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              {INVERTERS.map((rec) => <ProductCard key={rec.name} rec={rec} accent={`text-[var(--color-warning)]`} />)}
            </div>
          </section>

          {/* ── PANELS ── */}
          <section id="panels" className="py-10 border-b border-stone-200">
            <SectionAnchor id="panels" className="text-2xl font-black text-stone-800 mb-4">
              <SectionReadMark isRead={readSections.has("panels")}>Solar Panels</SectionReadMark>
            </SectionAnchor>
            <p className="text-stone-500 text-sm leading-relaxed mb-6">Panel quality matters less than placement and sizing. A well-placed 200W panel outperforms a poorly-placed 300W panel. Focus on roof space utilisation and accurate tilt/orientation before chasing efficiency percentages.</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              {PANELS.map((rec) => <ProductCard key={rec.name} rec={rec} accent={`text-[var(--color-warning)]`} />)}
            </div>
          </section>

          {/* ── DC-DC ── */}
          <section id="dcdc" className="py-10 border-b border-stone-200">
            <SectionAnchor id="dcdc" className="text-2xl font-black text-stone-800 mb-4">
              <SectionReadMark isRead={readSections.has("dcdc")}>DC-DC Chargers</SectionReadMark>
            </SectionAnchor>
            <p className="text-stone-500 text-sm leading-relaxed mb-6">Mandatory for any modern vehicle with a smart alternator. If your vehicle is Euro 5 or newer (2010+), use a DC-DC charger. A VSR will not work reliably.</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              {DCDC.map((rec) => <ProductCard key={rec.name} rec={rec} accent={`text-[var(--color-warning)]`} />)}
            </div>
          </section>

          {/* ── MONITORS ── */}
          <section id="monitors" className="py-10 border-b border-stone-200">
            <SectionAnchor id="monitors" className="text-2xl font-black text-stone-800 mb-4">
              <SectionReadMark isRead={readSections.has("monitors")}>Battery Monitors</SectionReadMark>
            </SectionAnchor>
            <p className="text-stone-500 text-sm leading-relaxed mb-6">Non-negotiable. You cannot accurately know your LiFePO4 battery state of charge from voltage alone. A shunt-based monitor is one of the most important instruments in your system.</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              {MONITORS.map((rec) => <ProductCard key={rec.name} rec={rec} accent="text-[var(--color-info)]" />)}
            </div>
          </section>

          {/* ── FUSES ── */}
          <section id="fuses" className="py-10 border-b border-stone-200">
            <SectionAnchor id="fuses" className="text-2xl font-black text-stone-800 mb-4">
              <SectionReadMark isRead={readSections.has("fuses")}>Fuses &amp; Protection</SectionReadMark>
            </SectionAnchor>
            <p className="text-stone-500 text-sm leading-relaxed mb-4">Not glamorous but absolutely critical. The right fuse in the right place is the difference between a fault being contained and your van burning down.</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              {[
                { name: "Littelfuse KLKD Class T", badge: "LiFePO4 Mandatory", badgeColor: "bg-[color-mix(in_srgb,var(--color-danger)_8%,transparent)] text-[var(--color-danger)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]", price: "~$30–60 AUD (fuse + holder)", verdict: "The only acceptable main fuse for LiFePO4 batteries. Clears in microseconds. Interrupt rating: 20,000A. Do not substitute with ANL.", pros: ["20,000A interrupt rating", "Microsecond clearing time", "Mandatory for LiFePO4"], cons: ["More expensive than ANL", "Requires Class T holder"], bestFor: "All LiFePO4 battery terminals — no exceptions", avoidIf: "You are using AGM/lead-acid (use ANL instead)" },
                { name: "Blue Sea Systems ANL Fuse Holder", badge: "Best Quality ANL", badgeColor: "bg-[color-mix(in_srgb,var(--color-warning)_8%,transparent)] text-[var(--color-warning)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]", price: "~$40–80 AUD (holder + fuse)", verdict: "The best quality ANL fuse holder on the market. Marine-grade construction, proper tin-plated copper contacts, and available in 60–400A. Use for lead-acid systems or sub-distribution runs in lithium systems.", pros: ["Marine-grade build quality", "Tin-plated copper contacts", "Wide amperage range"], cons: ["More expensive than generic holders"], bestFor: "AGM battery terminals, sub-distribution runs in LiFePO4 systems" },
              ].map((rec) => <ProductCard key={rec.name} rec={rec} accent={`text-[var(--color-danger)]`} />)}
            </div>
          </section>

          {/* ── WHAT TO AVOID ── */}
          <section id="avoid" className="py-10 border-b border-stone-200">
            <SectionAnchor id="avoid" className="text-2xl font-black text-stone-800 mb-4">
              <SectionReadMark isRead={readSections.has("avoid")}>What to Avoid</SectionReadMark>
            </SectionAnchor>
            <p className="text-stone-500 text-sm leading-relaxed mb-4">These are the most common cheap products that cause real problems — from wasted money to genuine fire risks. Read this before you buy anything.</p>
            <Warning>
              <strong style={{ color: "var(--color-danger)" }}>High risk items</strong> are genuine fire or safety hazards — not just poor value. If you have any of these in your current system, address them before your next trip.
            </Warning>
            {["Batteries", "MPPT Controllers", "Inverters", "Solar Panels", "Wiring & Fuses", "DC-DC Chargers"].map((cat) => {
              const items = AVOID_ITEMS.filter((a) => a.category === cat);
              if (items.length === 0) return null;
              const first = items[0];
              return (
                <div key={cat} className="mb-8">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-8 h-8 flex items-center justify-center rounded-lg border" style={{ background: "color-mix(in srgb, var(--color-danger) 6%, transparent)", borderColor: "color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
                      <i className={`${first.categoryIcon} text-sm`} style={{ color: first.categoryColor }} />
                    </div>
                    <h3 className="text-base font-bold text-stone-800">{cat}</h3>
                  </div>
                  <div className="space-y-4">
                    {items.map((item) => (
                      <div key={item.product} className="bg-white border rounded-xl overflow-hidden" style={{ borderColor: "color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
                        <div className="border-b px-5 py-4 flex items-start justify-between gap-4" style={{ background: "color-mix(in srgb, var(--color-danger) 6%, transparent)", borderColor: "color-mix(in srgb, var(--color-danger) 10%, transparent)" }}>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-1">
                              <i className="ri-close-circle-fill text-sm flex-shrink-0" style={{ color: "var(--color-danger)" }} />
                              <h4 className="text-sm font-bold text-stone-800 leading-snug">{item.product}</h4>
                            </div>
                          </div>
                          <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-full flex-shrink-0 border ${RISK_COLORS[item.riskLevel]}`}>{item.riskLevel} Risk</span>
                        </div>
                        <div className="px-5 py-4 space-y-4">
                          <div>
                            <p className="text-[10px] font-bold text-stone-400 uppercase tracking-widest mb-1.5">The Problem</p>
                            <p className="text-xs text-stone-500 leading-relaxed">{item.issue}</p>
                          </div>
                          <div>
                            <p className="text-[10px] font-bold text-stone-400 uppercase tracking-widest mb-1.5">Warning Signs</p>
                            <div className="space-y-1">
                              {item.symptoms.map((s) => (
                                <div key={s} className="flex items-start gap-2">
                                  <i className="ri-alert-line text-[10px] flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
                                  <p className="text-xs text-stone-500 leading-relaxed">{s}</p>
                                </div>
                              ))}
                            </div>
                          </div>
                          <div className="rounded-lg px-3 py-2.5 flex items-start gap-2" style={{ background: "color-mix(in srgb, var(--color-success) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-success) 20%, transparent)" }}>
                            <i className="ri-check-line text-xs flex-shrink-0 mt-0.5" style={{ color: "var(--color-success)" }} />
                            <p className="text-xs text-stone-600 leading-relaxed"><strong style={{ color: "var(--color-success)" }}>Safer alternative: </strong>{item.saferAlternative}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </section>

          {/* ── BRAND OVERVIEW ── */}
          <section id="brands" className="py-10 border-b border-stone-200">
            <SectionAnchor id="brands" className="text-2xl font-black text-stone-800 mb-4">
              <SectionReadMark isRead={readSections.has("brands")}>Brand Overview</SectionReadMark>
            </SectionAnchor>
            <p className="text-stone-500 text-sm leading-relaxed mb-6">A quick summary of the major brands and where they sit in the market.</p>
            <div className="space-y-3 mb-8">
              {[
                { brand: "Victron Energy", origin: "Netherlands", tier: "Premium", color: "text-[var(--color-success)]", bg: "bg-[var(--color-success)]/8", border: "border-[var(--color-success)]/20", verdict: "The industry gold standard for off-grid components. Best-in-class tracking accuracy, reliability, ecosystem integration, and support. Worth the premium for any serious build. Products regularly last 10–15+ years.", categories: ["MPPT", "Inverters", "Battery Monitors", "DC-DC Chargers", "Batteries", "GX Devices"] },
                { brand: "REDARC", origin: "Australia", tier: "Premium (AU)", color: "text-[var(--color-info)]", bg: "bg-[var(--color-info)]/8", border: "border-[var(--color-info)]/20", verdict: "Australia's leading DC power brand. Built specifically for the Australian market — extreme heat tolerance, dust resistance, and excellent local support. The preferred brand of Australian 4WD and van install shops.", categories: ["DC-DC Chargers", "MPPT Controllers", "Inverters"] },
                { brand: "Battle Born Batteries", origin: "USA", tier: "Mid-Premium", color: "var(--color-success)", bg: "color-mix(in srgb, var(--color-success) 6%, transparent)", border: "color-mix(in srgb, var(--color-success) 20%, transparent)", verdict: "The most trusted LiFePO4 battery brand in the van life community. 10-year warranty backed by genuine customer support. Excellent build quality and proven multi-year reliability.", categories: ["LiFePO4 Batteries"] },
                { brand: "Renogy", origin: "USA/China", tier: "Mid-Range", color: "var(--color-warning)", bg: "color-mix(in srgb, var(--color-warning) 6%, transparent)", border: "color-mix(in srgb, var(--color-warning) 20%, transparent)", verdict: "The most popular mid-tier brand in the off-grid market. Good solar panels, acceptable MPPT controllers, and decent batteries. Products work as advertised. Not as reliable long-term as Victron, but significantly cheaper.", categories: ["Solar Panels", "MPPT Controllers", "Batteries", "Inverters"] },
                { brand: "Blue Sea Systems", origin: "USA", tier: "Quality Mid", color: "text-stone-600", bg: "bg-stone-100", border: "border-stone-200", verdict: "The go-to brand for marine-grade electrical accessories — fuse holders, circuit breakers, busbars, and switches. Used by professional marine electricians worldwide. Excellent quality at reasonable prices.", categories: ["Fuse Holders", "Circuit Breakers", "Busbars", "Switches"] },
              ].map((brand) => (
                <div key={brand.brand} className="rounded-xl p-5" style={{ background: brand.bg, border: `1px solid ${brand.border}` }}>
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="text-sm font-bold" style={{ color: brand.color }}>{brand.brand}</h3>
                    <span className="text-[10px] text-stone-400">{brand.origin}</span>
                    <span className="text-[9px] font-bold px-2 py-0.5 rounded-full border" style={{ background: brand.bg, borderColor: brand.border, color: brand.color }}>{brand.tier}</span>
                  </div>
                  <p className="text-xs text-stone-500 leading-relaxed mb-2">{brand.verdict}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {brand.categories.map((cat) => (
                      <span key={cat} className="text-[10px] text-stone-500 bg-white border border-stone-200 px-2 py-0.5 rounded-md">{cat}</span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="rounded-xl p-6 flex flex-col md:flex-row items-start md:items-center gap-5 border" style={{ background: "var(--color-learn-10)", borderColor: "var(--color-learn-20)" }}>
              <div className="w-12 h-12 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "var(--color-learn-20)" }}>
                <i className="ri-stack-line text-xl" style={{ color: "var(--color-learn)" }} />
              </div>
              <div className="flex-1">
                <p className="text-base font-bold text-stone-800 mb-1">Use our Component Wizard</p>
                <p className="text-sm text-stone-500 leading-relaxed">Our step-by-step wizard recommends specific components for your build based on your setup type, power needs, and budget.</p>
              </div>
              <Link to="/rigs" className="flex items-center gap-2 text-white text-sm font-semibold px-5 py-2.5 rounded-full transition-opacity hover:opacity-80 cursor-pointer whitespace-nowrap flex-shrink-0" style={{ background: "var(--color-learn)" }}>
                Open Component Wizard <i className="ri-arrow-right-line" />
              </Link>
            </div>
            <SectionFeedback page="buyers-guide" sectionId="brands" sectionLabel="Brand Overview" theme="light" />
          </section>

          {/* ── COMMUNITY REPORTS ── */}
          <section id="community-reports" className="py-10 border-b border-stone-200">
            <SectionAnchor id="community-reports" className="text-2xl font-black text-stone-800 mb-4">
              <SectionReadMark isRead={readSections.has("community-reports")}>Real Product Experiences</SectionReadMark>
            </SectionAnchor>
            <p className="text-stone-500 text-sm leading-relaxed mb-6">Real experiences from the community — warranty claims, product failures, exceptional support, and honest ratings.</p>
            <CommunityExperienceSection />
            <SectionFeedback page="buyers-guide" sectionId="community-reports" sectionLabel="Community Reports" theme="light" />
          </section>

          <div className="pt-6 pb-4 flex items-center justify-between border-t border-stone-100 mt-6">
            <p className="text-xs text-stone-400">A product or brand missing from this guide?</p>
            <SuggestContentButton page="buyers-guide" />
          <div className="mt-4">
            <ContentFreshness lastUpdated="2025-11-20" reviewedBy="DIY Off-Grid Advisor team" label="Recommendations last updated" />
          </div>
          </div>
      <RelatedTopics currentPage="buyers-guide" />
    </PageShell>
  );
}
