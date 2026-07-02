/**
 * BatchAddModal — Quick batch load selector from presets
 *
 * Shows grouped presets. User ticks loads they want, then hits Add All.
 * Designed for the planner sidebar — no nested tabs, just scroll and tick.
 */

import { useState, useRef, useEffect } from "react";
import { DC_LOAD_PRESETS, AC_LOAD_PRESETS, type LoadPreset, type LoadType } from "@/pages/rig-hub/loads/data";
import { useEscClose } from "@/hooks/useEscClose";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onAddMultiple: (presets: LoadPreset[]) => void;
  setupType: string;
  existingPresetIds: string[];
  initialType?: LoadType;
}

export default function BatchAddModal({
  isOpen, onClose, onAddMultiple, setupType, existingPresetIds, initialType = "dc"
}: Props) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [type, setType] = useState<LoadType>(initialType);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setSelected(new Set());
      setSearch("");
      setType(initialType);
      setTimeout(() => searchRef.current?.focus(), 50);
    }
  }, [isOpen, initialType]);

  useEscClose(onClose, { enabled: isOpen });

  if (!isOpen) return null;

  const presets = type === "dc" ? DC_LOAD_PRESETS : AC_LOAD_PRESETS;

  const relevant = (p: LoadPreset) => p.setupTypes.includes(setupType);

  const pool = presets
    .filter((p) => !existingPresetIds.includes(p.id))
    .filter((p) => {
      if (!search) return true;
      return p.label.toLowerCase().includes(search.toLowerCase())
        || p.category.toLowerCase().includes(search.toLowerCase());
    });

  // Group by category
  const grouped = pool.reduce<Record<string, LoadPreset[]>>((acc, p) => {
    if (!acc[p.category]) acc[p.category] = [];
    acc[p.category].push(p);
    return acc;
  }, {});

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const handleAdd = () => {
    const items = pool.filter((p) => selected.has(p.id));
    if (items.length > 0) {
      onAddMultiple(items);
      setSelected(new Set());
      onClose();
    }
  };

  const selectedCount = selected.size;
  const color = type === "dc" ? "#22c55e" : "#8b5cf6";

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white border border-surface-border rounded-2xl w-full max-w-lg shadow-2xl flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-surface-border flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
              style={{ background: `${color}15` }}>
              <i className={`${type === "dc" ? "ri-plug-line" : "ri-flashlight-line"} text-base`} style={{ color }} />
            </div>
            <div>
              <h3 className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Add {type.toUpperCase()} Loads</h3>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{pool.length} available</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-surface-muted transition-colors cursor-pointer">
            <i className="ri-close-line text-ink-faint" />
          </button>
        </div>

        {/* Type toggle + search */}
        <div className="flex items-center gap-3 px-4 pt-3 pb-2 flex-shrink-0">
          <div className="flex rounded-lg border overflow-hidden flex-shrink-0" style={{ borderColor: "var(--color-surface-border)" }}>
            {(["dc", "ac"] as const).map((t) => (
              <button key={t} onClick={() => { setType(t); setSelected(new Set()); }}
                className="px-3 py-1.5 text-xs font-bold transition-all cursor-pointer whitespace-nowrap"
                style={type === t
                  ? { background: t === "dc" ? "#22c55e" : "#8b5cf6", color: "#fff" }
                  : { background: "#fff", color: "var(--color-ink-muted)" }}>
                {t.toUpperCase()}
              </button>
            ))}
          </div>
          <div className="relative flex-1">
            <i className="ri-search-line absolute left-2.5 top-1/2 -translate-y-1/2 text-xs" style={{ color: "var(--color-ink-faint)" }} />
            <input ref={searchRef} type="text" value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder="Search loads..."
              className="w-full border rounded-xl pl-7 pr-3 py-1.5 text-xs focus:outline-none transition-colors"
              style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink)", background: "#fff" }} />
          </div>
        </div>

        {/* Presets list */}
        <div className="flex-1 overflow-y-auto px-4 pb-3 space-y-4">
          {Object.entries(grouped).length === 0 && (
            <div className="text-center py-8">
              <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>No loads found</p>
            </div>
          )}
          {Object.entries(grouped).map(([cat, items]) => (
            <div key={cat}>
              <p className="text-[10px] font-bold uppercase tracking-wider mb-2 flex items-center gap-1.5"
                style={{ color: "var(--color-ink-faint)" }}>
                <div className="w-2 h-2 rounded-full" style={{ background: color }} />
                {cat}
              </p>
              <div className="space-y-1">
                {items.map((p) => {
                  const isRel = relevant(p);
                  const isChecked = selected.has(p.id);
                  return (
                    <button key={p.id} onClick={() => toggle(p.id)}
                      className="w-full flex items-center gap-2.5 rounded-xl border text-left transition-all cursor-pointer px-3 py-2"
                      style={isChecked
                        ? { background: `${color}08`, borderColor: `${color}30` }
                        : isRel
                          ? { background: "#fff", borderColor: "var(--color-surface-border)" }
                          : { background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)", opacity: 0.8 }
                      }>
                      <div className="w-5 h-5 flex items-center justify-center rounded-md border flex-shrink-0 transition-all"
                        style={isChecked
                          ? { background: color, borderColor: color }
                          : { borderColor: "var(--color-surface-border)", background: "#fff" }
                        }>
                        {isChecked && <i className="ri-check-line text-white text-[10px]" />}
                      </div>
                      <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0"
                        style={{ background: isRel ? `${color}12` : "var(--color-surface-alt)" }}>
                        <i className={`${p.icon} text-[10px]`} style={{ color: isRel ? color : "var(--color-ink-faint)" }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] font-semibold truncate" style={{ color: "var(--color-ink)" }}>{p.label}</p>
                        <p className="text-[9px] truncate" style={{ color: "var(--color-ink-faint)" }}>
                          {p.watts}W · {p.qty} qty · {p.hoursPerDay >= 1 ? `${p.hoursPerDay}h/day` : `${Math.round(p.hoursPerDay * 60)}m/day`}
                          {isRel && <span className="ml-1" style={{ color }}>· Suggested</span>}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 p-4 border-t border-surface-border flex-shrink-0">
          <p className="text-[11px]" style={{ color: "var(--color-ink-faint)" }}>
            {selectedCount > 0 ? `${selectedCount} selected` : "Tap to select loads"}
          </p>
          <div className="flex gap-2">
            <button onClick={onClose}
              className="px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap"
              style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink)" }}>
              Cancel
            </button>
            <button onClick={handleAdd} disabled={selectedCount === 0}
              className="px-4 py-2 rounded-xl text-xs font-bold text-white transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
              style={{ background: color }}>
              <i className="ri-add-line mr-1" />
              Add {selectedCount > 0 ? `${selectedCount}` : ""} Load{selectedCount !== 1 ? "s" : ""}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}