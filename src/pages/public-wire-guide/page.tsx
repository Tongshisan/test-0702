// ── Public Wire Guide — Shareable step-by-step wiring checklist for any rig ──
// URL: /wire-guide/:slug  (e.g. /wire-guide/B7X9K2)
// Public-facing, no auth required. Shows the owner's wiring progress.
// SEO-optimized with Schema.org HowTo markup.

import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import PageShell from "@/components/feature/PageShell";
import PageSEO from "@/components/base/PageSEO";

interface Publication {
  rig_code: string;
  system_name: string | null;
  system_type: string | null;
  system_voltage: number | null;
  step_completion: Record<string, boolean>;
  safety_check_completion: Record<string, boolean>;
  commissioning_completion: Record<string, boolean>;
  cable_runs_snapshot: unknown;
  step_photos: Record<string, string[]> | null;
  watt_conversations: Record<string, string> | null;
  share_count: number;
  view_count: number;
  created_at: string;
}

const WIRE_PHASES = [
  {
    id: "prep",
    label: "Preparation",
    icon: "ri-clipboard-line",
    color: "#6b7c6e",
    steps: ["w-prep-1", "w-prep-2", "w-prep-3"],
  },
  {
    id: "battery",
    label: "Battery Bank",
    icon: "ri-battery-2-charge-line",
    color: "var(--color-success)",
    steps: ["w-batt-1", "w-batt-2", "w-batt-3"],
  },
  {
    id: "solar",
    label: "Solar Array",
    icon: "ri-sun-line",
    color: "#f59e0b",
    steps: ["w-solar-1", "w-solar-2", "w-solar-3"],
  },
  {
    id: "charging",
    label: "Charging Sources",
    icon: "ri-flashlight-line",
    color: "#0891b2",
    steps: ["w-chg-1", "w-chg-2", "w-chg-3"],
  },
  {
    id: "distribution",
    label: "Distribution & Inverter",
    icon: "ri-node-tree",
    color: "var(--color-warning)",
    steps: ["w-dist-1", "w-dist-2", "w-dist-3", "w-dist-4"],
  },
  {
    id: "test",
    label: "Testing & Commission",
    icon: "ri-test-tube-line",
    color: "#16a34a",
    steps: ["w-test-1", "w-test-2", "w-test-3"],
  },
];

const STEP_LABELS: Record<string, string> = {
  "w-prep-1": "Verify all components against your plan",
  "w-prep-2": "Plan your cable runs and measure lengths",
  "w-prep-3": "Calculate cable sizes for every run",
  "w-batt-1": "Install battery compartment with ventilation",
  "w-batt-2": "Wire batteries in S, P, or SP configuration",
  "w-batt-3": "Install main battery fuse and shunt",
  "w-solar-1": "Mount solar panels with waterproof penetrations",
  "w-solar-2": "Wire panel strings to combiner box / MPPT",
  "w-solar-3": "Connect solar cables to MPPT input",
  "w-chg-1": "Install DC-DC charger from alternator",
  "w-chg-2": "Install shore power / AC charger",
  "w-chg-3": "Validate combined charge current ≤ battery max",
  "w-dist-1": "Install positive and negative busbars",
  "w-dist-2": "Install fuse discrimination hierarchy",
  "w-dist-3": "Install inverter with correct cable and breaker",
  "w-dist-4": "Run AC circuits from inverter output",
  "w-test-1": "Continuity and polarity checks with multimeter",
  "w-test-2": "Power up in correct sequence",
  "w-test-3": "Load test and voltage drop verification",
};

const SAFETY_ITEMS = [
  { id: "s-1", label: "All fuses installed and correctly rated", tier: "critical" },
  { id: "s-2", label: "No bypassed or bridged fuses", tier: "critical" },
  { id: "s-3", label: "All terminals tight (torque wrench)", tier: "critical" },
  { id: "s-4", label: "All positive terminals covered", tier: "critical" },
  { id: "s-5", label: "Battery polarity verified", tier: "critical" },
  { id: "s-6", label: "Solar panels covered before wiring", tier: "critical" },
  { id: "s-7", label: "Inverter OFF before battery connection", tier: "critical" },
  { id: "s-8", label: "Fire extinguisher accessible", tier: "critical" },
  { id: "s-9", label: "Single-point chassis bond", tier: "critical" },
  { id: "s-10", label: "BMS low-temp cutoff active", tier: "critical" },
];

const COMMISSIONING_ITEMS = [
  { id: "comm-1", label: "Connect battery FIRST" },
  { id: "comm-2", label: "Verify voltage at busbar" },
  { id: "comm-3", label: "Connect solar (panels covered)" },
  { id: "comm-4", label: "Uncover panels, verify MPPT boot" },
  { id: "comm-5", label: "Connect alternator / DC-DC" },
  { id: "comm-6", label: "Test AC loads (small first)" },
  { id: "comm-7", label: "Final safety check" },
];

export default function PublicWireGuidePage() {
  const { slug } = useParams<{ slug: string }>();
  const [pub, setPub] = useState<Publication | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activePhase, setActivePhase] = useState("prep");

  useEffect(() => {
    if (!slug) { setError("No guide code provided"); setLoading(false); return; }

    supabase
      .from("wire_guide_publications")
      .select("*")
      .eq("public_slug", slug.toUpperCase())
      .eq("is_public", true)
      .maybeSingle()
      .then(({ data, error: err }) => {
        if (err || !data) {
          setError("This wire guide is not public or does not exist.");
        } else {
          setPub(data as Publication);
          // Increment view count
          supabase.rpc("increment_wire_guide_views", { p_slug: slug.toUpperCase() }).catch(() => { /* ignore */ });
        }
        setLoading(false);
      });
  }, [slug]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#2d6a4f]/30 border-t-[#2d6a4f] rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !pub) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-4">
        <div className="w-16 h-16 flex items-center justify-center rounded-2xl mb-4" style={{ background: "rgba(239,68,68,0.08)" }}>
          <i className="ri-error-warning-line text-3xl" style={{ color: "#ef4444" }} />
        </div>
        <h1 className="text-lg font-bold mb-2" style={{ color: "#1c2b1e" }}>Guide Not Found</h1>
        <p className="text-sm mb-6" style={{ color: "#6b7c6e" }}>{error}</p>
        <Link to="/installation" className="px-5 py-2.5 rounded-xl text-sm font-bold text-white" style={{ background: "#2d6a4f" }}>
          Open Wiring Guide
        </Link>
      </div>
    );
  }

  const completedSteps = Object.entries(pub.step_completion).filter(([, v]) => v).length;
  const totalSteps = Object.keys(pub.step_completion).length;
  const progress = Math.round((completedSteps / totalSteps) * 100);

  const completedSafety = Object.entries(pub.safety_check_completion).filter(([, v]) => v).length;
  const completedCommissioning = Object.entries(pub.commissioning_completion).filter(([, v]) => v).length;

  // Schema.org HowTo JSON-LD
  const howToJsonLd = {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: `Wire Guide — ${pub.system_name || "My Rig"}`,
    description: `Step-by-step wiring guide for a ${pub.system_voltage}V ${pub.system_type || "off-grid"} system.`,
    totalTime: "PT6H",
    estimatedCost: { "@type": "MonetaryAmount", currency: "AUD", value: "2000" },
    step: WIRE_PHASES.flatMap((phase) =>
      phase.steps.map((stepId) => ({
        "@type": "HowToStep",
        name: STEP_LABELS[stepId] || stepId,
        url: `${window.location.origin}/wire-guide/${slug}#${stepId}`,
        position: stepId,
      }))
    ),
  };

  return (
    <PageShell seoTitle={`Wire Guide — ${pub.system_name || "My Rig"} | DIY Off-Grid Advisor`}>
      <PageSEO
        title={`Wire Guide — ${pub.system_name || "My Rig"} | DIY Off-Grid Advisor`}
        description={`Step-by-step wiring guide for a ${pub.system_voltage}V ${pub.system_type || "off-grid"} system. ${completedSteps} of ${totalSteps} steps complete.`}
        keywords="off-grid wiring guide, solar installation, battery wiring, van build"
        canonical={`/wire-guide/${slug}`}
      />

      {/* Schema.org HowTo markup */}
      <script type="application/ld+json">{JSON.stringify(howToJsonLd)}</script>

      <div className="max-w-3xl mx-auto px-4 md:px-6 py-8">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full" style={{ background: "rgba(45,106,79,0.1)", color: "#2d6a4f" }}>
                <i className="ri-git-branch-line mr-1" />
                Wire Guide
              </span>
              {pub.system_type && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full capitalize" style={{ background: "#f0efe9", color: "#6b7c6e" }}>
                  {pub.system_type.replace(/_/g, " ")}
                </span>
              )}
            </div>
            <h1 className="text-2xl font-black" style={{ color: "#1c2b1e" }}>{pub.system_name || "My Rig"}</h1>
            <p className="text-sm mt-1" style={{ color: "#6b7c6e" }}>
              {pub.system_voltage}V system · {completedSteps} of {totalSteps} steps complete
            </p>
          </div>
          <div className="text-right flex-shrink-0">
            <div className="w-14 h-14 flex items-center justify-center rounded-full mx-auto" style={{ background: "conic-gradient(#2d6a4f 0% #{progress}%, #e5e1d8 #{progress}% 100%)" }}>
              <span className="text-sm font-black" style={{ color: "#2d6a4f" }}>{progress}%</span>
            </div>
          </div>
        </div>

        {/* Phase tabs */}
        <div className="flex gap-1 p-1 rounded-xl overflow-x-auto mb-6" style={{ background: "#f0efe9", border: "1px solid #e5e1d8" }}>
          {WIRE_PHASES.map((phase) => {
            const phaseDone = phase.steps.filter((s) => pub.step_completion[s]).length;
            const isActive = activePhase === phase.id;
            return (
              <button
                key={phase.id}
                onClick={() => setActivePhase(phase.id)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap flex-shrink-0 transition-all"
                style={{
                  background: isActive ? phase.color : "transparent",
                  color: isActive ? "white" : "#6b7c6e",
                }}
              >
                <i className={`${phase.icon} text-xs`} />
                {phase.label}
                <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: isActive ? "rgba(255,255,255,0.25)" : "#e5e1d8", color: isActive ? "white" : "#9ca3af" }}>
                  {phaseDone}/{phase.steps.length}
                </span>
              </button>
            );
          })}
        </div>

        {/* Steps for active phase */}
        <div className="space-y-3 mb-8">
          {WIRE_PHASES.find((p) => p.id === activePhase)?.steps.map((stepId) => {
            const isDone = pub.step_completion[stepId] ?? false;
            return (
              <div
                key={stepId}
                id={stepId}
                className="rounded-xl border p-4 flex items-start gap-3"
                style={{
                  background: isDone ? "#f0fdf4" : "white",
                  borderColor: isDone ? "#d1fae5" : "#e5e1d8",
                  opacity: isDone ? 0.85 : 1,
                }}
              >
                <div
                  className="w-6 h-6 flex items-center justify-center rounded border flex-shrink-0 mt-0.5"
                  style={{
                    borderColor: isDone ? "#16a34a" : "#d1d5db",
                    background: isDone ? "#16a34a" : "white",
                  }}
                >
                  {isDone && <span style={{ color: "white" }}>&#10003;</span>}
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold" style={{ color: isDone ? "#6b7c6e" : "#1c2b1e", textDecoration: isDone ? "line-through" : "none" }}>
                    {STEP_LABELS[stepId] || stepId}
                  </p>
                  {/* Step photos */}
                  {pub.step_photos && pub.step_photos[stepId] && pub.step_photos[stepId].length > 0 && (
                    <div className="flex gap-2 mt-2">
                      {pub.step_photos[stepId].map((url, i) => (
                        <div key={i} className="w-20 h-20 rounded-lg overflow-hidden flex-shrink-0">
                          <img src={url} alt={`Step photo ${i + 1}`} className="w-full h-full object-cover object-top" loading="lazy" />
                        </div>
                      ))}
                    </div>
                  )}
                  {/* Watt conversation */}
                  {pub.watt_conversations && pub.watt_conversations[stepId] && (
                    <div className="mt-2 rounded-lg border p-2.5" style={{ background: "#f8f6f1", borderColor: "#e5e1d8" }}>
                      <div className="flex items-center gap-1.5 mb-1">
                        <i className="ri-flashlight-line text-[10px]" style={{ color: "#2d6a4f" }} />
                        <span className="text-[9px] font-bold" style={{ color: "#2d6a4f" }}>Watt said</span>
                      </div>
                      <p className="text-[11px] leading-relaxed" style={{ color: "#6b7c6e" }}>
                        {pub.watt_conversations[stepId]}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Safety checklist */}
        <div className="rounded-xl border overflow-hidden mb-6" style={{ borderColor: "#fecaca" }}>
          <div className="px-4 py-3 border-b flex items-center gap-2" style={{ background: "#fef2f2", borderColor: "#fecaca" }}>
            <i className="ri-shield-check-line text-sm" style={{ color: "#ef4444" }} />
            <span className="text-xs font-bold" style={{ color: "#ef4444" }}>Safety Checklist</span>
            <span className="text-[10px] ml-auto" style={{ color: "#9ca3af" }}>
              {completedSafety} / {SAFETY_ITEMS.length}
            </span>
          </div>
          <div className="p-4 space-y-2">
            {SAFETY_ITEMS.map((item) => (
              <div key={item.id} className="flex items-center gap-2">
                <div
                  className="w-4 h-4 flex items-center justify-center rounded border flex-shrink-0"
                  style={{
                    borderColor: pub.safety_check_completion[item.id] ? "#16a34a" : "#d1d5db",
                    background: pub.safety_check_completion[item.id] ? "#16a34a" : "white",
                  }}
                >
                  {pub.safety_check_completion[item.id] && <span style={{ color: "white", fontSize: "10px" }}>&#10003;</span>}
                </div>
                <span className="text-xs" style={{ color: pub.safety_check_completion[item.id] ? "#6b7c6e" : "#374151", textDecoration: pub.safety_check_completion[item.id] ? "line-through" : "none" }}>
                  {item.label}
                </span>
                <span
                  className="text-[8px] font-bold uppercase px-1 py-0.5 rounded ml-auto"
                  style={{ background: item.tier === "critical" ? "#fee2e2" : "#f3f4f6", color: item.tier === "critical" ? "#ef4444" : "#6b7280" }}
                >
                  {item.tier}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Commissioning */}
        <div className="rounded-xl border overflow-hidden mb-6" style={{ borderColor: "#e5e1d8" }}>
          <div className="px-4 py-3 border-b flex items-center gap-2" style={{ background: "#f0efe9", borderColor: "#e5e1d8" }}>
            <i className="ri-rocket-line text-sm" style={{ color: "#2d6a4f" }} />
            <span className="text-xs font-bold" style={{ color: "#2d6a4f" }}>Commissioning</span>
            <span className="text-[10px] ml-auto" style={{ color: "#9ca3af" }}>
              {completedCommissioning} / {COMMISSIONING_ITEMS.length}
            </span>
          </div>
          <div className="p-4 space-y-2">
            {COMMISSIONING_ITEMS.map((item, idx) => (
              <div key={item.id} className="flex items-center gap-2">
                <span className="text-xs font-bold" style={{ color: "#9ca3af", minWidth: "16px" }}>{idx + 1}.</span>
                <div
                  className="w-4 h-4 flex items-center justify-center rounded border flex-shrink-0"
                  style={{
                    borderColor: pub.commissioning_completion[item.id] ? "#16a34a" : "#d1d5db",
                    background: pub.commissioning_completion[item.id] ? "#16a34a" : "white",
                  }}
                >
                  {pub.commissioning_completion[item.id] && <span style={{ color: "white", fontSize: "10px" }}>&#10003;</span>}
                </div>
                <span className="text-xs" style={{ color: pub.commissioning_completion[item.id] ? "#6b7c6e" : "#374151", textDecoration: pub.commissioning_completion[item.id] ? "line-through" : "none" }}>
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* CTA */}
        <div className="rounded-2xl border p-6 text-center" style={{ background: "linear-gradient(135deg, rgba(45,106,79,0.04) 0%, rgba(217,119,6,0.02) 100%)", borderColor: "#e5e1d8" }}>
          <p className="text-sm font-bold mb-3" style={{ color: "#1c2b1e" }}>
            Want your own personalised wire guide?
          </p>
          <Link
            to="/installation"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white"
            style={{ background: "#2d6a4f" }}
          >
            <i className="ri-git-branch-line" />
            Start Your Wiring Guide
          </Link>
        </div>
      </div>
    </PageShell>
  );
}