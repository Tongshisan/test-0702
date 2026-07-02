/**
 * CommunityDefaultsFeedback — Close the loop on smart defaults
 *
 * Sprint 10: After 30 days, ask users how accurate our default loads were.
 * Let them anonymously contribute usage back to improve community data.
 */

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { safeParseJson } from "@/lib/safeStorage";

interface Props {
  systemId: string;
  systemType: string;
  daysSinceCreated: number;
}

const FEEDBACK_GIVEN_KEY = "offgrid_defaults_feedback_given";

function hasGivenFeedback(systemId: string): boolean {
  try {
    const given = safeParseJson(localStorage.getItem(FEEDBACK_GIVEN_KEY), [] as unknown[]);
    return given.includes(systemId);
  } catch { return false; }
}

function markFeedbackGiven(systemId: string): void {
  try {
    const given = safeParseJson(localStorage.getItem(FEEDBACK_GIVEN_KEY), [] as unknown[]);
    if (!given.includes(systemId)) {
      given.push(systemId);
      localStorage.setItem(FEEDBACK_GIVEN_KEY, JSON.stringify(given.slice(-10)));
    }
  } catch { /* ignore */ }
}

export default function CommunityDefaultsFeedback({ systemId, systemType, daysSinceCreated }: Props) {
  const { user } = useAuth();
  const [show, setShow] = useState(false);
  const [rating, setRating] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    // Only show after 14 days, not before
    if (daysSinceCreated < 14) return;
    if (hasGivenFeedback(systemId)) return;
    // Show with a small delay so it doesn't feel intrusive
    const timer = setTimeout(() => setShow(true), 3000);
    return () => clearTimeout(timer);
  }, [systemId, daysSinceCreated]);

  const handleSubmit = async () => {
    if (!user || rating === null) return;
    try {
      await supabase.from("feedback").insert({
        user_id: user.id,
        feature: "community_defaults_accuracy",
        rating,
        metadata: { system_id: systemId, system_type: systemType, days_since_created: daysSinceCreated },
        created_at: new Date().toISOString(),
      });
      markFeedbackGiven(systemId);
      setSubmitted(true);
    } catch { /* ignore */ }
  };

  if (!show || submitted) return null;

  return (
    <div className="rounded-xl border overflow-hidden mb-4" style={{ background: "#ffffff", borderColor: "#e8e3da" }}>
      <div className="p-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-learn) 8%)" }}>
            <i className="ri-group-line text-sm" style={{ color: "var(--color-learn)" }} />
          </div>
          <div className="flex-1">
            <p className="text-xs font-bold mb-1" style={{ color: "#1c2b1e" }}>Help other members</p>
            <p className="text-[11px] leading-snug mb-3" style={{ color: "#6b7c6e" }}>
              You&apos;ve had your {systemType} for {daysSinceCreated} days. How accurate were our default load suggestions?
            </p>
            <div className="flex items-center gap-1 mb-3">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  onClick={() => setRating(star)}
                  className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer transition-all"
                  style={{ background: rating && star <= rating ? "#eab30815" : "color-mix(in srgb, #000 3%, transparent)" }}
                >
                  <i
                    className="ri-star-fill text-sm"
                    style={{ color: rating && star <= rating ? "#eab308" : "#d8d3c8" }}
                  />
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleSubmit}
                disabled={rating === null}
                className="px-4 py-2 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-40"
                style={{ background: "var(--color-learn)" }}
              >
                Submit feedback
              </button>
              <button
                onClick={() => { markFeedbackGiven(systemId); setShow(false); }}
                className="text-xs font-semibold cursor-pointer"
                style={{ color: "#a0b0a4" }}
              >
                Not now
              </button>
            </div>
            <p className="text-[9px] mt-2" style={{ color: "#c0bab0" }}>
              Your feedback is anonymous and helps improve default loads for future members.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}