import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import GlossaryTerm from "@/components/feature/GlossaryTerm";
import SectionFeedback from "@/components/feature/SectionFeedback";
import SectionNotes from "@/components/feature/SectionNotes";
import TryInCalculator from "@/components/feature/TryInCalculator";
import LearnAIPanel from "@/components/feature/LearnAIPanel";
import SectionReadMark from "@/components/feature/SectionReadMark";
import { useLearnSectionProgress } from "@/hooks/useLearnSectionProgress";
import { useRigContext as useBuildContext } from "@/hooks/useRigContext";
import { useWattMemory } from "@/hooks/useWattMemory";
import { saveLastSection } from "@/components/feature/LearnContinueStrip";
import InlineCommunityQA from "@/components/feature/InlineCommunityQA";
import InlineHandoffChips from "@/components/feature/InlineHandoffChips";

// ── Shared helpers ────────────────────────────────────────────────────────────
function Tip({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl p-4 flex items-start gap-3 my-5" style={{ background: "color-mix(in srgb, var(--color-warning) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
      <div className="w-5 h-5 flex items-center justify-center flex-shrink-0 mt-0.5">
        <i className="ri-lightbulb-flash-line text-[var(--color-warning)] text-sm" />
      </div>
      <p className="text-sm text-ink-muted leading-relaxed">{children}</p>
    </div>
  );
}

function Warning({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl p-4 flex items-start gap-3 my-5" style={{ background: "color-mix(in srgb, var(--color-danger) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
      <div className="w-5 h-5 flex items-center justify-center flex-shrink-0 mt-0.5">
        <i className="ri-error-warning-line text-[var(--color-danger)] text-sm" />
      </div>
      <p className="text-sm text-ink-muted leading-relaxed">{children}</p>
    </div>
  );
}

function AskCommunityShortcut({ sectionLabel, tag }: { sectionLabel: string; tag: string }) {
  const navigate = useNavigate();
  return (
    <div className="mt-6 flex items-center gap-4 rounded-xl p-4 border" style={{ background: "var(--color-learn-10)", borderColor: "var(--color-learn-20)" }}>
      <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "var(--color-learn-20)" }}>
        <i className="ri-question-answer-line text-base" style={{ color: "var(--color-learn)" }} />
      </div>
      <div className="flex-1">
        <p className="text-sm font-semibold text-ink">Still confused about {sectionLabel}?</p>
        <p className="text-xs text-ink-muted mt-0.5">Ask the community — real members who&apos;ve done it will answer.</p>
      </div>
      <button
        onClick={() => {
          const params = new URLSearchParams({ modal: "ask", prefillTag: tag, prefillBody: `I'm reading the ${sectionLabel} section and I'm not sure about...` });
          navigate(`/community?${params.toString()}`);
        }}
        className="flex items-center gap-1.5 text-white text-xs font-semibold px-4 py-2 rounded-full transition-opacity hover:opacity-80 cursor-pointer whitespace-nowrap flex-shrink-0"
        style={{ background: "var(--color-learn)" }}
      >
        Ask a Question <i className="ri-arrow-right-line" />
      </button>
    </div>
  );
}

const COMMON_MISTAKES = [
  { id: 1, severity: "danger", icon: "ri-fire-line", title: "Undersizing Cable", short: "Using cable that's too thin for the current it carries.", detail: "Undersized cable has too much resistance. That resistance turns into heat — and heat causes fires. The most common example is running a 1000W inverter on 6mm² cable when 25mm² is needed. Always calculate the current first (Watts ÷ Volts), then size the cable for that current with a safety margin.", fix: "Use our Wire Calculator to find the correct gauge for every circuit. When in doubt, go one size up.", fixIcon: "ri-calculator-line", fixLink: "/cable-checker" },
  { id: 2, severity: "danger", icon: "ri-shield-cross-line", title: "Wrong Fuse Rating", short: "Fitting a fuse that's too large — or in the wrong location.", detail: "A fuse protects the cable, not the device. If you fit a 100A fuse on a cable rated for 40A, the fuse won't blow before the cable overheats. The fuse must be sized to the cable's ampacity, not the device's draw. Also critical: the fuse must be within 150–300mm of the battery positive terminal.", fix: "Size fuses to the cable, not the load. Place them as close to the battery as physically possible.", fixIcon: "ri-information-line", fixLink: null },
  { id: 3, severity: "danger", icon: "ri-battery-charge-line", title: "Charging LiFePO4 with AGM Settings", short: "Using the wrong charge profile destroys lithium batteries.", detail: "LiFePO4 batteries require a specific charge voltage (typically 14.2–14.6V for 12V systems). AGM chargers often use 14.7–15V absorption and apply an equalisation charge at 15.5V+. Equalisation will permanently damage lithium cells.", fix: "Set every charging source (MPPT, DC-DC, inverter-charger) to LiFePO4 profile before connecting the battery.", fixIcon: "ri-settings-3-line", fixLink: null },
  { id: 4, severity: "warning", icon: "ri-sun-cloudy-line", title: "Sizing Solar for Summer Only", short: "A system that works in summer may fail completely in winter.", detail: "Peak sun hours drop by 30–60% in winter depending on your latitude. If you use your system year-round, size your solar array for your worst-case month — not the best.", fix: "Look up winter peak sun hours for your specific location and use that figure for sizing.", fixIcon: "ri-map-pin-line", fixLink: null },
  { id: 5, severity: "warning", icon: "ri-plug-line", title: "Forgetting Inverter Idle Draw", short: "A large inverter left on 24/7 can drain your battery overnight.", detail: "Inverters consume power even with no load connected. A 2000W inverter might draw 20–40W at idle. That's 480–960Wh per day just to keep the inverter on.", fix: "Switch the inverter off when not needed, or use a smart switch that turns it on only when a load is detected.", fixIcon: "ri-switch-line", fixLink: null },
  { id: 6, severity: "warning", icon: "ri-temp-cold-line", title: "Charging LiFePO4 Below 0°C", short: "Charging lithium in freezing temperatures causes permanent damage.", detail: "When lithium cells are charged below 0°C, metallic lithium plates onto the anode instead of intercalating into the graphite. This is irreversible and reduces capacity permanently.", fix: "Check your BMS has a low-temperature charge cutoff. Never charge a cold lithium battery that's been sitting in freezing temperatures.", fixIcon: "ri-information-line", fixLink: null },
  { id: 7, severity: "warning", icon: "ri-git-branch-line", title: "Mixing Old and New Batteries", short: "Adding a new battery to an old bank causes both to fail faster.", detail: "Batteries in parallel must be matched — same chemistry, same capacity, same age, and ideally the same brand and model.", fix: "Always replace all batteries in a bank at the same time. Never mix chemistries (e.g. AGM and LiFePO4) in the same bank.", fixIcon: "ri-information-line", fixLink: null },
  { id: 8, severity: "info", icon: "ri-link-m", title: "Loose or Unprotected Connections", short: "A loose terminal is a resistance heater waiting to start a fire.", detail: "Every connection in a DC system adds resistance. A loose lug on a busbar, a corroded terminal, or a poorly crimped connector creates a high-resistance joint. Under load, that joint heats up.", fix: "Torque all terminal bolts to spec. Use anti-oxidant compound on copper connections. Inspect annually for discolouration.", fixIcon: "ri-tools-line", fixLink: null },
  { id: 9, severity: "info", icon: "ri-eye-off-line", title: "No Battery Monitor", short: "Flying blind — you don't know how much power you actually have.", detail: "Without a shunt-based battery monitor, you're guessing your state of charge from voltage alone. For LiFePO4, this is almost useless — the voltage curve is so flat that a battery at 80% SoC and 20% SoC shows nearly the same voltage.", fix: "Install a shunt-based battery monitor before commissioning the system. It's the most important instrument in your build.", fixIcon: "ri-dashboard-3-line", fixLink: null },
  { id: 10, severity: "danger", icon: "ri-shopping-cart-line", title: "Buying CCA Cable or Cheap Fuses Online", short: "CCA cable and counterfeit fuses look identical to the real thing — but can cause fires.", detail: "CCA (Copper Clad Aluminium) cable has an aluminium core with a thin copper coating. It has roughly 60% of copper's conductivity, runs hotter, and drops more voltage for the same size. Similarly, cheap Class T fuses from eBay or AliExpress may look identical to genuine Littelfuse fuses but have a fraction of the interrupt rating.", fix: "Buy cable and fuses from reputable electrical suppliers. Stick to known brands: Littelfuse, Bussmann, Blue Sea Systems, Narva, REDARC.", fixIcon: "ri-shield-check-line", fixLink: "/cable-checker" },
];

const FAQS = [
  { q: "Do I need an electrician?", a: "For DC-only systems under 50V, most regions allow DIY installation. Any 240V AC (AU/EU/UK) or 120V AC (USA/CA) wiring typically requires a licensed electrician. Always check your local regulations before starting." },
  { q: "12V or 24V — which should I choose?", a: "12V is simpler and more common for small builds. 24V carries the same power at half the current, so you can use thinner, cheaper cables. For systems above 600W of solar, 24V is usually the better choice." },
  { q: "How much solar do I actually need?", a: "Calculate your daily energy use in Watt-hours. Divide by your average peak sun hours for your location. Multiply by 1.25 to account for losses. That's your minimum panel wattage." },
  { q: "Can I run a fridge off solar?", a: "Yes — a 12V compressor fridge is one of the most common off-grid loads. A 100W panel and 100Ah LiFePO4 battery can typically run a small fridge for 1–2 days without sun." },
  { q: "What's the best battery for a van build?", a: "LiFePO4 (lithium iron phosphate) is the clear winner. It's lighter, lasts 3–5× longer than AGM, can be discharged to 80–100% DoD, and charges faster. Higher upfront cost, but lower lifetime cost." },
  { q: "Do I need a battery monitor?", a: "Yes — especially with LiFePO4. Lithium batteries have a flat voltage curve, so you can't tell state of charge from voltage alone. A shunt-based monitor like the Victron BMV-712 is essential." },
];

const severityConfig = {
  danger: { bg: "color-mix(in srgb, var(--color-danger) 6%, transparent)", border: "color-mix(in srgb, var(--color-danger) 20%, transparent)", badge: "color-mix(in srgb, var(--color-danger) 8%, transparent)", badgeText: "var(--color-danger)", badgeBorder: "color-mix(in srgb, var(--color-danger) 20%, transparent)", label: "Safety Risk" },
  warning: { bg: "color-mix(in srgb, var(--color-warning) 6%, transparent)", border: "color-mix(in srgb, var(--color-warning) 20%, transparent)", badge: "color-mix(in srgb, var(--color-warning) 8%, transparent)", badgeText: "var(--color-warning)", badgeBorder: "color-mix(in srgb, var(--color-warning) 20%, transparent)", label: "Common Error" },
  info: { bg: "color-mix(in srgb, var(--color-ink) 4%, transparent)", border: "color-mix(in srgb, var(--color-ink) 12%, transparent)", badge: "color-mix(in srgb, var(--color-ink) 6%, transparent)", badgeText: "var(--color-ink-muted)", badgeBorder: "color-mix(in srgb, var(--color-ink) 12%, transparent)", label: "Best Practice" },
};

export default function BasicsContent({ onReadProgress }: { onReadProgress?: (pct: number) => void }) {
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [expandedMistake, setExpandedMistake] = useState<number | null>(null);
  const buildCtx = useBuildContext();
  const wattMemory = useWattMemory();
  const { readSections } = useLearnSectionProgress({
    page: "/electrical-basics",
    sectionIds: ["s1-intro", "s1-units", "s1-formulas", "s2-intro", "s2-solar", "s2-batteries", "s2-controllers", "s2-inverters", "s1-cable-sizing", "s1-fuses", "s3-intro", "s3-sizing", "s3-monitoring", "s3-vehicle", "s3-build", "common-mistakes", "faqs-basics"],
    onSectionRead: (label) => wattMemory.recordLearnSection(label, "read"),
  });

  // Track scroll progress within the content div
  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const progress = docHeight > 0 ? Math.min(100, Math.round((scrollTop / docHeight) * 100)) : 0;
      onReadProgress?.(progress);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [onReadProgress]);

  // Track last-read section
  useEffect(() => {
    const SECTION_LABELS: Record<string, string> = {
      "s1-intro": "Fundamentals & Equipment", "s1-units": "Electrical Units & Basics",
      "s1-formulas": "Essential Formulas", "s2-intro": "Core Components",
      "s2-solar": "Solar Panels", "s2-batteries": "Batteries",
      "s2-controllers": "Charge Controllers", "s2-inverters": "Inverters",
      "s1-cable-sizing": "Cable Sizing", "s1-fuses": "Fuse Types",
      "s3-intro": "System Design", "s3-sizing": "Sizing Your System",
      "s3-monitoring": "Monitoring & Safety", "s3-vehicle": "Vehicle Integration",
      "s3-build": "Build Guide", "common-mistakes": "Common Mistakes", "faqs-basics": "Beginner FAQs",
    };
    const sectionIds = Object.keys(SECTION_LABELS);
    const handleScroll = () => {
      for (let i = sectionIds.length - 1; i >= 0; i--) {
        const el = document.getElementById(sectionIds[i]);
        if (el && el.getBoundingClientRect().top <= 200) {
          saveLastSection({ page: "/electrical-basics", pageLabel: "Electrical Basics", sectionId: sectionIds[i], sectionLabel: SECTION_LABELS[sectionIds[i]] });
          break;
        }
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <div className="text-ink">
      {/* ── FUNDAMENTALS ── */}
      <section id="s1-intro" className="pt-6 pb-8 border-b border-surface-border">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "var(--color-learn-10)", border: "1px solid var(--color-learn-20)" }}>
            <i className="ri-flashlight-line text-base" style={{ color: "var(--color-learn)" }} />
          </div>
          <SectionReadMark isRead={readSections.has("s1-intro")} className="text-2xl font-black text-ink">Fundamentals &amp; Equipment</SectionReadMark>
        </div>
        <p className="text-ink-muted text-sm leading-relaxed max-w-2xl">Before you buy anything, you need to understand the language of electricity. This section covers the core units, the formulas you'll use every day, and the physical components that make up a wiring system.</p>
        <LearnAIPanel sectionTitle="Fundamentals & Equipment" sectionContent="Before buying any components, understand the five core electrical units: Voltage (V) like water pressure, Current (A) like flow volume, Power (W) = V × A, Energy (Wh) = power over time, and Amp-hours (Ah) = battery capacity." buildContext={buildCtx.ready ? buildCtx : null} pageId="electrical-basics" sectionId="s1-intro" />
      </section>

      <section id="s1-units" className="py-10 border-b border-surface-border">
        <SectionReadMark isRead={readSections.has("s1-units")} className="text-2xl font-black text-ink mb-2">Electrical Units &amp; Basics</SectionReadMark>
        <p className="text-ink-muted text-sm leading-relaxed mb-8">Every off-grid system is built around five core measurements. Once you understand these, everything else clicks into place.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
          {[
            { symbol: "V", name: "Voltage", unit: "Volts", color: "text-[var(--color-info)]", border: "border-[var(--color-info)]/20", bg: "bg-[var(--color-info)]/8", analogy: "Think of voltage as water pressure in a pipe. It's the force pushing electricity through the circuit.", example: "A car battery is 12V. Most van and RV solar systems run at 12V or 24V." },
            { symbol: "A", name: "Current", unit: "Amps", color: "text-[var(--color-success)]", border: "border-[var(--color-success)]/20", bg: "bg-[var(--color-success)]/8", analogy: "Current is how much electricity is actually flowing — like the volume of water moving through the pipe.", example: "A 12V fridge might draw 4A. A 12V inverter running a kettle might draw 80A." },
            { symbol: "W", name: "Power", unit: "Watts", color: "text-[var(--color-warning)]", border: "border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]", bg: "bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]", analogy: "Power is voltage × current combined. It tells you the rate at which energy is being used right now.", example: "12V × 4A = 48W. That's the fridge's power draw at any given moment." },
            { symbol: "Wh", name: "Energy", unit: "Watt-hours", color: "text-[var(--color-success)]", border: "border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]", bg: "bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]", analogy: "Energy is power over time. A 48W fridge running for 24 hours uses 1,152Wh of energy.", example: "Your daily energy budget is measured in Wh. This is the number everything else is built around." },
            { symbol: "Ah", name: "Amp-hours", unit: "Amp-hours", color: "text-[var(--color-accent)]", border: "border-[var(--color-accent)]/20", bg: "bg-[var(--color-accent)]/8", analogy: "Battery capacity is measured in Ah. A 100Ah battery can deliver 10A for 10 hours — or 1A for 100 hours.", example: "To convert: Wh ÷ Voltage = Ah. A 1200Wh battery at 12V = 100Ah." },
          ].map((item) => (
            <div key={item.symbol} className={`${item.bg} border ${item.border} rounded-xl p-5`}>
              <div className={`text-3xl font-black ${item.color} mb-2`}>{item.symbol}</div>
              <div className="flex items-baseline gap-2 mb-2">
                <h3 className="text-sm font-bold text-ink">{item.name}</h3>
                <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded-full border ${item.bg} ${item.border} ${item.color}`}>{item.unit}</span>
              </div>
              <p className="text-xs text-ink-muted leading-relaxed mb-2">{item.analogy}</p>
              <p className="text-[10px] text-ink-faint leading-relaxed italic">{item.example}</p>
            </div>
          ))}
        </div>
        <Tip><strong className="text-ink">The key insight:</strong> Voltage and current together give you power (Watts). Power over time gives you energy (<GlossaryTerm term="Wh">Watt-hours</GlossaryTerm>). Your whole system design is about matching energy supply to energy demand.</Tip>
        <AskCommunityShortcut sectionLabel="Electrical Units" tag="Fundamentals" />
        <LearnAIPanel sectionTitle="Electrical Units & Basics" sectionContent="Voltage (V) is like water pressure. Current (A) is like water flow volume. Power (W) is voltage times current. Energy (Wh) is power over time. Amp-hours (Ah) is battery capacity. Key conversions: Wh = V × Ah." buildContext={buildCtx.ready ? buildCtx : null} pageId="electrical-basics" sectionId="s1-units" />
      </section>

      <section id="s1-formulas" className="py-10 border-b border-surface-border">
        <SectionReadMark isRead={readSections.has("s1-formulas")} className="text-2xl font-black text-ink mb-2">Essential Formulas</SectionReadMark>
        <p className="text-ink-muted text-sm leading-relaxed mb-8">You only need a handful of formulas to design a complete off-grid system. Here they are, with practical examples for each.</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="bg-white border border-surface-border rounded-xl p-5">
            <h4 className="text-sm font-bold text-ink mb-1">Ohm&apos;s Law — The Foundation</h4>
            <p className="text-xs text-ink-faint mb-4">Relates voltage, current, and resistance.</p>
            <div className="bg-surface-subtle border border-surface-border rounded-lg p-4 font-mono text-sm text-center mb-3">
              <span className="text-[var(--color-info)]">V</span><span className="text-ink-faint"> = </span><span className="text-[var(--color-success)]">I</span><span className="text-ink-faint"> × </span><span className="text-[var(--color-warning)]">R</span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              {[["Find Voltage", "V = I × R"], ["Find Current", "I = V ÷ R"], ["Find Resistance", "R = V ÷ I"]].map(([label, formula]) => (
                <div key={label} className="bg-surface-subtle border border-surface-border rounded-lg p-3 text-center">
                  <p className="text-ink-faint mb-1">{label}</p>
                  <p className="font-mono text-ink">{formula}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="bg-white border border-surface-border rounded-xl p-5">
            <h4 className="text-sm font-bold text-ink mb-1">Power Formula — Used Constantly</h4>
            <p className="text-xs text-ink-faint mb-4">Convert between watts, volts, and amps.</p>
            <div className="bg-surface-subtle border border-surface-border rounded-lg p-4 font-mono text-sm text-center mb-3">
              <span className="text-[var(--color-warning)]">W</span><span className="text-ink-faint"> = </span><span className="text-[var(--color-info)]">V</span><span className="text-ink-faint"> × </span><span className="text-[var(--color-success)]">A</span>
            </div>
            <div className="bg-[var(--color-success)]/8 border border-[var(--color-success)]/20 rounded-lg p-3 text-xs text-ink-muted">
              <strong className="text-ink">Example:</strong> Your inverter is rated 1000W. At 12V, it draws 1000 ÷ 12 = <strong className="text-[var(--color-success)]">83A</strong>. That&apos;s why inverter cables need to be very thick.
            </div>
          </div>
          <div className="bg-white border border-surface-border rounded-xl p-5">
            <h4 className="text-sm font-bold text-ink mb-1">Daily Energy Budget</h4>
            <p className="text-xs text-ink-faint mb-4">Add up all your loads to find how much energy you need each day.</p>
            <div className="bg-surface-subtle border border-surface-border rounded-lg p-4 font-mono text-xs space-y-2">
              <p className="text-ink-faint">// For each appliance:</p>
              <p><span className="text-[var(--color-success)]">Daily Wh</span> = Watts × Hours per day</p>
              <p className="text-ink-muted">Fridge 50W × 24h = <span className="text-ink">1,200Wh</span></p>
              <p className="text-ink-muted">Lights 20W × 5h = <span className="text-ink">100Wh</span></p>
              <p className="text-ink-muted">Laptop 60W × 4h = <span className="text-ink">240Wh</span></p>
              <p><span className="text-[var(--color-success)]">Total Daily Load</span> = <strong className="text-ink">1,540Wh/day</strong></p>
            </div>
          </div>
          <div className="bg-white border border-surface-border rounded-xl p-5">
            <h4 className="text-sm font-bold text-ink mb-1">Solar Panel Sizing</h4>
            <p className="text-xs text-ink-faint mb-4">Work backwards from your daily energy need.</p>
            <div className="bg-surface-subtle border border-surface-border rounded-lg p-4 font-mono text-xs space-y-1.5">
              <p><span className="text-[var(--color-warning)]">Panel Watts</span> = (Daily <GlossaryTerm term="Wh">Wh</GlossaryTerm> ÷ <GlossaryTerm term="PSH">Peak Sun Hours</GlossaryTerm>) × 1.25</p>
              <p className="text-ink-faint">// 1.25 accounts for real-world losses</p>
              <p className="text-ink-faint mt-2">// Example: 1,540Wh ÷ 5 hours × 1.25 =</p>
              <p><span className="text-[var(--color-warning)]">Minimum Solar</span> = <strong className="text-ink">385W</strong></p>
            </div>
          </div>
        </div>
        <TryInCalculator tool="cable-checker" label="Apply these formulas to your circuits" description="Enter your load wattage, system voltage, and cable run length — the Wire Calculator does all the maths." />
        <TryInCalculator tool="loads" compact label="Calculate your daily Wh" />
        <AskCommunityShortcut sectionLabel="Essential Formulas" tag="Sizing" />
        <div className="mt-4">
          <InlineCommunityQA topic="sizing" tags={["battery", "solar", "wiring"]} limit={2} />
        </div>
        <div className="mt-3">
          <InlineHandoffChips
            actions={[
              { to: "support", label: "Get help sizing", icon: "ri-customer-service-2-line", context: { category: "sizing" } },
              { to: "community", label: "Ask community", icon: "ri-question-answer-line", context: { query: "system sizing help" } },
              { to: "travel", label: "Check trip power", icon: "ri-road-map-line", context: { location: "Byron Bay" } },
            ]}
          />
        </div>
        <LearnAIPanel sectionTitle="Essential Formulas" sectionContent="Ohm's Law: V = I × R. Power formula: W = V × A. Daily energy budget: sum all loads (Watts × hours). Solar sizing: (Daily Wh ÷ Peak Sun Hours) × 1.25." buildContext={buildCtx.ready ? buildCtx : null} pageId="electrical-basics" sectionId="s1-formulas" />
        <SectionFeedback page="electrical-basics" sectionId="ch1-fundamentals" sectionLabel="Fundamentals & Formulas" theme="light" />
        <SectionNotes page="electrical-basics" pageLabel="Electrical 101" sectionId="ch1-fundamentals" sectionLabel="Fundamentals & Formulas" theme="light" />
      </section>

      {/* ── CORE COMPONENTS ── */}
      <section id="s2-intro" className="pt-10 pb-8 border-b border-surface-border">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "var(--color-learn-10)", border: "1px solid var(--color-learn-20)" }}>
            <i className="ri-cpu-line text-base" style={{ color: "var(--color-learn)" }} />
          </div>
          <SectionReadMark isRead={readSections.has("s2-intro")} className="text-2xl font-black text-ink">Core Components</SectionReadMark>
        </div>
        <p className="text-ink-muted text-sm leading-relaxed max-w-2xl">Four main components make up every off-grid system. Understanding what each one does — and how to choose the right one — is the foundation of a good build.</p>
      </section>

      <section id="s2-solar" className="py-10 border-b border-surface-border">
        <SectionReadMark isRead={readSections.has("s2-solar")} className="text-2xl font-black text-ink mb-2">Solar Panels</SectionReadMark>
        <p className="text-ink-muted text-sm leading-relaxed mb-6">Solar panels convert sunlight into DC electricity. The wattage rating on the label is measured under perfect lab conditions (<GlossaryTerm term="STC">STC</GlossaryTerm>) — in the real world, expect 75–85% of that figure on a good day.</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          {[
            { icon: "ri-sun-line", color: "text-[var(--color-warning)]", bg: "bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]", title: "Monocrystalline", badge: "Best Efficiency", badgeBg: "bg-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] text-[var(--color-warning)]", desc: "Made from a single silicon crystal. Highest efficiency (18–22%), best performance in low light, and the most compact. The right choice for most builds where roof space is limited." },
            { icon: "ri-grid-line", color: "text-[var(--color-info)]", bg: "bg-[var(--color-info)]/8", border: "border-[var(--color-info)]/20", title: "Polycrystalline", badge: "Budget Option", badgeBg: "bg-[var(--color-info)]/10 text-[var(--color-info)]", desc: "Made from multiple silicon fragments. Slightly lower efficiency (15–17%) and larger for the same wattage. Cheaper, but the cost difference has narrowed." },
            { icon: "ri-layout-masonry-line", color: "text-[var(--color-success)]", bg: "bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]", title: "Flexible / Thin Film", badge: "Specialist Use", badgeBg: "bg-[color-mix(in_srgb,var(--color-success)_20%,transparent)] text-[var(--color-success)]", desc: "Can be glued directly to curved surfaces. Lower efficiency and shorter lifespan than rigid panels. Only worth considering when a rigid panel physically won't fit." },
          ].map((p) => (
            <div key={p.title} className={`${p.bg} border ${p.border} rounded-xl p-5`}>
              <div className={`w-9 h-9 flex items-center justify-center ${p.bg} border ${p.border} rounded-xl mb-3`}><i className={`${p.icon} ${p.color} text-base`} /></div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-bold text-ink">{p.title}</h3>
                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${p.badgeBg}`}>{p.badge}</span>
              </div>
              <p className="text-xs text-ink-muted leading-relaxed">{p.desc}</p>
            </div>
          ))}
        </div>
        <Tip><strong className="text-ink"><GlossaryTerm term="PSH">Peak Sun Hours</GlossaryTerm>:</strong> This is the number of hours per day your location receives full-strength sunlight — not daylight hours. Australia averages 4–6 hours. Southern Europe averages 4–5 hours. The UK averages 2–3 hours in winter. USA Southwest averages 5–7 hours.</Tip>
        <AskCommunityShortcut sectionLabel="Solar Panels" tag="Solar Panels" />
        <div className="mt-4">
          <InlineCommunityQA topic="solar panels" tags={["solar", "panel", "monocrystalline"]} limit={2} />
        </div>
        <div className="mt-3">
          <InlineHandoffChips
            actions={[
              { to: "travel", label: "Check solar at destination", icon: "ri-road-map-line", context: { location: "Byron Bay" } },
              { to: "support", label: "Panel fault codes", icon: "ri-error-warning-line", context: { category: "solar" } },
            ]}
          />
        </div>
        <LearnAIPanel sectionTitle="Solar Panels" sectionContent="Monocrystalline: highest efficiency (18-22%), best low light, most compact. Polycrystalline: slightly lower efficiency (15-17%), cheaper. Flexible: curved surfaces, lower efficiency, shorter lifespan. Peak Sun Hours determine actual output — not daylight hours." buildContext={buildCtx.ready ? buildCtx : null} pageId="electrical-basics" sectionId="s2-solar" />
      </section>

      <section id="s2-batteries" className="py-10 border-b border-surface-border">
        <SectionReadMark isRead={readSections.has("s2-batteries")} className="text-2xl font-black text-ink mb-2">Batteries</SectionReadMark>
        <p className="text-ink-muted text-sm leading-relaxed mb-6">Your battery bank stores the energy your panels generate. Choosing the right battery chemistry is one of the most important decisions in your build.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-6">
          {[
            { type: "LiFePO4 (Lithium Iron Phosphate)", color: "text-[var(--color-success)]", border: "border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]", bg: "bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]", badge: "Recommended", badgeBg: "bg-[color-mix(in_srgb,var(--color-success)_20%,transparent)] text-[var(--color-success)]", pros: ["2,000–5,000+ charge cycles", "80–100% usable capacity (DoD)", "Lightweight — roughly half the weight of AGM", "Fast charging — accepts high charge current", "Built-in BMS protects the cells"], cons: ["Higher upfront cost", "Requires compatible charger voltage settings", "Sensitive to charging below 0°C"] },
            { type: "AGM (Sealed Lead-Acid)", color: "text-ink-muted", border: "border-surface-border", bg: "bg-surface-subtle", badge: "Budget Option", badgeBg: "bg-surface-subtle text-ink-muted", pros: ["Lower upfront cost", "Widely available everywhere", "No special charger settings needed"], cons: ["Only 50% usable capacity", "300–500 cycle life", "Heavy — roughly double the weight of lithium", "Slow to charge"] },
          ].map((b) => (
            <div key={b.type} className={`${b.bg} border ${b.border} rounded-xl p-5`}>
              <div className="flex items-start justify-between mb-4">
                <h3 className={`text-sm font-bold ${b.color} leading-snug flex-1 pr-2`}>{b.type}</h3>
                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full flex-shrink-0 ${b.badgeBg}`}>{b.badge}</span>
              </div>
              <div className="space-y-1.5 mb-4">{b.pros.map((p) => (<div key={p} className="flex items-start gap-2 text-xs text-ink-muted"><i className="ri-check-line text-[var(--color-success)] text-xs flex-shrink-0 mt-0.5" />{p}</div>))}</div>
              <div className="space-y-1.5">{b.cons.map((c) => (<div key={c} className="flex items-start gap-2 text-xs text-ink-faint"><i className="ri-close-line text-[var(--color-danger)] text-xs flex-shrink-0 mt-0.5" />{c}</div>))}</div>
            </div>
          ))}
        </div>
        <Tip><strong className="text-ink"><GlossaryTerm term="DoD">Depth of Discharge</GlossaryTerm> matters:</strong> A 100<GlossaryTerm term="Ah">Ah</GlossaryTerm> <GlossaryTerm term="LiFePO4">LiFePO4</GlossaryTerm> battery at 80% <GlossaryTerm term="DoD">DoD</GlossaryTerm> gives you 80Ah of usable power. A 100Ah <GlossaryTerm term="AGM">AGM</GlossaryTerm> at 50% DoD gives you only 50Ah. You need twice the AGM capacity to match the same usable storage.</Tip>
        <AskCommunityShortcut sectionLabel="Batteries" tag="Battery" />
        <div className="mt-4">
          <InlineCommunityQA topic="battery" tags={["LiFePO4", "AGM", "lithium"]} limit={2} />
        </div>
        <div className="mt-3">
          <InlineHandoffChips
            actions={[
              { to: "support", label: "Battery issues", icon: "ri-error-warning-line", context: { category: "battery" } },
              { to: "travel", label: "Battery for trip", icon: "ri-road-map-line", context: { location: "Byron Bay" } },
            ]}
          />
        </div>
        <LearnAIPanel sectionTitle="Batteries" sectionContent="LiFePO4: 2000-5000+ cycles, 80-100% usable DoD, half the weight of AGM, fast charging, built-in BMS. AGM: 300-500 cycles, 50% usable DoD, widely available, cheaper upfront." buildContext={buildCtx.ready ? buildCtx : null} pageId="electrical-basics" sectionId="s2-batteries" />
      </section>

      <section id="s2-controllers" className="py-10 border-b border-surface-border">
        <SectionReadMark isRead={readSections.has("s2-controllers")} className="text-2xl font-black text-ink mb-2">Charge Controllers</SectionReadMark>
        <p className="text-ink-muted text-sm leading-relaxed mb-6">The charge controller sits between your solar panels and your battery. Its job is to regulate the charging process — preventing overcharging.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-6">
          {[
            { type: "MPPT", full: "Maximum Power Point Tracking", color: "text-[var(--color-success)]", border: "border-[var(--color-success)]/20", bg: "bg-[var(--color-success)]/8", rec: true, desc: "Continuously adjusts its input to extract the maximum possible power from the panels. Typically 15–30% more efficient than PWM. The right choice for almost every build.", when: "Use MPPT when: your panel voltage is higher than your battery voltage, you have long cable runs, or your system is above 200W." },
            { type: "PWM", full: "Pulse Width Modulation", color: "text-ink-muted", border: "border-surface-border", bg: "bg-surface-subtle", rec: false, desc: "Forces the panel to operate at battery voltage, which wastes the potential power difference. Simpler and cheaper, but significantly less efficient.", when: "Only use PWM for: tiny systems under 100W, or when the panel Vmp is within 5V of the battery voltage." },
          ].map((c) => (
            <div key={c.type} className={`${c.bg} border ${c.border} rounded-xl p-5`}>
              <div className="flex items-center gap-3 mb-1">
                <h3 className={`text-base font-bold ${c.color}`}><GlossaryTerm term={c.type}>{c.type}</GlossaryTerm></h3>
                {c.rec && <span className="text-xs px-2 py-0.5 rounded-full border" style={{ background: "var(--color-learn-10)", color: "var(--color-learn)", borderColor: "var(--color-learn-20)" }}>Recommended</span>}
              </div>
              <p className={`text-xs ${c.color} opacity-70 mb-3`}>{c.full}</p>
              <p className="text-xs text-ink-muted leading-relaxed mb-3">{c.desc}</p>
              <div className="bg-white border border-surface-border rounded-lg p-3 text-xs text-ink-faint leading-relaxed italic">{c.when}</div>
            </div>
          ))}
        </div>
        <AskCommunityShortcut sectionLabel="Charge Controllers" tag="MPPT" />
        <div className="mt-4">
          <InlineCommunityQA topic="MPPT" tags={["MPPT", "PWM", "charge controller"]} limit={2} />
        </div>
        <div className="mt-3">
          <InlineHandoffChips
            actions={[
              { to: "support", label: "Controller faults", icon: "ri-error-warning-line", context: { category: "controller" } },
              { to: "community", label: "Ask about MPPT", icon: "ri-question-answer-line", context: { query: "MPPT sizing help" } },
            ]}
          />
        </div>
        <LearnAIPanel sectionTitle="Charge Controllers" sectionContent="MPPT: continuously adjusts input for max power, 15-30% more efficient than PWM. Use when panel voltage > battery voltage, long cable runs, or systems above 200W. PWM: forces panel to battery voltage, simpler and cheaper but significantly less efficient. Only for tiny systems under 100W." buildContext={buildCtx.ready ? buildCtx : null} pageId="electrical-basics" sectionId="s2-controllers" />
      </section>

      <section id="s2-inverters" className="py-10 border-b border-surface-border">
        <SectionReadMark isRead={readSections.has("s2-inverters")} className="text-2xl font-black text-ink mb-2">Inverters</SectionReadMark>
        <p className="text-ink-muted text-sm leading-relaxed mb-6">An inverter converts DC to AC so you can run normal appliances from your battery bank. Not every build needs one — if you only run 12V devices, you can skip it entirely.</p>
        <div className="space-y-4 mb-6">
          {[
            { type: "Pure Sine Wave", color: "text-[var(--color-success)]", border: "border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]", bg: "bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]", rec: true, desc: "Produces clean AC power identical to the grid. Required for sensitive electronics (laptops, TVs, medical equipment), motors, and most modern appliances. Always choose this type." },
            { type: "Modified Sine Wave", color: "text-ink-muted", border: "border-surface-border", bg: "bg-surface-subtle", rec: false, desc: "Produces a stepped waveform that approximates AC. Can damage sensitive electronics, cause motors to run hot, and make transformers buzz. Avoid unless you have a very specific, simple use case." },
            { type: "Inverter-Charger (Combi)", color: "text-[var(--color-success)]", border: "border-[var(--color-success)]/20", bg: "bg-[var(--color-success)]/8", rec: false, desc: "Combines a pure sine wave inverter with a multi-stage battery charger and shore power passthrough. The best option for full-time van or boat builds." },
          ].map((inv) => (
            <div key={inv.type} className={`${inv.bg} border ${inv.border} rounded-xl p-5`}>
              <div className="flex items-center gap-3 mb-2">
                <h3 className={`text-sm font-bold ${inv.color}`}>{inv.type}</h3>
                {inv.rec && <span className="text-xs px-2 py-0.5 rounded-full border" style={{ background: "var(--color-learn-10)", color: "var(--color-learn)", borderColor: "var(--color-learn-20)" }}>Recommended</span>}
              </div>
              <p className="text-xs text-ink-muted leading-relaxed">{inv.desc}</p>
            </div>
          ))}
        </div>
        <Warning>Inverter cables carry very high current. A 1000W inverter at 12V draws over 80A. Use the correct cable size and fuse the cable within 300mm of the battery (178mm / 7" for marine per ABYC E-11). Undersized inverter cables are a leading cause of electrical fires in van builds.</Warning>
        <AskCommunityShortcut sectionLabel="Inverters" tag="Inverter" />
        <div className="mt-4">
          <InlineCommunityQA topic="inverter" tags={["inverter", "pure sine", "modified sine"]} limit={2} />
        </div>
        <div className="mt-3">
          <InlineHandoffChips
            actions={[
              { to: "support", label: "Inverter faults", icon: "ri-error-warning-line", context: { category: "inverter" } },
              { to: "community", label: "Ask about inverters", icon: "ri-question-answer-line", context: { query: "inverter sizing help" } },
            ]}
          />
        </div>
        <LearnAIPanel sectionTitle="Inverters" sectionContent="Pure Sine Wave: clean AC identical to grid, required for sensitive electronics, motors, modern appliances. Modified Sine Wave: stepped waveform, can damage electronics, avoid. Inverter-Charger (Combi): pure sine + multi-stage charger + shore power passthrough. Inverter cables carry very high current — 1000W at 12V = 83A." buildContext={buildCtx.ready ? buildCtx : null} pageId="electrical-basics" sectionId="s2-inverters" />
        <SectionFeedback page="electrical-basics" sectionId="ch2-components" sectionLabel="Core Components" theme="light" />
        <SectionNotes page="electrical-basics" pageLabel="Electrical 101" sectionId="ch2-components" sectionLabel="Core Components" theme="light" />
      </section>

      {/* ── CABLE SIZING ── */}
      <section id="s1-cable-sizing" className="py-10 border-b border-surface-border">
        <SectionReadMark isRead={readSections.has("s1-cable-sizing")} className="text-2xl font-black text-ink mb-2">Cable Sizing — How to Pick the Right Wire</SectionReadMark>
        <p className="text-ink-muted text-sm leading-relaxed mb-6">The most common cause of electrical fires in off-grid builds is undersized cable. <GlossaryTerm term="Ampacity">Ampacity</GlossaryTerm> — the maximum current a cable can safely carry — depends on the cable's cross-section, insulation rating, and how it's installed.</p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          {[
            { icon: "ri-flashlight-line", color: "text-[var(--color-success)]", bg: "bg-[var(--color-success)]/10", border: "border-[var(--color-success)]/20", title: "Rule 1 — Size for Current", desc: "Calculate the current first: Amps = Watts ÷ Volts. A 1000W inverter on a 12V system draws 83A. Your cable must handle that current continuously without overheating." },
            { icon: "ri-ruler-line", color: "text-[var(--color-info)]", bg: "bg-[var(--color-info)]/10", border: "border-[var(--color-info)]/20", title: "Rule 2 — Size for Length", desc: "Longer cables have more resistance, which means more voltage drop and heat. Always factor in the full run length — both positive and negative combined." },
            { icon: "ri-temp-hot-line", color: "text-[var(--color-warning)]", bg: "bg-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]", title: "Rule 3 — Derate for Installation", desc: "A cable in free air carries more current than the same cable bundled with others, in conduit, or in a hot engine bay. Always apply derating factors for your actual installation." },
          ].map((r) => (
            <div key={r.title} className={`bg-white border ${r.border} rounded-xl p-5`}>
              <div className="flex items-center gap-3 mb-3">
                <div className={`w-8 h-8 flex items-center justify-center ${r.bg} rounded-lg border ${r.border}`}><i className={`${r.icon} ${r.color} text-sm`} /></div>
                <h3 className="text-sm font-bold text-ink">{r.title}</h3>
              </div>
              <p className="text-xs text-ink-muted leading-relaxed">{r.desc}</p>
            </div>
          ))}
        </div>
        <div className="flex items-center gap-4 bg-white border border-surface-border rounded-xl p-4 mb-6">
          <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "var(--color-learn-10)" }}>
            <i className="ri-calculator-line" style={{ color: "var(--color-learn)" }} />
          </div>
          <div className="flex-1">
            <p className="text-sm font-semibold text-ink">Use the Cable &amp; Fuse Checker</p>
            <p className="text-xs text-ink-muted mt-0.5">Select your installation method and cable type — the calculator applies the correct derating automatically.</p>
          </div>
          <Link to="/cable-checker" className="flex items-center gap-1.5 text-white text-xs font-semibold px-4 py-2 rounded-full transition-opacity hover:opacity-80 cursor-pointer whitespace-nowrap flex-shrink-0" style={{ background: "var(--color-learn)" }}>
            Open Cable Checker <i className="ri-arrow-right-line" />
          </Link>
        </div>
        <AskCommunityShortcut sectionLabel="Cable Sizing" tag="Cable Sizing" />
        <div className="mt-4">
          <InlineCommunityQA topic="cable sizing" tags={["cable", "wire", "AWG"]} limit={2} />
        </div>
        <div className="mt-3">
          <InlineHandoffChips
            actions={[
              { to: "support", label: "Cable issues", icon: "ri-error-warning-line", context: { category: "wiring" } },
              { to: "community", label: "Ask about cables", icon: "ri-question-answer-line", context: { query: "cable sizing help" } },
            ]}
          />
        </div>
        <LearnAIPanel sectionTitle="Cable Sizing" sectionContent="Three rules: 1) Size for current — Amps = Watts ÷ Volts. 2) Size for length — longer cables have more resistance and voltage drop. 3) Derate for installation — free air (×1.0), conduit (×0.80), bundled (×0.70), engine bay (×0.60), in insulation (×0.50). CCA cable has 60% of copper's conductivity and is a fire risk." buildContext={buildCtx.ready ? buildCtx : null} pageId="electrical-basics" sectionId="s1-cable-sizing" />
      </section>

      {/* ── FUSE TYPES ── */}
      <section id="s1-fuses" className="py-10 border-b border-surface-border">
        <SectionReadMark isRead={readSections.has("s1-fuses")} className="text-2xl font-black text-ink mb-2">Fuse Types — Which One Goes Where</SectionReadMark>
        <p className="text-ink-muted text-sm leading-relaxed mb-8">Not all fuses are the same. Each type has a different current range, blow speed, and job in the system.</p>
        <div className="space-y-4 mb-8">
          {[
            { name: "Blade Fuse (ATO / ATC / Mini)", range: "5A – 40A", color: "text-[var(--color-warning)]", border: "border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]", bg: "bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]", icon: "ri-flashlight-line", where: "Branch circuits — lights, fans, USB chargers, water pumps", desc: "The small coloured fuses you see in car fuse boxes. Cheap, widely available, and easy to replace. Use these for any low-current branch circuit in your system.", tip: "Always size to the cable, not the load. A 10A cable gets a 10A fuse — even if the device only draws 3A.", notFor: "Never use blade fuses on high-current runs (inverter, battery main)." },
            { name: "MIDI Fuse", range: "30A – 200A", color: "text-[var(--color-success)]", border: "border-[var(--color-success)]/20", bg: "bg-[var(--color-success)]/8", icon: "ri-shield-line", where: "Mid-range runs — MPPT controller feed, DC-DC charger, distribution panel feed", desc: "A step up from blade fuses. MIDI fuses handle higher currents and are commonly used for charge controller cables and DC-DC charger feeds.", tip: "MIDI fuses are a good choice for your MPPT controller's battery cable — typically 40A–80A.", notFor: null },
            { name: "ANL Fuse", range: "60A – 750A", color: "text-[var(--color-warning)]", border: "border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]", bg: "bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]", icon: "ri-shield-check-line", where: "Main battery fuse for lead-acid (AGM/flooded) systems", desc: "A large, flat fuse that sits in a bolt-down ANL fuse holder. Semi-slow blow — designed to handle the surge currents of lead-acid batteries.", tip: "ANL fuses are fine for AGM systems. They're the most common main fuse in van builds using lead-acid batteries.", notFor: null },
            { name: "Class T Fuse", range: "60A – 400A", color: "text-[var(--color-danger)]", border: "border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]", bg: "bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]", icon: "ri-error-warning-line", where: "Main battery fuse — mandatory for LiFePO4 main battery cables", desc: "A fast-blow fuse specifically designed for high-fault-current DC systems. Clears in microseconds — fast enough to interrupt the enormous fault currents a LiFePO4 battery can deliver on the main battery cable.", tip: "Littelfuse KLKD series is the most common Class T fuse used in van and RV builds. Install within 178–300mm of the battery positive terminal (178mm / 7\" for marine per ABYC E-11, 300mm for land installations per AS/NZS 3000 / NEC 310).", notFor: null },
          ].map((f) => (
            <div key={f.name} className={`${f.bg} border ${f.border} rounded-xl p-5`}>
              <div className="flex items-start gap-4">
                <div className={`w-10 h-10 flex items-center justify-center ${f.bg} border ${f.border} rounded-xl flex-shrink-0`}><i className={`${f.icon} ${f.color} text-base`} /></div>
                <div>
                  <div className="flex items-center gap-3 flex-wrap mb-1">
                    <h3 className={`text-sm font-bold ${f.color}`}>{f.name}</h3>
                    <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${f.bg} ${f.border} ${f.color}`}>{f.range}</span>
                  </div>
                  <p className={`text-[10px] font-semibold uppercase tracking-wider ${f.color} opacity-70 mb-2`}>{f.where}</p>
                  <p className="text-xs text-ink-muted leading-relaxed mb-3">{f.desc}</p>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="flex items-start gap-2 bg-white border border-surface-border rounded-lg px-3 py-2 flex-1">
                      <i className="ri-lightbulb-line text-[var(--color-warning)] text-xs flex-shrink-0 mt-0.5" />
                      <p className="text-xs text-ink-muted leading-relaxed">{f.tip}</p>
                    </div>
                    {f.notFor && (
                      <div className="flex items-start gap-2 bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] rounded-lg px-3 py-2 flex-1">
                        <i className="ri-close-circle-line text-[var(--color-danger)] text-xs flex-shrink-0 mt-0.5" />
                        <p className="text-xs text-[var(--color-danger)] leading-relaxed">{f.notFor}</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
        <Tip><strong className="text-ink">The rule:</strong> Use a <GlossaryTerm term="Class T">Class T fuse</GlossaryTerm> on the main battery cable for any <GlossaryTerm term="LiFePO4">LiFePO4</GlossaryTerm> battery. Use an <GlossaryTerm term="ANL">ANL fuse</GlossaryTerm> on the main battery cable for <GlossaryTerm term="AGM">AGM</GlossaryTerm>. For branch circuits (MPPT, DC-DC, lights, etc.), use blade, MIDI, ANL or Mega fuses sized to the cable&apos;s <GlossaryTerm term="Ampacity">ampacity</GlossaryTerm>, not the device&apos;s draw.</Tip>
        <AskCommunityShortcut sectionLabel="Fuse Types" tag="Fuses" />
        <div className="mt-4">
          <InlineCommunityQA topic="fuses" tags={["fuse", "Class T", "ANL"]} limit={2} />
        </div>
        <div className="mt-3">
          <InlineHandoffChips
            actions={[
              { to: "support", label: "Fuse fault codes", icon: "ri-error-warning-line", context: { category: "fuses" } },
              { to: "community", label: "Ask about fuses", icon: "ri-question-answer-line", context: { query: "fuse sizing help" } },
            ]}
          />
        </div>
        <LearnAIPanel sectionTitle="Fuse Types" sectionContent="Blade Fuse (ATO/ATC/Mini): 5-40A, branch circuits only. MIDI Fuse: 30-200A, mid-range runs like MPPT and DC-DC. ANL Fuse: 60-750A, main battery fuse for lead-acid. Class T Fuse: 60-400A, mandatory for main battery cables on LiFePO4 systems — fast-blow, clears in microseconds. Branch circuits on lithium do NOT require Class T. Size all fuses to cable ampacity, not device draw. Place main battery fuse within 150–300mm of battery positive (150mm marine/ABYC, 300mm land per AS/NZS 3000 / NEC 310)." buildContext={buildCtx.ready ? buildCtx : null} pageId="electrical-basics" sectionId="s1-fuses" />
      </section>

      {/* ── DESIGN ORDER ── */}
      <section id="s1-design-order" className="py-10 border-b border-surface-border">
        <SectionReadMark isRead={readSections.has("s1-design-order")} className="text-2xl font-black text-ink mb-2">Fuse &amp; Cable — The Right Design Order</SectionReadMark>
        <p className="text-ink-muted text-sm leading-relaxed mb-4">The most common mistake in DC wiring: picking a cable, then picking a fuse that fits. That&apos;s backwards — and it leads to undersized protection.</p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          {[
            { step: "1", label: "Calculate the load (Ib)", icon: "ri-calculator-line", color: "text-[var(--color-info)]", desc: "How much current will actually flow? Not what the battery CAN deliver — what your loads WILL draw. Inverter watts ÷ battery voltage ÷ efficiency + DC load amps." },
            { step: "2", label: "Size the fuse (In)", icon: "ri-shield-flash-line", color: "text-[var(--color-danger)]", desc: "In ≥ Ib × 1.25 for continuous loads per NEC 210.20 / AS/NZS 3000 Cl 2.5. Pick the nearest standard fuse size — you can go slightly under if it&apos;s closer. The 1.25× IS the fuse rule." },
            { step: "3", label: "Select the cable (Iz)", icon: "ri-git-branch-line", color: "text-[var(--color-success)]", desc: "Cable ampacity Iz ≥ fuse rating In. Then check voltage drop at Ib — in 12V systems, voltage drop almost always forces a larger cable than thermal ampacity alone." },
          ].map((s) => (
            <div key={s.step} className="bg-white border border-surface-border rounded-xl p-5">
              <div className="flex items-center gap-3 mb-3">
                <span className={`text-2xl font-black opacity-20 ${s.color}`}>{s.step}</span>
                <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "var(--color-surface-subtle)" }}>
                  <i className={`${s.icon} ${s.color} text-sm`} />
                </div>
              </div>
              <h4 className={`text-sm font-bold ${s.color} mb-2`}>{s.label}</h4>
              <p className="text-xs text-ink-muted leading-relaxed">{s.desc}</p>
            </div>
          ))}
        </div>
        <div className="rounded-xl p-4 mb-4" style={{ background: "color-mix(in srgb, var(--color-warning) 5%, transparent)", border: "1px solid color-mix(in srgb, var(--color-warning) 15%, transparent)" }}>
          <p className="text-xs font-bold mb-2 text-ink">Worked Example — 2000W Inverter, 12V LiFePO4</p>
          <div className="space-y-1.5 text-xs font-mono text-ink-muted">
            <p>Ib = 2000W ÷ 12V ÷ 0.916 = <strong className="text-ink">182A</strong> (inverter DC draw, 91.6% efficiency)</p>
            <p>Ib = 182A + 15A DC loads = <strong className="text-ink">197A</strong> (total demand)</p>
            <p>In = 197 × 1.25 = 246A → nearest standard Class T = <strong style={{ color: "var(--color-danger)" }}>250A fuse</strong> (1.1% below, well within 5% tolerance)</p>
            <p>Cable Iz ≥ 250A → select 120mm² (264A rated, bundled)</p>
            <p>Vdrop at Ib = 197A, 2m round-trip, 120mm² = 0.60V (<strong style={{ color: "var(--color-warning)" }}>5.0% — marginal for 12V</strong>)</p>
            <p>Upsize → 185mm² = 0.39V → (<strong style={{ color: "var(--color-success)" }}>3.3% — compliant</strong>)</p>
          </div>
        </div>
        <Tip>The 1.25× multiplier (NEC 210.20 / AS/NZS 3000 Cl 2.5) IS the fuse sizing rule — not an extra safety margin on top of another. Load gets ×1.25 once. Pick nearest standard fuse size (allowing up to 5% below if closer). Cable must carry at least that fuse rating. Voltage drop is checked separately at Ib.</Tip>
        <AskCommunityShortcut sectionLabel="Design Order" tag="Sizing" />
      </section>

      {/* ── SYSTEM DESIGN ── */}
      <section id="s3-sizing" className="py-10 border-b border-surface-border">
        <SectionReadMark isRead={readSections.has("s3-sizing")} className="text-2xl font-black text-ink mb-2">Sizing Your System</SectionReadMark>
        <p className="text-ink-muted text-sm leading-relaxed mb-8">System sizing is a step-by-step process. Work through these steps in order — each one feeds into the next.</p>
        <div className="space-y-4">
          {[
            { step: "01", color: "var(--color-learn)", title: "Calculate Your Daily Energy Load", desc: "List every electrical device you'll use. For each one, write down its wattage and how many hours per day you'll run it. Multiply to get Wh/day. Add them all up.", example: "Fridge 50W × 24h = 1,200Wh. Lights 20W × 5h = 100Wh. Laptop 60W × 4h = 240Wh. Total = 1,540Wh/day." },
            { step: "02", color: "#b45309", title: "Find Your Peak Sun Hours", desc: "Look up the average peak sun hours for your location and the season you'll be using the system most. Use a conservative (lower) figure to avoid undersizing.", example: "Australia (QLD/WA): ~5–6h · Southern Europe: ~4–5h · UK/Northern Europe: ~1.5–3h · USA Southwest: ~5–7h" },
            { step: "03", color: "#ca8a04", title: "Size Your Solar Array", desc: "Divide your daily Wh by your peak sun hours, then multiply by 1.25 for real-world losses.", example: "1,540Wh ÷ 6 hours × 1.25 = 321W minimum. Round up to the next standard size — 400W (2× 200W panels)." },
            { step: "04", color: "#0284c7", title: "Size Your Battery Bank", desc: "Decide how many days of autonomy you need. Divide your daily Wh by your battery's usable DoD.", example: "2 days autonomy, LiFePO4 at 80% DoD: (1,540 × 2) ÷ 0.80 = 3,850Wh. At 24V: 3,850 ÷ 24 = 160Ah." },
            { step: "05", color: "#7c3aed", title: "Size Your Charge Controller", desc: "Use the formula: (Total Panel Watts ÷ Battery Voltage) × 1.25. Round up to the next standard controller size.", example: "400W ÷ 24V × 1.25 = 20.8A. Use a 30A MPPT controller." },
            { step: "06", color: "#059669", title: "Size Your Cables & Fuses", desc: "Every cable run needs to be sized for the maximum current it will carry. Use our Wire Calculator — don't guess.", example: "Battery to inverter: 1000W ÷ 12V = 83A. With 1.25 safety factor = 100A. Use 10mm² cable, fused at 120A within 300mm of the battery (178mm / 7\" for marine per ABYC E-11, 300mm for land per AS/NZS 3000 / NEC 310)." },
          ].map((s) => (
            <div key={s.step} className="bg-white border border-surface-border rounded-xl p-5">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0 text-sm font-black" style={{ backgroundColor: `${s.color}15`, border: `1px solid ${s.color}35`, color: s.color }}>{s.step}</div>
                <div className="flex-1">
                  <h4 className="text-sm font-bold text-ink mb-2">{s.title}</h4>
                  <p className="text-xs text-ink-muted leading-relaxed mb-2">{s.desc}</p>
                  <div className="bg-surface-subtle border border-surface-border rounded-lg p-3 text-xs text-ink-muted leading-relaxed font-mono">{s.example}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
        <TryInCalculator tool="setup-guide" label="Use My Systems to do this for you" description="Our guided wizard walks through every sizing step and does all the maths automatically." />
        <AskCommunityShortcut sectionLabel="System Sizing" tag="Sizing" />
        <div className="mt-4">
          <InlineCommunityQA topic="system sizing" tags={["sizing", "battery bank", "solar array"]} limit={2} />
        </div>
        <div className="mt-3">
          <InlineHandoffChips
            actions={[
              { to: "support", label: "Sizing help", icon: "ri-customer-service-2-line", context: { category: "sizing" } },
              { to: "travel", label: "Size for trip", icon: "ri-road-map-line", context: { location: "Byron Bay" } },
              { to: "community", label: "Ask community", icon: "ri-question-answer-line", context: { query: "system sizing help" } },
            ]}
          />
        </div>
        <LearnAIPanel sectionTitle="Sizing Your System" sectionContent="6-step process: 1) Calculate daily energy load — list all devices, Watts × hours. 2) Find peak sun hours for your location. 3) Size solar: (Daily Wh ÷ PSH) × 1.25. 4) Size battery: (Daily Wh × Autonomy) ÷ (Voltage × DoD). 5) Size MPPT: (Panel Watts ÷ Battery Voltage) × 1.25. 6) Size cables and fuses for max current." buildContext={buildCtx.ready ? buildCtx : null} pageId="electrical-basics" sectionId="s3-sizing" />
        <SectionFeedback page="electrical-basics" sectionId="ch3-design" sectionLabel="System Design & Installation" theme="light" />
        <SectionNotes page="electrical-basics" pageLabel="Electrical 101" sectionId="ch3-design" sectionLabel="System Design & Installation" theme="light" />
      </section>

      {/* ── COMMON MISTAKES ── */}
      <section id="common-mistakes" className="py-10 border-b border-surface-border">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-9 h-9 flex items-center justify-center bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] rounded-xl flex-shrink-0">
            <i className="ri-error-warning-line text-[var(--color-danger)] text-base" />
          </div>
          <h2 className="text-2xl font-black text-ink">Common Beginner Mistakes</h2>
        </div>
        <p className="text-ink-muted text-sm leading-relaxed mb-8 max-w-2xl">These are the mistakes that show up again and again in off-grid builds — some are just expensive, some are genuinely dangerous.</p>
        <div className="space-y-3">
          {COMMON_MISTAKES.map((m) => {
            const cfg = severityConfig[m.severity as keyof typeof severityConfig];
            const isOpen = expandedMistake === m.id;
            return (
              <div key={m.id} className="rounded-xl overflow-hidden transition-all" style={{ background: cfg.bg, border: `1px solid ${cfg.border}` }}>
                <button onClick={() => setExpandedMistake(isOpen ? null : m.id)} className="w-full flex items-start gap-4 px-5 py-4 text-left cursor-pointer hover:bg-black/[0.02] transition-colors">
                  <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0 mt-0.5" style={{ background: cfg.bg, border: `1px solid ${cfg.border}` }}>
                    <i className={`${m.icon} text-sm`} style={{ color: cfg.badgeText }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border" style={{ background: cfg.badge, borderColor: cfg.badgeBorder, color: cfg.badgeText }}>{cfg.label}</span>
                    </div>
                    <p className="text-sm font-bold text-ink">{m.title}</p>
                    <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">{m.short}</p>
                  </div>
                  <div className="w-5 h-5 flex items-center justify-center flex-shrink-0 mt-1">
                    <i className={`text-ink-faint text-sm transition-transform ${isOpen ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"}`} />
                  </div>
                </button>
                {isOpen && (
                  <div className="px-5 pb-5 border-t border-surface-border">
                    <p className="text-sm text-ink-muted leading-relaxed pt-4 mb-4">{m.detail}</p>
                    <div className="flex items-start gap-3 bg-white border border-surface-border rounded-xl p-4">
                      <div className="w-7 h-7 flex items-center justify-center bg-[color-mix(in_srgb,var(--color-success)_20%,transparent)] rounded-lg flex-shrink-0">
                        <i className={`${m.fixIcon} text-[var(--color-success)] text-xs`} />
                      </div>
                      <div className="flex-1">
                        <p className="text-xs font-semibold text-[var(--color-success)] mb-1">The Fix</p>
                        <p className="text-xs text-ink-muted leading-relaxed">{m.fix}</p>
                      </div>
                      {m.fixLink && (
                        <Link to={m.fixLink} className="flex items-center gap-1 text-xs text-[var(--color-success)] hover:text-[color-mix(in_srgb,var(--color-success)_70%,transparent)] transition-colors cursor-pointer whitespace-nowrap flex-shrink-0">
                          Open <i className="ri-arrow-right-line text-xs" />
                        </Link>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <SectionFeedback page="electrical-basics" sectionId="common-mistakes" sectionLabel="Common Mistakes" theme="light" />
        <SectionNotes page="electrical-basics" pageLabel="Electrical 101" sectionId="common-mistakes" sectionLabel="Common Mistakes" theme="light" />
      </section>

      {/* ── FAQs ── */}
      <section id="faqs-basics" className="py-10 border-b border-surface-border">
        <h2 className="text-2xl font-black text-ink mt-2 mb-8">Beginner FAQs</h2>
        <div className="space-y-3">
          {FAQS.map((faq, i) => (
            <div key={i} className="bg-white border border-surface-border rounded-xl overflow-hidden">
              <button onClick={() => setOpenFaq(openFaq === i ? null : i)} className="w-full flex items-center gap-4 px-5 py-4 text-left cursor-pointer hover:bg-surface-subtle transition-colors">
                <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "var(--color-learn-10)" }}>
                  <i className="ri-question-line text-xs" style={{ color: "var(--color-learn)" }} />
                </div>
                <p className="text-sm font-semibold text-ink flex-1">{faq.q}</p>
                <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
                  <i className={`text-ink-faint text-sm transition-transform ${openFaq === i ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"}`} />
                </div>
              </button>
              {openFaq === i && (
                <div className="px-5 pb-5 border-t border-surface-border">
                  <p className="text-sm text-ink-muted leading-relaxed pt-4">{faq.a}</p>
                </div>
              )}
            </div>
          ))}
        </div>
        <SectionFeedback page="electrical-basics" sectionId="faqs-basics" sectionLabel="Beginner FAQs" theme="light" />
      </section>

      {/* ── What's Next ── */}
      <section className="py-10">
        <h2 className="text-xl font-black text-ink mb-6">What&apos;s Next?</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { icon: "ri-microscope-line", color: "var(--color-learn)", title: "Electrical Deep Dive", desc: "Go deeper on wiring standards, BMS configuration, and advanced system design.", to: "/electrical-deep-dive", cta: "Read Deep Dive" },
            { icon: "ri-calculator-line", color: "var(--color-build)", title: "Cable & Fuse Checker", desc: "Get the correct cable size, fuse rating, and voltage drop for every circuit in your build.", to: "/cable-checker", cta: "Open Checker" },
            { icon: "ri-stack-line", color: "var(--color-connect)", title: "My Systems", desc: "Define your system, add location profiles, and get compatibility analysis.", to: "/my-systems", cta: "Open My Systems" },
          ].map((item) => (
            <div key={item.title} className="bg-white border border-surface-border rounded-xl p-5 flex flex-col">
              <div className="w-10 h-10 flex items-center justify-center rounded-xl mb-4 flex-shrink-0" style={{ backgroundColor: `${item.color}15`, border: `1px solid ${item.color}30` }}>
                <i className={`${item.icon} text-base`} style={{ color: item.color }} />
              </div>
              <h3 className="text-sm font-bold text-ink mb-2">{item.title}</h3>
              <p className="text-xs text-ink-muted leading-relaxed flex-1 mb-4">{item.desc}</p>
              <Link to={item.to} className="flex items-center justify-between w-full px-4 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap" style={{ backgroundColor: `${item.color}12`, border: `1px solid ${item.color}30`, color: item.color }}>
                {item.cta}
                <i className="ri-arrow-right-line text-xs" />
              </Link>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
