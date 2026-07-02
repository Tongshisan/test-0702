/**
 * ReportCalculatorIssue
 * 
 * Inline "Flag this result" button for calculator pages.
 * Handles TWO distinct issue types:
 *   1. data_issue   — the product specs / input data are wrong
 *   2. calc_logic   — the calculation formula / logic is wrong
 * 
 * Creates a fact_check record scoped to the feature, which flows into
 * the Quality Hub fact check queue for QA review.
 * 
 * Usage:
 *   <ReportCalculatorIssue
 *     featureId="solar-sizing-calculator"
 *     featureLabel="Solar Sizing Calculator"
 *     calculatorInput={{ panelWatts: 200, peakSunHours: 4 }}
 *     calculatorOutput={{ dailyOutput: 800, systemSize: 2.4 }}
 *   />
 */

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { usePalette } from "@/hooks/usePalette";

type IssueType = "data_issue" | "calc_logic";

interface ReportCalculatorIssueProps {
  featureId: string;
  featureLabel: string;
  calculatorInput?: Record<string, unknown>;
  calculatorOutput?: Record<string, unknown>;
  compact?: boolean;
}

const ISSUE_TYPES: { id: IssueType; label: string; icon: string; desc: string; color: string }[] = [
  {
    id: "data_issue",
    label: "Wrong product data / specs",
    icon: "ri-database-2-line",
    desc: "The specs, prices, or product data used in this calculation look incorrect",
    color: "#f97316",
  },
  {
    id: "calc_logic",
    label: "Wrong calculation / formula",
    icon: "ri-calculator-line",
    desc: "The formula or logic used to calculate this result seems incorrect",
    color: "#ef4444",
  },
];

export default function ReportCalculatorIssue({
  featureId,
  featureLabel,
  calculatorInput,
  calculatorOutput,
  compact = false,
}: ReportCalculatorIssueProps) {
  const { user } = useAuth();
  const palette = usePalette();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"type" | "detail" | "done">("type");
  const [issueType, setIssueType] = useState<IssueType | null>(null);
  const [description, setDescription] = useState("");
  const [expectedResult, setExpectedResult] = useState("");
  const [saving, setSaving] = useState(false);

  const accent = palette.learn;
  const border = "#e0dbd0";
  const text = "#1c2b1e";
  const textMuted = "#6b7c6e";
  const textFaint = "#a0b0a4";
  const cardBg = "#ffffff";
  const sidebarBg = "#f2ede6";

  const reset = () => {
    setStep("type");
    setIssueType(null);
    setDescription("");
    setExpectedResult("");
    setOpen(false);
  };

  const handleSubmit = async () => {
    if (!issueType || !description.trim()) return;
    setSaving(true);

    const contextData = {
      issue_type: issueType,
      feature_id: featureId,
      feature_label: featureLabel,
      calculator_input: calculatorInput ?? null,
      calculator_output: calculatorOutput ?? null,
      expected_result: expectedResult.trim() || null,
      reported_at: new Date().toISOString(),
    };

    const issueTypeCfg = ISSUE_TYPES.find((t) => t.id === issueType)!;

    const { error } = await supabase.from("fact_checks").insert({
      user_id: user?.id ?? null,
      page_path: window.location.pathname,
      section_id: featureId,
      claim: `[${issueTypeCfg.label}] ${featureLabel}: ${description.trim()}`,
      context: JSON.stringify(contextData),
      severity: issueType === "calc_logic" ? "major" : "minor",
      status: "pending",
      created_at: new Date().toISOString(),
    });

    setSaving(false);
    if (!error) {
      setStep("done");
    }
  };

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
        style={{ color: textFaint }}
        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "#ef4444"; }}
        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; }}
        title="Report an issue with this calculator result"
      >
        <i className="ri-flag-line text-[11px]" />
        {!compact && "Something look wrong?"}
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ backgroundColor: "color-mix(in srgb, #000 30%, transparent)" }} onClick={(e) => { if (e.target === e.currentTarget) reset(); }}>
      <div className="w-full max-w-md rounded-2xl overflow-hidden shadow-xl" style={{ background: cardBg, border: `1px solid ${border}` }}>
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: `1px solid ${border}`, background: sidebarBg }}>
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 flex items-center justify-center rounded-lg bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)]">
              <i className="ri-flag-line text-[var(--color-danger)] text-sm" />
            </div>
            <div>
              <p className="text-sm font-bold" style={{ color: text }}>Report a Calculator Issue</p>
              <p className="text-[10px]" style={{ color: textFaint }}>{featureLabel}</p>
            </div>
          </div>
          <button onClick={reset} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer transition-colors" style={{ color: textFaint }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = text; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; }}>
            <i className="ri-close-line text-sm" />
          </button>
        </div>

        <div className="p-5">
          {step === "done" ? (
            <div className="flex flex-col items-center gap-4 py-6 text-center">
              <div className="w-12 h-12 flex items-center justify-center rounded-2xl" style={{ backgroundColor: `${accent}15`, border: `1px solid ${accent}25` }}>
                <i className="ri-check-double-line text-xl" style={{ color: accent }} />
              </div>
              <div>
                <p className="text-sm font-bold mb-1" style={{ color: text }}>Report submitted — thank you!</p>
                <p className="text-xs" style={{ color: textMuted }}>Our QA team will review this and investigate the {issueType === "data_issue" ? "product data" : "calculation logic"}.</p>
              </div>
              <button onClick={reset} className="px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer" style={{ backgroundColor: accent }}>
                Done
              </button>
            </div>
          ) : step === "type" ? (
            <div className="flex flex-col gap-4">
              <div>
                <p className="text-xs font-bold mb-1" style={{ color: text }}>What type of issue is this?</p>
                <p className="text-[11px]" style={{ color: textMuted }}>
                  Calculator issues have two distinct causes — help us route this to the right team.
                </p>
              </div>
              <div className="flex flex-col gap-2">
                {ISSUE_TYPES.map((type) => (
                  <button
                    key={type.id}
                    onClick={() => setIssueType(type.id)}
                    className="flex items-start gap-3 p-4 rounded-xl text-left transition-all cursor-pointer"
                    style={{
                      border: `1px solid ${issueType === type.id ? type.color : border}`,
                      background: issueType === type.id ? `${type.color}08` : sidebarBg,
                    }}
                  >
                    <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ backgroundColor: `${type.color}15` }}>
                      <i className={`${type.icon} text-sm`} style={{ color: type.color }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold" style={{ color: text }}>{type.label}</p>
                      <p className="text-[11px] mt-0.5" style={{ color: textMuted }}>{type.desc}</p>
                    </div>
                    {issueType === type.id && (
                      <i className="ri-checkbox-circle-line text-sm flex-shrink-0" style={{ color: type.color }} />
                    )}
                  </button>
                ))}
              </div>

              {/* Context preview */}
              {(calculatorInput || calculatorOutput) && (
                <div className="rounded-xl p-3" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
                  <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: textFaint }}>Calculator context (auto-captured)</p>
                  {calculatorInput && (
                    <div className="mb-1.5">
                      <p className="text-[10px] font-semibold mb-1" style={{ color: textMuted }}>Inputs:</p>
                      <div className="flex flex-wrap gap-1">
                        {Object.entries(calculatorInput).slice(0, 6).map(([k, v]) => (
                          <span key={k} className="text-[9px] px-1.5 py-0.5 rounded-md" style={{ background: "#ffffff", border: `1px solid ${border}`, color: textMuted }}>
                            {k}: {String(v)}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  {calculatorOutput && (
                    <div>
                      <p className="text-[10px] font-semibold mb-1" style={{ color: textMuted }}>Output:</p>
                      <div className="flex flex-wrap gap-1">
                        {Object.entries(calculatorOutput).slice(0, 4).map(([k, v]) => (
                          <span key={k} className="text-[9px] px-1.5 py-0.5 rounded-md" style={{ background: "#ffffff", border: `1px solid ${border}`, color: textMuted }}>
                            {k}: {String(v)}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <button
                onClick={() => issueType && setStep("detail")}
                disabled={!issueType}
                className="w-full py-2.5 rounded-xl text-xs font-bold text-white transition-all cursor-pointer disabled:opacity-40"
                style={{ backgroundColor: accent }}
              >
                Continue
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-2 p-3 rounded-xl" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
                <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0" style={{ backgroundColor: `${ISSUE_TYPES.find((t) => t.id === issueType)!.color}15` }}>
                  <i className={`${ISSUE_TYPES.find((t) => t.id === issueType)!.icon} text-xs`} style={{ color: ISSUE_TYPES.find((t) => t.id === issueType)!.color }} />
                </div>
                <span className="text-xs font-semibold" style={{ color: text }}>{ISSUE_TYPES.find((t) => t.id === issueType)!.label}</span>
                <button onClick={() => setStep("type")} className="ml-auto text-[10px] cursor-pointer" style={{ color: textFaint }}>Change</button>
              </div>

              <div>
                <label className="text-xs font-bold block mb-1.5" style={{ color: text }}>
                  Describe the issue <span className="text-[var(--color-danger)]">*</span>
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={issueType === "data_issue"
                    ? "e.g. The panel wattage shown is 200W but the actual spec is 250W..."
                    : "e.g. The battery capacity calculation doesn't account for depth of discharge..."}
                  maxLength={500}
                  rows={3}
                  className="w-full rounded-xl px-3 py-2.5 text-xs resize-none focus:outline-none transition-colors"
                  style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }}
                  onFocus={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; }}
                  onBlur={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; }}
                />
                <p className="text-[10px] mt-1" style={{ color: textFaint }}>{description.length}/500</p>
              </div>

              <div>
                <label className="text-xs font-semibold block mb-1.5" style={{ color: textMuted }}>
                  What result did you expect? <span style={{ color: textFaint }}>(optional)</span>
                </label>
                <textarea
                  value={expectedResult}
                  onChange={(e) => setExpectedResult(e.target.value)}
                  placeholder="e.g. Expected output of ~900Wh/day based on 250W × 4 peak sun hours..."
                  maxLength={300}
                  rows={2}
                  className="w-full rounded-xl px-3 py-2.5 text-xs resize-none focus:outline-none transition-colors"
                  style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }}
                  onFocus={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; }}
                  onBlur={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; }}
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleSubmit}
                  disabled={saving || !description.trim()}
                  className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white transition-all cursor-pointer disabled:opacity-40"
                  style={{ backgroundColor: accent }}
                >
                  {saving ? <><i className="ri-loader-4-line animate-spin text-xs mr-1" />Submitting...</> : "Submit Report"}
                </button>
                <button
                  onClick={() => setStep("type")}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors"
                  style={{ border: `1px solid ${border}`, color: textMuted }}
                >
                  Back
                </button>
              </div>

              {!user && (
                <p className="text-[10px] text-center" style={{ color: textFaint }}>
                  You are not logged in — your report will be submitted anonymously.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
