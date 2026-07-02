import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import type { Installer } from "@/pages/installer-finder/components/InstallerCard";

interface Props {
  installer: Installer;
  onClose: () => void;
  onSubmitted: () => void;
}

export default function InstallerReviewModal({ installer, onClose, onSubmitted }: Props) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [body, setBody] = useState("");
  const [usedInstaller, setUsedInstaller] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!user) { showToast("Sign in to leave a review", "error"); return; }
    if (rating === 0) { showToast("Please select a star rating", "error"); return; }
    if (body.trim().length < 20) { showToast("Please write at least 20 characters", "error"); return; }

    setSubmitting(true);
    try {
      const { error } = await supabase.from("installer_reviews").insert({
        installer_id: installer.id,
        user_id: user.id,
        rating,
        body: body.trim(),
        verified_user: usedInstaller,
      });
      if (error) throw error;

      // Update installer rating_avg + rating_count + verified_count
      const newCount = installer.rating_count + 1;
      const newAvg = ((installer.rating_avg * installer.rating_count) + rating) / newCount;
      await supabase.from("community_installers").update({
        rating_avg: Math.round(newAvg * 10) / 10,
        rating_count: newCount,
        verified_count: usedInstaller ? installer.verified_count + 1 : installer.verified_count,
      }).eq("id", installer.id);

      showToast("Review submitted — thanks!", "success");
      onSubmitted();
      onClose();
    } catch {
      showToast("Couldn't submit review — try again", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const displayRating = hoverRating || rating;

  const ratingLabels = ["", "Poor", "Below average", "Average", "Good", "Excellent"];

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl w-full max-w-md overflow-hidden" style={{ border: "1px solid #e0dbd0" }}>
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: "#e0dbd0" }}>
          <div>
            <h3 className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Leave a Review</h3>
            <p className="text-xs mt-0.5" style={{ color: "var(--color-ink-muted)" }}>{installer.name}{installer.business_name ? ` · ${installer.business_name}` : ""}</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer transition-colors" style={{ color: "#a0b0a4" }} onMouseEnter={(e) => (e.currentTarget.style.color = "#1c2b1e")} onMouseLeave={(e) => (e.currentTarget.style.color = "#a0b0a4")}>
            <i className="ri-close-line text-base" />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-4">
          {/* Star rating */}
          <div>
            <p className="text-xs font-semibold mb-2" style={{ color: "var(--color-ink-muted)" }}>Overall rating</p>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((s) => (
                <button
                  key={s}
                  onClick={() => setRating(s)}
                  onMouseEnter={() => setHoverRating(s)}
                  onMouseLeave={() => setHoverRating(0)}
                  className="w-9 h-9 flex items-center justify-center rounded-lg cursor-pointer transition-all"
                  style={{ background: s <= displayRating ? "rgba(232,160,32,0.12)" : "#f8f6f1" }}
                >
                  <i className={`${s <= displayRating ? "ri-star-fill" : "ri-star-line"} text-xl transition-colors`} style={{ color: s <= displayRating ? "#e8a020" : "#d6cfc4" }} />
                </button>
              ))}
              {displayRating > 0 && (
                <span className="text-sm font-bold ml-2" style={{ color: "#e8a020" }}>{ratingLabels[displayRating]}</span>
              )}
            </div>
          </div>

          {/* Review body */}
          <div>
            <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--color-ink-muted)" }}>Your review</label>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value.slice(0, 500))}
              placeholder="What was your experience? What type of system did they install? Would you recommend them?"
              rows={4}
              className="w-full rounded-xl px-3 py-2.5 text-sm resize-none focus:outline-none transition-colors"
              style={{ border: "1px solid #e0dbd0", color: "#1c2b1e", background: "#faf8f4" }}
              onFocus={(e) => (e.currentTarget.style.borderColor = "var(--color-learn)")}
              onBlur={(e) => (e.currentTarget.style.borderColor = "#e0dbd0")}
            />
            <p className="text-[10px] mt-1 text-right" style={{ color: "#a0b0a4" }}>{body.length}/500</p>
          </div>

          {/* Verified user toggle */}
          <button
            onClick={() => setUsedInstaller((v) => !v)}
            className="flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all text-left"
            style={usedInstaller ? { background: "color-mix(in srgb, var(--color-learn) 0.06)", borderColor: "color-mix(in srgb, var(--color-learn) 0.3)" } : { background: "#faf8f4", borderColor: "#e0dbd0" }}
          >
            <div className="w-5 h-5 flex items-center justify-center rounded-md border-2 flex-shrink-0 transition-all" style={usedInstaller ? { background: "var(--color-learn)", borderColor: "var(--color-learn)" } : { background: "transparent", borderColor: "#d6cfc4" }}>
              {usedInstaller && <i className="ri-check-line text-white text-[10px]" />}
            </div>
            <div>
              <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>I&apos;ve used this installer</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Adds a &quot;Verified User&quot; badge to your review</p>
            </div>
          </button>

          {/* Submit */}
          <button
            onClick={handleSubmit}
            disabled={submitting || rating === 0 || body.trim().length < 20}
            className="w-full py-3 rounded-xl text-sm font-bold text-white transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 whitespace-nowrap"
            style={{ background: "var(--color-learn)" }}
          >
            {submitting ? (
              <><div className="w-4 h-4 border border-white/30 border-t-white rounded-full animate-spin" />Submitting...</>
            ) : (
              <><i className="ri-send-plane-line" />Submit Review</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
