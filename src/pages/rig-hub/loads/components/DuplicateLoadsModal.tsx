import { useState } from "react";
import { SavedSetup, SetupLoads } from "@/pages/rig-hub/loads/data";
import { SETUPS } from "@/components/setup/data";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  sourceSetup: SavedSetup;
  sourceLoads: SetupLoads;
  allSetups: SavedSetup[];
  allLoads: Record<string, SetupLoads>;
  onDuplicate: (targetSetupId: string, mode: "replace" | "merge") => void;
}

export default function DuplicateLoadsModal({
  isOpen,
  onClose,
  sourceSetup,
  sourceLoads,
  allSetups,
  onDuplicate,
}: Props) {
  const [targetId, setTargetId] = useState<string | null>(null);
  const [mode, setMode] = useState<"replace" | "merge">("merge");
  const [done, setDone] = useState(false);

  const targets = allSetups.filter((s) => s.id !== sourceSetup.id);

  const handleConfirm = () => {
    if (!targetId) return;
    onDuplicate(targetId, mode);
    setDone(true);
    setTimeout(() => {
      setDone(false);
      setTargetId(null);
      onClose();
    }, 1400);
  };

  const dcCount = sourceLoads.dcLoads.length;
  const acCount = sourceLoads.acLoads.length;

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />

      {/* Modal */}
      <div className="relative bg-[var(--color-surface-deep)] border border-white/12 rounded-2xl w-full max-w-md shadow-2xl">
        {/* Header */}
        <div className="flex items-center gap-3 p-5 border-b border-white/8">
          <div className="w-9 h-9 flex items-center justify-center bg-[#f97316]/10 rounded-xl border border-[#f97316]/20 flex-shrink-0">
            <i className="ri-file-copy-line text-[#f97316] text-base" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-sm font-bold text-white">Copy Loads to Another Setup</h3>
            <p className="text-xs text-white/35 mt-0.5">
              {dcCount} DC + {acCount} AC loads from <span className="text-white/60">{sourceSetup.name}</span>
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[var(--color-card)]/8 text-white/30 hover:text-white/60 transition-all cursor-pointer flex-shrink-0"
          >
            <i className="ri-close-line text-sm" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Target setup picker */}
          <div>
            <p className="text-xs font-semibold text-white/50 uppercase tracking-wider mb-2">Copy to</p>
            {targets.length === 0 ? (
              <div className="text-center py-6 border border-dashed border-white/10 rounded-xl">
                <p className="text-xs text-white/30">No other setups found.</p>
                <p className="text-[11px] text-white/20 mt-1">Create another setup first.</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[200px] overflow-y-auto pr-1">
                {targets.map((s) => {
                  const def = SETUPS.find((d) => d.id === s.setupType);
                  const c = def?.color || "var(--color-warning)";
                  const isSelected = targetId === s.id;
                  return (
                    <button
                      key={s.id}
                      onClick={() => setTargetId(s.id)}
                      className="w-full flex items-center gap-3 p-3 rounded-xl border transition-all cursor-pointer text-left"
                      style={isSelected ? {
                        backgroundColor: `${c}10`,
                        borderColor: `${c}40`,
                      } : {
                        backgroundColor: "rgba(255,255,255,0.03)",
                        borderColor: "rgba(255,255,255,0.08)",
                      }}
                    >
                      <div
                        className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
                        style={{ backgroundColor: `${c}20` }}
                      >
                        <i className={`${def?.icon || "ri-settings-3-line"} text-sm`} style={{ color: c }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-white truncate">{s.name}</p>
                        <p className="text-[10px] text-white/30">{def?.label} · {s.voltage}</p>
                      </div>
                      <div
                        className="w-5 h-5 flex items-center justify-center rounded-full border-2 flex-shrink-0 transition-all"
                        style={isSelected ? { backgroundColor: c, borderColor: c } : { borderColor: "rgba(255,255,255,0.2)" }}
                      >
                        {isSelected && <i className="ri-check-line text-white text-[10px]" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Mode picker */}
          {targets.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-white/50 uppercase tracking-wider mb-2">How to copy</p>
              <div className="grid grid-cols-2 gap-2">
                {([
                  { value: "merge", icon: "ri-add-circle-line", label: "Merge", desc: "Add to existing loads" },
                  { value: "replace", icon: "ri-refresh-line", label: "Replace", desc: "Overwrite all loads" },
                ] as const).map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => setMode(opt.value)}
                    className="flex flex-col items-start gap-1 p-3 rounded-xl border transition-all cursor-pointer"
                    style={mode === opt.value ? {
                      backgroundColor: "rgba(249,115,22,0.1)",
                      borderColor: "rgba(249,115,22,0.4)",
                    } : {
                      backgroundColor: "rgba(255,255,255,0.03)",
                      borderColor: "rgba(255,255,255,0.08)",
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <i className={`${opt.icon} text-sm ${mode === opt.value ? "text-[#f97316]" : "text-white/40"}`} />
                      <span className={`text-xs font-bold ${mode === opt.value ? "text-[#f97316]" : "text-white/60"}`}>{opt.label}</span>
                    </div>
                    <p className="text-[10px] text-white/30 leading-relaxed">{opt.desc}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center gap-2 px-5 pb-5">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl text-sm font-semibold border border-white/10 text-white/40 hover:text-white/60 hover:border-white/20 bg-[var(--color-card)]/3 transition-all cursor-pointer whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            disabled={!targetId || done}
            className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white transition-all cursor-pointer whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            style={done ? { backgroundColor: "#22c55e" } : { backgroundColor: "var(--color-warning)" }}
          >
            {done ? (
              <><i className="ri-check-line" /> Copied!</>
            ) : (
              <><i className="ri-file-copy-line" /> Copy Loads</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
