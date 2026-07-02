import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { getRecentTools, type RecentTool } from "@/hooks/useRecentTools";
import { usePalette } from "@/hooks/usePalette";

function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 2) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return "yesterday";
  return `${days}d ago`;
}

export default function RecentToolsStrip() {
  const [tools, setTools] = useState<RecentTool[]>([]);
  const location = useLocation();
  const palette = usePalette();
  const accent = palette.learn;

  useEffect(() => {
    setTools(getRecentTools());
  }, [location.pathname]);

  if (tools.length === 0) return null;

  return (
    <section className="py-8 px-6" style={{ background: "var(--color-surface)", borderTop: "1px solid var(--color-border-light)" }}>
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: `${accent}15` }}>
              <i className="ri-history-line text-xs" style={{ color: accent }} />
            </div>
            <p className="text-xs font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>
              Continue where you left off
            </p>
          </div>
          <Link
            to="/rigs"
            className="text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            style={{ color: accent }}
          >
            All tools →
          </Link>
        </div>

        <div className="flex gap-3 overflow-x-auto pb-1">
          {tools.map((tool) => (
            <Link
              key={tool.path}
              to={tool.path}
              className="flex items-center gap-3 px-4 py-3 rounded-xl border transition-all cursor-pointer group flex-shrink-0"
              style={{ background: "var(--color-card)", borderColor: "var(--color-border-light)", minWidth: "200px" }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLElement).style.borderColor = `${accent}40`;
                (e.currentTarget as HTMLElement).style.background = `${accent}04`;
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLElement).style.borderColor = "var(--color-border-light)";
                (e.currentTarget as HTMLElement).style.background = "white";
              }}
            >
              <div
                className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0 transition-all"
                style={{ background: `${accent}10` }}
              >
                <i className={`${tool.icon} text-base`} style={{ color: accent }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold leading-tight truncate" style={{ color: "var(--color-ink)" }}>
                  {tool.label}
                </p>
                <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
                  {timeAgo(tool.visitedAt)}
                </p>
              </div>
              <div
                className="w-6 h-6 flex items-center justify-center rounded-full flex-shrink-0 opacity-0 group-hover:opacity-100 transition-all"
                style={{ background: `${accent}12` }}
              >
                <i className="ri-arrow-right-line text-xs" style={{ color: accent }} />
              </div>
            </Link>
          ))}

          {/* Discover more card */}
          <Link
            to="/rigs"
            className="flex items-center gap-3 px-4 py-3 rounded-xl border border-dashed transition-all cursor-pointer group flex-shrink-0"
            style={{ background: "transparent", borderColor: "var(--color-border-light)", minWidth: "160px" }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLElement).style.borderColor = `${accent}40`;
              (e.currentTarget as HTMLElement).style.background = `${accent}04`;
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLElement).style.borderColor = "var(--color-border-light)";
              (e.currentTarget as HTMLElement).style.background = "transparent";
            }}
          >
            <div
              className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
              style={{ background: `${accent}08` }}
            >
              <i className="ri-apps-2-line text-base" style={{ color: accent }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold leading-tight" style={{ color: "var(--color-ink-muted)" }}>
                All tools
              </p>
              <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
                Explore more
              </p>
            </div>
          </Link>
        </div>
      </div>
    </section>
  );
}
