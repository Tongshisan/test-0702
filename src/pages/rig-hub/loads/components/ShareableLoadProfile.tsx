/**
 * ShareableLoadProfile
 *
 * Generates a shareable link for a load profile.
 * The link encodes the profile data in a compressed base64 string
 * that can be shared via URL or copied to clipboard.
 */

import { useState, useCallback, useEffect, useRef } from "react";
import { SavedLoadProfile } from "@/pages/rig-hub/loads/data";
import { calcDailyWh } from "@/pages/rig-hub/loads/lib/concurrentWarnings";
import { safeParseJson } from "@/lib/safeStorage";

interface Props {
  profile: SavedLoadProfile;
  color: string;
}

function encodeProfile(profile: SavedLoadProfile): string {
  const minimal = {
    n: profile.name,
    dc: profile.dcLoads.map((l) => ({
      id: l.presetId || l.id,
      lb: l.label,
      w: l.watts,
      h: l.hoursPerDay,
      q: l.qty,
      t: l.type,
      cat: l.category,
      e: l.enabled,
    })),
    ac: profile.acLoads.map((l) => ({
      id: l.presetId || l.id,
      lb: l.label,
      w: l.watts,
      h: l.hoursPerDay,
      q: l.qty,
      t: l.type,
      cat: l.category,
      e: l.enabled,
    })),
  };
  try {
    const json = JSON.stringify(minimal);
    return btoa(json);
  } catch {
    return "";
  }
}

export function decodeProfile(encoded: string): { name: string; dcLoads: { id: string; label: string; watts: number; hoursPerDay: number; qty: number; type: string; category: string; enabled: boolean }[]; acLoads: { id: string; label: string; watts: number; hoursPerDay: number; qty: number; type: string; category: string; enabled: boolean }[] } | null {
  try {
    const json = atob(encoded);
    const data = safeParseJson(json, null) as Record<string, unknown> | null;
    if (!data) return null;
    return {
      name: (data.n as string) || "Shared Profile",
      dcLoads: (data.dc || []).map((l: Record<string, unknown>) => ({
        id: l.id as string,
        label: l.lb as string,
        watts: l.w as number,
        hoursPerDay: l.h as number,
        qty: l.q as number,
        type: l.t as string,
        category: l.cat as string,
        enabled: l.e as boolean,
      })),
      acLoads: (data.ac || []).map((l: Record<string, unknown>) => ({
        id: l.id as string,
        label: l.lb as string,
        watts: l.w as number,
        hoursPerDay: l.h as number,
        qty: l.q as number,
        type: l.t as string,
        category: l.cat as string,
        enabled: l.e as boolean,
      })),
    };
  } catch {
    return null;
  }
}

export default function ShareableLoadProfile({ profile, color }: Props) {
  const [copied, setCopied] = useState(false);
  const [showModal, setShowModal] = useState(false);

  const shareUrl = useCallback(() => {
    const encoded = encodeProfile(profile);
    if (!encoded) return "";
    return `${window.location.origin}/loads?import=${encoded}`;
  }, [profile]);

  const handleCopy = async () => {
    const url = shareUrl();
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
      const ta = document.createElement("textarea");
      ta.value = url;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const qrCanvasRef = useRef<HTMLCanvasElement>(null);
  const dcCount = profile.dcLoads.length;
  const acCount = profile.acLoads.length;
  const totalEnabled = profile.dcLoads.filter((l) => l.enabled).length + profile.acLoads.filter((l) => l.enabled).length;
  const totalWh = profile.dcLoads.filter((l) => l.enabled).reduce((s, l) => s + calcDailyWh(l), 0)
    + profile.acLoads.filter((l) => l.enabled).reduce((s, l) => s + calcDailyWh(l), 0);
  const topLoads = [...profile.dcLoads, ...profile.acLoads]
    .filter((l) => l.enabled)
    .sort((a, b) => calcDailyWh(b) - calcDailyWh(a))
    .slice(0, 3);

  // Simple QR code using Google Charts API
  const qrUrl = shareUrl();
  const qrImageUrl = qrUrl
    ? `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(qrUrl)}&bgcolor=ffffff&color=1c2b1e&margin=8`
    : null;

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-0.5">
            <i className="ri-share-line text-sm" style={{ color }} />
            <h2 className="text-sm font-bold text-[var(--color-ink)]">Share Profile</h2>
          </div>
          <p className="text-xs text-[var(--color-ink-muted)]">
            Generate a shareable link or QR code for this load profile
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-white transition-all cursor-pointer whitespace-nowrap"
          style={{ backgroundColor: color }}
        >
          <i className="ri-link text-xs" />
          Get Share Link
        </button>
      </div>

      {/* Profile summary card */}
      <div className="border rounded-xl p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ backgroundColor: `${color}15` }}>
            <i className="ri-plug-2-line text-lg" style={{ color }} />
          </div>
          <div>
            <p className="text-sm font-bold text-[var(--color-ink)]">{profile.name}</p>
            <p className="text-xs text-[var(--color-ink-muted)]">{dcCount} DC · {acCount} AC · {totalEnabled} enabled · {totalWh >= 1000 ? `${(totalWh / 1000).toFixed(2)}kWh` : `${Math.round(totalWh)}Wh`}/day</p>
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          <div className="rounded-lg p-2.5 border" style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}>
            <p className="text-[10px] uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>DC Loads</p>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{dcCount}</p>
          </div>
          <div className="rounded-lg p-2.5 border" style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}>
            <p className="text-[10px] uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>AC Loads</p>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{acCount}</p>
          </div>
          <div className="rounded-lg p-2.5 border" style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}>
            <p className="text-[10px] uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Enabled</p>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{totalEnabled}</p>
          </div>
          <div className="bg-[var(--color-surface)] rounded-lg p-2.5 border border-[var(--color-surface-border)]">
            <p className="text-[10px] text-[var(--color-ink-faint)] uppercase tracking-wider">Daily Total</p>
            <p className="text-sm font-bold" style={{ color }}>{totalWh >= 1000 ? `${(totalWh / 1000).toFixed(2)}kWh` : `${Math.round(totalWh)}Wh`}</p>
          </div>
        </div>
        {topLoads.length > 0 && (
          <div className="mt-3 pt-3 border-t border-[var(--color-surface-border)]">
            <p className="text-[10px] text-[var(--color-ink-faint)] uppercase tracking-wider mb-2">Top 3 Energy Consumers</p>
            <div className="flex flex-col gap-1.5">
              {topLoads.map((l) => (
                <div key={l.id} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <i className={`${l.icon} text-[10px] text-[var(--color-ink-faint)]`} />
                    <span className="text-[11px] text-[var(--color-ink-muted)]">{l.label}</span>
                    <span className="text-[10px] text-[var(--color-ink-faint)]">{l.watts}W × {l.hoursPerDay}h</span>
                  </div>
                  <span className="text-[11px] font-semibold" style={{ color }}>
                    {Math.round(calcDailyWh(l))}Wh
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Quick share row */}
      <div className="flex items-center gap-3">
        <button
          onClick={handleCopy}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white transition-all cursor-pointer whitespace-nowrap"
          style={{ backgroundColor: copied ? "var(--color-success)" : color }}
        >
          <i className={copied ? "ri-check-line" : "ri-clipboard-line"} />
          {copied ? "Link Copied!" : "Copy Share Link"}
        </button>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border border-[var(--color-surface-border)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] transition-all cursor-pointer whitespace-nowrap"
        >
          <i className="ri-qr-code-line" />
          Show QR Code
        </button>
      </div>

      {/* Share modal */}
      {showModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setShowModal(false)} />
          <div className="relative border rounded-2xl w-full max-w-md p-5 shadow-xl" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 flex items-center justify-center rounded-xl bg-[var(--color-surface-muted)] border border-[var(--color-surface-border)]">
                <i className="ri-share-line text-[var(--color-ink-muted)] text-lg" />
              </div>
              <div>
                <p className="text-sm font-bold text-[var(--color-ink)]">Share Load Profile</p>
                <p className="text-xs text-[var(--color-ink-muted)]">Anyone with this link can import your load plan — no account required</p>
              </div>
              <button onClick={() => setShowModal(false)} className="ml-auto w-7 h-7 flex items-center justify-center rounded-lg text-[var(--color-ink-faint)] hover:text-[var(--color-ink-muted)] cursor-pointer flex-shrink-0">
                <i className="ri-close-line text-sm" />
              </button>
            </div>

            {/* QR Code */}
            {qrImageUrl && (
              <div className="flex flex-col items-center gap-2 mb-4 p-4 bg-[var(--color-surface)] rounded-xl border border-[var(--color-surface-border)]">
                <img
                  src={qrImageUrl}
                  alt="QR Code"
                  className="w-40 h-40 rounded-lg"
                  onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                />
                <p className="text-[10px] text-[var(--color-ink-faint)]">Scan to import on any device</p>
              </div>
            )}

            <div className="flex flex-col gap-3">
              <div className="rounded-xl p-3 border" style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}>
                <p className="text-[10px] uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>Shareable Link</p>
                <p className="text-xs font-mono leading-relaxed break-all" style={{ color: "var(--color-ink-muted)" }}>{shareUrl()}</p>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={handleCopy}
                  className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold text-white transition-all cursor-pointer whitespace-nowrap"
                  style={{ backgroundColor: copied ? "var(--color-success)" : color }}
                >
                  <i className={copied ? "ri-check-line" : "ri-clipboard-line"} />
                  {copied ? "Copied!" : "Copy Link"}
                </button>
                {typeof navigator !== "undefined" && "share" in navigator && (
                  <button
                    onClick={() => {
                      const url = shareUrl();
                      if (url) navigator.share({ title: `Load Profile: ${profile.name}`, url });
                    }}
                    className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold border border-[var(--color-surface-border)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] transition-all cursor-pointer whitespace-nowrap"
                  >
                    <i className="ri-share-forward-line" />
                    Share
                  </button>
                )}
              </div>
            </div>

            <div className="mt-4 pt-3 border-t" style={{ borderColor: "var(--color-surface-border)" }}>
              <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>
                The link encodes your load data. It does not update automatically — generate a new link after making changes.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}