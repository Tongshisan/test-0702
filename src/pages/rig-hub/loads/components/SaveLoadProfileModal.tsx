import { useState, useEffect } from "react";
import { SavedLoadProfile } from "@/pages/rig-hub/loads/data";
import { SavedSetup } from "@/pages/rig-hub/loads/data";
import WattModalIntroChip from "@/components/feature/watt/WattModalIntroChip";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSave: (name: string, overwriteId?: string) => void;
  setupColor: string;
  setupLabel: string;
  existingProfiles: SavedLoadProfile[];
  editingProfileId?: string | null;
  activeSetup: SavedSetup | null;
}

// ── Auto-name for load profiles ───────────────────────────────────────────────
// Format: [Type] · [Season] · Loads
// Short, always accurate, never stale.
function generateLoadAutoName(setupLabel: string, activeSetup: SavedSetup | null): string {
  const typeShort: Record<string, string> = {
    van: "Van", rv: "RV", cabin: "Cabin", marine: "Boat", shed: "Shed", ute: "Ute",
  };
  const type = typeShort[activeSetup?.setupType ?? ""] ?? setupLabel.split(" ")[0] ?? "Build";

  const seasons = activeSetup?.selectedSeasons ?? [];
  const seasonLabel =
    seasons.length === 0 ? "Standard"
    : seasons.length === 4 ? "Year-Round"
    : seasons.length === 1
      ? seasons[0].charAt(0).toUpperCase() + seasons[0].slice(1)
    : seasons.length === 2
      ? seasons.map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join(" & ")
    : "Multi-Season";

  return `${type} · ${seasonLabel} · Loads`;
}

const NICKNAME_EXAMPLES = ["Standard", "Summer", "Winter", "Minimal", "Full Power", "Eco Mode"];

export default function SaveLoadProfileModal({
  isOpen, onClose, onSave, setupColor, setupLabel,
  existingProfiles, editingProfileId, activeSetup,
}: Props) {
  const [nickname, setNickname] = useState("");
  const [mode, setMode] = useState<"new" | "overwrite">("new");
  const [overwriteId, setOverwriteId] = useState<string | null>(null);
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);

  const autoName = generateLoadAutoName(setupLabel, activeSetup);
  const finalName = nickname.trim() ? `${nickname.trim()} · ${autoName}` : autoName;

  const editingProfile = editingProfileId
    ? existingProfiles.find((p) => p.id === editingProfileId)
    : null;

  useEffect(() => {
    if (isOpen) {
      if (editingProfile) {
        // Try to extract nickname from existing name
        const parts = editingProfile.name.split(" · ");
        const autoNameParts = autoName.split(" · ").length;
        if (parts.length > autoNameParts) {
          setNickname(parts[0]);
        } else {
          setNickname("");
        }
        setMode("overwrite");
        setOverwriteId(editingProfile.id);
      } else {
        setNickname("");
        setMode("new");
        setOverwriteId(null);
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editingProfileId]);

  if (!isOpen) return null;

  const handleSave = () => {
    if (mode === "overwrite" && overwriteId && !confirmOverwrite) {
      setConfirmOverwrite(true);
      return;
    }
    if (mode === "overwrite" && overwriteId) {
      onSave(finalName, overwriteId);
    } else {
      onSave(finalName);
    }
    setConfirmOverwrite(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 py-6">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-[#1a1a1a] border border-white/15 rounded-2xl w-full max-w-sm shadow-2xl flex flex-col max-h-[90vh]">

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 flex-shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
              style={{ backgroundColor: `${setupColor}20`, border: `1px solid ${setupColor}30` }}
            >
              <i className="ri-save-line text-sm" style={{ color: setupColor }} />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-white">
                {editingProfile ? "Save Changes" : "Save Load Profile"}
              </h3>
              <p className="text-[11px] text-white/35 truncate max-w-[180px]">{setupLabel}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[var(--color-card)]/10 transition-colors cursor-pointer flex-shrink-0 ml-2"
          >
            <i className="ri-close-line text-white/50 text-sm" />
          </button>
        </div>

        {/* Modal intro chip */}
        <div className="px-5 pt-3 flex-shrink-0">
          <WattModalIntroChip pagePath="/rigs" />
        </div>

        {/* Body */}
        <div className="overflow-y-auto flex-1 px-5 py-4 flex flex-col gap-4">

          {/* Auto-name preview + nickname */}
          <div className="rounded-xl border border-white/10 overflow-hidden" style={{ background: "rgba(255,255,255,0.02)" }}>
            <div className="px-4 py-3 border-b border-white/6">
              <p className="text-[10px] font-bold text-white/30 uppercase tracking-wider mb-1.5">Profile name</p>
              <p className="text-sm font-bold text-white">{finalName}</p>
              <p className="text-[10px] text-white/25 mt-1 leading-relaxed">
                Built from your setup type and season — always accurate.
              </p>
            </div>
            <div className="px-4 py-3">
              <label className="block text-[10px] font-bold text-white/30 uppercase tracking-wider mb-2">
                Nickname <span className="text-white/20 font-normal normal-case tracking-normal">(optional · max 20 chars)</span>
              </label>
              <input
                type="text"
                value={nickname}
                maxLength={20}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="e.g. Summer, Minimal, Full Power…"
                className="w-full bg-[#111] border border-white/12 rounded-xl px-3 py-2.5 text-sm text-white placeholder-white/20 outline-none focus:border-white/30 transition-colors"
              />
              {!nickname.trim() && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {NICKNAME_EXAMPLES.map((ex) => (
                    <button
                      key={ex}
                      type="button"
                      onClick={() => setNickname(ex)}
                      className="px-2.5 py-1 rounded-full text-[10px] font-medium border border-white/10 bg-[var(--color-card)]/4 text-white/40 hover:text-white/70 hover:border-white/20 transition-all cursor-pointer whitespace-nowrap"
                    >
                      {ex}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Mode toggle */}
          {existingProfiles.length > 0 && (
            <div>
              <p className="text-[10px] font-semibold text-white/35 uppercase tracking-wider mb-2">Save as</p>
              <div className="flex gap-2">
                <button
                  onClick={() => { setMode("new"); setOverwriteId(null); }}
                  className="flex-1 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer"
                  style={mode === "new"
                    ? { backgroundColor: `${setupColor}20`, borderColor: `${setupColor}40`, color: setupColor }
                    : { backgroundColor: "transparent", borderColor: "rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.4)" }
                  }
                >
                  <i className="ri-add-circle-line mr-1" />New Profile
                </button>
                <button
                  onClick={() => {
                    setMode("overwrite");
                    setOverwriteId(editingProfile?.id ?? existingProfiles[0]?.id ?? null);
                  }}
                  className="flex-1 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer"
                  style={mode === "overwrite"
                    ? { backgroundColor: `${setupColor}20`, borderColor: `${setupColor}40`, color: setupColor }
                    : { backgroundColor: "transparent", borderColor: "rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.4)" }
                  }
                >
                  <i className="ri-refresh-line mr-1" />Update Existing
                </button>
              </div>

              {mode === "overwrite" && (
                <div className="mt-3 flex flex-col gap-1.5">
                  <p className="text-[10px] text-white/30 mb-1">Choose profile to update:</p>
                  {existingProfiles.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => { setOverwriteId(p.id); }}
                      className="flex items-center gap-2 p-2.5 rounded-xl border text-left transition-all cursor-pointer"
                      style={overwriteId === p.id
                        ? { backgroundColor: `${setupColor}15`, borderColor: `${setupColor}35` }
                        : { backgroundColor: "rgba(255,255,255,0.03)", borderColor: "rgba(255,255,255,0.08)" }
                      }
                    >
                      <div
                        className="w-3.5 h-3.5 flex items-center justify-center rounded-full border-2 flex-shrink-0"
                        style={overwriteId === p.id
                          ? { backgroundColor: setupColor, borderColor: setupColor }
                          : { borderColor: "rgba(255,255,255,0.2)" }
                        }
                      >
                        {overwriteId === p.id && <i className="ri-check-line text-white text-[7px]" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-white truncate">{p.name}</p>
                        <p className="text-[10px] text-white/30">
                          {p.dcLoads.length} DC · {p.acLoads.length} AC loads
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Overwrite confirmation */}
        {confirmOverwrite && mode === "overwrite" && overwriteId && (
          <div className="mx-5 mb-3 flex items-start gap-2.5 px-3.5 py-3 rounded-xl" style={{ background: "rgba(249,115,22,0.08)", border: "1px solid rgba(249,115,22,0.25)" }}>
            <i className="ri-alert-line text-[#f97316] text-sm flex-shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-white/80 mb-0.5">Overwrite this profile?</p>
              <p className="text-[10px] text-white/40 leading-relaxed">
                &ldquo;{existingProfiles.find((p) => p.id === overwriteId)?.name ?? "this profile"}&rdquo; will be replaced. This cannot be undone.
              </p>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center gap-2.5 px-5 py-4 border-t border-white/8 flex-shrink-0">
          <button
            onClick={() => { setConfirmOverwrite(false); onClose(); }}
            className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white/50 border border-white/10 hover:border-white/20 hover:text-white/70 transition-all cursor-pointer whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={mode === "overwrite" && !overwriteId}
            className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
            style={{ backgroundColor: confirmOverwrite ? "#f97316" : setupColor }}
          >
            <i className={`${confirmOverwrite ? "ri-alert-line" : mode === "overwrite" ? "ri-refresh-line" : "ri-save-line"} mr-1.5`} />
            {confirmOverwrite ? "Yes, Overwrite" : mode === "overwrite" ? "Update" : "Save Profile"}
          </button>
        </div>
      </div>
    </div>
  );
}
