import { useNavigate } from "react-router-dom";

export default function AskCommunityBanner() {
  const navigate = useNavigate();

  return (
    <div className="rounded-xl border overflow-hidden" style={{ background: "rgba(56,189,248,0.06)", borderColor: "rgba(56,189,248,0.2)" }}>
      <div className="px-4 py-3 flex items-center gap-3">
        <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(56,189,248,0.1)" }}>
          <i className="ri-question-answer-line text-sm" style={{ color: "#38bdf8" }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold text-stone-700">Can't find what you need?</p>
          <p className="text-[10px] text-stone-500 leading-relaxed">Ask the community — real members who've done it will answer.</p>
        </div>
        <button
          onClick={() => navigate("/community?modal=ask")}
          className="flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-full transition-all cursor-pointer whitespace-nowrap flex-shrink-0 border"
          style={{ background: "rgba(56,189,248,0.1)", color: "#38bdf8", borderColor: "rgba(56,189,248,0.2)" }}
        >
          Ask a Question <i className="ri-arrow-right-line text-[9px]" />
        </button>
      </div>
    </div>
  );
}