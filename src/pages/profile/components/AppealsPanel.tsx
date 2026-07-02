import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";

interface AppealItem {
  id: string;
  type: "warning" | "mute" | "ban";
  reason: string;
  created_at: string;
  status: "active" | "appealed" | "resolved";
  appeal_status?: "submitted" | "under_review" | "granted" | "denied";
  appeal_submitted_at?: string;
  appeal_response?: string;
}

export default function AppealsPanel() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [items, setItems] = useState<AppealItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState<AppealItem | null>(null);
  const [appealText, setAppealText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!user) return;
    loadItems();
  }, [user]);

  const loadItems = async () => {
    setLoading(true);
    // Load warnings from community_warning_actions
    const { data: warnings } = await supabase
      .from("community_warning_actions")
      .select("id, reason, created_at, action_type")
      .eq("user_id", user!.id)
      .order("created_at", { ascending: false });

    if (warnings) {
      setItems(
        warnings.map((w) => ({
          id: w.id,
          type: w.action_type as "warning" | "mute" | "ban",
          reason: w.reason,
          created_at: w.created_at,
          status: "active",
        }))
      );
    }
    setLoading(false);
  };

  const submitAppeal = async () => {
    if (!selectedItem || !appealText.trim()) return;
    setSubmitting(true);

    // Update the warning action with appeal info
    const { error } = await supabase
      .from("community_warning_actions")
      .update({
        appeal_text: appealText.trim(),
        appeal_submitted_at: new Date().toISOString(),
        appeal_status: "submitted",
      })
      .eq("id", selectedItem.id);

    if (!error) {
      // Log appeal to connection_audit_log for transparency reporting
      await supabase.from("connection_audit_log").insert({
        user_id: user!.id,
        action: "appeal",
        metadata: {
          appeal_id: selectedItem.id,
          action_type: selectedItem.type,
          reason: selectedItem.reason,
          appeal_text: appealText.trim().slice(0, 200),
        },
      });

      showToast("Appeal submitted. You'll hear back within 48 hours.", "success");
      setSelectedItem(null);
      setAppealText("");
      await loadItems();
    } else {
      showToast("Failed to submit appeal", "error");
    }
    setSubmitting(false);
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-[var(--color-surface-border)] bg-[var(--color-card)] p-5">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded-full animate-pulse" style={{ background: "#e0dbd0" }} />
          <div className="h-4 w-32 rounded animate-pulse" style={{ background: "#e0dbd0" }} />
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return null; // Don't show if no actionable items
  }

  return (
    <div className="rounded-2xl border border-[var(--color-surface-border)] bg-[var(--color-card)] overflow-hidden">
      <div className="flex items-center gap-3 px-5 py-4 border-b border-[var(--color-surface-border)]">
        <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(232,160,32,0.1)" }}>
          <i className="ri-file-list-3-line text-sm" style={{ color: "#e8a020" }} />
        </div>
        <div className="flex-1">
          <p className="text-sm font-extrabold" style={{ color: "#1c2b1e" }}>Appeals</p>
          <p className="text-[10px]" style={{ color: "#6b7c6e" }}>{items.length} active action{items.length !== 1 ? "s" : ""}</p>
        </div>
      </div>

      <div className="p-5 flex flex-col gap-3">
        {items.map((item) => (
          <div key={item.id} className="flex items-start gap-3 p-3 rounded-xl" style={{ background: "#f8f6f1", border: "1px solid #e0dbd0" }}>
            <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{
              background: item.type === "ban" ? "rgba(220,38,38,0.1)" : item.type === "mute" ? "rgba(232,160,32,0.1)" : "rgba(56,189,248,0.1)",
            }}>
              <i className={`${item.type === "ban" ? "ri-forbid-line" : item.type === "mute" ? "ri-volume-mute-line" : "ri-alert-line"} text-sm`} style={{
                color: item.type === "ban" ? "#dc2626" : item.type === "mute" ? "#e8a020" : "#38bdf8",
              }} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold capitalize" style={{ color: "#1c2b1e" }}>{item.type}</span>
                <span className="text-[9px]" style={{ color: "#9aab9d" }}>
                  {new Date(item.created_at).toLocaleDateString("en-AU", { day: "numeric", month: "short" })}
                </span>
              </div>
              <p className="text-xs mt-0.5" style={{ color: "#6b7c6e" }}>{item.reason}</p>

              {item.appeal_status ? (
                <div className="mt-2">
                  <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{
                    background: item.appeal_status === "granted" ? "rgba(34,197,94,0.1)" : item.appeal_status === "denied" ? "rgba(220,38,38,0.1)" : "rgba(232,160,32,0.1)",
                    color: item.appeal_status === "granted" ? "#16a34a" : item.appeal_status === "denied" ? "#dc2626" : "#e8a020",
                  }}>
                    Appeal: {item.appeal_status.replace("_", " ")}
                  </span>
                  {item.appeal_response && (
                    <p className="text-[10px] mt-1 italic" style={{ color: "#9aab9d" }}>&ldquo;{item.appeal_response}&rdquo;</p>
                  )}
                </div>
              ) : (
                <button
                  onClick={() => setSelectedItem(item)}
                  className="mt-2 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
                  style={{ background: "rgba(232,160,32,0.1)", color: "#e8a020", border: "1px solid rgba(232,160,32,0.2)" }}
                >
                  Appeal this {item.type}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Appeal modal */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "color-mix(in srgb, #0000.4)" }}>
          <div className="w-full max-w-md rounded-2xl border p-5" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "rgba(232,160,32,0.1)" }}>
                <i className="ri-file-list-3-line text-[var(--color-warning)]" />
              </div>
              <div>
                <p className="text-sm font-bold" style={{ color: "#1c2b1e" }}>Appeal {selectedItem.type}</p>
                <p className="text-xs mt-0.5" style={{ color: "#6b7c6e" }}>Explain why this action should be reviewed</p>
              </div>
            </div>

            <div className="mb-4 p-3 rounded-xl" style={{ background: "#f8f6f1", border: "1px solid #e0dbd0" }}>
              <p className="text-[10px] font-bold uppercase tracking-widest mb-1" style={{ color: "#9aab9d" }}>Original reason</p>
              <p className="text-xs" style={{ color: "#6b7c6e" }}>{selectedItem.reason}</p>
            </div>

            <textarea
              value={appealText}
              onChange={(e) => setAppealText(e.target.value)}
              placeholder="Explain your side of the story..."
              maxLength={500}
              rows={4}
              className="w-full px-3 py-2.5 rounded-xl text-sm resize-none focus:outline-none mb-2"
              style={{ background: "#f8f6f1", border: "1px solid #e0dbd0", color: "#1c2b1e" }}
            />
            <p className="text-[10px] text-right mb-4" style={{ color: "#9aab9d" }}>{appealText.length}/500</p>

            <div className="flex items-start gap-2 px-3 py-2 rounded-xl mb-4" style={{ background: "rgba(232,160,32,0.06)", border: "1px solid rgba(232,160,32,0.15)" }}>
              <i className="ri-information-line text-xs mt-0.5 flex-shrink-0" style={{ color: "#e8a020" }} />
              <p className="text-[10px]" style={{ color: "#6b7c6e" }}>
                Appeals are reviewed by a different moderator within 48 hours. Be honest and specific.
              </p>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => { setSelectedItem(null); setAppealText(""); }}
                className="flex-1 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
                style={{ background: "#f8f6f1", color: "#6b7c6e", border: "1px solid #e0dbd0" }}
              >
                Cancel
              </button>
              <button
                onClick={submitAppeal}
                disabled={submitting || !appealText.trim()}
                className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-50"
                style={{ background: "#e8a020" }}
              >
                {submitting ? "Submitting..." : "Submit Appeal"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}