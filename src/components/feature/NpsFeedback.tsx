import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { safeParseJson } from "@/lib/safeStorage";

interface Props {
  featureId: string;
  featureName: string;
  delay?: number;
}

const SHOWN_KEY = "offgrid_nps_shown_v1";

function getShownSet(): Set<string> {
  try {
    const raw = localStorage.getItem(SHOWN_KEY);
    if (!raw) return new Set();
    return new Set(safeParseJson(raw, [] as string[]));
  } catch { return new Set(); }
}

function markShown(featureId: string) {
  try {
    const shown = getShownSet();
    shown.add(featureId);
    localStorage.setItem(SHOWN_KEY, JSON.stringify([...shown]));
  } catch { /* ignore */ }
}

export default function NpsFeedback({ featureId, featureName, delay = 30000 }: Props) {
  const { user } = useAuth();
  const [visible, setVisible] = useState(false);
  const [rating, setRating] = useState<number | null>(null);
  const [feedback, setFeedback] = useState("");
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (getShownSet().has(featureId)) return;
    const timer = setTimeout(() => setVisible(true), delay);
    return () => clearTimeout(timer);
  }, [featureId, delay]);

  const handleSubmit = async () => {
    if (!rating) return;
    markShown(featureId);
    setSubmitted(true);
    if (user) {
      await supabase.from("feedback").insert({
        user_id: user.id,
        type: "nps",
        feature_id: featureId,
        feature_name: featureName,
        rating,
        message: feedback || null,
      });
    }
    setTimeout(() => setVisible(false), 2000);
  };

  const handleDismiss = () => {
    markShown(featureId);
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div
      className="fixed bottom-6 right-6 z-[400] w-80 rounded-2xl overflow-hidden shadow-2xl transition-all"
      style={{
        background: "#fff",
        border: "1px solid #e0dbd0",
        animation: "npsIn 0.3s cubic-bezier(0.16,1,0.3,1)",
      }}
    >
      <style>{`
        @keyframes npsIn {
          from { opacity: 0; transform: translateY(12px) scale(0.96); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
      `}</style>

      <div className="p-4">
        <div className="flex items-start justify-between gap-2 mb-3">
          <div>
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Is this useful?</p>
            <p className="text-[10px]" style={{ color: "#a0b0a4" }}>{featureName}</p>
          </div>
          <button onClick={handleDismiss} className="w-5 h-5 flex items-center justify-center rounded cursor-pointer" style={{ color: "#a0b0a4" }}>
            <i className="ri-close-line text-xs" />
          </button>
        </div>

        {submitted ? (
          <div className="flex items-center gap-2 py-2">
            <i className="ri-checkbox-circle-line text-sm" style={{ color: "#22c55e" }} />
            <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>Thanks for your feedback!</p>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-1 mb-3">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  onClick={() => setRating(n)}
                  className="flex-1 h-9 rounded-lg text-xs font-bold transition-all cursor-pointer"
                  style={{
                    background: rating === n ? "var(--color-learn)" : "#f0ece4",
                    color: rating === n ? "#fff" : "#6b7c6e",
                    border: rating === n ? "1px solid var(--color-learn)" : "1px solid #e0dbd0",
                  }}
                >
                  {n}
                </button>
              ))}
            </div>
            <p className="text-[9px] text-center mb-2" style={{ color: "#a0b0a4" }}>
              1 = Not useful · 5 = Extremely useful
            </p>

            {rating !== null && (
              <div className="flex flex-col gap-2">
                <textarea
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  placeholder="What would make this better? (optional)"
                  rows={2}
                  maxLength={200}
                  className="w-full rounded-lg px-3 py-2 text-xs focus:outline-none resize-none"
                  style={{ background: "#faf8f4", border: "1px solid #e0dbd0", color: "#1c2b1e" }}
                />
                <button
                  onClick={handleSubmit}
                  className="w-full py-2 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                  style={{ background: "var(--color-learn)" }}
                >
                  Submit Feedback
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}