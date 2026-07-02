/**
 * ConvertPreviewModal — Post-signup: "Use your preview or start fresh?"
 *
 * Shown after signup if the user has a guest_preview_system in sessionStorage.
 * Gives them agency over their data.
 */

import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/contexts/ToastContext";
import { SYSTEM_TYPE_META } from "@/lib/systemData";
import { safeParseJson } from "@/lib/safeStorage";

interface GuestPreview {
  name: string;
  type: string;
  region: { label: string; country: string; lat: number; lon: number; sunHours: number } | null;
  loads: { id: string; label: string; watts: number; hours: number; isAc: boolean }[];
  sizing: { batteryAh: number; solarW: number; dailyWh: number; sunHours: number };
}

const GUEST_PREVIEW_KEY = "guest_preview_system";

interface ConvertPreviewModalProps {
  open: boolean;
  onClose: () => void;
}

export default function ConvertPreviewModal({ open, onClose }: ConvertPreviewModalProps) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [preview, setPreview] = useState<GuestPreview | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    try {
      const raw = sessionStorage.getItem(GUEST_PREVIEW_KEY);
      if (raw) {
        setPreview(safeParseJson(raw, null) as GuestPreview | null);
      }
    } catch {
      setPreview(null);
    }
  }, [open]);

  const handleUsePreview = () => {
    setLoading(true);
    // Pass preview data to wizard via sessionStorage flag
    sessionStorage.setItem("offgrid_wizard_prefill", "true");
    // Clear the preview key so it doesn't show again
    sessionStorage.removeItem(GUEST_PREVIEW_KEY);
    setTimeout(() => {
      setLoading(false);
      onClose();
      navigate("/rigs");
      showToast("We've carried over your preview details. Review and add more to complete your build.", "success");
    }, 400);
  };

  const handleStartFresh = () => {
    setLoading(true);
    // Clear preview data
    sessionStorage.removeItem(GUEST_PREVIEW_KEY);
    sessionStorage.removeItem("offgrid_wizard_prefill");
    setTimeout(() => {
      setLoading(false);
      onClose();
      navigate("/rigs");
    }, 400);
  };

  if (!open || !preview) return null;

  const meta = SYSTEM_TYPE_META[preview.type as keyof typeof SYSTEM_TYPE_META] ?? SYSTEM_TYPE_META.van;
  const buildLabel = meta.label.split(" / ")[0];

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center backdrop-blur-sm px-4"
      style={{ background: "rgba(28,43,30,0.6)" }}
      onClick={(e) => { if (e.target === e.currentTarget && !loading) onClose(); }}
    >
      <div
        className="w-full max-w-lg rounded-2xl overflow-hidden"
        style={{ background: "#ffffff", border: "1px solid #e0dbd0" }}
      >
        {/* Header */}
        <div className="px-6 pt-6 pb-4 flex items-start justify-between gap-4" style={{ borderBottom: "1px solid #e0dbd0" }}>
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
              style={{ background: "color-mix(in srgb, var(--color-learn) 0.08)", border: "1px solid color-mix(in srgb, var(--color-learn) 0.15)" }}
            >
              <i className="ri-sparkling-line text-base" style={{ color: "var(--color-learn)" }} />
            </div>
            <div>
              <h2 className="font-bold text-lg leading-tight" style={{ color: "var(--color-ink)" }}>Welcome aboard!</h2>
              <p className="text-xs mt-0.5" style={{ color: "#a0b0a4" }}>
                You have a preview build from your tour
              </p>
            </div>
          </div>
          {!loading && (
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center rounded-lg transition-colors cursor-pointer flex-shrink-0"
              style={{ color: "#a0b0a4" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, var(--color-learn) 0.06)"; (e.currentTarget as HTMLElement).style.color = "#1c2b1e"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.color = "#a0b0a4"; }}
            >
              <i className="ri-close-line text-base" />
            </button>
          )}
        </div>

        {/* Preview recap */}
        <div className="px-6 py-4" style={{ background: "color-mix(in srgb, var(--color-learn) 0.03)" }}>
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
              style={{ background: `${meta.color}12`, border: `1px solid ${meta.color}25` }}
            >
              <i className={`${meta.icon} text-lg`} style={{ color: meta.color }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{preview.name}</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                {buildLabel} &middot; {preview.region?.label ?? "Unknown"} &middot; {preview.sizing.batteryAh}Ah &middot; {preview.sizing.solarW}W
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5 mt-2">
            {preview.loads.map((load) => (
              <span
                key={load.id}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-semibold"
                style={{ background: `${meta.color}10`, color: meta.color, border: `1px solid ${meta.color}20` }}
              >
                {load.label}
              </span>
            ))}
          </div>
        </div>

        {/* Choices */}
        <div className="p-5 flex flex-col gap-3">
          <button
            onClick={handleUsePreview}
            disabled={loading}
            className="flex items-center gap-4 px-4 py-4 rounded-xl text-left transition-all cursor-pointer group border-2"
            style={{
              background: "color-mix(in srgb, var(--color-learn) 0.04)",
              borderColor: "color-mix(in srgb, var(--color-learn) 0.3)",
            }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, var(--color-learn) 0.08)"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, var(--color-learn) 0.04)"; }}
          >
            <div
              className="w-11 h-11 flex items-center justify-center rounded-xl flex-shrink-0"
              style={{ background: "color-mix(in srgb, var(--color-learn) 0.1)", border: "1px solid color-mix(in srgb, var(--color-learn) 0.2)" }}
            >
              {loading ? (
                <i className="ri-loader-4-line text-lg animate-spin" style={{ color: "var(--color-learn)" }} />
              ) : (
                <i className="ri-arrow-right-circle-line text-lg" style={{ color: "var(--color-learn)" }} />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Use My Preview</p>
              <p className="text-[11px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                We'll carry over your build type, name, location, and loads. Review and add more to complete your build.
              </p>
            </div>
          </button>

          <button
            onClick={handleStartFresh}
            disabled={loading}
            className="flex items-center gap-4 px-4 py-4 rounded-xl text-left transition-all cursor-pointer group border"
            style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "#f0ece4"; (e.currentTarget as HTMLElement).style.borderColor = "#d0cbc0"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "#faf8f4"; (e.currentTarget as HTMLElement).style.borderColor = "#e0dbd0"; }}
          >
            <div
              className="w-11 h-11 flex items-center justify-center rounded-xl flex-shrink-0"
              style={{ background: "#f0ece4", border: "1px solid #e0dbd0" }}
            >
              <i className="ri-refresh-line text-lg" style={{ color: "#a0b0a4" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Start Fresh</p>
              <p className="text-[11px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                Clean slate — start the full wizard from scratch with no pre-filled data.
              </p>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}