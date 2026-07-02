import { useState, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useRigContext } from "@/hooks/useRigContext";
import FadeIn from "@/components/base/FadeIn";

interface Props {
  systemName?: string;
  onClose?: () => void;
}

export default function ShareableRigCard({ systemName, onClose }: Props) {
  const { profile } = useAuth();
  const rigContext = useRigContext();
  const [copied, setCopied] = useState(false);
  const [generating, setGenerating] = useState(false);

  const buildImageUrl = useCallback(async () => {
    setGenerating(true);

    const title = systemName || rigContext.rigName || "My Off-Grid Rig";
    const text = [
      `🔋 ${title}`,
      "",
      `⚡ ${rigContext.systemVoltage || "?"}V System`,
      `🔋 ${rigContext.batteryChemistry || "Battery"}`,
      `📍 ${rigContext.locationName || "Location TBD"}`,
      "",
      "Components:",
      ...rigContext.components.slice(0, 5).map((c) => `• ${c.brand} ${c.model}`),
      "",
      "Built with DIY Off-Grid Advisor",
      window.location.origin,
    ].join("\n");

    // Try native share API first (mobile/desktop)
    if (typeof navigator !== "undefined" && "share" in navigator) {
      try {
        await navigator.share({
          title,
          text,
          url: window.location.origin,
        });
        setCopied(true);
        setGenerating(false);
        setTimeout(() => setCopied(false), 3000);
        return;
      } catch {
        // User cancelled or share failed — fall through to clipboard
      }
    }

    // Fallback: copy to clipboard
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setGenerating(false);
      setTimeout(() => setCopied(false), 3000);
    });
  }, [rigContext, systemName]);

  return (
    <FadeIn>
      <div className="rounded-2xl overflow-hidden max-w-sm" style={{ background: "#fff", border: "1px solid #e0dbd0" }}>
        {/* Card preview */}
        <div className="p-6" style={{ background: "linear-gradient(135deg, #22c55e10 0%, #faf8f4 50%, #0891b210 100%)" }}>
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "#22c55e20" }}>
              <i className="ri-leaf-line text-lg" style={{ color: "var(--color-success)" }} />
            </div>
            <div>
              <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{systemName || rigContext.rigName || "My Rig"}</p>
              <p className="text-[10px]" style={{ color: "#a0b0a4" }}>by {profile?.display_name || "Anonymous"}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 mb-4">
            {[
              { label: "Voltage", value: rigContext.systemVoltage || "?", icon: "ri-flashlight-line" },
              { label: "Battery", value: rigContext.batteryChemistry || "?", icon: "ri-battery-charge-line" },
              { label: "Components", value: `${rigContext.components.length}`, icon: "ri-cpu-line" },
              { label: "Location", value: rigContext.locationName || "?", icon: "ri-map-pin-line" },
            ].map((stat) => (
              <div key={stat.label} className="flex items-center gap-2 p-2 rounded-lg" style={{ background: "rgba(255,255,255,0.6)" }}>
                <i className={`${stat.icon} text-xs`} style={{ color: "#a0b0a4" }} />
                <div>
                  <p className="text-[10px]" style={{ color: "#a0b0a4" }}>{stat.label}</p>
                  <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{stat.value}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-1">
            {rigContext.components.slice(0, 4).map((c) => (
              <span key={c.id} className="text-[9px] font-bold px-2 py-1 rounded-full" style={{ background: "#22c55e10", color: "var(--color-success)" }}>
                {c.brand}
              </span>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-2 p-4" style={{ borderTop: "1px solid #e0dbd0" }}>
          <button
            onClick={buildImageUrl}
            disabled={generating}
            className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all disabled:opacity-60"
            style={{ background: "var(--color-success)" }}
          >
            {generating ? (
              <><div className="w-3.5 h-3.5 border border-white/30 border-t-white rounded-full animate-spin" />Generating...</>
            ) : copied ? (
              <><i className="ri-check-line text-[10px]" />Copied!</>
            ) : (
              <><i className="ri-share-line text-[10px]" />Copy share text</>
            )}
          </button>
          {onClose && (
            <button
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap transition-all"
              style={{ border: "1px solid #e0dbd0", color: "#6b7c6e", background: "#fff" }}
            >
              Close
            </button>
          )}
        </div>
      </div>
    </FadeIn>
  );
}