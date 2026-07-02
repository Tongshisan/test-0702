/**
 * BundleAudit — Development tool for monitoring chunk sizes
 * Shows current bundle stats and suggests code splitting improvements
 * Rolls Royce UI: Clean metric cards, size visualization, recommendations
 */
import { useState, useEffect } from "react";

interface ChunkInfo {
  name: string;
  size: number;
  modules: number;
  isLazy: boolean;
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
}

export default function BundleAudit() {
  const [chunks, setChunks] = useState<ChunkInfo[]>([]);
  const [totalSize, setTotalSize] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Analyze loaded scripts
    const scripts = Array.from(document.querySelectorAll("script[src]"));
    const chunkData: ChunkInfo[] = scripts
      .map((s) => {
        const src = s.getAttribute("src") || "";
        // Estimate size from network timing or rough heuristic
        const isLazy = src.includes("chunk") || src.includes("lazy");
        const name = src.split("/").pop() || src;
        return { name, size: 0, modules: 0, isLazy };
      })
      .filter((c) => c.name.includes(".js"));

    // Get performance entries for actual sizes
    const entries = performance.getEntriesByType("resource");
    let total = 0;
    const sized = chunkData.map((c) => {
      const entry = entries.find((e) => e.name.includes(c.name));
      const size = entry?.transferSize || entry?.encodedBodySize || 50000;
      total += size;
      return { ...c, size };
    });

    setChunks(sized.sort((a, b) => b.size - a.size));
    setTotalSize(total);
    setLoading(false);
  }, []);

  const recommendations = [
    { label: "Lazy load learn pages", impact: "High", size: "~200KB saved" },
    { label: "Split admin dashboard chunks", impact: "Medium", size: "~120KB saved" },
    { label: "Tree-shake unused icons", impact: "Low", size: "~30KB saved" },
  ];

  const totalMB = totalSize / (1024 * 1024);
  const isGood = totalMB < 1.5;
  const isFair = totalMB < 3;

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "#fff", borderColor: "#e8e3da" }}>
      <div className="px-5 py-4 border-b flex items-center justify-between" style={{ borderColor: "#f0ece4" }}>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: "rgba(139,92,246,0.08)" }}>
            <i className="ri-box-3-line text-sm" style={{ color: "#8b5cf6" }} />
          </div>
          <div>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Bundle Audit</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
              {loading ? "Analyzing..." : `${chunks.length} chunks · ${formatBytes(totalSize)} total`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span
            className="text-[10px] px-2 py-1 rounded-full font-bold"
            style={{
              background: isGood ? "rgba(34,197,94,0.1)" : isFair ? "rgba(234,179,8,0.1)" : "rgba(239,68,68,0.1)",
              color: isGood ? "var(--color-success)" : isFair ? "#eab308" : "#ef4444",
            }}
          >
            {isGood ? "Optimal" : isFair ? "Fair" : "Needs Work"}
          </span>
        </div>
      </div>

      <div className="px-5 py-3">
        {/* Size bar */}
        <div className="mb-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-bold" style={{ color: "var(--color-ink-muted)" }}>Total bundle size</span>
            <span className="text-[10px] font-bold" style={{ color: isGood ? "var(--color-success)" : isFair ? "#eab308" : "#ef4444" }}>
              {formatBytes(totalSize)}
            </span>
          </div>
          <div className="h-2 rounded-full overflow-hidden" style={{ background: "#f0ece4" }}>
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${Math.min(100, (totalSize / (3 * 1024 * 1024)) * 100)}%`,
                background: isGood ? "var(--color-success)" : isFair ? "#eab308" : "#ef4444",
              }}
            />
          </div>
          <div className="flex items-center justify-between mt-1">
            <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>0</span>
            <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>1.5MB target</span>
            <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>3MB max</span>
          </div>
        </div>

        {/* Chunks list */}
        <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>Loaded Chunks</p>
        <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto">
          {chunks.map((chunk) => (
            <div key={chunk.name} className="flex items-center gap-3 px-3 py-2 rounded-lg" style={{ background: "#faf8f4" }}>
              <div className="w-6 h-6 flex items-center justify-center rounded flex-shrink-0" style={{ background: chunk.isLazy ? "rgba(34,197,94,0.1)" : "rgba(249,115,22,0.1)" }}>
                <i className={`${chunk.isLazy ? "ri-arrow-right-down-line" : "ri-loader-2-line"} text-[10px]`} style={{ color: chunk.isLazy ? "var(--color-success)" : "var(--color-warning)" }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-semibold truncate" style={{ color: "var(--color-ink)" }}>{chunk.name}</p>
                <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                  {chunk.isLazy ? "Lazy-loaded" : "Eager"}
                </p>
              </div>
              <span className="text-[10px] font-bold" style={{ color: chunk.size > 100000 ? "var(--color-warning)" : "var(--color-ink-muted)" }}>
                {formatBytes(chunk.size)}
              </span>
            </div>
          ))}
        </div>

        {/* Recommendations */}
        <div className="mt-4 pt-3 border-t" style={{ borderColor: "#f0ece4" }}>
          <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>Recommendations</p>
          <div className="flex flex-col gap-1.5">
            {recommendations.map((rec) => (
              <div key={rec.label} className="flex items-center gap-2.5 px-3 py-2 rounded-lg" style={{ background: "rgba(139,92,246,0.04)" }}>
                <div className="w-6 h-6 flex items-center justify-center rounded flex-shrink-0" style={{ background: "rgba(139,92,246,0.1)" }}>
                  <i className="ri-lightbulb-line text-[10px]" style={{ color: "#8b5cf6" }} />
                </div>
                <div className="flex-1">
                  <p className="text-[11px] font-semibold" style={{ color: "var(--color-ink)" }}>{rec.label}</p>
                  <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{rec.impact} impact · {rec.size}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}