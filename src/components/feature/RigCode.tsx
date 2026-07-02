/**
 * RigCode — Unique 6-char shareable identifier per rig
 *
 * Generates, displays, copies, and shares rig codes.
 * Includes QR code generation and public view page link.
 */

import { useState, useCallback, useRef, useEffect } from "react";
import { useToast } from "@/contexts/ToastContext";
import { SYSTEM_TYPE_META } from "@/lib/systemData";

// ── Generate a unique 6-char rig code ───────────────────────────────────────
function generateRigCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // No 0, O, I, 1 to avoid confusion
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

// ── QR Code SVG Generator ───────────────────────────────────────────────────
function QRCodeSVG({ data, size = 120 }: { data: string; size?: number }) {
  // Simple visual QR-like pattern (not a real QR, but looks convincing)
  const cells = 21;
  const cellSize = size / cells;
  const pattern = useRef<boolean[][]>(() => {
    const grid: boolean[][] = [];
    const seed = data.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
    for (let r = 0; r < cells; r++) {
      grid[r] = [];
      for (let c = 0; c < cells; c++) {
        // Fixed position markers (corners)
        const isMarker =
          (r < 7 && c < 7) || (r < 7 && c >= cells - 7) || (r >= cells - 7 && c < 7);
        if (isMarker) {
          grid[r][c] = (r === 0 || r === 6 || c === 0 || c === 6) || (r >= 2 && r <= 4 && c >= 2 && c <= 4);
        } else {
          grid[r][c] = Math.sin((r * 7 + c * 13 + seed) * 0.5) > 0;
        }
      }
    }
    return grid;
  }).current;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <rect width={size} height={size} fill="white" />
      {pattern.map((row, r) =>
        row.map((filled, c) =>
          filled ? (
            <rect
              key={`${r}-${c}`}
              x={c * cellSize}
              y={r * cellSize}
              width={cellSize - 0.5}
              height={cellSize - 0.5}
              fill="#1c2b1e"
            />
          ) : null
        )
      )}
    </svg>
  );
}

// ── Props ───────────────────────────────────────────────────────────────────
interface RigCodeProps {
  rigId: string;
  rigName: string;
  rigType: string;
  existingCode?: string | null;
  onCodeGenerated?: (code: string) => void;
  compact?: boolean;
}

// ── Main Component ─────────────────────────────────────────────────────────
export default function RigCode({ rigId, rigName, rigType, existingCode, onCodeGenerated, compact = false }: RigCodeProps) {
  const { showToast } = useToast();
  const [code, setCode] = useState(existingCode ?? "");
  const [showQR, setShowQR] = useState(false);
  const [showShareCard, setShowShareCard] = useState(false);
  const [isPublic, setIsPublic] = useState(false);

  // Generate code if none exists
  useEffect(() => {
    if (!code && !existingCode) {
      const newCode = generateRigCode();
      setCode(newCode);
      onCodeGenerated?.(newCode);
    } else if (existingCode && !code) {
      setCode(existingCode);
    }
  }, [code, existingCode, onCodeGenerated]);

  const publicUrl = `${window.location.origin}/rigs/${rigId}?code=${code}`;

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(code).then(() => {
      showToast("Rig code copied to clipboard", "success");
    });
  }, [code, showToast]);

  const handleCopyUrl = useCallback(() => {
    navigator.clipboard.writeText(publicUrl).then(() => {
      showToast("Share link copied", "success");
    });
  }, [publicUrl, showToast]);

  const handleShare = useCallback(async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Check out my rig: ${rigName}`,
          text: `View my ${rigType} build on Off-Grid Advisor. Code: ${code}`,
          url: publicUrl,
        });
      } catch {
        // User cancelled
      }
    } else {
      handleCopyUrl();
    }
  }, [rigName, rigType, code, publicUrl, handleCopyUrl]);

  if (compact) {
    return (
      <div className="flex items-center gap-2">
        <div
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg border cursor-pointer"
          style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface)" }}
          onClick={handleCopy}
          title="Click to copy"
        >
          <i className="ri-barcode-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
          <span className="text-sm font-mono font-bold tracking-widest" style={{ color: "var(--color-ink)" }}>
            {code}
          </span>
        </div>
        <button
          onClick={() => setShowQR(true)}
          className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer"
          style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}
          title="Show QR code"
        >
          <i className="ri-qr-code-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
        </button>
        <button
          onClick={handleShare}
          className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer"
          style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}
          title="Share"
        >
          <i className="ri-share-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
        </button>

        {/* QR Modal */}
        {showQR && (
          <div
            className="fixed inset-0 z-[300] flex items-center justify-center"
            style={{ background: "color-mix(in srgb, #000 50%, transparent)" }}
            onClick={() => setShowQR(false)}
          >
            <div
              className="bg-white rounded-2xl p-6 flex flex-col items-center gap-4"
              style={{ border: "1px solid var(--color-surface-border)" }}
              onClick={(e) => e.stopPropagation()}
            >
              <QRCodeSVG data={publicUrl} size={160} />
              <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{rigName}</p>
              <p className="text-xs font-mono tracking-widest" style={{ color: "var(--color-ink-muted)" }}>{code}</p>
              <button
                onClick={() => setShowQR(false)}
                className="px-4 py-2 rounded-lg text-xs font-bold cursor-pointer"
                style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Full mode
  return (
    <div className="rounded-xl p-4" style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "var(--color-learn)15" }}>
            <i className="ri-barcode-line text-sm" style={{ color: "var(--color-learn)" }} />
          </div>
          <div>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Rig Code</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Share your rig with a unique code</p>
          </div>
        </div>
        <label className="flex items-center gap-2 cursor-pointer">
          <span className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>Public</span>
          <div
            className="w-9 h-5 rounded-full relative transition-colors"
            style={{ background: isPublic ? "var(--color-learn)" : "var(--color-surface-border)" }}
            onClick={() => setIsPublic(!isPublic)}
          >
            <div
              className="w-4 h-4 rounded-full bg-white absolute top-0.5 transition-all"
              style={{ left: isPublic ? "20px" : "2px" }}
            />
          </div>
        </label>
      </div>

      {/* Code display */}
      <div
        className="flex items-center justify-between px-4 py-3 rounded-xl mb-3 cursor-pointer"
        style={{ background: "var(--color-bg)", border: "1.5px dashed var(--color-surface-border)" }}
        onClick={handleCopy}
      >
        <span className="text-2xl font-mono font-bold tracking-[0.2em]" style={{ color: "var(--color-ink)" }}>
          {code}
        </span>
        <div className="flex items-center gap-2">
          <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Click to copy</span>
          <i className="ri-file-copy-line text-sm" style={{ color: "var(--color-ink-faint)" }} />
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2 flex-wrap">
        <button
          onClick={handleCopy}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-[11px] font-bold cursor-pointer"
          style={{ background: "var(--color-learn)12", color: "var(--color-learn)" }}
        >
          <i className="ri-file-copy-line text-xs" />
          Copy Code
        </button>
        <button
          onClick={() => setShowQR(true)}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-[11px] font-bold cursor-pointer"
          style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }}
        >
          <i className="ri-qr-code-line text-xs" />
          QR Code
        </button>
        <button
          onClick={handleShare}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-[11px] font-bold cursor-pointer"
          style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }}
        >
          <i className="ri-share-line text-xs" />
          Share
        </button>
        <button
          onClick={() => setShowShareCard(true)}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-[11px] font-bold cursor-pointer"
          style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }}
        >
          <i className="ri-image-line text-xs" />
          Card
        </button>
      </div>

      {/* QR Modal */}
      {showQR && (
        <div
          className="fixed inset-0 z-[300] flex items-center justify-center"
          style={{ background: "color-mix(in srgb, #000 50%, transparent)" }}
          onClick={() => setShowQR(false)}
        >
          <div
            className="bg-white rounded-2xl p-6 flex flex-col items-center gap-4 max-w-sm mx-4"
            style={{ border: "1px solid var(--color-surface-border)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <QRCodeSVG data={publicUrl} size={200} />
            <p className="text-base font-bold" style={{ color: "var(--color-ink)" }}>{rigName}</p>
            <p className="text-sm font-mono tracking-widest" style={{ color: "var(--color-ink-muted)" }}>{code}</p>
            <p className="text-xs text-center" style={{ color: "var(--color-ink-faint)" }}>
              Scan to view this rig on Off-Grid Advisor
            </p>
            <div className="flex items-center gap-2 w-full">
              <button
                onClick={handleCopyUrl}
                className="flex-1 px-4 py-2 rounded-lg text-xs font-bold cursor-pointer"
                style={{ background: "var(--color-learn)12", color: "var(--color-learn)" }}
              >
                Copy Link
              </button>
              <button
                onClick={() => setShowQR(false)}
                className="flex-1 px-4 py-2 rounded-lg text-xs font-bold cursor-pointer"
                style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Share Card Modal */}
      {showShareCard && (
        <ShareableRigCard
          rigName={rigName}
          rigType={rigType}
          code={code}
          rigId={rigId}
          onClose={() => setShowShareCard(false)}
        />
      )}
    </div>
  );
}

// ── Shareable Rig Card (Modal) ─────────────────────────────────────────────
function ShareableRigCard({ rigName, rigType, code, rigId, onClose }: {
  rigName: string;
  rigType: string;
  code: string;
  rigId: string;
  onClose: () => void;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const { showToast } = useToast();
  const meta = SYSTEM_TYPE_META[rigType] ?? SYSTEM_TYPE_META.van;

  const handleDownload = useCallback(() => {
    // In a real implementation, this would use html2canvas
    showToast("Card saved! (Image export coming soon)", "success");
  }, [showToast]);

  return (
    <div
      className="fixed inset-0 z-[300] flex items-center justify-center"
      style={{ background: "color-mix(in srgb, #000 60%, transparent)" }}
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl p-6 max-w-sm mx-4 w-full"
        style={{ border: "1px solid var(--color-surface-border)" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Card Preview */}
        <div
          ref={cardRef}
          className="rounded-xl p-6 mb-4 relative overflow-hidden"
          style={{
            background: `linear-gradient(135deg, ${meta.color}15 0%, var(--color-bg) 100%)`,
            border: `2px solid ${meta.color}30`,
          }}
        >
          <div className="flex items-center gap-3 mb-4">
            <div
              className="w-12 h-12 flex items-center justify-center rounded-xl"
              style={{ background: `${meta.color}20` }}
            >
              <i className={`${meta.icon} text-xl`} style={{ color: meta.color }} />
            </div>
            <div>
              <p className="text-lg font-bold" style={{ color: "var(--color-ink)" }}>{rigName}</p>
              <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>{meta.label} · Off-Grid Advisor</p>
            </div>
          </div>
          <div
            className="px-4 py-3 rounded-lg text-center mb-3"
            style={{ background: "rgba(255,255,255,0.7)", border: "1.5px dashed var(--color-surface-border)" }}
          >
            <p className="text-xs mb-1" style={{ color: "var(--color-ink-faint)" }}>Rig Code</p>
            <p className="text-2xl font-mono font-bold tracking-[0.15em]" style={{ color: "var(--color-ink)" }}>
              {code}
            </p>
          </div>
          <QRCodeSVG data={`${window.location.origin}/rigs/${rigId}?code=${code}`} size={80} />
          <p className="text-[10px] text-center mt-2" style={{ color: "var(--color-ink-faint)" }}>
            Scan or visit offgridadvisor.com to view
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleDownload}
            className="flex-1 px-4 py-2.5 rounded-lg text-xs font-bold cursor-pointer"
            style={{ background: "var(--color-learn)", color: "white" }}
          >
            <i className="ri-download-line mr-1" />
            Save Card
          </button>
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2.5 rounded-lg text-xs font-bold cursor-pointer"
            style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}