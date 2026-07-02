import { useState } from "react";

interface Props {
  listingTitle: string;
  onClose: () => void;
  onSubmit: (reason: string, details: string) => void;
}

const REPORT_REASONS = [
  { id: "scam", label: "Suspected scam or fraud", icon: "ri-spy-line" },
  { id: "misleading", label: "Misleading description or photos", icon: "ri-eye-off-line" },
  { id: "wrong_category", label: "Wrong category", icon: "ri-folder-warning-line" },
  { id: "dropshipping", label: "Dropshipping / not their item", icon: "ri-truck-line" },
  { id: "dangerous", label: "Dangerous or unsafe item", icon: "ri-alert-line" },
  { id: "duplicate", label: "Duplicate listing", icon: "ri-file-copy-line" },
  { id: "other", label: "Other", icon: "ri-more-line" },
];

export default function ReportListingModal({ listingTitle, onClose, onSubmit }: Props) {
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = () => {
    if (!reason) return;
    onSubmit(reason, details);
    setSubmitted(true);
  };

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div
        className="relative w-full max-w-md rounded-2xl overflow-hidden"
        style={{ background: "#fff", border: "1px solid #e0dbd0" }}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: "#f0ece4" }}>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]">
              <i className="ri-flag-line text-[var(--color-danger)] text-sm" />
            </div>
            <div>
              <h3 className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Report Listing</h3>
              <p className="text-[10px] truncate max-w-[200px]" style={{ color: "#9aab9d" }}>{listingTitle}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer"
            style={{ background: "#f0ece4", color: "#6b7c6e" }}
          >
            <i className="ri-close-line" />
          </button>
        </div>

        {submitted ? (
          <div className="flex flex-col items-center justify-center py-10 px-5 text-center">
            <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-3 bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]">
              <i className="ri-checkbox-circle-fill text-[var(--color-success)] text-2xl" />
            </div>
            <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Report submitted</p>
            <p className="text-xs" style={{ color: "#9aab9d" }}>
              Our moderation team will review this listing. Thank you for keeping the community safe.
            </p>
            <button
              onClick={onClose}
              className="mt-4 px-5 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-learn)" }}
            >
              Done
            </button>
          </div>
        ) : (
          <div className="p-5 flex flex-col gap-4">
            <div>
              <p className="text-xs font-bold mb-2" style={{ color: "var(--color-ink-muted)" }}>
                Why are you reporting this listing?
              </p>
              <div className="flex flex-col gap-1.5">
                {REPORT_REASONS.map((r) => (
                  <button
                    key={r.id}
                    onClick={() => setReason(r.id)}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer text-left"
                    style={{
                      borderColor: reason === r.id ? "var(--color-danger)" : "#e0dbd0",
                      background: reason === r.id ? "#fef2f2" : "#fff",
                      color: reason === r.id ? "#dc2626" : "var(--color-ink)",
                    }}
                  >
                    <i className={`${r.icon} text-sm flex-shrink-0`} />
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-bold mb-1.5 block" style={{ color: "var(--color-ink-muted)" }}>
                Additional details <span style={{ color: "#9aab9d" }}>(optional)</span>
              </label>
              <textarea
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Any extra context that would help our team..."
                rows={3}
                maxLength={500}
                className="w-full px-3 py-2.5 rounded-xl text-xs border outline-none resize-none"
                style={{ borderColor: "#e0dbd0", background: "#fff", color: "var(--color-ink)" }}
              />
            </div>

            <div className="flex gap-2">
              <button
                onClick={onClose}
                className="flex-1 py-2.5 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap"
                style={{ borderColor: "#e0dbd0", color: "#6b7c6e", background: "#fff" }}
              >
                Cancel
              </button>
              <button
                onClick={handleSubmit}
                disabled={!reason}
                className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-40"
                style={{ background: "var(--color-danger)" }}
              >
                Submit Report
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
