import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { getNewFeatures, FEATURE_REGISTRY } from "@/lib/featureRegistry";
import { supabase } from "@/lib/supabase";
import { useScrollReveal } from "@/hooks/useScrollReveal";

const STATIC_FEATURES = [
  { id: "travel-hub",    label: "Travel Hub",    icon: "ri-route-line",      path: "/travel-hub",    isNew: true,  color: "#f97316" },
  { id: "offline-packs", label: "Offline Mode",  icon: "ri-wifi-off-line",   path: "/offline-packs", isNew: false, color: "#6b7c6e" },
  { id: "marketplace",   label: "Marketplace",   icon: "ri-store-2-line",    path: "/marketplace",   isNew: true,  color: "#a78bfa" },
  { id: "community-hub", label: "Community Hub", icon: "ri-group-line",      path: "/community-hub", isNew: false, color: "#e8a020" },
  { id: "campsite-map",  label: "Campsite Map",  icon: "ri-map-pin-2-line",  path: "/campsite-map",  isNew: true,  color: "#e8a020" },
  { id: "project-hub",   label: "Project Hub",   icon: "ri-kanban-view-2",   path: "/project-hub",   isNew: false, color: "#a78bfa" },
];

interface ContentChangelogEntry {
  id: string;
  entry_type: string;
  title: string;
  description: string | null;
  topic_slug: string | null;
  product_id: string | null;
  brand_id: string | null;
  url: string | null;
  is_published: boolean | null;
  created_at: string;
}

function getEntryIcon(entryType: string): string {
  switch (entryType) {
    case "guide": return "ri-book-open-line";
    case "faq": return "ri-question-line";
    case "troubleshooting": return "ri-tools-line";
    case "product": return "ri-cpu-line";
    case "brand": return "ri-building-2-line";
    case "feature": return "ri-sparkling-line";
    case "tool": return "ri-calculator-line";
    case "page": return "ri-file-text-line";
    default: return "ri-sparkling-line";
  }
}

const NEW_ACCENT = "#c8860a";

function getEntryPath(entry: ContentChangelogEntry): string {
  if (entry.url) return entry.url;
  if (entry.topic_slug) return `/learn-hub?topic=${entry.topic_slug}`;
  if (entry.entry_type === "guide") return "/guides";
  if (entry.entry_type === "faq") return "/faq";
  if (entry.entry_type === "troubleshooting") return "/troubleshooting";
  if (entry.entry_type === "feature") return "/learn-hub";
  if (entry.entry_type === "tool") return "/";
  return "/";
}

export default function WhatsNewStrip() {
  const [dismissed, setDismissed] = useState(false);
  const [changelogEntries, setChangelogEntries] = useState<ContentChangelogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [ref, visible] = useScrollReveal<HTMLDivElement>({ threshold: 0.15 });

  useEffect(() => {
    try {
      const stored = localStorage.getItem("offgrid_whatsnew_dismissed");
      if (stored) {
        const date = new Date(stored);
        const now = new Date();
        if (now.getTime() - date.getTime() < 7 * 24 * 60 * 60 * 1000) {
          setDismissed(true);
        }
      }
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    const fetchChangelog = async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("content_changelog")
        .select("*")
        .or("is_published.eq.true,is_published.is.null")
        .order("created_at", { ascending: false })
        .limit(8);
      
      if (!error && data) {
        setChangelogEntries(data as ContentChangelogEntry[]);
      }
      setLoading(false);
    };
    fetchChangelog();
  }, []);

  const recentFeatures = useMemo(() => {
    // If we have real changelog entries, use them
    if (changelogEntries.length >= 3) {
      const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();
      return changelogEntries.slice(0, 6).map((entry) => ({
        id: entry.id,
        label: entry.title,
        icon: getEntryIcon(entry.entry_type),
        path: getEntryPath(entry),
        isNew: entry.created_at >= fourteenDaysAgo,
        color: NEW_ACCENT,
        entryType: entry.entry_type,
      }));
    }
    // Fallback to feature registry
    const cutoff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
    const fromRegistry = getNewFeatures(cutoff).slice(0, 6);
    if (fromRegistry.length >= 3) {
      const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
      return fromRegistry.map((f) => ({
        id: f.id,
        label: f.label,
        icon: f.icon,
        path: f.route,
        isNew: f.addedAt >= fourteenDaysAgo,
        color: NEW_ACCENT,
      }));
    }
    // Final fallback to static
    return STATIC_FEATURES;
  }, [changelogEntries]);

  if (dismissed) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem("offgrid_whatsnew_dismissed", new Date().toISOString());
    } catch { /* ignore */ }
  };

  return (
    <section className="py-6 px-4 md:px-6" style={{ background: "var(--color-surface)" }}>
      <div
        ref={ref}
        className={`max-w-5xl mx-auto transition-all duration-700 ${
          visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
        }`}
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: "#1a5c3a12" }}>
              <i className="ri-sparkling-line text-xs" style={{ color: "var(--color-learn)" }} />
            </div>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>What&apos;s New</p>
            {changelogEntries.length > 0 && !loading && (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-learn-08)", color: "var(--color-learn)" }}>
                {changelogEntries.length} updates
              </span>
            )}
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/learn-hub"
              className="text-xs font-semibold cursor-pointer"
              style={{ color: "var(--color-learn)" }}
            >
              See all {FEATURE_REGISTRY.length} features
            </Link>
            <button
              onClick={handleDismiss}
              className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer transition-colors"
              style={{ color: "var(--color-ink-faint)" }}
              aria-label="Dismiss"
            >
              <i className="ri-close-line text-sm" />
            </button>
          </div>
        </div>

        {loading && changelogEntries.length === 0 ? (
          <div className="flex gap-2 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" as const }}>
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold whitespace-nowrap flex-shrink-0 animate-pulse" style={{ background: "var(--color-surface)", borderColor: "var(--color-border-light)", color: "transparent" }}>
                <div className="w-4 h-4" />
                Loading...
              </div>
            ))}
          </div>
        ) : (
          <div className="flex gap-2 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" as const }}>
            {recentFeatures.map((feature) => (
              <Link
                key={feature.id}
                to={feature.path}
                className="flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap flex-shrink-0 hover:scale-[1.02]"
                style={{
                  background: feature.isNew ? "color-mix(in srgb, var(--color-success) 4%, var(--color-card))" : "var(--color-card)",
                  borderColor: feature.isNew ? "color-mix(in srgb, var(--color-success) 20%, var(--color-border-light))" : "var(--color-border-light)",
                  color: "var(--color-ink)",
                }}
              >
                <div className="w-4 h-4 flex items-center justify-center">
                  <i className={`${feature.icon} text-sm`} style={{ color: feature.isNew ? (feature.color || "var(--color-learn)") : "var(--color-ink-muted)" }} />
                </div>
                {feature.label}
                {feature.isNew && (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full text-white" style={{ background: NEW_ACCENT }}>
                    NEW
                  </span>
                )}
              </Link>
            ))}

            {/* All features chip */}
            <Link
              to="/learn-hub"
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap flex-shrink-0 hover:scale-[1.02]"
              style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-border-light)", color: "var(--color-ink-muted)" }}
            >
              <i className="ri-apps-2-line text-sm" />
              All features
              <i className="ri-arrow-right-line text-xs" />
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}