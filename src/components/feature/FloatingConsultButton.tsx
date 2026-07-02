import { useState } from "react";
import { Link } from "react-router-dom";

export default function FloatingConsultButton() {
  const [expanded, setExpanded] = useState(false);

  return (
    // Positioned bottom-right, above the AI chat widget (which sits at bottom-4 right-4)
    // We sit at bottom-24 to clear it cleanly
    <div className="fixed bottom-24 right-5 z-40 flex flex-col items-end gap-2">
      {/* Expanded tooltip — opens upward, aligned right */}
      {expanded && (
        <div className="bg-[#1a1a1a] border border-[#f97316]/30 rounded-2xl p-4 w-60 mb-1">
          <p className="text-sm font-bold text-white mb-1">Book a Consultation</p>
          <p className="text-xs text-white/50 leading-relaxed mb-3">
            Get personalised advice for your specific off-grid build from an expert.
          </p>
          <Link
            to="/support-hub"
            onClick={() => setExpanded(false)}
            className="flex items-center justify-center gap-2 bg-[#f97316] hover:bg-[#ea580c] text-white text-sm font-semibold px-4 py-2.5 rounded-full transition-colors cursor-pointer whitespace-nowrap w-full"
          >
            <i className="ri-calendar-line text-sm" />
            Book a Session
          </Link>
        </div>
      )}

      {/* Floating button */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex items-center gap-2 bg-[#f97316] hover:bg-[#ea580c] text-white font-semibold text-sm px-4 py-2.5 rounded-full transition-all cursor-pointer whitespace-nowrap"
        style={{ boxShadow: "0 4px 20px rgba(249,115,22,0.30)" }}
      >
        <div className="w-4 h-4 flex items-center justify-center">
          <i className="ri-user-voice-line text-sm" />
        </div>
        <span>Expert Help</span>
        <div className="w-3 h-3 flex items-center justify-center">
          <i className={`text-xs transition-transform duration-200 ${expanded ? "ri-arrow-down-s-line" : "ri-arrow-up-s-line"}`} />
        </div>
      </button>
    </div>
  );
}
