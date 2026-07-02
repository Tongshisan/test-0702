import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";

interface ChangelogEntry {
  id: string;
  entry_type: string;
  title: string;
  description: string | null;
  url: string | null;
  created_at: string;
}

const TYPE_STYLES: Record<string, { bg: string; color: string; label: string }> = {
  new_guide: { bg: "rgba(45,106,79,0.08)", color: "var(--color-learn)", label: "New" },
  updated_guide: { bg: "rgba(56,189,248,0.08)", color: "#38bdf8", label: "Updated" },
  new_product: { bg: "rgba(249,115,22,0.08)", color: "#f97316", label: "Product" },
  new_brand: { bg: "rgba(139,92,246,0.08)", color: "#8b5cf6", label: "Brand" },
  fault_code: { bg: "rgba(239,68,68,0.08)", color: "#ef4444", label: "Fault Codes" },
  new_faq: { bg: "rgba(168,162,158,0.12)", color: "#a8a29e", label: "FAQ" },
  new_topic: { bg: "rgba(245,158,11,0.08)", color: "#f59e0b", label: "Topic" },
};

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  if (days < 14) return "1 week ago";
  if (days < 30) return `${Math.floor(days / 7)} weeks ago`;
  return `${Math.floor(days / 30)} months ago`;
}

// Static fallback items if DB is empty
const FALLBACK_ITEMS = [
  { id: "f1", entry_type: "new_guide", title: "Victron SmartSolar MPPT Setup Guide", url: "/guides", created_at: new Date(Date.now() - 2 * 86400000).toISOString(), description: null },
  { id: "f2", entry_type: "fault_code", title: "15 Fault Codes Added", url: "/fault-codes", created_at: new Date(Date.now() - 3 * 86400000).toISOString(), description: null },
  { id: "f3", entry_type: "new_guide", title: "LiFePO4 vs AGM Comparison", url: "/electrical-deep-dive", created_at: new Date(Date.now() - 7 * 86400000).toISOString(), description: null },
  { id: "f4", entry_type: "updated_guide", title: "Inverter Sizing Guide Updated", url: "/guides", created_at: new Date(Date.now() - 10 * 86400000).toISOString(), description: null },
  { id: "f5", entry_type: "new_faq", title: "10 New FAQ Entries", url: "/faq", created_at: new Date(Date.now() - 14 * 86400000).toISOString(), description: null },
];

export default function WhatsNewStrip() {
  const [dismissed, setDismissed] = useState(false);
  const [items, setItems] = useState<ChangelogEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from("content_changelog")
      .select("id, entry_type, title, description, url, created_at")
      .order("created_at", { ascending: false })
      .limit(6)
      .then(({ data }) => {
        if (data && data.length > 0) {
          setItems(data);
        } else {
          setItems(FALLBACK_ITEMS);
        }
        setLoading(false);
      })
      .catch(() => {
        setItems(FALLBACK_ITEMS);
        setLoading(false);
      });
  }, []);

  if (dismissed) return null;
  if (loading) return (
    <div className="rounded-xl border border-stone-200 bg-white h-16 animate-pulse" />
  );

  return (
    <div className="rounded-xl border border-stone-200 bg-white overflow-hidden">
      <div className="px-4 py-3 flex items-center gap-3">
        <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(45,106,79,0.08)" }}>
          <i className="ri-megaphone-line text-sm" style={{ color: "var(--color-learn)" }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-2">
            <p className="text-xs font-bold text-stone-700">What&apos;s New</p>
            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] text-[var(--color-success)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]">
              {items.length} this month
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {items.map((item) => {
              const style = TYPE_STYLES[item.entry_type] ?? TYPE_STYLES.new_guide;
              const href = item.url ?? "/learn";
              return (
                <Link
                  key={item.id}
                  to={href}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border transition-all hover:border-stone-300 cursor-pointer"
                  style={{ background: style.bg, borderColor: "color-mix(in srgb, #0000.06)" }}
                >
                  <span className="text-[9px] font-bold" style={{ color: style.color }}>{style.label}</span>
                  <span className="text-xs font-medium text-stone-700">{item.title}</span>
                  <span className="text-[9px] text-stone-400">{timeAgo(item.created_at)}</span>
                </Link>
              );
            })}
          </div>
        </div>
        <button
          onClick={() => setDismissed(true)}
          className="w-6 h-6 flex items-center justify-center text-stone-300 hover:text-stone-500 transition-colors cursor-pointer flex-shrink-0"
        >
          <i className="ri-close-line text-sm" />
        </button>
      </div>
    </div>
  );
}
