import type { LoadItem } from "@/pages/rig-hub/loads/data";
import { useState } from "react";

interface Props {
  importData: { name: string; dcLoads: LoadItem[]; acLoads: LoadItem[] } | null;
  onClose: () => void;
  onImportMerge: (dcItems: LoadItem[], acItems: LoadItem[]) => void;
  onImportReplace: (dcItems: LoadItem[], acItems: LoadItem[]) => void;
  color: string;
}

export default function ImportProfileModal({
  importData,
  onClose,
  onImportMerge,
  onImportReplace,
  color,
}: Props) {
  const [mode, setMode] = useState<"merge" | "replace">("merge");

  if (!importData) return null;

  const dcPreview = importData.dcLoads.slice(0, 3);
  const acPreview = importData.acLoads.slice(0, 3);
  const totalPreviewed = dcPreview.length + acPreview.length;
  const remaining = importData.dcLoads.length + importData.acLoads.length - totalPreviewed;

  const handleConfirm = () => {
    const dcItems: LoadItem[] = importData.dcLoads.map((l) => ({
      id: `imported-${l.id}-${Date.now()}`,
      presetId: l.id,
      label: l.label,
      icon: l.icon || "ri-plug-line",
      watts: l.watts,
      hoursPerDay: l.hoursPerDay,
      qty: l.qty,
      type: "dc" as const,
      category: l.category || "General",
      enabled: l.enabled ?? true,
    }));
    const acItems: LoadItem[] = importData.acLoads.map((l) => ({
      id: `imported-${l.id}-${Date.now()}`,
      presetId: l.id,
      label: l.label,
      icon: l.icon || "ri-flashlight-line",
      watts: l.watts,
      hoursPerDay: l.hoursPerDay,
      qty: l.qty,
      type: "ac" as const,
      category: l.category || "General",
      enabled: l.enabled ?? true,
    }));

    if (mode === "merge") {
      onImportMerge(dcItems, acItems);
    } else {
      onImportReplace(dcItems, acItems);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative bg-[var(--color-surface-deep)] border border-white/15 rounded-2xl w-full max-w-md p-5 shadow-2xl">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 flex items-center justify-center rounded-xl bg-[var(--color-card)]/5 border border-white/10">
            <i className="ri-download-cloud-line text-white/60 text-lg" />
          </div>
          <div>
            <p className="text-sm font-bold text-white">
              Import Shared Profile
            </p>
            <p className="text-xs text-white/40">
              &quot;{importData.name}&quot; —{" "}
              {importData.dcLoads.length + importData.acLoads.length} loads
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2 mb-4">
          <div className="bg-[var(--color-card)]/[0.03] border border-white/8 rounded-xl p-3">
            <p className="text-[10px] text-white/30 uppercase tracking-wider mb-1">
              Preview
            </p>
            <div className="flex flex-col gap-1">
              {dcPreview.map((l) => (
                <div key={l.id} className="flex items-center justify-between">
                  <span className="text-[11px] text-white/50">{l.label}</span>
                  <span className="text-[11px] text-white/30">
                    {l.watts}W · {l.hoursPerDay}h
                  </span>
                </div>
              ))}
              {acPreview.map((l) => (
                <div key={l.id} className="flex items-center justify-between">
                  <span className="text-[11px] text-white/50">{l.label}</span>
                  <span className="text-[11px] text-white/30">
                    {l.watts}W · {l.hoursPerDay}h
                  </span>
                </div>
              ))}
              {remaining > 0 && (
                <p className="text-[10px] text-white/20 mt-1">
                  +{remaining} more loads
                </p>
              )}
            </div>
          </div>

          {/* Import mode toggle */}
          <div className="flex gap-1 bg-[var(--color-card)]/5 border border-white/10 rounded-xl p-1">
            <button
              onClick={() => setMode("merge")}
              className={`flex-1 py-1.5 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                mode === "merge"
                  ? "bg-[var(--color-card)]/10 text-white"
                  : "text-white/40 hover:text-white/60"
              }`}
            >
              <i className="ri-add-line mr-1" />
              Merge with existing
            </button>
            <button
              onClick={() => setMode("replace")}
              className={`flex-1 py-1.5 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                mode === "replace"
                  ? "bg-[var(--color-card)]/10 text-white"
                  : "text-white/40 hover:text-white/60"
              }`}
            >
              <i className="ri-restart-line mr-1" />
              Replace all
            </button>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2.5 rounded-xl text-xs font-semibold text-white/50 border border-white/10 hover:border-white/20 transition-all cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            className="flex-1 px-4 py-2.5 rounded-xl text-xs font-bold text-white transition-all cursor-pointer"
            style={{ backgroundColor: color }}
          >
            {mode === "merge" ? "Import & Merge" : "Replace All"}
          </button>
        </div>
      </div>
    </div>
  );
}