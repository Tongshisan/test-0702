/**
 * YouHaventTried — surfaces features the user hasn't visited yet
 * Reads from localStorage to track visited routes, then picks
 * the most relevant unvisited feature for the user's current stage.
 */
import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { FEATURE_REGISTRY, getFeaturesByStage, type FeatureEntry } from "@/lib/featureRegistry";
import { useUserStage } from "@/hooks/useUserStage";
import { safeParseJson } from "@/lib/safeStorage";

const VISITED_KEY = "offgrid_visited_routes";
const DISMISSED_KEY = "offgrid_nudge_dismissed";
const MAX_DISMISSED = 20;

function getVisitedRoutes(): Set<string> {
  try {
    const raw = localStorage.getItem(VISITED_KEY);
    return new Set(safeParseJson(raw, [] as string[]));
  } catch { return new Set(); }
}

export function trackVisit(route: string) {
  try {
    const visited = getVisitedRoutes();
    visited.add(route);
    localStorage.setItem(VISITED_KEY, JSON.stringify([...visited]));
  } catch { /* ignore */ }
}

function getDismissedIds(): string[] {
  try {
    return safeParseJson(localStorage.getItem(DISMISSED_KEY), [] as unknown[]);
  } catch { return []; }
}

function dismissFeature(id: string) {
  try {
    const prev = getDismissedIds();
    const next = [id, ...prev].slice(0, MAX_DISMISSED);
    localStorage.setItem(DISMISSED_KEY, JSON.stringify(next));
  } catch { /* ignore */ }
}

interface YouHaventTriedProps {
  /** Max number of suggestions to show */
  limit?: number;
  /** Show as a horizontal strip (default) or vertical list */
  layout?: "strip" | "list";
  className?: string;
}

export default function YouHaventTried({ limit = 3, layout = "strip", className = "" }: YouHaventTriedProps) {
  const { stage, loading } = useUserStage();
  const [visited, setVisited] = useState<Set<string>>(new Set());
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    setVisited(getVisitedRoutes());
    setDismissed(getDismissedIds());
  }, []);

  const suggestions = useMemo((): FeatureEntry[] => {
    if (loading) return [];
    const stageFeatures = getFeaturesByStage(stage);
    return stageFeatures
      .filter((f) => {
        if (dismissed.includes(f.id)) return false;
        if (visited.has(f.route)) return false;
        if (f.status !== "live") return false;
        return true;
      })
      .slice(0, limit);
  }, [stage, visited, dismissed, loading, limit]);

  const handleDismiss = (id: string) => {
    dismissFeature(id);
    setDismissed((prev) => [id, ...prev]);
  };

  const handleDismissAll = () => {
    setVisible(false);
  };

  if (!visible || loading || suggestions.length === 0) return null;

  if (layout === "list") {
    return (
      <div className={`space-y-2 ${className}`}>
        <div className="flex items-center justify-between mb-2">
          <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>
            You haven&apos;t tried yet
          </p>
          <button onClick={handleDismissAll} className="text-[10px] cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>
            Dismiss
          </button>
        </div>
        {suggestions.map((feature) => (
          <div
            key={feature.id}
            className="flex items-center gap-3 px-4 py-3 rounded-xl"
            style={{ background: "white", border: "1px solid var(--color-border)" }}
          >
            <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${feature.color}12` }}>
              <i className={`${feature.icon} text-sm`} style={{ color: feature.color }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{feature.label}</p>
              <p className="text-[10px] truncate" style={{ color: "var(--color-ink-faint)" }}>{feature.description}</p>
            </div>
            <div className="flex items-center gap-1.5 flex-shrink-0">
              <Link
                to={feature.route}
                className="text-[10px] font-bold px-2.5 py-1 rounded-lg cursor-pointer whitespace-nowrap"
                style={{ background: `${feature.color}10`, color: feature.color }}
              >
                Try it
              </Link>
              <button
                onClick={() => handleDismiss(feature.id)}
                className="w-5 h-5 flex items-center justify-center rounded cursor-pointer"
                style={{ color: "var(--color-ink-faint)" }}
              >
                <i className="ri-close-line text-xs" />
              </button>
            </div>
          </div>
        ))}
      </div>
    );
  }

  // Strip layout (default)
  return (
    <div className={`${className}`}>
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 flex items-center justify-center rounded-lg" style={{ background: "#1a5c3a12" }}>
            <i className="ri-sparkling-2-line text-xs" style={{ color: "#1a5c3a" }} />
          </div>
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>You haven&apos;t tried yet</p>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/learn-hub" className="text-[10px] font-semibold cursor-pointer" style={{ color: "var(--color-learn)" }}>
            See all features
          </Link>
          <button onClick={handleDismissAll} className="w-5 h-5 flex items-center justify-center cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>
            <i className="ri-close-line text-xs" />
          </button>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
        {suggestions.map((feature) => (
          <div
            key={feature.id}
            className="flex-shrink-0 flex flex-col gap-2 p-3 rounded-xl w-[180px]"
            style={{ background: "white", border: "1px solid var(--color-border)" }}
          >
            <div className="flex items-center justify-between">
              <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: `${feature.color}12` }}>
                <i className={`${feature.icon} text-sm`} style={{ color: feature.color }} />
              </div>
              <button
                onClick={() => handleDismiss(feature.id)}
                className="w-5 h-5 flex items-center justify-center rounded cursor-pointer"
                style={{ color: "var(--color-ink-faint)" }}
              >
                <i className="ri-close-line text-xs" />
              </button>
            </div>
            <div>
              <p className="text-xs font-bold leading-tight" style={{ color: "var(--color-ink)" }}>{feature.label}</p>
              <p className="text-[10px] leading-relaxed mt-0.5 line-clamp-2" style={{ color: "var(--color-ink-faint)" }}>{feature.description}</p>
            </div>
            <Link
              to={feature.route}
              className="flex items-center justify-center gap-1 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap mt-auto"
              style={{ background: `${feature.color}10`, color: feature.color }}
            >
              Try it
              <i className="ri-arrow-right-line text-[10px]" />
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
