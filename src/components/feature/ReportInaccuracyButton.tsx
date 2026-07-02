import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { supabase } from "@/lib/supabase";

interface ReportInaccuracyButtonProps {
  targetType: "product" | "claim" | "fact_check";
  targetId: string;
  targetName: string;
  variant?: "icon" | "text" | "icon-text";
  size?: "sm" | "md";
}

export default function ReportInaccuracyButton({
  targetType,
  targetId,
  targetName,
  variant = "icon-text",
  size = "sm",
}: ReportInaccuracyButtonProps) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [showForm, setShowForm] = useState(false);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const isSm = size === "sm";

  const handleSubmit = async () => {
    if (!user) {
      showToast("Sign in to report inaccuracies", "error");
      return;
    }
    if (!reason) {
      showToast("Please select a reason", "error");
      return;
    }

    setSubmitting(true);
    const { error } = await supabase.from("user_reports").insert({
      reporter_id: user.id,
      reported_id: targetId,
      reason: "other",
      details: `[${targetType.toUpperCase()}] ${targetName}\nReason: ${reason}\nDetails: ${details}`,
    });

    setSubmitting(false);
    if (!error) {
      showToast("Report submitted. Thank you for keeping the community accurate.", "success");
      setShowForm(false);
      setReason("");
      setDetails("");
    } else {
      showToast("Failed to submit report", "error");
    }
  };

  if (showForm) {
    return (
      <div className="rounded-xl border p-4" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
        <p className="text-xs font-bold mb-3" style={{ color: "#1c2b1e" }}>
          Report Inaccuracy: {targetName}
        </p>
        <div className="flex flex-col gap-2 mb-3">
          {[
            { value: "specs_wrong", label: "Technical specs are incorrect" },
            { value: "outdated", label: "Information is outdated" },
            { value: "missing_info", label: "Important information is missing" },
            { value: "misleading", label: "Claim is misleading or exaggerated" },
            { value: "other", label: "Other issue" },
          ].map((opt) => (
            <button
              key={opt.value}
              onClick={() => setReason(opt.value)}
              className={`text-left px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-all ${isSm ? "" : ""}`}
              style={{
                background: reason === opt.value ? "#fef3c7" : "#faf8f4",
                color: reason === opt.value ? "#d97706" : "#6b7c6e",
                border: reason === opt.value ? "1px solid #f59e0b30" : "1px solid transparent",
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <textarea
          value={details}
          onChange={(e) => setDetails(e.target.value.slice(0, 500))}
          placeholder="Additional details (optional)..."
          className="w-full p-3 rounded-lg border text-xs resize-none mb-3"
          style={{ borderColor: "#e0dbd0", background: "#faf8f4", minHeight: 60 }}
          maxLength={500}
        />
        <div className="flex items-center gap-2">
          <button
            onClick={handleSubmit}
            disabled={submitting}
            className="flex-1 py-2 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: "#d97706", opacity: submitting ? 0.6 : 1 }}
          >
            {submitting ? "Submitting..." : "Submit Report"}
          </button>
          <button
            onClick={() => setShowForm(false)}
            className="px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
            style={{ background: "#f3f4f6", color: "#6b7280" }}
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  const baseClasses = `inline-flex items-center gap-1.5 rounded-lg transition-all cursor-pointer whitespace-nowrap ${isSm ? "text-[10px] px-2 py-1" : "text-xs px-3 py-1.5"}`;

  return (
    <button
      onClick={() => setShowForm(true)}
      className={baseClasses}
      style={{ background: "#fef3c7", color: "#d97706" }}
    >
      <i className="ri-flag-line" />
      {variant !== "icon" && "Report Inaccuracy"}
    </button>
  );
}