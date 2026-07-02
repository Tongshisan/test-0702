import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface Props {
  reportedUserId: string;
  reportedUserName: string;
  isOpen: boolean;
  onClose: () => void;
  onReported?: () => void;
}

const REASONS = [
  { value: "harassment", label: "Harassment or bullying", icon: "ri-user-voice-line", description: "Repeated unwanted contact, threats, or intimidation" },
  { value: "impersonation", label: "Impersonation", icon: "ri-user-forbid-line", description: "Pretending to be someone else or using a similar name" },
  { value: "inappropriate_content", label: "Inappropriate content", icon: "ri-eye-off-line", description: "Sexual content, hate speech, or graphic material" },
  { value: "scam_spam", label: "Scam or spam", icon: "ri-spam-2-line", description: "Solicitation, fraud, or unsolicited commercial messages" },
  { value: "other", label: "Other", icon: "ri-more-line", description: "Something else that violates community guidelines" },
];

export default function ReportUserModal({ reportedUserId, reportedUserName, isOpen, onClose, onReported }: Props) {
  const { user } = useAuth();
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [caseId, setCaseId] = useState("");

  if (!isOpen) return null;

  const handleSubmit = async () => {
    if (!reason || !user) return;
    setSubmitting(true);

    const { data, error } = await supabase.from("user_reports").insert({
      reporter_id: user.id,
      reported_id: reportedUserId,
      reason,
      details: details.trim() || null,
      status: "pending",
    }).select("id").single();

    setSubmitting(false);

    if (!error && data) {
      setCaseId(data.id);
      setSubmitted(true);
      onReported?.();

      // Log audit
      await supabase.from("connection_audit_log").insert({
        user_id: user.id,
        action: "report",
        target_user_id: reportedUserId,
        metadata: { reason, case_id: data.id },
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "color-mix(in srgb, #000 40%, transparent)" }}>
      <div className="w-full max-w-md rounded-2xl border p-5" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
        {!submitted ? (
          <>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "rgba(220,38,38,0.1)" }}>
                <i className="ri-flag-line text-[var(--color-danger)]" />
              </div>
              <div>
                <p className="text-sm font-bold" style={{ color: "#1c2b1e" }}>Report {reportedUserName}</p>
                <p className="text-xs mt-0.5" style={{ color: "#6b7c6e" }}>Your report helps keep the community safe</p>
              </div>
            </div>

            <div className="flex flex-col gap-2 mb-4">
              {REASONS.map((r) => (
                <button
                  key={r.value}
                  onClick={() => setReason(r.value)}
                  className="flex items-start gap-3 p-3 rounded-xl text-left transition-all cursor-pointer"
                  style={reason === r.value
                    ? { background: "rgba(220,38,38,0.06)", border: "1px solid rgba(220,38,38,0.2)" }
                    : { background: "#f8f6f1", border: "1px solid #e0dbd0" }
                  }
                >
                  <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: reason === r.value ? "rgba(220,38,38,0.1)" : "#fff" }}>
                    <i className={`${r.icon} text-sm`} style={{ color: reason === r.value ? "var(--color-danger)" : "#6b7c6e" }} />
                  </div>
                  <div>
                    <p className="text-sm font-semibold" style={{ color: reason === r.value ? "var(--color-danger)" : "#1c2b1e" }}>{r.label}</p>
                    <p className="text-[10px]" style={{ color: "#9aab9d" }}>{r.description}</p>
                  </div>
                </button>
              ))}
            </div>

            <div className="mb-4">
              <label className="text-xs font-bold mb-1.5 block" style={{ color: "#6b7c6e" }}>Additional details (optional)</label>
              <textarea
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Describe what happened..."
                maxLength={500}
                rows={3}
                className="w-full px-3 py-2.5 rounded-xl text-sm resize-none focus:outline-none"
                style={{ background: "#f8f6f1", border: "1px solid #e0dbd0", color: "#1c2b1e" }}
              />
              <p className="text-[10px] mt-1 text-right" style={{ color: "#9aab9d" }}>{details.length}/500</p>
            </div>

            <div className="flex items-start gap-2 px-3 py-2 rounded-xl mb-4" style={{ background: "#f8f6f1", border: "1px solid #e0dbd0" }}>
              <i className="ri-information-line text-xs mt-0.5 flex-shrink-0" style={{ color: "#9aab9d" }} />
              <p className="text-[10px]" style={{ color: "#6b7c6e" }}>
                Reports are reviewed by moderators within 24 hours. False reports may result in account restrictions.
              </p>
            </div>

            <div className="flex gap-3">
              <button
                onClick={onClose}
                className="flex-1 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
                style={{ background: "#f8f6f1", color: "#6b7c6e", border: "1px solid #e0dbd0" }}
              >
                Cancel
              </button>
              <button
                onClick={handleSubmit}
                disabled={submitting || !reason}
                className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-50"
                style={{ background: "var(--color-danger)" }}
              >
                {submitting ? "Submitting..." : "Submit Report"}
              </button>
            </div>
          </>
        ) : (
          <div className="text-center py-4">
            <div className="w-12 h-12 flex items-center justify-center rounded-2xl mx-auto mb-3" style={{ background: "rgba(34,197,94,0.1)" }}>
              <i className="ri-check-line text-[var(--color-success)] text-xl" />
            </div>
            <p className="text-sm font-bold mb-1" style={{ color: "#1c2b1e" }}>Report submitted</p>
            <p className="text-xs mb-3" style={{ color: "#6b7c6e" }}>Case ID: <span className="font-mono font-semibold">{caseId.slice(0, 8)}</span></p>
            <p className="text-[10px]" style={{ color: "#9aab9d" }}>Moderators will review this within 24 hours. You can check the status in your profile.</p>
            <button
              onClick={() => { setSubmitted(false); setReason(""); setDetails(""); setCaseId(""); onClose(); }}
              className="mt-4 px-5 py-2 rounded-xl text-sm font-bold cursor-pointer"
              style={{ background: "#f8f6f1", color: "#6b7c6e", border: "1px solid #e0dbd0" }}
            >
              Close
            </button>
          </div>
        )}
      </div>
    </div>
  );
}