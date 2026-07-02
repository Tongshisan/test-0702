import { useState } from "react";
import { supabase } from "@/lib/supabase";

interface ReportSpecIssueProps {
  productId: string;
  brand: string;
  modelName: string;
  category: string;
  /** Current visible specs on the card — for pre-filling context */
  visibleSpecs: Array<{ label: string; value: string }>;
  onClose: () => void;
}

type IssueType = "missing" | "incorrect" | "outdated";
type EvidenceMode = "url" | "text";

export default function ReportSpecIssue({
  productId,
  brand,
  modelName,
  category,
  visibleSpecs,
  onClose,
}: ReportSpecIssueProps) {
  const [issueType, setIssueType] = useState<IssueType | null>(null);
  const [fieldName, setFieldName] = useState("");
  const [correctValue, setCorrectValue] = useState("");
  const [evidenceMode, setEvidenceMode] = useState<EvidenceMode>("url");
  const [evidenceUrl, setEvidenceUrl] = useState("");
  const [evidenceText, setEvidenceText] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [validationMsg, setValidationMsg] = useState<string | null>(null);

  const handleSubmit = async () => {
    // Basic validation: at least one piece of data must match the product
    const evidence = evidenceMode === "url" ? evidenceUrl : evidenceText;
    const evidenceLower = evidence.toLowerCase();
    const brandLower = brand.toLowerCase();
    const modelLower = modelName.toLowerCase();

    const brandMatch = evidenceLower.includes(brandLower);
    const modelMatch = evidenceLower.includes(modelLower) || modelLower.split(/[\s-]+/).some((word) => word.length > 2 && evidenceLower.includes(word.toLowerCase()));

    if (!brandMatch && !modelMatch) {
      setValidationMsg(
        `The evidence doesn't appear to reference "${brand} ${modelName}". It will still be submitted but flagged for manual review.`
      );
    } else {
      setValidationMsg(null);
    }

    setSubmitError(null);
    setSubmitting(true);
    try {
      const { error } = await supabase.from("spec_pending_corrections").insert({
        product_id: productId,
        field_name: fieldName || issueType,
        field_label: `${category} spec — ${issueType}`,
        old_value: visibleSpecs.find((s) => s.label.toLowerCase().includes((fieldName || "").toLowerCase()))?.value ?? null,
        proposed_value: correctValue || evidence.slice(0, 200),
        first_source_url: evidenceMode === "url" ? evidenceUrl : null,
        first_reviewer_note: [note, evidenceMode === "text" ? `Evidence: ${evidenceText.slice(0, 500)}` : null, validationMsg ? `⚠️ Auto-flag: ${validationMsg}` : null].filter(Boolean).join(" | "),
        status: "pending",
      });

      if (error) {
        console.error("Failed to submit spec correction:", error);
        setSubmitError(error.message || "Something went wrong. Please try again.");
        return;
      }
      setSubmitted(true);
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="fixed inset-0 z-[550] flex items-center justify-center" style={{ background: "rgba(0,0,0,0.48)" }} onClick={onClose}>
        <div className="rounded-2xl border p-6 max-w-sm w-full mx-4 text-center space-y-3" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }} onClick={(e) => e.stopPropagation()}>
          <div className="w-10 h-10 flex items-center justify-center rounded-full mx-auto" style={{ background: "color-mix(in srgb, var(--color-success) 12%, var(--color-surface))" }}>
            <i className="ri-check-line text-lg" style={{ color: "var(--color-success)" }} />
          </div>
          <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Report received</p>
          <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>Our spec checkers will review your correction for {brand} {modelName}. Thank you for improving the database.</p>
          <button onClick={onClose} className="px-6 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-success)" }}>
            Done
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[550] flex items-center justify-center" style={{ background: "rgba(0,0,0,0.48)" }} onClick={onClose}>
      <div className="rounded-2xl border p-5 max-w-sm w-full mx-4 max-h-[85vh] overflow-y-auto space-y-4" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }} onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Report spec issue</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{brand} {modelName}</p>
          </div>
          <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-full cursor-pointer" style={{ background: "var(--color-surface-muted)" }}>
            <i className="ri-close-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
          </button>
        </div>

        {/* Current specs */}
        {visibleSpecs.length > 0 && (
          <div className="rounded-lg p-2.5 space-y-1" style={{ background: "var(--color-surface-alt)" }}>
            <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Current specs</p>
            {visibleSpecs.map((s, i) => (
              <div key={i} className="flex justify-between text-[10px]">
                <span style={{ color: "var(--color-ink-muted)" }}>{s.label}</span>
                <span className="font-semibold" style={{ color: "var(--color-ink)" }}>{s.value}</span>
              </div>
            ))}
          </div>
        )}

        {/* Issue type */}
        <div>
          <p className="text-[9px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>What's wrong?</p>
          <div className="grid grid-cols-3 gap-1.5">
            {([
              { key: "missing" as IssueType, label: "Missing spec", icon: "ri-question-line" },
              { key: "incorrect" as IssueType, label: "Incorrect value", icon: "ri-error-warning-line" },
              { key: "outdated" as IssueType, label: "Outdated", icon: "ri-history-line" },
            ]).map((opt) => (
              <button
                key={opt.key}
                onClick={() => setIssueType(opt.key)}
                className="px-2 py-2.5 rounded-xl border text-center cursor-pointer transition-all"
                style={{
                  background: issueType === opt.key ? `color-mix(in srgb, var(--color-warning) 10%, var(--color-surface-alt))` : "var(--color-surface-alt)",
                  borderColor: issueType === opt.key ? "var(--color-warning)" : "var(--color-border)",
                }}
              >
                <i className={`${opt.icon} text-[10px] block mb-0.5`} style={{ color: issueType === opt.key ? "var(--color-warning)" : "var(--color-ink-faint)" }} />
                <span className="text-[8px] font-bold whitespace-nowrap" style={{ color: issueType === opt.key ? "var(--color-warning)" : "var(--color-ink-muted)" }}>{opt.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Which field */}
        {issueType && issueType !== "missing" && (
          <div>
            <label className="text-[9px] font-bold uppercase tracking-wider mb-1.5 block" style={{ color: "var(--color-ink-faint)" }}>Which field?</label>
            <input
              type="text"
              value={fieldName}
              onChange={(e) => setFieldName(e.target.value)}
              placeholder="e.g. continuous_watts, capacity_ah..."
              className="w-full px-3 py-2 rounded-lg border text-[11px] outline-none"
              style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
            />
          </div>
        )}

        {/* Correct value */}
        {issueType && issueType !== "missing" && (
          <div>
            <label className="text-[9px] font-bold uppercase tracking-wider mb-1.5 block" style={{ color: "var(--color-ink-faint)" }}>Correct value</label>
            <input
              type="text"
              value={correctValue}
              onChange={(e) => setCorrectValue(e.target.value)}
              placeholder="e.g. 3000W or 200Ah..."
              className="w-full px-3 py-2 rounded-lg border text-[11px] outline-none"
              style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
            />
          </div>
        )}

        {/* Evidence mode toggle */}
        <div>
          <p className="text-[9px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>Evidence</p>
          <div className="flex gap-1 mb-2">
            {([
              { key: "url" as EvidenceMode, label: "URL", icon: "ri-link" },
              { key: "text" as EvidenceMode, label: "Paste text", icon: "ri-file-text-line" },
            ]).map((m) => (
              <button
                key={m.key}
                onClick={() => setEvidenceMode(m.key)}
                className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[9px] font-bold cursor-pointer transition-all"
                style={{
                  background: evidenceMode === m.key ? `color-mix(in srgb, var(--color-learn) 10%, var(--color-surface-alt))` : "var(--color-surface-alt)",
                  borderColor: evidenceMode === m.key ? "var(--color-learn)" : "var(--color-border)",
                  borderWidth: 1,
                  color: evidenceMode === m.key ? "var(--color-learn)" : "var(--color-ink-faint)",
                }}
              >
                <i className={`${m.icon} text-[10px]`} />
                {m.label}
              </button>
            ))}
          </div>
          {evidenceMode === "url" ? (
            <input
              type="url"
              value={evidenceUrl}
              onChange={(e) => setEvidenceUrl(e.target.value)}
              placeholder="https://example.com/spec-sheet.pdf"
              className="w-full px-3 py-2 rounded-lg border text-[11px] outline-none"
              style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
            />
          ) : (
            <textarea
              value={evidenceText}
              onChange={(e) => setEvidenceText(e.target.value.slice(0, 2000))}
              placeholder="Paste spec sheet text, product page info, or datasheet excerpt..."
              rows={8}
              maxLength={2000}
              className="w-full px-3 py-2 rounded-lg border text-[11px] outline-none resize-none"
              style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
            />
          )}
          {evidenceMode === "text" && (
            <p className="text-[8px] mt-1" style={{ color: "var(--color-ink-faint)" }}>{evidenceText.length}/2,000 characters</p>
          )}
        </div>

        {/* Note */}
        <div>
          <label className="text-[9px] font-bold uppercase tracking-wider mb-1.5 block" style={{ color: "var(--color-ink-faint)" }}>Additional note (optional)</label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Any extra context for the reviewer..."
            className="w-full px-3 py-2 rounded-lg border text-[11px] outline-none"
            style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
          />
        </div>

        {/* Validation warning */}
        {validationMsg && (
          <div className="rounded-lg p-2.5 flex items-start gap-2" style={{ background: "color-mix(in srgb, var(--color-warning) 6%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-warning) 20%, var(--color-border))" }}>
            <i className="ri-alert-line text-[10px] mt-0.5 flex-shrink-0" style={{ color: "var(--color-warning)" }} />
            <p className="text-[10px]" style={{ color: "var(--color-warning)" }}>{validationMsg}</p>
          </div>
        )}

        {/* Submit error */}
        {submitError && (
          <div className="rounded-lg p-2.5 flex items-start gap-2" style={{ background: "color-mix(in srgb, var(--color-danger) 6%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, var(--color-border))" }}>
            <i className="ri-error-warning-line text-[10px] mt-0.5 flex-shrink-0" style={{ color: "var(--color-danger)" }} />
            <div>
              <p className="text-[10px] font-bold" style={{ color: "var(--color-danger)" }}>Submission failed</p>
              <p className="text-[9px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>{submitError}</p>
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center gap-2 pt-1">
          <button onClick={onClose} className="flex-1 py-2.5 rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap" style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}>
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={submitting || !issueType || (evidenceMode === "url" ? !evidenceUrl.trim() : !evidenceText.trim())}
            className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all disabled:opacity-40"
            style={{ background: "var(--color-build)" }}
          >
            {submitting ? (
              <span className="flex items-center justify-center gap-1.5"><div className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />Submitting...</span>
            ) : (
              <><i className="ri-send-plane-line mr-1" />Submit report</>
            )}
          </button>
        </div>
        <p className="text-[8px] text-center" style={{ color: "var(--color-ink-faint)" }}>
          Submitted corrections are reviewed by our spec team — usually within 48 hours.
        </p>
      </div>
    </div>
  );
}