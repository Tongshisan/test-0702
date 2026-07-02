import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { supabase } from "@/lib/supabase";

interface ChallengeClaimButtonProps {
  claimId: string;
  claimText: string;
  badgeType: string;
  variant?: "icon" | "text" | "icon-text";
}

export default function ChallengeClaimButton({
  claimId,
  claimText,
  badgeType,
  variant = "icon-text",
}: ChallengeClaimButtonProps) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [showForm, setShowForm] = useState(false);
  const [challengeReason, setChallengeReason] = useState("");
  const [evidence, setEvidence] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!user) {
      showToast("Sign in to challenge claims", "error");
      return;
    }
    if (!challengeReason) {
      showToast("Please explain why this claim is inaccurate", "error");
      return;
    }

    setSubmitting(true);
    const { error } = await supabase.from("user_reports").insert({
      reporter_id: user.id,
      reported_id: claimId,
      reason: "other",
      details: `[CHALLENGE CLAIM] Badge: ${badgeType}\nClaim: "${claimText}"\nReason: ${challengeReason}\nEvidence: ${evidence}`,
    });

    setSubmitting(false);
    if (!error) {
      showToast("Challenge submitted for fact-checker review", "success");
      setShowForm(false);
      setChallengeReason("");
      setEvidence("");
    } else {
      showToast("Failed to submit challenge", "error");
    }
  };

  if (showForm) {
    return (
      <div className="rounded-xl border p-4" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
        <div className="flex items-center gap-2 mb-3">
          <i className="ri-shield-check-line text-sm" style={{ color: "#2563eb" }} />
          <p className="text-xs font-bold" style={{ color: "#1c2b1e" }}>Challenge This Claim</p>
        </div>
        <div className="p-2.5 rounded-lg mb-3" style={{ background: "#f8f6f1" }}>
          <p className="text-[10px] font-bold mb-1" style={{ color: "#a0b0a4" }}>Claim being challenged:</p>
          <p className="text-xs" style={{ color: "#6b7c6e" }}>&ldquo;{claimText}&rdquo;</p>
        </div>
        <textarea
          value={challengeReason}
          onChange={(e) => setChallengeReason(e.target.value.slice(0, 500))}
          placeholder="Why is this claim inaccurate? Be specific..."
          className="w-full p-3 rounded-lg border text-xs resize-none mb-2"
          style={{ borderColor: "#e0dbd0", background: "#faf8f4", minHeight: 80 }}
          maxLength={500}
        />
        <textarea
          value={evidence}
          onChange={(e) => setEvidence(e.target.value.slice(0, 500))}
          placeholder="Evidence or sources (optional)..."
          className="w-full p-3 rounded-lg border text-xs resize-none mb-3"
          style={{ borderColor: "#e0dbd0", background: "#faf8f4", minHeight: 60 }}
          maxLength={500}
        />
        <div className="flex items-center gap-2">
          <button
            onClick={handleSubmit}
            disabled={submitting}
            className="flex-1 py-2 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: "#2563eb", opacity: submitting ? 0.6 : 1 }}
          >
            {submitting ? "Submitting..." : "Submit Challenge"}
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

  return (
    <button
      onClick={() => setShowForm(true)}
      className="inline-flex items-center gap-1 text-[9px] font-bold px-2 py-1 rounded-full cursor-pointer whitespace-nowrap transition-all"
      style={{ background: "#dbeafe", color: "#2563eb" }}
    >
      <i className="ri-shield-check-line" />
      {variant !== "icon" && "Challenge"}
    </button>
  );
}