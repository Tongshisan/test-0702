import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { awardPoints } from "@/lib/communityPoints";

interface FactCheckButtonProps {
  page: string;
  pageLabel: string;
  sectionLabel?: string;
}

type Severity = "safety" | "factual" | "outdated";

const SEVERITY_OPTIONS: { value: Severity; label: string; desc: string; color: string; icon: string }[] = [
  {
    value: "safety",
    label: "Safety Concern",
    desc: "Wrong info could cause harm (e.g. incorrect wire sizing)",
    color: "#ef4444",
    icon: "ri-alarm-warning-line",
  },
  {
    value: "factual",
    label: "Factual Error",
    desc: "Wrong spec, number, or technical claim",
    color: "#f97316",
    icon: "ri-error-warning-line",
  },
  {
    value: "outdated",
    label: "Outdated Info",
    desc: "Product discontinued, regulation changed, etc.",
    color: "#eab308",
    icon: "ri-time-line",
  },
];

export default function FactCheckButton({ page, pageLabel, sectionLabel }: FactCheckButtonProps) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [severity, setSeverity] = useState<Severity>("factual");
  const [flaggedText, setFlaggedText] = useState("");
  const [correction, setCorrection] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async () => {
    if (!flaggedText.trim() || !correction.trim()) {
      showToast("Please fill in the flagged text and your correction", "error");
      return;
    }
    setSubmitting(true);
    try {
      const { data: inserted, error } = await supabase.from("fact_checks").insert({
        user_id: user?.id ?? null,
        submitter_email: user?.email ?? null,
        page,
        page_label: pageLabel,
        section_label: sectionLabel ?? null,
        flagged_text: flaggedText.trim(),
        suggested_correction: correction.trim(),
        source_url: sourceUrl.trim() || null,
        severity,
      }).select("id").single();
      if (error) throw error;
      // Award Sentinel Program points
      if (user?.id && inserted?.id) {
        await awardPoints(user.id, "FACT_CHALLENGE", inserted.id, "question", `Fact check challenge: ${pageLabel}`);
      }
      setSubmitted(true);
      setTimeout(() => {
        setOpen(false);
        setSubmitted(false);
        setFlaggedText("");
        setCorrection("");
        setSourceUrl("");
        setSeverity("factual");
      }, 2500);
    } catch {
      showToast("Failed to submit — please try again", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const selectedSeverity = SEVERITY_OPTIONS.find((s) => s.value === severity)!;

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 text-[11px] text-white/25 hover:text-[var(--color-warning)] transition-colors cursor-pointer group"
        title="Flag a factual error on this page"
      >
        <div className="w-4 h-4 flex items-center justify-center">
          <i className="ri-flag-line text-xs group-hover:text-[var(--color-warning)] transition-colors" />
        </div>
        Flag an error
        <span className="ml-1 text-[9px] font-bold px-1 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]0/15 text-[var(--color-success)]">40 pts</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={() => !submitting && setOpen(false)} />
          <div className="relative bg-[#141414] border border-white/10 rounded-2xl w-full max-w-lg overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/8">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 flex items-center justify-center bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]0/15 rounded-lg">
                  <i className="ri-flag-line text-[var(--color-warning)] text-sm" />
                </div>
                <div>
                  <p className="text-sm font-bold text-white">Flag a Fact Error</p>
                  <p className="text-[10px] text-white/35">{sectionLabel ? `${pageLabel} · ${sectionLabel}` : pageLabel}</p>
                </div>
              </div>
              <button
                onClick={() => setOpen(false)}
                disabled={submitting}
                className="w-7 h-7 flex items-center justify-center rounded-lg text-white/30 hover:text-white hover:bg-white/8 transition-colors cursor-pointer"
              >
                <i className="ri-close-line text-sm" />
              </button>
            </div>

            {submitted ? (
              <div className="px-5 py-12 text-center">
                <div className="w-14 h-14 flex items-center justify-center bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]0/15 rounded-2xl mx-auto mb-4">
                  <i className="ri-check-line text-[var(--color-success)] text-2xl" />
                </div>
                <p className="text-base font-bold text-white mb-1">Thanks for flagging this!</p>
                <p className="text-sm text-white/40">We&apos;ll review it and update the content if needed. You&apos;ll see the status in your profile.</p>
              </div>
            ) : (
              <div className="px-5 py-5 space-y-4">
                {/* Severity selector */}
                <div>
                  <label className="block text-[10px] font-bold text-white/35 uppercase tracking-widest mb-2">
                    Type of issue
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {SEVERITY_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        onClick={() => setSeverity(opt.value)}
                        className="flex flex-col items-center gap-1.5 p-3 rounded-xl border text-center transition-all cursor-pointer"
                        style={severity === opt.value
                          ? { backgroundColor: `${opt.color}15`, borderColor: `${opt.color}40` }
                          : { backgroundColor: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.08)" }
                        }
                      >
                        <div className="w-6 h-6 flex items-center justify-center">
                          <i className={`${opt.icon} text-sm`} style={{ color: severity === opt.value ? opt.color : "rgba(255,255,255,0.3)" }} />
                        </div>
                        <span className="text-[10px] font-bold leading-tight" style={{ color: severity === opt.value ? opt.color : "rgba(255,255,255,0.4)" }}>
                          {opt.label}
                        </span>
                      </button>
                    ))}
                  </div>
                  <p className="text-[10px] text-white/30 mt-2 flex items-center gap-1.5">
                    <i className={`${selectedSeverity.icon} text-xs`} style={{ color: selectedSeverity.color }} />
                    {selectedSeverity.desc}
                  </p>
                </div>

                {/* Flagged text */}
                <div>
                  <label className="block text-[10px] font-bold text-white/35 uppercase tracking-widest mb-1.5">
                    What text is wrong? <span className="text-[var(--color-danger)]">*</span>
                  </label>
                  <textarea
                    value={flaggedText}
                    onChange={(e) => setFlaggedText(e.target.value)}
                    placeholder="Paste or type the exact text you believe is incorrect..."
                    rows={2}
                    maxLength={500}
                    className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white placeholder-white/20 focus:outline-none focus:border-[var(--color-warning)] resize-none transition-colors"
                  />
                </div>

                {/* Correction */}
                <div>
                  <label className="block text-[10px] font-bold text-white/35 uppercase tracking-widest mb-1.5">
                    What should it say? <span className="text-[var(--color-danger)]">*</span>
                  </label>
                  <textarea
                    value={correction}
                    onChange={(e) => setCorrection(e.target.value)}
                    placeholder="Describe the correct information..."
                    rows={2}
                    maxLength={500}
                    className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white placeholder-white/20 focus:outline-none focus:border-[var(--color-success)] resize-none transition-colors"
                  />
                </div>

                {/* Source URL */}
                <div>
                  <label className="block text-[10px] font-bold text-white/35 uppercase tracking-widest mb-1.5">
                    Source URL <span className="text-white/20">(optional)</span>
                  </label>
                  <input
                    type="url"
                    value={sourceUrl}
                    onChange={(e) => setSourceUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white placeholder-white/20 focus:outline-none focus:border-white/25 transition-colors"
                  />
                </div>

                {/* Submit */}
                <div className="flex gap-3 pt-1">
                  <button
                    onClick={() => setOpen(false)}
                    disabled={submitting}
                    className="flex-1 py-2.5 rounded-xl border border-white/10 text-white/40 hover:text-white hover:border-white/20 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSubmit}
                    disabled={submitting || !flaggedText.trim() || !correction.trim()}
                    className="flex-1 py-2.5 rounded-xl bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]0/20 hover:bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]0/30 border border-[color-mix(in_srgb,var(--color-warning)_35%,transparent)] text-[var(--color-warning)] text-sm font-bold transition-colors cursor-pointer disabled:opacity-40 flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    {submitting ? (
                      <><div className="w-3.5 h-3.5 border border-[color-mix(in_srgb,var(--color-warning)_30%,transparent)] border-t-amber-400 rounded-full animate-spin" />Submitting...</>
                    ) : (
                      <><i className="ri-flag-line text-sm" />Submit Flag</>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
