import { useState } from "react";
import { useSafetyMode } from "@/hooks/useSafetyMode";
import { useAuth } from "@/contexts/AuthContext";

interface Props {
  variant?: "dropdown" | "button" | "icon";
}

export default function SafetyModeToggle({ variant = "dropdown" }: Props) {
  const { user } = useAuth();
  const { isActive, loading, activate, deactivate, formatCooldown } = useSafetyMode(user?.id);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const cooldown = formatCooldown();

  const handleActivate = async () => {
    await activate();
    setConfirmOpen(false);
  };

  const handleDeactivate = async () => {
    await deactivate();
  };

  if (variant === "icon") {
    return (
      <button
        onClick={() => isActive ? handleDeactivate() : setConfirmOpen(true)}
        disabled={loading}
        className="w-8 h-8 flex items-center justify-center rounded-xl cursor-pointer disabled:opacity-50 transition-all"
        style={{
          background: isActive ? "rgba(220,38,38,0.1)" : "rgba(107,124,110,0.08)",
          color: isActive ? "#dc2626" : "#6b7c6e",
        }}
        title={isActive ? "Safety Mode Active" : "Activate Safety Mode"}
      >
        <i className={`${isActive ? "ri-shield-flash-fill" : "ri-shield-line"} text-sm`} />
      </button>
    );
  }

  return (
    <>
      {isActive ? (
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: "rgba(220,38,38,0.08)", border: "1px solid rgba(220,38,38,0.15)" }}>
          <i className="ri-shield-flash-fill text-sm" style={{ color: "#dc2626" }} />
          <div className="flex-1">
            <p className="text-xs font-bold" style={{ color: "#dc2626" }}>Safety Mode Active</p>
            {cooldown && (
              <p className="text-[9px]" style={{ color: "#dc2626" }}>Cooldown: {cooldown}</p>
            )}
          </div>
          <button
            onClick={handleDeactivate}
            disabled={loading || !!cooldown}
            className="text-[9px] font-bold px-2 py-1 rounded-lg cursor-pointer disabled:opacity-40 whitespace-nowrap"
            style={{ background: "rgba(220,38,38,0.1)", color: "#dc2626", border: "1px solid rgba(220,38,38,0.2)" }}
          >
            {loading ? "..." : cooldown ? "Locked" : "Disable"}
          </button>
        </div>
      ) : (
        <button
          onClick={() => setConfirmOpen(true)}
          className="flex items-center gap-2 w-full px-3 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
          style={{ background: "rgba(107,124,110,0.08)", color: "#6b7c6e", border: "1px solid rgba(107,124,110,0.15)" }}
        >
          <i className="ri-shield-line text-sm" />
          Safety Mode
        </button>
      )}

      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "color-mix(in srgb, #000 40%, transparent)" }}>
          <div className="w-full max-w-sm rounded-2xl border p-5" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "rgba(220,38,38,0.1)" }}>
                <i className="ri-shield-flash-fill text-[var(--color-danger)]" />
              </div>
              <div>
                <p className="text-sm font-bold" style={{ color: "#1c2b1e" }}>Activate Safety Mode?</p>
                <p className="text-xs mt-0.5" style={{ color: "#6b7c6e" }}>One-click protection from harassment</p>
              </div>
            </div>

            <div className="flex flex-col gap-2 mb-4">
              <div className="flex items-start gap-2 px-3 py-2 rounded-xl" style={{ background: "#f8f6f1", border: "1px solid #e0dbd0" }}>
                <i className="ri-eye-off-line text-xs mt-0.5 flex-shrink-0" style={{ color: "#6b7c6e" }} />
                <p className="text-[10px]" style={{ color: "#6b7c6e" }}>Profile becomes private</p>
              </div>
              <div className="flex items-start gap-2 px-3 py-2 rounded-xl" style={{ background: "#f8f6f1", border: "1px solid #e0dbd0" }}>
                <i className="ri-message-3-line text-xs mt-0.5 flex-shrink-0" style={{ color: "#6b7c6e" }} />
                <p className="text-[10px]" style={{ color: "#6b7c6e" }}>All new messages blocked</p>
              </div>
              <div className="flex items-start gap-2 px-3 py-2 rounded-xl" style={{ background: "#f8f6f1", border: "1px solid #e0dbd0" }}>
                <i className="ri-map-pin-line text-xs mt-0.5 flex-shrink-0" style={{ color: "#6b7c6e" }} />
                <p className="text-[10px]" style={{ color: "#6b7c6e" }}>Location hidden from Nearby Builders</p>
              </div>
              <div className="flex items-start gap-2 px-3 py-2 rounded-xl" style={{ background: "#f8f6f1", border: "1px solid #e0dbd0" }}>
                <i className="ri-flag-line text-xs mt-0.5 flex-shrink-0" style={{ color: "#6b7c6e" }} />
                <p className="text-[10px]" style={{ color: "#6b7c6e" }}>Recent interactions auto-reported to mods</p>
              </div>
            </div>

            <div className="flex items-start gap-2 px-3 py-2 rounded-xl mb-4" style={{ background: "rgba(232,160,32,0.08)", border: "1px solid rgba(232,160,32,0.2)" }}>
              <i className="ri-time-line text-xs mt-0.5 flex-shrink-0" style={{ color: "#e8a020" }} />
              <p className="text-[10px]" style={{ color: "#e8a020" }}>
                <strong>24-hour cooldown:</strong> Once activated, you cannot disable Safety Mode for 24 hours. This prevents impulse deactivation during ongoing harassment.
              </p>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setConfirmOpen(false)}
                className="flex-1 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
                style={{ background: "#f8f6f1", color: "#6b7c6e", border: "1px solid #e0dbd0" }}
              >
                Cancel
              </button>
              <button
                onClick={handleActivate}
                disabled={loading}
                className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-50"
                style={{ background: "#dc2626" }}
              >
                {loading ? "Activating..." : "Activate Safety Mode"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}