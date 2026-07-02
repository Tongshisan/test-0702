import { useState, useEffect } from "react";
import { SetupId } from "@/components/setup/data";
import { SavedSetup } from "@/pages/rig-hub/loads/data";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSave: (name: string, overwriteId?: string) => void;
  setupType: SetupId;
  setupLabel: string;
  setupColor: string;
  selectedSeasons: string[];
  locationName: string;
  existingSetups: SavedSetup[];
  editingSetupId?: string | null;
}

// ── Auto-name generator for location profiles ─────────────────────────────────
// Format: [Type] · [Season] · [Location]
// Always accurate, never stale, always short.
function generateLocationAutoName(
  setupType: SetupId,
  selectedSeasons: string[],
  locationName: string
): string {
  const typeShort: Record<string, string> = {
    van: "Van", rv: "RV", cabin: "Cabin", marine: "Boat", shed: "Shed", ute: "Ute",
  };
  const type = typeShort[setupType] ?? "Build";

  const seasonLabel =
    selectedSeasons.length === 0 ? "Year-Round"
    : selectedSeasons.length === 4 ? "Year-Round"
    : selectedSeasons.length === 1
      ? selectedSeasons[0].charAt(0).toUpperCase() + selectedSeasons[0].slice(1)
    : selectedSeasons.length === 2
      ? selectedSeasons.map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join(" & ")
    : "Multi-Season";

  const place = locationName ? locationName.split(",")[0].trim() : null;

  const parts = [type, seasonLabel];
  if (place) parts.push(place);
  return parts.join(" · ");
}

// Nickname examples per type
const NICKNAME_EXAMPLES: Record<string, string[]> = {
  van:    ["Home Base", "The Wanderer", "Summer Rig", "Winter Mode"],
  rv:     ["Road Trip", "Snowbird", "Full-Time"],
  cabin:  ["The Retreat", "Bush Base", "Mountain"],
  marine: ["Coastal Run", "Offshore", "Marina"],
  shed:   ["Workshop", "Daily Use", "Heavy Season"],
  ute:    ["Work Mode", "Touring", "Weekend"],
};

export default function SaveSetupModal({
  isOpen, onClose, onSave, setupType, setupLabel, setupColor,
  selectedSeasons, locationName, existingSetups, editingSetupId,
}: Props) {
  const [nickname, setNickname] = useState("");
  const [mode, setMode] = useState<"new" | "overwrite">("new");
  const [overwriteId, setOverwriteId] = useState<string | null>(null);
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);

  const autoName = generateLocationAutoName(setupType, selectedSeasons, locationName);
  const finalName = nickname.trim() ? `${nickname.trim()} · ${autoName}` : autoName;

  const sameTypeSetups = existingSetups.filter((s) => s.setupType === setupType);
  const editingSetup = editingSetupId ? existingSetups.find((s) => s.id === editingSetupId) : null;

  const examples = NICKNAME_EXAMPLES[setupType] ?? [];

  useEffect(() => {
    if (isOpen) {
      if (editingSetup) {
        // Extract nickname from existing name if it has the · separator
        const parts = editingSetup.name.split(" · ");
        // If more than the auto-name parts (type · season · location = 2-3 parts), first part is nickname
        const autoNameParts = autoName.split(" · ").length;
        if (parts.length > autoNameParts) {
          setNickname(parts[0]);
        } else {
          setNickname("");
        }
        setMode("overwrite");
        setOverwriteId(editingSetup.id);
      } else {
        setNickname("");
        setMode("new");
        setOverwriteId(null);
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editingSetupId]);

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
      <div className="relative bg-[#1a1a1a] border border-white/15 rounded-2xl w-full max-w-md shadow-2xl max-h-[calc(100vh-3rem)] flex flex-col overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ backgroundColor: `${setupColor}20`, border: `1px solid ${setupColor}30` }}>
              <i className="ri-save-line text-lg" style={{ color: setupColor }} />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                {editingSetup ? "Save Changes" : "Save Location Profile"}
              </h3>
              <p className="text-xs text-white/40">{setupLabel}</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/10 transition-colors cursor-pointer">
            <i className="ri-close-line text-white/50" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 flex flex-col gap-5">

          {/* Auto-name preview */}
          <div className="rounded-xl border border-white/10 overflow-hidden" style={{ background: "rgba(255,255,255,0.02)" }}>
            <div className="px-4 py-3 border-b border-white/6">
              <p className="text-[10px] font-bold text-white/30 uppercase tracking-wider mb-1.5">Auto-generated name</p>
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0" style={{ backgroundColor: `${setupColor}20` }}>
                  <i className="ri-map-pin-line text-[10px]" style={{ color: setupColor }} />
                </div>
                <p className="text-sm font-bold text-white">{finalName}</p>
              </div>
              <p className="text-[10px] text-white/25 mt-1.5 leading-relaxed">
                Built from your type, season, and location — always accurate, never stale.
              </p>
            </div>

            {/* Nickname field */}
            <div className="px-4 py-3">
              <label className="block text-[10px] font-bold text-white/30 uppercase tracking-wider mb-2">
                Nickname <span className="text-white/20 font-normal normal-case tracking-normal">(optional · max 20 chars)</span>
              </label>
              <input
                type="text"
                value={nickname}
                maxLength={20}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="e.g. Home Base, Summer Rig…"
                className="w-full bg-[#111] border border-white/12 rounded-xl px-3 py-2.5 text-sm text-white placeholder-white/20 outline-none focus:border-white/30 transition-colors"
              />
              {!nickname.trim() && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {examples.map((ex) => (
                    <button
                      key={ex}
                      type="button"
                      onClick={() => setNickname(ex)}
                      className="px-2.5 py-1 rounded-full text-[10px] font-medium border border-white/10 bg-white/4 text-white/40 hover:text-white/70 hover:border-white/20 transition-all cursor-pointer whitespace-nowrap"
                    >
                      {ex}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Save mode — show if there are existing setups */}
          {(editingSetup || sameTypeSetups.length > 0) && (
            <div>
              <p className="text-[10px] font-semibold text-white/40 uppercase tracking-wider mb-2">Save as</p>
              <div className="flex gap-2">
                <button
                  onClick={() => { setMode("new"); setOverwriteId(null); }}
                  className="flex-1 py-2.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer"
                  style={mode === "new"
                    ? { backgroundColor: `${setupColor}20`, borderColor: `${setupColor}40`, color: setupColor }
                    : { backgroundColor: "transparent", borderColor: "rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.4)" }
                  }
                >
                  <i className="ri-add-circle-line mr-1.5" />New Profile
                </button>
                <button
                  onClick={() => {
                    setMode("overwrite");
                    setOverwriteId(editingSetup?.id ?? sameTypeSetups[0]?.id ?? null);
                  }}
                  className="flex-1 py-2.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer"
                  style={mode === "overwrite"
                    ? { backgroundColor: `${setupColor}20`, borderColor: `${setupColor}40`, color: setupColor }
                    : { backgroundColor: "transparent", borderColor: "rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.4)" }
                  }
                >
                  <i className="ri-refresh-line mr-1.5" />
                  {editingSetup ? "Update This" : "Update Existing"}
                </button>
              </div>

              {mode === "overwrite" && (
                <div className="mt-3 flex flex-col gap-1.5">
                  <p className="text-[10px] text-white/30 mb-1">
                    {editingSetup ? "Updating:" : "Choose which profile to update:"}
                  </p>
                  {(editingSetup ? [editingSetup] : sameTypeSetups).map((s) => (
                    <button
                      key={s.id}
                      onClick={() => { setOverwriteId(s.id); }}
                      className="flex items-center gap-2.5 p-3 rounded-xl border text-left transition-all cursor-pointer"
                      style={overwriteId === s.id
                        ? { backgroundColor: `${setupColor}15`, borderColor: `${setupColor}35` }
                        : { backgroundColor: "rgba(255,255,255,0.03)", borderColor: "rgba(255,255,255,0.08)" }
                      }
                    >
                      <div
                        className="w-4 h-4 flex items-center justify-center rounded-full border-2 flex-shrink-0"
                        style={overwriteId === s.id
                          ? { backgroundColor: setupColor, borderColor: setupColor }
                          : { borderColor: "rgba(255,255,255,0.2)" }
                        }
                      >
                        {overwriteId === s.id && <i className="ri-check-line text-white text-[8px]" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-white truncate">{s.name}</p>
                        <p className="text-[10px] text-white/30">{s.selectedSeasons?.join(", ") || "No seasons"} · {s.voltage}V</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Overwrite confirmation banner */}
        {confirmOverwrite && mode === "overwrite" && overwriteId && (
          <div className="mx-6 mb-4 flex items-start gap-3 px-4 py-3 rounded-xl" style={{ background: "rgba(249,115,22,0.08)", border: "1px solid rgba(249,115,22,0.25)" }}>
            <i className="ri-alert-line text-[#f97316] text-sm flex-shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-white/80 mb-0.5">Overwrite existing profile?</p>
              <p className="text-[10px] text-white/40 leading-relaxed">
                &ldquo;{existingSetups.find((s) => s.id === overwriteId)?.name ?? "this profile"}&rdquo; will be replaced with the new data. This cannot be undone.
              </p>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center gap-3 p-6 pt-0">
          <button
            onClick={() => { setConfirmOverwrite(false); onClose(); }}
            className="flex-1 py-3 rounded-xl text-sm font-semibold text-white/50 border border-white/10 hover:border-white/20 hover:text-white/70 transition-all cursor-pointer whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={mode === "overwrite" && !overwriteId}
            className="flex-1 py-3 rounded-xl text-sm font-bold text-white transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
            style={{ backgroundColor: confirmOverwrite ? "#f97316" : setupColor }}
          >
            <i className={`${confirmOverwrite ? "ri-alert-line" : mode === "overwrite" ? "ri-refresh-line" : "ri-save-line"} mr-2`} />
            {confirmOverwrite ? "Yes, Overwrite" : mode === "overwrite" ? (editingSetup ? "Save Changes" : "Update Profile") : "Save Profile"}
          </button>
        </div>
      </div>
    </div>
  );
}
