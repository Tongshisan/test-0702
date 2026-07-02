import { useState, useMemo, useEffect } from "react";
import { recordToolVisit } from "@/hooks/useRecentTools";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import PageShell from "@/components/feature/PageShell";
import PageSEO from "@/components/base/PageSEO";
import { usePageHelp } from "@/contexts/PageHelpContext";
import CalculatorStatusBanner from "@/components/feature/CalculatorStatusBanner";
import RelatedToolsStrip from "@/components/feature/RelatedToolsStrip";
import SaveResultToSystemV2 from "@/components/feature/SaveResultToSystemV2";
import SystemContextBanner, { type SystemContext } from "@/components/feature/SystemContextBanner";
import { safeParseJson } from "@/lib/safeStorage";

// ── Types ─────────────────────────────────────────────────────────────────────
type Ecosystem = "victron" | "renogy" | "redarc" | "growatt" | "mixed" | "none";
type Budget = "budget" | "mid" | "premium";
type Connectivity = "bluetooth" | "wifi" | "display" | "cloud";
type UseCase = "van" | "boat" | "cabin" | "4wd";

interface MonitoringProduct {
  id: string;
  brand: string;
  model: string;
  tier: "basic" | "hub" | "cloud";
  price: string;
  priceNote: string;
  icon: string;
  tagline: string;
  features: string[];
  bestFor: string;
  ecosystems: Ecosystem[];
  connectivity: Connectivity[];
  pros: string[];
  cons: string[];
  useCases: UseCase[];
  budgetTier: Budget;
  score?: number;
}

// ── Product database ──────────────────────────────────────────────────────────
const PRODUCTS: MonitoringProduct[] = [
  {
    id: "victron-bmv-712",
    brand: "Victron Energy",
    model: "BMV-712 Smart",
    tier: "basic",
    price: "~$120–$160",
    priceNote: "AUD",
    icon: "ri-dashboard-line",
    tagline: "Best standalone battery monitor — works with any brand",
    features: ["State of charge %", "Voltage + current", "Time to go", "Bluetooth to VictronConnect app", "Works with any battery brand"],
    bestFor: "Any build wanting accurate SOC without a hub",
    ecosystems: ["victron", "renogy", "redarc", "growatt", "mixed", "none"],
    connectivity: ["bluetooth"],
    pros: ["Works with any brand", "Accurate SOC", "Simple install", "No subscription"],
    cons: ["Phone only — no display", "No remote monitoring"],
    useCases: ["van", "boat", "cabin", "4wd"],
    budgetTier: "mid",
  },
  {
    id: "renogy-shunt",
    brand: "Renogy",
    model: "500A Battery Monitor",
    tier: "basic",
    price: "~$40–$60",
    priceNote: "AUD",
    icon: "ri-dashboard-line",
    tagline: "Budget shunt monitor with small display",
    features: ["State of charge %", "Voltage + current", "Small LCD display", "Works with any battery brand"],
    bestFor: "Budget builds wanting a basic display without Bluetooth",
    ecosystems: ["renogy", "mixed", "none"],
    connectivity: ["display"],
    pros: ["Very affordable", "Physical display", "No app needed"],
    cons: ["No Bluetooth", "Basic display", "No remote access"],
    useCases: ["van", "4wd", "cabin"],
    budgetTier: "budget",
  },
  {
    id: "victron-cerbo",
    brand: "Victron Energy",
    model: "Cerbo GX",
    tier: "hub",
    price: "~$280–$350",
    priceNote: "AUD",
    icon: "ri-router-line",
    tagline: "Gold standard for Victron system monitoring",
    features: ["Connects all Victron components via VE.Direct/VE.Bus", "Local WiFi dashboard", "VRM portal (free cloud monitoring)", "Alerts + history", "Generator auto-start"],
    bestFor: "Full Victron builds — inverter + MPPT + battery all in one view",
    ecosystems: ["victron"],
    connectivity: ["wifi", "bluetooth", "cloud"],
    pros: ["Ties entire Victron system together", "Free VRM cloud portal", "Generator control"],
    cons: ["Victron-only for full integration", "Display sold separately"],
    useCases: ["van", "boat", "cabin", "4wd"],
    budgetTier: "premium",
  },
  {
    id: "renogy-one",
    brand: "Renogy",
    model: "ONE M1 Hub",
    tier: "hub",
    price: "~$180–$220",
    priceNote: "AUD",
    icon: "ri-router-line",
    tagline: "Renogy ecosystem hub with 7-inch touchscreen",
    features: ["Connects Renogy MPPT + battery + DC-DC", "7-inch touchscreen", "Bluetooth + WiFi", "Renogy DC Home app"],
    bestFor: "Renogy-heavy builds wanting a single dashboard",
    ecosystems: ["renogy"],
    connectivity: ["bluetooth", "wifi"],
    pros: ["Good value for Renogy builds", "Large touchscreen", "Easy setup"],
    cons: ["Renogy components only", "Limited third-party integration"],
    useCases: ["van", "4wd", "cabin"],
    budgetTier: "mid",
  },
  {
    id: "redarc-redvision",
    brand: "Redarc",
    model: "RedVision System Monitor",
    tier: "hub",
    price: "~$350–$450",
    priceNote: "AUD",
    icon: "ri-router-line",
    tagline: "Redarc Alpha ecosystem monitor — Australian-made",
    features: ["Connects Redarc Alpha BCDC + Manager30", "Colour touchscreen", "Battery, solar, alternator overview", "Australian support"],
    bestFor: "Redarc Alpha builds in 4WD/caravan setups",
    ecosystems: ["redarc"],
    connectivity: ["display"],
    pros: ["Purpose-built for Redarc", "Rugged", "Australian support"],
    cons: ["Redarc Alpha components only", "Expensive"],
    useCases: ["4wd"],
    budgetTier: "premium",
  },
  {
    id: "victron-cerbo-vrm",
    brand: "Victron Energy",
    model: "Cerbo GX + VRM Portal",
    tier: "cloud",
    price: "~$280–$350",
    priceNote: "AUD (VRM free)",
    icon: "ri-cloud-line",
    tagline: "Full remote monitoring — check your system from anywhere",
    features: ["Everything in Cerbo GX", "VRM portal — free remote access from any browser", "Historical data + graphs", "Email/SMS alerts", "API access"],
    bestFor: "Full-time van lifers, remote cabins, or anyone wanting remote visibility",
    ecosystems: ["victron"],
    connectivity: ["wifi", "bluetooth", "cloud"],
    pros: ["Free cloud portal", "Remote access anywhere", "Rich historical data"],
    cons: ["Victron ecosystem required", "Needs internet for remote access"],
    useCases: ["van", "boat", "cabin"],
    budgetTier: "premium",
  },
  {
    id: "growatt-shine",
    brand: "Growatt",
    model: "ShineServer + ShinePhone",
    tier: "cloud",
    price: "~$0",
    priceNote: "Free with Growatt inverter",
    icon: "ri-cloud-line",
    tagline: "Free cloud monitoring for Growatt inverters",
    features: ["Real-time inverter monitoring", "ShinePhone app", "Historical production data", "Remote parameter setting"],
    bestFor: "Growatt inverter builds wanting free cloud monitoring",
    ecosystems: ["growatt"],
    connectivity: ["wifi", "cloud"],
    pros: ["Free", "Easy setup", "Remote access"],
    cons: ["Growatt inverter only", "Limited battery monitoring"],
    useCases: ["cabin"],
    budgetTier: "budget",
  },
];

// ── Ecosystem labels ──────────────────────────────────────────────────────────
const ECOSYSTEM_LABELS: Record<Ecosystem, { label: string; color: string; icon: string; desc: string }> = {
  victron: { label: "Victron", color: "text-[#f97316]", icon: "ri-flashlight-line", desc: "Victron-dominant build" },
  renogy: { label: "Renogy", color: "text-[var(--color-info)]", icon: "ri-sun-line", desc: "Renogy-dominant build" },
  redarc: { label: "Redarc", color: "text-[var(--color-danger)]", icon: "ri-shield-check-line", desc: "Redarc Alpha build" },
  growatt: { label: "Growatt", color: "text-[var(--color-success)]", icon: "ri-building-line", desc: "Growatt inverter build" },
  mixed: { label: "Mixed brands", color: "text-[var(--color-warning)]", icon: "ri-shuffle-line", desc: "Multiple brands" },
  none: { label: "Not sure yet", color: "text-stone-500", icon: "ri-question-line", desc: "No preference" },
};

const TIER_CONFIG = {
  basic: { label: "Basic", sublabel: "Phone or display", icon: "ri-dashboard-line", color: "text-[var(--color-info)]", bg: "bg-[var(--color-info)]/8", border: "border-[var(--color-info)]/20" },
  hub: { label: "Hub", sublabel: "Local touchscreen", icon: "ri-router-line", color: "text-[#f97316]", bg: "bg-[var(--color-warning)]/8", border: "border-[var(--color-warning)]/20" },
  cloud: { label: "Cloud", sublabel: "Remote access", icon: "ri-cloud-line", color: "text-[var(--color-success)]", bg: "bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]" },
};

// ── Main page ─────────────────────────────────────────────────────────────────
export default function MonitoringSelectorPage() {
  const { clearHelp } = usePageHelp();
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    recordToolVisit("/monitoring-selector");
    return () => clearHelp();
  }, [clearHelp]);

  // Check if user has completed AhaWizard (has a guest preview or real system)
  const hasWizardData = (() => {
    try {
      return sessionStorage.getItem("guest_preview_system") !== null ||
        (localStorage.getItem("offgrid_systems_v2") !== null &&
          safeParseJson(localStorage.getItem("offgrid_systems_v2"), [] as unknown[]).length > 0);
    } catch { return false; }
  })();

  const [ecosystem, setEcosystem] = useState<Ecosystem>("none");
  const [budget, setBudget] = useState<Budget>("mid");
  const [useCase, setUseCase] = useState<UseCase>("van");
  const [wantCloud, setWantCloud] = useState(false);
  const [wantDisplay, setWantDisplay] = useState(false);
  const [systemApplied, setSystemApplied] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const handleUseSystem = (ctx: SystemContext) => {
    if (ctx.setupType) {
      const map: Record<string, UseCase> = { van: "van", boat: "boat", cabin: "cabin", "4wd": "4wd", caravan: "4wd" };
      setUseCase(map[ctx.setupType] ?? "van");
    }
    setSystemApplied(true);
  };

  const recommendations = useMemo(() => {
    return PRODUCTS.map((p) => {
      let score = 0;

      // Ecosystem match
      if (ecosystem === "none" || p.ecosystems.includes(ecosystem)) score += 30;
      else if (p.ecosystems.includes("mixed")) score += 10;

      // Budget match
      if (budget === "budget" && p.budgetTier === "budget") score += 20;
      else if (budget === "mid" && (p.budgetTier === "mid" || p.budgetTier === "budget")) score += 20;
      else if (budget === "premium") score += 20;

      // Use case match
      if (p.useCases.includes(useCase)) score += 20;

      // Cloud preference
      if (wantCloud && p.connectivity.includes("cloud")) score += 15;
      else if (!wantCloud && !p.connectivity.includes("cloud")) score += 5;

      // Display preference
      if (wantDisplay && p.connectivity.includes("display")) score += 10;

      return { ...p, score };
    }).sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  }, [ecosystem, budget, useCase, wantCloud, wantDisplay]);

  const topPick = recommendations[0];
  const selectedProduct = PRODUCTS.find((p) => p.id === selectedId);

  const resultSummary = selectedProduct
    ? `Monitoring Selection: ${selectedProduct.brand} ${selectedProduct.model} (${TIER_CONFIG[selectedProduct.tier].label} tier). ${selectedProduct.tagline}. Price: ${selectedProduct.price} ${selectedProduct.priceNote}.`
    : topPick
    ? `Monitoring Recommendation: ${topPick.brand} ${topPick.model} (${TIER_CONFIG[topPick.tier].label} tier). ${topPick.tagline}.`
    : "";

  return (
    <PageShell
      seoTitle="Monitoring System Selector | DIY Off-Grid Advisor"
      seoDescription="Find the right monitoring system for your off-grid solar build. Answer a few questions about your ecosystem, budget, and use case to get personalised recommendations."
      seoKeywords="off-grid monitoring selector, battery monitor, Victron Cerbo GX, BMV-712, Renogy ONE, solar monitoring system"
      canonical="/monitoring-selector"
    >
        {/* Header */}
        <div className="relative border-b py-10 px-6 overflow-hidden" style={{ background: "linear-gradient(to bottom, #f0ece4, #f8f6f1)", borderColor: "#e0dbd0" }}>
          <div className="max-w-4xl mx-auto relative z-10">
            <div className="flex items-center gap-3 mb-3">
              <Link to="/" className="text-xs cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>Home</Link>
              <i className="ri-arrow-right-s-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
              <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>Tools</span>
              <i className="ri-arrow-right-s-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
              <span className="text-[#f97316] text-xs font-semibold">Monitoring Selector</span>
            </div>
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "rgba(249,115,22,0.12)", border: "1px solid rgba(249,115,22,0.25)" }}>
                <i className="ri-bar-chart-2-line text-[#f97316] text-lg" />
              </div>
              <h1 className="text-3xl md:text-4xl font-extrabold" style={{ color: "var(--color-ink)" }}>Monitoring System Selector</h1>
            </div>
            <p className="text-sm max-w-xl leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              Find the right monitoring setup for your build. Monitoring is brand and product specific — we match recommendations to your ecosystem, budget, and use case.
            </p>
            <div className="flex items-center gap-2 mt-3 flex-wrap">
              <span className="text-[10px] px-2.5 py-1 rounded-full font-bold border" style={{ background: "rgba(16,185,129,0.1)", borderColor: "rgba(16,185,129,0.25)", color: "#059669" }}>Free Tool</span>
              <span className="text-[10px] px-2.5 py-1 rounded-full font-semibold border" style={{ background: "#f0ece4", borderColor: "#e0dbd0", color: "#7a8a7c" }}>Ecosystem-Aware</span>
              <span className="text-[10px] px-2.5 py-1 rounded-full font-semibold border" style={{ background: "#f0ece4", borderColor: "#e0dbd0", color: "#7a8a7c" }}>Brand-Specific</span>
            </div>
          </div>
        </div>

        <div className="max-w-4xl mx-auto px-4 md:px-6 py-8">
          {/* Smart nudge — wizard first, then sample dashboard */}
          {!hasWizardData && (
            <div className="mb-6 flex items-start gap-4 p-4 rounded-2xl border" style={{ background: "rgba(249,115,22,0.04)", borderColor: "rgba(249,115,22,0.25)" }}>
              <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(249,115,22,0.12)" }}>
                <i className="ri-magic-line text-[#f97316] text-lg" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Size your system first — then pick your monitoring</p>
                <p className="text-xs leading-relaxed mb-3" style={{ color: "var(--color-ink-muted)" }}>Monitoring recommendations are most useful once you know your component ecosystem (Victron, Renogy, etc.). Run the 60-second wizard to size your system, then come back here.</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => navigate("/new-rig")}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                    style={{ background: "var(--color-primary)" }}
                  >
                    <i className="ri-magic-line" />Size My System — 60 Seconds
                  </button>
                  <button
                    onClick={() => navigate("/rigs")}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                    style={{ background: "rgba(249,115,22,0.1)", border: "1px solid rgba(249,115,22,0.25)", color: "#f97316" }}
                  >
                    <i className="ri-dashboard-line" />See Sample Dashboard
                  </button>
                </div>
              </div>
            </div>
          )}
          {hasWizardData && (
            <div className="mb-6 flex items-center gap-3 p-4 rounded-2xl border" style={{ background: "rgba(34,197,94,0.04)", borderColor: "rgba(34,197,94,0.2)" }}>
              <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(34,197,94,0.12)" }}>
                <i className="ri-checkbox-circle-line text-[var(--color-success)] text-base" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>System data found — recommendations are personalised to your build</p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Select your component ecosystem below to get the best match.</p>
              </div>
              <button
                onClick={() => navigate("/rigs")}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap flex-shrink-0"
                style={{ background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.2)", color: "#16a34a" }}
              >
                <i className="ri-dashboard-line" />View Dashboard
              </button>
            </div>
          )}
          <SystemContextBanner
            prefillFields={["setupType"]}
            onUseSystem={handleUseSystem}
            onStartFresh={() => setSystemApplied(false)}
            applied={systemApplied}
            applyLabel="Use my build type"
            accentColor="#f97316"
          />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left — filters */}
            <div className="space-y-5">
              {/* Ecosystem */}
              <div className="border rounded-2xl p-5" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
                <p className="text-xs font-bold uppercase tracking-widest mb-4" style={{ color: "var(--color-ink-faint)" }}>Your Component Ecosystem</p>
                <p className="text-[10px] mb-3 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                  Monitoring is tightly coupled to your component brands. Select the brand that dominates your build — inverter, MPPT, and battery.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.entries(ECOSYSTEM_LABELS) as [Ecosystem, typeof ECOSYSTEM_LABELS[Ecosystem]][]).map(([id, cfg]) => (
                    <button key={id} onClick={() => setEcosystem(id)}
                      className={`flex items-center gap-2 p-3 rounded-xl border transition-all cursor-pointer text-left ${ecosystem === id ? "border-[#f97316]/40 bg-[#f97316]/06" : ""}`}
                      style={ecosystem !== id ? { borderColor: "#e0dbd0", background: "#faf8f4" } : {}}>
                      <div className={`w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 ${ecosystem === id ? "bg-[#f97316]/15" : "bg-stone-100"}`}>
                        <i className={`${cfg.icon} text-sm ${ecosystem === id ? "text-[#f97316]" : ""}`} style={ecosystem !== id ? { color: "#a0a89e" } : {}} />
                      </div>
                      <div>
                        <p className={`text-xs font-bold ${ecosystem === id ? "text-[#f97316]" : ""}`} style={ecosystem !== id ? { color: "#1c2b1e" } : {}}>{cfg.label}</p>
                        <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{cfg.desc}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Budget */}
              <div className="border rounded-2xl p-5" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
                <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>Budget</p>
                <div className="flex gap-2">
                  {([
                    { id: "budget", label: "Budget", sub: "Under $100" },
                    { id: "mid", label: "Mid-Range", sub: "$100–$300" },
                    { id: "premium", label: "Premium", sub: "$300+" },
                  ] as const).map(({ id, label, sub }) => (
                    <button key={id} onClick={() => setBudget(id)}
                      className={`flex-1 py-2.5 rounded-xl border transition-all cursor-pointer text-center ${budget === id ? "border-[#f97316]/40 bg-[#f97316]/08" : ""}`}
                      style={budget !== id ? { borderColor: "#e0dbd0", background: "#faf8f4" } : {}}>
                      <p className={`text-xs font-bold ${budget === id ? "text-[#f97316]" : ""}`} style={budget !== id ? { color: "#1c2b1e" } : {}}>{label}</p>
                      <p className="text-[9px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>{sub}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Use case */}
              <div className="border rounded-2xl p-5" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
                <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>Build Type</p>
                <div className="grid grid-cols-2 gap-2">
                  {([
                    { id: "van", label: "Van / Campervan", icon: "ri-bus-line" },
                    { id: "4wd", label: "4WD / Caravan", icon: "ri-car-line" },
                    { id: "boat", label: "Boat / Marine", icon: "ri-ship-line" },
                    { id: "cabin", label: "Cabin / Off-Grid", icon: "ri-home-line" },
                  ] as const).map(({ id, label, icon }) => (
                    <button key={id} onClick={() => setUseCase(id)}
                      className={`flex items-center gap-2 p-3 rounded-xl border transition-all cursor-pointer ${useCase === id ? "border-[#f97316]/40 bg-[#f97316]/06" : ""}`}
                      style={useCase !== id ? { borderColor: "#e0dbd0", background: "#faf8f4" } : {}}>
                      <div className={`w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 ${useCase === id ? "bg-[#f97316]/15" : "bg-stone-100"}`}>
                        <i className={`${icon} text-sm ${useCase === id ? "text-[#f97316]" : ""}`} style={useCase !== id ? { color: "#a0a89e" } : {}} />
                      </div>
                      <p className={`text-xs font-semibold ${useCase === id ? "text-[#f97316]" : ""}`} style={useCase !== id ? { color: "#1c2b1e" } : {}}>{label}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Preferences */}
              <div className="border rounded-2xl p-5" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
                <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>Preferences</p>
                <div className="space-y-3">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <div className={`w-10 h-5 rounded-full transition-colors relative flex-shrink-0 ${wantCloud ? "bg-[#f97316]" : "bg-stone-200"}`}
                      onClick={() => setWantCloud((v) => !v)}>
                      <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${wantCloud ? "translate-x-5" : "translate-x-0.5"}`} />
                    </div>
                    <div>
                      <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>Remote / cloud monitoring</p>
                      <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Check your system from anywhere via app or browser</p>
                    </div>
                  </label>
                  <label className="flex items-center gap-3 cursor-pointer">
                    <div className={`w-10 h-5 rounded-full transition-colors relative flex-shrink-0 ${wantDisplay ? "bg-[#f97316]" : "bg-stone-200"}`}
                      onClick={() => setWantDisplay((v) => !v)}>
                      <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${wantDisplay ? "translate-x-5" : "translate-x-0.5"}`} />
                    </div>
                    <div>
                      <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>Physical display (no phone needed)</p>
                      <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>See data on a screen without opening an app</p>
                    </div>
                  </label>
                </div>
              </div>
            </div>

            {/* Right — recommendations */}
            <div className="space-y-4">
              {/* Top pick */}
              {topPick && (
                <div className="rounded-2xl border p-5 border-[#f97316]/30" style={{ background: "rgba(249,115,22,0.04)" }}>
                  <div className="flex items-center gap-2 mb-3">
                    <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-[#f97316]/15 text-[#f97316] border border-[#f97316]/25">TOP RECOMMENDATION</span>
                    <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full border ${TIER_CONFIG[topPick.tier].bg} ${TIER_CONFIG[topPick.tier].color} ${TIER_CONFIG[topPick.tier].border}`}>
                      {TIER_CONFIG[topPick.tier].label}
                    </span>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(249,115,22,0.12)" }}>
                      <i className={`${topPick.icon} text-[#f97316] text-lg`} />
                    </div>
                    <div className="flex-1">
                      <p className="text-base font-extrabold" style={{ color: "var(--color-ink)" }}>{topPick.brand} {topPick.model}</p>
                      <p className="text-xs italic mt-0.5" style={{ color: "var(--color-ink-muted)" }}>{topPick.tagline}</p>
                      <p className="text-sm font-bold text-[var(--color-success)] mt-1">{topPick.price} <span className="text-[10px] font-normal text-stone-400">{topPick.priceNote}</span></p>
                    </div>
                  </div>
                  <div className="mt-3 space-y-1">
                    {topPick.features.slice(0, 4).map((f, i) => (
                      <div key={i} className="flex items-start gap-1.5">
                        <i className="ri-check-line text-[var(--color-success)] text-xs flex-shrink-0 mt-0.5" />
                        <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{f}</p>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <div className="rounded-lg p-2.5 border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)]">
                      <p className="text-[9px] font-bold text-[var(--color-success)] mb-1">Pros</p>
                      {topPick.pros.slice(0, 2).map((p, i) => <p key={i} className="text-[9px] text-[var(--color-success)]">{p}</p>)}
                    </div>
                    <div className="rounded-lg p-2.5 border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)]">
                      <p className="text-[9px] font-bold text-[var(--color-danger)] mb-1">Cons</p>
                      {topPick.cons.slice(0, 2).map((c, i) => <p key={i} className="text-[9px] text-[var(--color-danger)]">{c}</p>)}
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Best for: {topPick.bestFor}</p>
                    <SaveResultToSystemV2
                      toolLabel="Monitoring Selector"
                      resultSummary={resultSummary}
                      writeBack={selectedProduct ? {
                        component: null,
                        payload: { brand: selectedProduct.brand, model: selectedProduct.model, tier: selectedProduct.tier, price: selectedProduct.price },
                        description: `${selectedProduct.brand} ${selectedProduct.model} (${TIER_CONFIG[selectedProduct.tier].label})`,
                      } : undefined}
                    />
                  </div>
                </div>
              )}

              {/* All recommendations */}
              <div className="border rounded-2xl p-5" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
                <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>All Options — Ranked for Your Build</p>
                <div className="space-y-2">
                  {recommendations.slice(0, 5).map((p, i) => {
                    const tierCfg = TIER_CONFIG[p.tier];
                    const isSelected = selectedId === p.id;
                    return (
                      <button key={p.id} onClick={() => setSelectedId(isSelected ? null : p.id)}
                        className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer ${isSelected ? "border-[#f97316]/40 bg-[#f97316]/06" : ""}`}
                        style={!isSelected ? { borderColor: "#e0dbd0", background: "#faf8f4" } : {}}>
                        <div className="flex items-start gap-3">
                          <div className={`w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 ${isSelected ? "bg-[#f97316]/15" : "bg-stone-100"}`}>
                            <i className={`${p.icon} text-sm ${isSelected ? "text-[#f97316]" : ""}`} style={!isSelected ? { color: "#a0a89e" } : {}} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                              {i === 0 && <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full bg-[#f97316]/15 text-[#f97316] border border-[#f97316]/25">BEST MATCH</span>}
                              <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded-full border ${tierCfg.bg} ${tierCfg.color} ${tierCfg.border}`}>{tierCfg.label}</span>
                              {p.connectivity.map((c) => (
                                <span key={c} className="text-[8px] px-1.5 py-0.5 rounded-full bg-stone-100 text-stone-500 border border-stone-200 capitalize">{c}</span>
                              ))}
                            </div>
                            <p className={`text-xs font-bold ${isSelected ? "text-[#f97316]" : ""}`} style={!isSelected ? { color: "#1c2b1e" } : {}}>{p.brand} {p.model}</p>
                            <p className="text-[9px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>{p.tagline}</p>
                            <p className="text-xs font-bold text-[var(--color-success)] mt-1">{p.price}</p>
                          </div>
                          <div className={`w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0 mt-1 ${isSelected ? "bg-[#f97316]" : "border border-stone-300"}`}>
                            {isSelected && <i className="ri-check-line text-white text-xs" />}
                          </div>
                        </div>

                        {isSelected && (
                          <div className="mt-3 pt-3 border-t" style={{ borderColor: "var(--color-surface-border)" }}>
                            <div className="space-y-1 mb-2">
                              {p.features.map((f, fi) => (
                                <div key={fi} className="flex items-start gap-1.5">
                                  <i className="ri-check-line text-[var(--color-success)] text-xs flex-shrink-0 mt-0.5" />
                                  <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{f}</p>
                                </div>
                              ))}
                            </div>
                            <p className="text-[10px] italic" style={{ color: "var(--color-ink-muted)" }}>Best for: {p.bestFor}</p>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Ecosystem note */}
              {ecosystem !== "none" && (
                <div className="border rounded-2xl p-4" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(249,115,22,0.1)" }}>
                      <i className={`${ECOSYSTEM_LABELS[ecosystem].icon} text-[#f97316] text-sm`} />
                    </div>
                    <div>
                      <p className="text-xs font-bold mb-1" style={{ color: "var(--color-ink)" }}>{ECOSYSTEM_LABELS[ecosystem].label} ecosystem note</p>
                      {ecosystem === "victron" && <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>Victron components connect via VE.Direct and VE.Bus. A Cerbo GX ties everything together and gives you free VRM cloud monitoring. This is the best monitoring setup available for off-grid.</p>}
                      {ecosystem === "renogy" && <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>Renogy components connect to the ONE M1 Hub. For a simpler option, the Renogy 500A shunt gives basic battery monitoring at low cost. The ONE M1 is only worth it if you have multiple Renogy components.</p>}
                      {ecosystem === "redarc" && <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>Redarc Alpha components connect to the RedVision monitor. Purpose-built for 4WD and caravan setups, Australian-made, and rugged. Only works with Redarc Alpha series components.</p>}
                      {ecosystem === "growatt" && <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>Growatt inverters include free ShineServer cloud monitoring. Add a Victron BMV-712 shunt for accurate battery state of charge — Growatt&apos;s own battery monitoring is limited.</p>}
                      {ecosystem === "mixed" && <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>Mixed brands mean no single hub covers everything. A Victron BMV-712 shunt works with any battery brand and gives accurate SOC via Bluetooth. Consider standardising on Victron for future components to unlock the Cerbo GX ecosystem.</p>}
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-3">
                <Link to="/rigs" className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-white text-sm font-bold whitespace-nowrap cursor-pointer" style={{ background: "var(--color-primary)" }}>
                  <i className="ri-stack-line" /> Component Wizard
                </Link>
                <Link to="/buyers-guide" className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl border text-sm font-semibold whitespace-nowrap cursor-pointer" style={{ borderColor: "#e0dbd0", color: "#5a6b5c" }}>
                  <i className="ri-price-tag-3-line" /> Buyer&apos;s Guide
                </Link>
              </div>
            </div>
          </div>

          {/* Education footer */}
          <div className="mt-8 border rounded-2xl p-5" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
            <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>Monitoring principles</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[
                { icon: "ri-bar-chart-2-line", text: "Monitoring is advisory — it doesn't affect component selection. Pick your components first, then choose how to monitor them." },
                { icon: "ri-battery-2-charge-line", text: "State of charge (SOC) is the most important metric. A shunt-based monitor is far more accurate than voltage-based SOC." },
                { icon: "ri-flashlight-line", text: "Victron products share the VE.Direct/VE.Bus ecosystem — mixing Victron components gives you free Cerbo GX integration." },
                { icon: "ri-cloud-line", text: "Cloud monitoring needs internet. For remote areas, local hub monitoring (Cerbo GX) works offline — VRM syncs when you get signal." },
              ].map((item, i) => (
                <div key={i} className="flex items-start gap-2.5">
                  <div className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <i className={`${item.icon} text-[10px] text-[#f97316]/60`} />
                  </div>
                  <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{item.text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="max-w-4xl mx-auto px-4 md:px-6 pb-8 flex flex-col gap-4">
          <CalculatorStatusBanner
            featureId="monitoring-selector"
            featureLabel="Monitoring System Selector"
            calculatorInput={{ ecosystem, budget, useCase, wantCloud, wantDisplay }}
            calculatorOutput={topPick ? { topPick: `${topPick.brand} ${topPick.model}`, tier: topPick.tier } : undefined}
            resultSummary={resultSummary}
          />
          <RelatedToolsStrip currentTool="monitoring-selector" relatedKeys={["component-wizard", "buyers-guide", "cable-checker", "battery-bank"]} />
        </div>
    </PageShell>
  );
}
