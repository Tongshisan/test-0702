import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface Props {
  targetId: string;
  targetType: "question" | "answer";
  currentFlagCount: number;
  onFlagged?: () => void;
}

const FLAG_REASONS = [
  { value: "hate_speech", label: "Hate speech or harassment" },
  { value: "spam", label: "Spam or self-promotion" },
  { value: "misinformation", label: "Misinformation or dangerous advice" },
  { value: "privacy", label: "Sharing private contact info" },
  { value: "off_topic", label: "Off-topic or irrelevant" },
  { value: "other", label: "Other" },
];

export default function FlagButton({ targetId, targetType, currentFlagCount, onFlagged }: Props) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [selectedReason, setSelectedReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  if (!user) return null;

  const handleFlag = async () => {
    if (!selectedReason) return;
    setSubmitting(true);

    // Insert flag
    await supabase.from("community_flags").insert({
      reporter_user_id: user.id,
      target_id: targetId,
      target_type: targetType,
      reason: selectedReason,
    });

    // Increment flag count
    const table = targetType === "question" ? "community_questions" : "community_answers";
    const newCount = currentFlagCount + 1;
    await supabase.from(table).update({ flag_count: newCount }).eq("id", targetId);

    // Auto-hide if 3+ flags
    if (newCount >= 3) {
      await supabase.from(table).update({ status: "flagged" }).eq("id", targetId);
    }

    setSubmitting(false);
    setDone(true);
    setOpen(false);
    onFlagged?.();
  };

  if (done) {
    return (
      <span className="flex items-center gap-1 text-[10px] text-[#a0b0a4] whitespace-nowrap">
        <i className="ri-flag-fill text-[var(--color-warning)]/50" />Reported
      </span>
    );
  }

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1 text-[10px] text-[#a0b0a4] hover:text-[var(--color-warning)] transition-colors cursor-pointer whitespace-nowrap"
        title="Report this post"
      >
        <i className="ri-flag-line" />Flag
      </button>

      {open && (
        <div className="absolute bottom-6 right-0 w-56 border rounded-xl z-50 overflow-hidden" style={{ background: "#ffffff", borderColor: "#d6cfc4", boxShadow: "0 4px 16px color-mix(in srgb, #0000.1)" }}>
          <div className="px-3 py-2.5 border-b" style={{ borderColor: "#e8e2d8" }}>
            <p className="text-xs font-bold text-[#1c2b1e]">Report this {targetType}</p>
          </div>
          <div className="p-2 flex flex-col gap-0.5">
            {FLAG_REASONS.map((r) => (
              <button
                key={r.value}
                onClick={() => setSelectedReason(r.value)}
                className={`w-full text-left px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer ${selectedReason === r.value ? "font-bold" : "hover:bg-[#f8f6f1] hover:text-[#1c2b1e]"}`}
                style={selectedReason === r.value ? { background: "color-mix(in srgb, var(--color-warning) 15%, transparent)", color: "var(--color-warning)" } : { color: "#6b7c6e" }}
              >
                {r.label}
              </button>
            ))}
          </div>
          <div className="px-2 pb-2 flex gap-2">
            <button
              onClick={() => setOpen(false)}
              className="flex-1 py-1.5 rounded-lg border text-xs text-[#6b7c6e] hover:text-[#1c2b1e] hover:bg-[#f0ece4] transition-colors cursor-pointer whitespace-nowrap"
              style={{ borderColor: "#d6cfc4" }}
            >
              Cancel
            </button>
            <button
              onClick={handleFlag}
              disabled={!selectedReason || submitting}
              className="flex-1 py-1.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
              style={{ background: "color-mix(in srgb, var(--color-warning) 20%, transparent)", borderColor: "color-mix(in srgb, var(--color-warning) 30%, transparent)", color: "var(--color-warning)" }}
            >
              {submitting ? "Reporting..." : "Report"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
