import { useState } from "react";
import { useWattMemory, type ExplicitMemory, type WattTopic, WATT_TOPICS } from "@/hooks/useWattMemory";

const TOPIC_LABELS: Record<WattTopic, string> = {
  battery: "Battery", solar_panels: "Solar Panels", mppt: "MPPT",
  inverter: "Inverter", cable_sizing: "Cable Sizing", regulations: "Regulations",
  monitoring: "Monitoring", loads: "Loads", charging: "Charging",
  troubleshooting: "Troubleshooting",
};

const TOPIC_ICONS: Record<WattTopic, string> = {
  battery: "ri-battery-charge-line", solar_panels: "ri-sun-line", mppt: "ri-cpu-line",
  inverter: "ri-flashlight-line", cable_sizing: "ri-git-branch-line", regulations: "ri-shield-check-line",
  monitoring: "ri-dashboard-line", loads: "ri-plug-2-line", charging: "ri-charging-pile-line",
  troubleshooting: "ri-bug-line",
};

interface Props {
  onClose: () => void;
}

export default function WattMemoryManager({ onClose }: Props) {
  const memory = useWattMemory();
  const [filter, setFilter] = useState<WattTopic | "all">("all");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const filtered = filter === "all"
    ? memory.explicitMemories
    : memory.explicitMemories.filter((m) => m.topic === filter);

  const topicsWithMemories = WATT_TOPICS.filter((t) =>
    memory.explicitMemories.some((m) => m.topic === t)
  );

  const handleDelete = (id: string) => {
    if (confirmDelete === id) {
      memory.deleteExplicitMemory(id);
      setConfirmDelete(null);
    } else {
      setConfirmDelete(id);
      setTimeout(() => setConfirmDelete(null), 3000);
    }
  };

  const formatAge = (ts: number) => {
    const days = Math.floor((Date.now() - ts) / (1000 * 60 * 60 * 24));
    if (days === 0) return "Today";
    if (days === 1) return "Yesterday";
    if (days < 7) return `${days}d ago`;
    if (days < 30) return `${Math.floor(days / 7)}w ago`;
    return `${Math.floor(days / 30)}mo ago`;
  };

  return (
    <div
      className="fixed inset-0 z-[500] flex items-center justify-center"
      style={{ background: "color-mix(in srgb, #000 70%, transparent)", backdropFilter: "blur(12px)" }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg mx-4 rounded-2xl overflow-hidden flex flex-col"
        style={{
          background: "linear-gradient(180deg, #18181c 0%, #0e0e11 100%)",
          border: "1px solid rgba(255,255,255,0.08)",
          maxHeight: "80vh",
          animation: "wattSlideIn 0.25s cubic-bezier(0.16,1,0.3,1)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <style>{`
          @keyframes wattSlideIn {
            from { opacity: 0; transform: translateY(16px) scale(0.97); }
            to { opacity: 1; transform: translateY(0) scale(1); }
          }
        `}</style>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 flex-shrink-0" style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 flex items-center justify-center rounded-xl" style={{ background: "rgba(34,197,94,0.12)" }}>
              <i className="ri-brain-line text-sm" style={{ color: "var(--color-success)" }} />
            </div>
            <div>
              <p className="text-sm font-bold text-white/90">Watt&apos;s Memory</p>
              <p className="text-[10px]" style={{ color: "rgba(255,255,255,0.3)" }}>
                {memory.explicitMemories.length} saved {memory.explicitMemories.length === 1 ? "memory" : "memories"}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "rgba(255,255,255,0.3)" }}>
            <i className="ri-close-line text-sm" />
          </button>
        </div>

        {/* Filter tabs */}
        {topicsWithMemories.length > 0 && (
          <div className="flex items-center gap-1.5 px-5 py-3 overflow-x-auto flex-shrink-0" style={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
            <button
              onClick={() => setFilter("all")}
              className="px-3 py-1.5 rounded-full text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all"
              style={{
                background: filter === "all" ? "rgba(34,197,94,0.15)" : "rgba(255,255,255,0.05)",
                color: filter === "all" ? "var(--color-success)" : "rgba(255,255,255,0.4)",
                border: `1px solid ${filter === "all" ? "rgba(34,197,94,0.25)" : "rgba(255,255,255,0.06)"}`,
              }}
            >
              All
            </button>
            {topicsWithMemories.map((topic) => (
              <button
                key={topic}
                onClick={() => setFilter(topic)}
                className="flex items-center gap-1 px-3 py-1.5 rounded-full text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all"
                style={{
                  background: filter === topic ? "rgba(34,197,94,0.15)" : "rgba(255,255,255,0.05)",
                  color: filter === topic ? "var(--color-success)" : "rgba(255,255,255,0.4)",
                  border: `1px solid ${filter === topic ? "rgba(34,197,94,0.25)" : "rgba(255,255,255,0.06)"}`,
                }}
              >
                <i className={`${TOPIC_ICONS[topic]} text-[9px]`} />
                {TOPIC_LABELS[topic]}
              </button>
            ))}
          </div>
        )}

        {/* Memory list */}
        <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-2 min-h-0">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 gap-3">
              <div className="w-12 h-12 flex items-center justify-center rounded-2xl" style={{ background: "rgba(255,255,255,0.04)" }}>
                <i className="ri-brain-line text-xl" style={{ color: "rgba(255,255,255,0.2)" }} />
              </div>
              <p className="text-sm font-semibold" style={{ color: "rgba(255,255,255,0.3)" }}>No memories saved yet</p>
              <p className="text-xs text-center max-w-xs" style={{ color: "rgba(255,255,255,0.2)" }}>
                Click &quot;Remember this&quot; on any Watt message to save something for future conversations.
              </p>
            </div>
          ) : (
            filtered.map((mem: ExplicitMemory) => (
              <div
                key={mem.id}
                className="rounded-xl p-3.5 flex flex-col gap-2"
                style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[13px] leading-relaxed flex-1" style={{ color: "rgba(255,255,255,0.8)" }}>
                    {mem.text}
                  </p>
                  <button
                    onClick={() => handleDelete(mem.id)}
                    className="w-6 h-6 flex items-center justify-center rounded-md cursor-pointer flex-shrink-0 transition-all"
                    style={{ color: confirmDelete === mem.id ? "#ef4444" : "rgba(255,255,255,0.2)" }}
                    title={confirmDelete === mem.id ? "Click again to confirm" : "Delete memory"}
                  >
                    <i className={`${confirmDelete === mem.id ? "ri-delete-bin-line" : "ri-close-line"} text-xs`} />
                  </button>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {mem.topic && (
                    <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold" style={{ background: "rgba(34,197,94,0.08)", color: "var(--color-success)", border: "1px solid rgba(34,197,94,0.15)" }}>
                      <i className={`${TOPIC_ICONS[mem.topic]} text-[8px]`} />
                      {TOPIC_LABELS[mem.topic]}
                    </span>
                  )}
                  <span className="text-[9px]" style={{ color: "rgba(255,255,255,0.2)" }}>
                    Saved {formatAge(mem.savedAt)}
                  </span>
                  {mem.usedCount > 0 && (
                    <span className="text-[9px]" style={{ color: "rgba(255,255,255,0.2)" }}>
                      · Used {mem.usedCount}x
                    </span>
                  )}
                </div>

                {mem.source && (
                  <p className="text-[10px] italic line-clamp-2" style={{ color: "rgba(255,255,255,0.2)", borderLeft: "2px solid rgba(255,255,255,0.08)", paddingLeft: 8 }}>
                    &ldquo;{mem.source.slice(0, 120)}{mem.source.length > 120 ? "..." : ""}&rdquo;
                  </p>
                )}
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 flex-shrink-0" style={{ borderTop: "1px solid rgba(255,255,255,0.04)" }}>
          <p className="text-[10px] text-center" style={{ color: "rgba(255,255,255,0.2)" }}>
            Watt references these memories in every conversation. Delete anything you no longer want it to know.
          </p>
        </div>
      </div>
    </div>
  );
}
