/**
 * ShareableResultCard — 1200x630 Canvas-based social share image
 * One-tap Instagram-style image of the user's rig specs.
 */

import { useState, useRef, useCallback, useEffect } from "react";

interface ShareableResultCardProps {
  sizingResult: {
    batteryAh: number;
    solarW: number;
    dailyWh: number;
    sunHours: number;
  };
  regionLabel: string;
  rigLabel: string;
  seasonLabel: string;
  rigName: string;
}

export default function ShareableResultCard({
  sizingResult,
  regionLabel,
  rigLabel,
  seasonLabel,
  rigName,
}: ShareableResultCardProps) {
  const [showModal, setShowModal] = useState(false);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [generating, setGenerating] = useState(false);

  const generateImage = useCallback(async () => {
    setGenerating(true);
    const canvas = canvasRef.current;
    if (!canvas) { setGenerating(false); return; }

    const ctx = canvas.getContext("2d");
    if (!ctx) { setGenerating(false); return; }

    const W = 1200;
    const H = 630;
    canvas.width = W;
    canvas.height = H;

    // Background — warm parchment
    ctx.fillStyle = "#f8f6f1";
    ctx.fillRect(0, 0, W, H);

    // Subtle border
    ctx.strokeStyle = "#e0dbd0";
    ctx.lineWidth = 4;
    ctx.strokeRect(12, 12, W - 24, H - 24);

    // Left panel — photo placeholder with lifestyle feel
    ctx.fillStyle = "#2d6a4f";
    ctx.fillRect(0, 0, 540, H);

    // Gradient overlay on left
    const lg = ctx.createLinearGradient(540, 0, 540, H);
    lg.addColorStop(0, "rgba(45,106,79,0)");
    lg.addColorStop(1, "rgba(45,106,79,0.4)");
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, 540, H);

    // Decorative circle on left
    ctx.beginPath();
    ctx.arc(270, H / 2, 200, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,255,255,0.1)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(270, H / 2, 160, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Big "SIZED" text on left
    ctx.font = "900 72px 'Space Grotesk', sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.15)";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("SIZED", 270, H / 2 - 10);

    // Small label on left
    ctx.font = "700 14px 'Space Grotesk', sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.letterSpacing = "4px";
    ctx.fillText("OFF-GRID SOLAR", 270, H / 2 + 55);
    ctx.letterSpacing = "0";

    // Right panel content
    const x0 = 580;
    let y = 55;

    // Rig name
    ctx.font = "700 16px 'Space Grotesk', sans-serif";
    ctx.fillStyle = "#6b7c6e";
    ctx.textAlign = "left";
    ctx.fillText(rigName.toUpperCase(), x0, y);
    y += 32;

    // Main headline
    ctx.font = "900 44px 'Space Grotesk', sans-serif";
    ctx.fillStyle = "#1c2b1e";
    ctx.fillText(`${sizingResult.batteryAh}Ah · ${sizingResult.solarW}W`, x0, y);
    y += 36;

    // Subheadline
    ctx.font = "600 18px 'Space Grotesk', sans-serif";
    ctx.fillStyle = "#6b7c6e";
    const dailyKwh = sizingResult.dailyWh >= 1000
      ? `${(sizingResult.dailyWh / 1000).toFixed(1)}kWh daily`
      : `${sizingResult.dailyWh}Wh daily`;
    ctx.fillText(`${dailyKwh} · Built for ${regionLabel}`, x0, y);
    y += 50;

    // Divider line
    ctx.strokeStyle = "#e0dbd0";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x0 + 540, y);
    ctx.stroke();
    y += 30;

    // Metric blocks
    const metrics = [
      { label: "Battery", value: `${sizingResult.batteryAh}Ah`, sub: "LiFePO4" },
      { label: "Solar Array", value: `${sizingResult.solarW}W`, sub: "panel array" },
      { label: "Sun Hours", value: `${sizingResult.sunHours}h`, sub: seasonLabel },
      { label: "Autonomy", value: `${Math.max(1, Math.floor((sizingResult.batteryAh * 12 * 0.9) / Math.max(sizingResult.dailyWh, 1)))} days`, sub: "without sun" },
    ];

    const blockWidth = (540 - 30) / 4;
    metrics.forEach((m, i) => {
      const bx = x0 + i * (blockWidth + 10);
      const by = y;

      // Label
      ctx.font = "700 11px 'Space Grotesk', sans-serif";
      ctx.fillStyle = "#6b7c6e";
      ctx.fillText(m.label.toUpperCase(), bx, by);

      // Value
      ctx.font = "900 22px 'Space Grotesk', sans-serif";
      ctx.fillStyle = "#1c2b1e";
      ctx.fillText(m.value, bx, by + 26);

      // Sub
      ctx.font = "500 11px 'Space Grotesk', sans-serif";
      ctx.fillStyle = "#6b7c6e";
      ctx.fillText(m.sub, bx, by + 44);
    });
    y += 90;

    // Bottom divider
    ctx.strokeStyle = "#e0dbd0";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x0 + 540, y);
    ctx.stroke();
    y += 25;

    // Footer tagline
    ctx.font = "600 14px 'Space Grotesk', sans-serif";
    ctx.fillStyle = "#6b7c6e";
    ctx.fillText(`Sized for ${rigLabel.toLowerCase()} in ${regionLabel}'s ${seasonLabel.toLowerCase()}.`, x0, y);
    y += 30;

    // URL
    ctx.font = "700 12px 'Space Grotesk', sans-serif";
    ctx.fillStyle = "#2d6a4f";
    ctx.fillText("offgridwizard.com", x0, y);

    // Small icon placeholder
    ctx.beginPath();
    ctx.arc(x0 + 540 - 20, y - 5, 16, 0, Math.PI * 2);
    ctx.fillStyle = "#2d6a4f";
    ctx.fill();

    ctx.font = "900 14px 'Space Grotesk', sans-serif";
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.fillText("⚡", x0 + 540 - 20, y + 1);

    setImageUrl(canvas.toDataURL("image/png"));
    setGenerating(false);
  }, [sizingResult, regionLabel, rigLabel, seasonLabel, rigName]);

  useEffect(() => {
    if (showModal && !imageUrl) {
      generateImage();
    }
  }, [showModal, imageUrl, generateImage]);

  const handleDownload = useCallback(() => {
    if (!imageUrl) return;
    const link = document.createElement("a");
    link.href = imageUrl;
    link.download = `my-rig-${rigName.replace(/\s+/g, "-").toLowerCase()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, [imageUrl, rigName]);

  return (
    <>
      {/* Trigger button */}
      <button
        onClick={() => setShowModal(true)}
        className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
        style={{
          borderColor: "var(--color-border)",
          color: "var(--color-ink-muted)",
          background: "var(--color-card)",
        }}
      >
        <i className="ri-share-line" />
        Share result
      </button>

      {/* Hidden canvas */}
      <canvas ref={canvasRef} className="hidden" />

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 modal-backdrop" style={{ background: "rgba(28,43,30,0.5)" }}>
          <div className="w-full max-w-2xl rounded-2xl overflow-hidden modal-content" style={{ background: "var(--color-card)", boxShadow: "var(--shadow-xl)" }}>
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3" style={{ borderBottom: "1px solid var(--color-border)" }}>
              <span className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Share Your Rig</span>
              <button
                onClick={() => setShowModal(false)}
                className="w-8 h-8 flex items-center justify-center rounded-full cursor-pointer transition-all hover:opacity-70"
                style={{ background: "var(--color-surface-muted)" }}
              >
                <i className="ri-close-line" style={{ color: "var(--color-ink-muted)" }} />
              </button>
            </div>

            {/* Image preview */}
            <div className="p-4 md:p-6">
              {generating && (
                <div className="w-full rounded-xl overflow-hidden skeleton-shimmer" style={{ aspectRatio: "1200/630" }}>
                  <div className="w-full h-full flex items-center justify-center" style={{ background: "var(--color-surface-muted)" }}>
                    <div className="flex items-center gap-2">
                      <i className="ri-loader-4-line animate-spin text-lg" style={{ color: "var(--color-ink-faint)" }} />
                      <span className="text-sm font-semibold" style={{ color: "var(--color-ink-muted)" }}>Creating your card...</span>
                    </div>
                  </div>
                </div>
              )}

              {imageUrl && !generating && (
                <div className="rounded-xl overflow-hidden border" style={{ borderColor: "var(--color-border)" }}>
                  <img
                    src={imageUrl}
                    alt="Your rig sizing result"
                    className="w-full"
                    style={{ aspectRatio: "1200/630", objectFit: "contain", background: "#f8f6f1" }}
                  />
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex items-center justify-between gap-3 px-5 py-4" style={{ borderTop: "1px solid var(--color-border)" }}>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                1200x630 &middot; Perfect for social sharing
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleDownload}
                  disabled={!imageUrl || generating}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all disabled:opacity-40 hover:opacity-90"
                  style={{ background: "var(--color-learn)" }}
                >
                  <i className="ri-download-line" />
                  Download
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}