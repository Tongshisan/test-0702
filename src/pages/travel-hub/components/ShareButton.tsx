import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";

export default function ShareButton() {
  const { profile } = useAuth();
  const [copied, setCopied] = useState(false);

  const username = profile?.display_name;
  if (!username) return null;

  const shareUrl = `${window.location.origin}/adventures/${encodeURIComponent(username)}`;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
      const ta = document.createElement("textarea");
      ta.value = shareUrl;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <button
      onClick={handleCopy}
      className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
      style={{
        background: copied ? "color-mix(in srgb, var(--color-success) 10%, transparent)" : "var(--color-card)",
        color: copied ? "var(--color-success)" : "var(--color-ink-muted)",
        border: "1px solid var(--color-surface-border)",
      }}
    >
      <div className="w-4 h-4 flex items-center justify-center">
        <i className={copied ? "ri-check-line text-xs" : "ri-share-line text-xs"} />
      </div>
      {copied ? "Copied!" : "Share Map"}
    </button>
  );
}