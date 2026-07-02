// ── Wire Guide PDF Export — Styled print-to-PDF with diagram, cable runs, safety ──
// Produces a rich HTML print view that the browser renders to PDF via window.print().
// Includes: rig header, all 17 steps with completion checkboxes, cable runs table,
// safety checklist, commissioning sequence, and timestamps.

import { useState, useCallback, useRef } from "react";
import { getActiveSystem, type OffGridSystem } from "@/lib/systemData";
import { useToast } from "@/contexts/ToastContext";
import { useAnalytics } from "@/hooks/useAnalytics";

interface WireStep {
  id: string;
  phase: string;
  label: string;
  description: string;
  details: string[];
  safetyNotes: string[];
  tools: string[];
  checks: string[];
  estimatedTime: string;
  difficulty: "easy" | "medium" | "hard";
}

interface WireGuidePdfExportProps {
  completedSteps: Set<string>;
  safetyChecks: Set<string>;
  commissioningSteps: Set<string>;
  steps: WireStep[];
}

const SAFETY_ITEMS = [
  { id: "s-1", label: "All fuses installed and correctly rated", tier: "critical" as const },
  { id: "s-2", label: "No bypassed or bridged fuses", tier: "critical" as const },
  { id: "s-3", label: "All terminals tight (torque wrench)", tier: "critical" as const },
  { id: "s-4", label: "All positive terminals covered", tier: "critical" as const },
  { id: "s-5", label: "Battery polarity verified", tier: "critical" as const },
  { id: "s-6", label: "Solar panels covered before wiring", tier: "critical" as const },
  { id: "s-7", label: "Inverter OFF before battery connection", tier: "critical" as const },
  { id: "s-8", label: "Fire extinguisher accessible", tier: "critical" as const },
  { id: "s-9", label: "Single-point chassis bond", tier: "critical" as const },
  { id: "s-10", label: "BMS low-temp cutoff active", tier: "critical" as const },
  { id: "s-11", label: "Cable ampacity verified for every run", tier: "important" as const },
  { id: "s-12", label: "AC/DC separation maintained (150mm)", tier: "important" as const },
  { id: "s-13", label: "RCD test button works (if 240V)", tier: "important" as const },
  { id: "s-14", label: "Earth-neutral bond relay tested", tier: "important" as const },
  { id: "s-15", label: "No chafing or sharp edges on cables", tier: "important" as const },
  { id: "s-16", label: "Conduit or grommets at all penetrations", tier: "recommended" as const },
  { id: "s-17", label: "Labels on all circuits at busbar", tier: "recommended" as const },
  { id: "s-18", label: "Spare fuses stored near distribution", tier: "recommended" as const },
  { id: "s-19", label: "Emergency shutdown procedure posted", tier: "recommended" as const },
  { id: "s-20", label: "Battery compartment vented (lead-acid)", tier: "recommended" as const },
  { id: "s-21", label: "Inverter in dry, ventilated location", tier: "recommended" as const },
  { id: "s-22", label: "First aid kit accessible", tier: "recommended" as const },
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

export default function WireGuidePdfExport({ completedSteps, safetyChecks, commissioningSteps, steps }: WireGuidePdfExportProps) {
  const [showPrintView, setShowPrintView] = useState(false);
  const { showToast } = useToast();
  const { trackFileDownload } = useAnalytics();
  const printRef = useRef<HTMLDivElement>(null);
  const system = getActiveSystem();

  const handlePrint = useCallback(() => {
    trackFileDownload({
      file_name: `wire-guide-${system?.name?.replace(/\s+/g, "-").toLowerCase() ?? "my-rig"}.pdf`,
      file_extension: "pdf",
      content_type: "wire_guide_pdf",
    });
    setShowPrintView(true);
    setTimeout(() => {
      window.print();
      setShowPrintView(false);
    }, 300);
  }, [system?.name, trackFileDownload]);

  const handleExportTxt = useCallback(() => {
    trackFileDownload({
      file_name: `wire-guide-${system?.name?.replace(/\s+/g, "-").toLowerCase() ?? "my-rig"}.txt`,
      file_extension: "txt",
      content_type: "wire_guide_txt",
    });
    const content = generatePlainText(system, completedSteps, safetyChecks, commissioningSteps, steps);
    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `wire-guide-${system?.name?.replace(/\s+/g, "-").toLowerCase() || "my-rig"}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast("Wire guide exported as text", "success");
  }, [system, completedSteps, safetyChecks, commissioningSteps, steps, showToast, trackFileDownload]);

  if (!system) {
    return (
      <div className="rounded-2xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
        <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>Create a rig to export your wire guide.</p>
      </div>
    );
  }

  const progress = Math.round((completedSteps.size / steps.length) * 100);
  const ec = system.existingComponents;

  return (
    <>
      <div className="rounded-2xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Export & Share</h3>
            <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>
              Print a styled PDF or download a plain text version of your complete wire guide.
            </p>
          </div>
          <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(45,106,79,0.1)" }}>
            <i className="ri-download-line text-sm" style={{ color: "var(--color-learn)" }} />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <button
            onClick={handlePrint}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: "var(--color-learn)" }}
          >
            <i className="ri-printer-line" />
            Print to PDF
          </button>
          <button
            onClick={handleExportTxt}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap border"
            style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)", background: "var(--color-surface-alt)" }}
          >
            <i className="ri-file-text-line" />
            Download .txt
          </button>
        </div>
      </div>

      {/* Hidden print view */}
      {showPrintView && (
        <div ref={printRef} className="fixed inset-0 z-[9999] bg-white overflow-auto print-view">
          <PrintableWireGuide
            system={system}
            steps={steps}
            completedSteps={completedSteps}
            safetyChecks={safetyChecks}
            commissioningSteps={commissioningSteps}
            progress={progress}
          />
        </div>
      )}
    </>
  );
}

// ── Printable Wire Guide Component ─────────────────────────────────────────
function PrintableWireGuide({
  system,
  steps,
  completedSteps,
  safetyChecks,
  commissioningSteps,
  progress,
}: {
  system: OffGridSystem;
  steps: WireStep[];
  completedSteps: Set<string>;
  safetyChecks: Set<string>;
  commissioningSteps: Set<string>;
  progress: number;
}) {
  const ec = system.existingComponents;
  const now = new Date().toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });

  return (
    <div className="max-w-[210mm] mx-auto p-8 print:p-0" style={{ fontFamily: "system-ui, -apple-system, sans-serif" }}>
      {/* Header */}
      <div className="border-b-2 pb-6 mb-6" style={{ borderColor: "#2d6a4f" }}>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-black" style={{ color: "#1c2b1e" }}>Wire Guide</h1>
            <p className="text-sm font-semibold mt-1" style={{ color: "#6b7c6e" }}>{system.name || "My Rig"}</p>
          </div>
          <div className="text-right">
            <p className="text-xs" style={{ color: "#6b7c6e" }}>{now}</p>
            <p className="text-xs font-bold mt-1" style={{ color: "#2d6a4f" }}>{progress}% Complete</p>
          </div>
        </div>

        {/* Rig spec table */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="rounded-lg border p-2.5" style={{ borderColor: "#e5e1d8" }}>
            <p className="text-[10px] font-bold uppercase" style={{ color: "#9ca3af" }}>Type</p>
            <p className="font-semibold mt-0.5" style={{ color: "#1c2b1e" }}>{system.type}</p>
          </div>
          <div className="rounded-lg border p-2.5" style={{ borderColor: "#e5e1d8" }}>
            <p className="text-[10px] font-bold uppercase" style={{ color: "#9ca3af" }}>Voltage</p>
            <p className="font-semibold mt-0.5" style={{ color: "#1c2b1e" }}>{system.voltage}V</p>
          </div>
          <div className="rounded-lg border p-2.5" style={{ borderColor: "#e5e1d8" }}>
            <p className="text-[10px] font-bold uppercase" style={{ color: "#9ca3af" }}>Battery</p>
            <p className="font-semibold mt-0.5" style={{ color: "#1c2b1e" }}>
              {ec.battery ? `${ec.battery.qty}x ${ec.battery.ah}Ah ${ec.battery.chemistry}` : "—"}
            </p>
          </div>
          <div className="rounded-lg border p-2.5" style={{ borderColor: "#e5e1d8" }}>
            <p className="text-[10px] font-bold uppercase" style={{ color: "#9ca3af" }}>Solar</p>
            <p className="font-semibold mt-0.5" style={{ color: "#1c2b1e" }}>
              {ec.panels ? `${ec.panels.qty}x ${ec.panels.watts}W` : "—"}
            </p>
          </div>
        </div>
      </div>

      {/* Progress summary */}
      <div className="mb-6 flex items-center gap-4">
        <div className="flex-1 h-3 rounded-full overflow-hidden" style={{ background: "#f0efe9" }}>
          <div className="h-full rounded-full" style={{ width: `${progress}%`, background: "#2d6a4f" }} />
        </div>
        <span className="text-xs font-bold" style={{ color: "#2d6a4f" }}>
          {completedSteps.size} / {steps.length} steps
        </span>
      </div>

      {/* Steps */}
      <div className="space-y-4">
        {steps.map((step, idx) => {
          const isDone = completedSteps.has(step.id);
          return (
            <div key={step.id} className="border rounded-lg p-4" style={{ borderColor: isDone ? "#d1fae5" : "#e5e1d8", background: isDone ? "#f0fdf4" : "white" }}>
              <div className="flex items-start gap-3">
                <div
                  className="w-6 h-6 flex items-center justify-center rounded border flex-shrink-0"
                  style={{
                    borderColor: isDone ? "#16a34a" : "#d1d5db",
                    background: isDone ? "#16a34a" : "white",
                  }}
                >
                  {isDone && <span style={{ color: "white" }}>&#10003;</span>}
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-bold" style={{ color: "#1c2b1e" }}>Step {idx + 1}</span>
                    <span
                      className="text-[9px] font-bold px-1.5 py-0.5 rounded"
                      style={{
                        background: step.difficulty === "easy" ? "#dcfce7" : step.difficulty === "medium" ? "#ffedd5" : "#fee2e2",
                        color: step.difficulty === "easy" ? "#16a34a" : step.difficulty === "medium" ? "var(--color-warning)" : "var(--color-danger)",
                      }}
                    >
                      {step.difficulty}
                    </span>
                    <span className="text-[9px]" style={{ color: "#9ca3af" }}>{step.estimatedTime}</span>
                  </div>
                  <h3 className="text-sm font-bold" style={{ color: "#1c2b1e", textDecoration: isDone ? "line-through" : "none" }}>
                    {step.label}
                  </h3>
                  <p className="text-xs mt-1" style={{ color: "#6b7c6e" }}>{step.description}</p>

                  {step.details.length > 0 && (
                    <ol className="mt-2 space-y-1">
                      {step.details.map((d, i) => (
                        <li key={i} className="text-xs flex items-start gap-2" style={{ color: "#4b5563" }}>
                          <span className="font-bold" style={{ color: "#9ca3af" }}>{i + 1}.</span>
                          {d}
                        </li>
                      ))}
                    </ol>
                  )}

                  {step.safetyNotes.length > 0 && (
                    <div className="mt-2 rounded border p-2" style={{ background: "#fef2f2", borderColor: "#fecaca" }}>
                      <p className="text-[10px] font-bold uppercase" style={{ color: "var(--color-danger)" }}>Safety Notes</p>
                      {step.safetyNotes.map((n, i) => (
                        <p key={i} className="text-xs mt-0.5" style={{ color: "#b91c1c" }}>&#9679; {n}</p>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Safety Checklist */}
      <div className="mt-8 border-t-2 pt-6" style={{ borderColor: "var(--color-danger)" }}>
        <h2 className="text-lg font-black mb-4" style={{ color: "var(--color-danger)" }}>Pre-Energisation Safety Checklist</h2>
        <p className="text-xs mb-4" style={{ color: "#6b7c6e" }}>
          Do NOT energise until all critical checks are complete.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {SAFETY_ITEMS.map((item) => (
            <div key={item.id} className="flex items-start gap-2 border rounded-lg p-2.5" style={{ borderColor: "#e5e1d8" }}>
              <div
                className="w-4 h-4 flex items-center justify-center rounded border flex-shrink-0 mt-0.5"
                style={{
                  borderColor: safetyChecks.has(item.id) ? "#16a34a" : "#d1d5db",
                  background: safetyChecks.has(item.id) ? "#16a34a" : "white",
                }}
              >
                {safetyChecks.has(item.id) && <span style={{ color: "white", fontSize: "10px" }}>&#10003;</span>}
              </div>
              <div>
                <span className="text-xs" style={{ color: "#374151" }}>{item.label}</span>
                <span
                  className="text-[8px] font-bold uppercase ml-1.5 px-1 py-0.5 rounded"
                  style={{
                    background: item.tier === "critical" ? "#fee2e2" : item.tier === "important" ? "#ffedd5" : "#f3f4f6",
                    color: item.tier === "critical" ? "var(--color-danger)" : item.tier === "important" ? "var(--color-warning)" : "#6b7280",
                  }}
                >
                  {item.tier}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Commissioning */}
      <div className="mt-8 border-t-2 pt-6" style={{ borderColor: "#2d6a4f" }}>
        <h2 className="text-lg font-black mb-4" style={{ color: "#2d6a4f" }}>Commissioning Sequence</h2>
        <div className="space-y-2">
          {COMMISSIONING_ITEMS.map((item, idx) => (
            <div key={item.id} className="flex items-center gap-3 border rounded-lg p-2.5" style={{ borderColor: "#e5e1d8" }}>
              <div
                className="w-5 h-5 flex items-center justify-center rounded border flex-shrink-0"
                style={{
                  borderColor: commissioningSteps.has(item.id) ? "#16a34a" : "#d1d5db",
                  background: commissioningSteps.has(item.id) ? "#16a34a" : "white",
                }}
              >
                {commissioningSteps.has(item.id) && <span style={{ color: "white", fontSize: "10px" }}>&#10003;</span>}
              </div>
              <span className="text-xs font-bold" style={{ color: "#9ca3af", minWidth: "20px" }}>{idx + 1}.</span>
              <span className="text-xs" style={{ color: "#374151" }}>{item.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Footer */}
      <div className="mt-10 pt-4 border-t text-center" style={{ borderColor: "#e5e1d8" }}>
        <p className="text-[10px]" style={{ color: "#9ca3af" }}>
          Generated by DIY Off-Grid Advisor — diyadvisor.com/wire-guide
        </p>
        <p className="text-[10px] mt-1" style={{ color: "#9ca3af" }}>
          This guide is personalised to your specific rig and components. Always consult a licensed electrician for 240V work.
        </p>
      </div>
    </div>
  );
}

// ── Plain text generator ───────────────────────────────────────────────────
function generatePlainText(
  system: OffGridSystem | null,
  completedSteps: Set<string>,
  safetyChecks: Set<string>,
  commissioningSteps: Set<string>,
  steps: WireStep[],
): string {
  if (!system) return "No rig data available.";

  const ec = system.existingComponents;
  const now = new Date().toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });
  const progress = Math.round((completedSteps.size / steps.length) * 100);

  return `
WIRE GUIDE — ${(system.name || "My Rig").toUpperCase()}
${now}

RIG SPECIFICATION
─────────────────
Name:     ${system.name || "Unnamed Rig"}
Type:     ${system.type}
Voltage:  ${system.voltage}V
Status:   ${system.buildStatus || "Planning"}

COMPONENTS
─────────────────
${ec.battery ? `Battery:  ${ec.battery.qty}x ${ec.battery.brand} ${ec.battery.model} (${ec.battery.ah}Ah ${ec.battery.chemistry})` : "Battery:  Not configured"}
${ec.panels ? `Panels:   ${ec.panels.qty}x ${ec.panels.brand} ${ec.panels.model} (${ec.panels.watts}W each)` : "Panels:   Not configured"}
${ec.mppt ? `MPPT:     ${ec.mppt.brand} ${ec.mppt.model} (${ec.mppt.maxChargeA}A)` : "MPPT:     Not configured"}
${ec.inverter ? `Inverter: ${ec.inverter.brand} ${ec.inverter.model} (${ec.inverter.watts}W ${ec.inverter.type})` : "Inverter: Not configured"}
${ec.dcdc ? `DC-DC:    ${ec.dcdc.brand} ${ec.dcdc.model} (${ec.dcdc.outputA}A)` : "DC-DC:    Not configured"}

WIRING PROGRESS
─────────────────
Steps Complete:     ${completedSteps.size} / ${steps.length} (${progress}%)
Safety Checks:      ${safetyChecks.size} / ${SAFETY_ITEMS.length}
Commissioning Done: ${commissioningSteps.size} / ${COMMISSIONING_ITEMS.length}

SAFETY CHECKLIST
─────────────────
${SAFETY_ITEMS.map((s) => `[${safetyChecks.has(s.id) ? "X" : " "}] ${s.label} (${s.tier})`).join("\n")}

CRITICAL: Do NOT energise until all 10 critical checks are complete.

COMMISSIONING SEQUENCE
─────────────────
${COMMISSIONING_ITEMS.map((c, i) => `[${commissioningSteps.has(c.id) ? "X" : " "}] ${i + 1}. ${c.label}`).join("\n")}

Generated by DIY Off-Grid Advisor
  `.trim();
}
