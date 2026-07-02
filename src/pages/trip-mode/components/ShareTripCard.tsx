import { useState } from "react";

interface ShareTripCardProps {
  location: string;
  month: string;
  coveragePercent: number;
  verdict: string;
  tripDays: number;
}

export default function ShareTripCard({ location, month, coveragePercent, verdict, tripDays }: ShareTripCardProps) {
  const [copied, setCopied] = useState(false);

  const verdictLabels: Record<string, string> = {
    great: "Great destination!",
    ok: "Should be fine",
    tight: "Will be tight",
    insufficient: "Insufficient solar",
  };

  const verdictEmojis: Record<string, string> = {
    great: "☀️",
    ok: "🌤️",
    tight: "⛅",
    insufficient: "🌧️",
  };

  const shareText = `${verdictEmojis[verdict]} ${location.split(",")[0]} in ${month}: ${verdictLabels[verdict]} — ${coveragePercent}% solar coverage for my ${tripDays}-day trip. Checked with DIY Off-Grid Advisor.`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
      const ta = document.createElement("textarea");
      ta.value = shareText;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: "Trip Power Check",
          text: shareText,
        });
      } catch { /* ignore */ }
    } else {
      handleCopy();
    }
  };

  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: "#fff", border: "1px solid #e0dbd0" }}>
      <div className="px-5 py-4 border-b flex items-center gap-2.5" style={{ borderColor: "#f0ece4", background: "#faf8f4" }}>
        <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "rgba(56,189,248,0.1)", border: "1px solid rgba(56,189,248,0.2)" }}>
          <i className="ri-share-line text-sm" style={{ color: "#38bdf8" }} />
        </div>
        <div>
          <p className="text-sm font-black" style={{ color: "#1c2b1e" }}>Share This Trip Check</p>
          <p className="text-[10px]" style={{ color: "#a0b0a4" }}>Copy a summary to share</p>
        </div>
      </div>

      <div className="p-5 flex flex-col gap-3">
        {/* Preview card */}
        <div className="p-3 rounded-xl" style={{ background: "#f8f6f1", border: "1px solid #e8e3da" }}>
          <p className="text-xs leading-relaxed" style={{ color: "#1c2b1e" }}>{shareText}</p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={handleCopy}
            className="flex items-center justify-center gap-2 font-bold px-4 py-2.5 rounded-xl transition-all cursor-pointer text-xs whitespace-nowrap"
            style={{ background: copied ? "rgba(34,197,94,0.08)" : "#f8f6f1", color: copied ? "var(--color-success)" : "#6b7c6e", border: `1px solid ${copied ? "rgba(34,197,94,0.2)" : "#e8e3da"}` }}
          >
            <i className={copied ? "ri-check-line" : "ri-clipboard-line"} />
            {copied ? "Copied!" : "Copy Text"}
          </button>
          <button
            onClick={handleShare}
            className="flex items-center justify-center gap-2 font-bold px-4 py-2.5 rounded-xl transition-all cursor-pointer text-xs whitespace-nowrap"
            style={{ background: "#38bdf8", color: "#fff" }}
          >
            <i className="ri-share-forward-line" />
            Share
          </button>
        </div>
      </div>
    </div>
  );
}
