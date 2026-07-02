import { useState } from "react";
import type { SavedLoadProfile } from "@/pages/rig-hub/loads/data";

function relTime(iso: string): string {
  try {
    const diff = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diff / 60_000);
    if (mins < 1) return "just now";
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(iso).toLocaleDateString("en-AU", { month: "short", day: "numeric" });
  } catch { return ""; }
}

interface Props {
  profile: SavedLoadProfile;
  isActive: boolean;
  color: string;
  onLoad: (profile: SavedLoadProfile) => void;
  onDelete: (id: string) => void;
  onRename: (id: string) => void;
  onDuplicate: (id: string) => void;
}

export default function LoadProfileRow({ profile, isActive, color, onLoad, onDelete, onRename, onDuplicate }: Props) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const dcCount = profile.dcLoads.length;
  const acCount = profile.acLoads.length;
  const totalWh = [...profile.dcLoads.filter((l) => l.enabled), ...profile.acLoads.filter((l) => l.enabled)]
    .reduce((s, l) => s + l.watts * l.hoursPerDay * l.qty, 0);

  const handleDelete = () => {
    if (confirmDelete) { onDelete(profile.id); }
    else { setConfirmDelete(true); setTimeout(() => setConfirmDelete(false), 3000); }
  };

  return (
    <button
      onClick={() => onLoad(profile)}
      className="w-full flex items-center gap-3 px-4 py-3 rounded-xl border transition-all cursor-pointer text-left group"
      style={isActive ? { backgroundColor: `${color}12`, borderColor: `${color}40` } : { backgroundColor: "white", borderColor: "#e0dbd0" }}
    >
      <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ backgroundColor: `${color}15` }}>
        {isActive ? <i className="ri-checkbox-circle-fill text-xs" style={{ color }} /> : <i className="ri-bookmark-line text-xs" style={{ color }} />}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-[var(--color-ink)] truncate">{profile.name}</p>
        <p className="text-[10px] text-[var(--color-ink-muted)]">
          {dcCount} DC · {acCount} AC loads
          {totalWh > 0 ? ` · ${totalWh >= 1000 ? `${(totalWh / 1000).toFixed(1)}kWh` : `${Math.round(totalWh)}Wh`}/day` : ""}
        </p>
        {profile.savedAt && (
          <p className="text-[9px] text-[var(--color-ink-faint)] mt-0.5">Saved {relTime(profile.savedAt)}</p>
        )}
      </div>
      <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all whitespace-nowrap flex-shrink-0 ${isActive ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`} style={{ backgroundColor: `${color}12`, borderColor: `${color}30`, color }}>
        <i className={isActive ? "ri-check-line text-xs" : "ri-download-line text-xs"} />
        {isActive ? "Active" : "Load"}
      </div>
      <div className="flex items-center gap-1.5 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
        <button onClick={(e) => { e.stopPropagation(); onRename(profile.id); }} className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-[var(--color-surface-border)] bg-[var(--color-surface)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:border-brand/40 transition-all cursor-pointer whitespace-nowrap" title="Rename">
          <i className="ri-pencil-line text-xs" />
        </button>
        <button onClick={(e) => { e.stopPropagation(); onDuplicate(profile.id); }} className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-[var(--color-surface-border)] bg-[var(--color-surface)] text-[var(--color-ink-muted)] hover:text-[#2d6a4f] hover:border-brand/40 transition-all cursor-pointer whitespace-nowrap" title="Duplicate profile">
          <i className="ri-file-copy-line text-xs" />
        </button>
        <button onClick={(e) => { e.stopPropagation(); handleDelete(); }} className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap ${confirmDelete ? "bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] text-[var(--color-danger)]" : "bg-[var(--color-surface)] border-[var(--color-surface-border)] text-[var(--color-ink-muted)] hover:text-[var(--color-danger)] hover:border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)]"}`} title={confirmDelete ? "Click again to confirm" : "Delete"}>
          <i className={confirmDelete ? "ri-alert-line text-xs" : "ri-delete-bin-line text-xs"} />
          {confirmDelete && <span className="hidden sm:inline">Confirm</span>}
        </button>
      </div>
    </button>
  );
}