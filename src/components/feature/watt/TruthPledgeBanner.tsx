/**
 * TruthPledgeBanner — shown at top of Watt panel
 * Communicates the truth-first commitment to users
 */

export default function TruthPledgeBanner() {
  return (
    <div
      className="flex items-center gap-2 px-3 py-1.5 rounded-lg mb-2"
      style={{
        background: "rgba(34,197,94,0.06)",
        border: "1px solid rgba(34,197,94,0.12)",
      }}
    >
      <div className="w-4 h-4 flex items-center justify-center flex-shrink-0">
        <i className="ri-shield-check-line text-[10px]" style={{ color: "#22c55e" }} />
      </div>
      <p className="text-[10px] leading-relaxed" style={{ color: "rgba(255,255,255,0.4)" }}>
        Watt tells the truth, cites every claim, and flags uncertainty. 
        <span style={{ color: "rgba(34,197,94,0.8)" }}> Nothing fabricated — ever.</span>
      </p>
    </div>
  );
}
