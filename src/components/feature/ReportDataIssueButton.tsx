import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { awardPoints } from "@/lib/communityPoints";

interface ReportDataIssueButtonProps {
  productName: string;
  productId?: string;
  fieldName?: string;
  reportedValue?: string;
  className?: string;
}

/**
 * Inline "Report spec issue" button on product cards/pages.
 * Submits directly into product_spec_reviews as a user-flagged correction task —
 * goes straight to the Specs Hub queue rather than generic feedback noise.
 */
export default function ReportDataIssueButton({
  productName,
  productId,
  fieldName,
  reportedValue,
  className = "",
}: ReportDataIssueButtonProps) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [field, setField] = useState(fieldName ?? "");
  const [currentValue, setCurrentValue] = useState(reportedValue ?? "");
  const [correctValue, setCorrectValue] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const accent = "#2d6a4f";
  const border = "#e0dbd0";
  const text = "#1c2b1e";
  const textMuted = "#6b7c6e";
  const textFaint = "#a0b0a4";

  const handleSubmit = async () => {
    if (!field.trim() || !correctValue.trim()) {
      showToast("Please fill in the field name and correct value", "error");
      return;
    }
    setSubmitting(true);
    try {
      const { data: inserted, error } = await supabase.from("product_spec_reviews").insert({
        product_id: productId ?? null,
        product_name: productName,
        field_name: field.trim(),
        current_value: currentValue.trim() || null,
        suggested_value: correctValue.trim(),
        source_url: sourceUrl.trim() || null,
        status: "pending",
        reported_by: user?.id ?? null,
        priority: "medium",
        created_at: new Date().toISOString(),
      }).select("id").single();
      if (error) throw error;
      // Award Sentinel Program points
      if (user?.id && inserted?.id) {
        await awardPoints(user.id, "ACCURACY_REPORT", inserted.id, "question", `Spec correction: ${productName} · ${field.trim()}`);
      }
      setSubmitted(true);
      setTimeout(() => {
        setOpen(false);
        setSubmitted(false);
        setField(fieldName ?? "");
        setCurrentValue(reportedValue ?? "");
        setCorrectValue("");
        setSourceUrl("");
      }, 2500);
    } catch {
      showToast("Failed to submit — please try again", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <button
        onClick={(e) => { e.stopPropagation(); setOpen(true); }}
        className={`inline-flex items-center gap-1 text-[10px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${className}`}
        style={{ color: textFaint }}
        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-warning)"; }}
        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; }}
        title={`Report a spec issue with ${productName}`}
      >
        <i className="ri-flag-line text-[10px]" />
        Report spec issue
        <span className="ml-1 text-[9px] font-bold px-1 py-0.5 rounded-full" style={{ background: "#f9731615", color: "var(--color-warning)" }}>30 pts</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => !submitting && setOpen(false)} />
          <div className="relative w-full max-w-md rounded-2xl overflow-hidden" style={{ background: "#ffffff", border: `1px solid ${border}` }}>
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: `1px solid ${border}`, background: "#f8f6f1" }}>
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 flex items-center justify-center rounded-xl" style={{ background: "rgba(249,115,22,0.12)", border: "1px solid rgba(249,115,22,0.25)" }}>
                  <i className="ri-flag-line text-sm" style={{ color: "var(--color-warning)" }} />
                </div>
                <div>
                  <p className="text-sm font-bold" style={{ color: text }}>Report Spec Issue</p>
                  <p className="text-[10px]" style={{ color: textFaint }}>{productName}</p>
                </div>
              </div>
              <button onClick={() => setOpen(false)} disabled={submitting} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: textFaint }}>
                <i className="ri-close-line text-sm" />
              </button>
            </div>

            {submitted ? (
              <div className="px-5 py-10 text-center">
                <div className="w-12 h-12 flex items-center justify-center rounded-2xl mx-auto mb-3" style={{ background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.2)" }}>
                  <i className="ri-check-line text-[var(--color-success)] text-xl" />
                </div>
                <p className="text-sm font-bold mb-1" style={{ color: text }}>Thanks for the report!</p>
                <p className="text-xs" style={{ color: textMuted }}>This has been sent to the Specs Hub for review by our spec team.</p>
              </div>
            ) : (
              <div className="px-5 py-5 flex flex-col gap-4">
                <div className="rounded-xl p-3 text-xs" style={{ background: "rgba(249,115,22,0.06)", border: "1px solid rgba(249,115,22,0.15)", color: textMuted }}>
                  <strong style={{ color: text }}>Spotted a wrong spec?</strong> Tell us what field is wrong and what the correct value should be. Our Specs Hub team will verify it against the official datasheet.
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest mb-1.5" style={{ color: textFaint }}>
                    Which field is wrong? <span style={{ color: "var(--color-danger)" }}>*</span>
                  </label>
                  <input
                    type="text"
                    value={field}
                    onChange={(e) => setField(e.target.value)}
                    placeholder="e.g. Capacity (Ah), Weight, Voltage, Warranty..."
                    className="w-full rounded-xl px-3 py-2.5 text-sm focus:outline-none"
                    style={{ background: "#f8f6f1", border: `1px solid ${border}`, color: text }}
                    onFocus={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; }}
                    onBlur={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; }}
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest mb-1.5" style={{ color: textFaint }}>
                    What does it currently show?
                  </label>
                  <input
                    type="text"
                    value={currentValue}
                    onChange={(e) => setCurrentValue(e.target.value)}
                    placeholder="e.g. 100Ah"
                    className="w-full rounded-xl px-3 py-2.5 text-sm focus:outline-none"
                    style={{ background: "#f8f6f1", border: `1px solid ${border}`, color: text }}
                    onFocus={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; }}
                    onBlur={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; }}
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest mb-1.5" style={{ color: textFaint }}>
                    What should it be? <span style={{ color: "var(--color-danger)" }}>*</span>
                  </label>
                  <input
                    type="text"
                    value={correctValue}
                    onChange={(e) => setCorrectValue(e.target.value)}
                    placeholder="e.g. 120Ah"
                    className="w-full rounded-xl px-3 py-2.5 text-sm focus:outline-none"
                    style={{ background: "#f8f6f1", border: `1px solid ${border}`, color: text }}
                    onFocus={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; }}
                    onBlur={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; }}
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest mb-1.5" style={{ color: textFaint }}>
                    Source URL <span style={{ color: textFaint }}>(optional but helpful)</span>
                  </label>
                  <input
                    type="url"
                    value={sourceUrl}
                    onChange={(e) => setSourceUrl(e.target.value)}
                    placeholder="Link to the official datasheet or product page..."
                    className="w-full rounded-xl px-3 py-2.5 text-sm focus:outline-none"
                    style={{ background: "#f8f6f1", border: `1px solid ${border}`, color: text }}
                    onFocus={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; }}
                    onBlur={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; }}
                  />
                </div>

                <div className="flex gap-3 pt-1">
                  <button onClick={() => setOpen(false)} disabled={submitting}
                    className="flex-1 py-2.5 rounded-xl text-sm font-medium cursor-pointer whitespace-nowrap"
                    style={{ border: `1px solid ${border}`, color: textMuted }}>
                    Cancel
                  </button>
                  <button onClick={handleSubmit} disabled={submitting || !field.trim() || !correctValue.trim()}
                    className="flex-1 py-2.5 rounded-xl text-sm font-bold cursor-pointer disabled:opacity-40 flex items-center justify-center gap-2 whitespace-nowrap"
                    style={{ background: "var(--color-warning)", color: "#ffffff" }}>
                    {submitting
                      ? <><div className="w-3.5 h-3.5 border border-white/30 border-t-white rounded-full animate-spin" />Submitting...</>
                      : <><i className="ri-send-plane-line text-sm" />Submit Report</>}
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
