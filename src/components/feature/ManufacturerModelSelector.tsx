/**
 * ManufacturerModelSelector — Searchable brand + model picker for pre-built rigs
 * Fuzzy search across brand, model, year range. Shows factory spec preview.
 */

import { useState, useMemo, useRef, useEffect } from "react";
import {
  ALL_MANUFACTURER_MODELS,
  type ManufacturerModel,
  type RigOrigin,
} from "@/lib/manufacturerModels";

interface Props {
  rigType: string; // e.g. "camper_trailer", "caravan", etc.
  origin: RigOrigin;
  selectedModelId: string | null;
  onSelect: (model: ManufacturerModel | null) => void;
  onOriginChange: (origin: RigOrigin) => void;
  accentColor: string;
}

export default function ManufacturerModelSelector({
  rigType,
  origin,
  selectedModelId,
  onSelect,
  onOriginChange,
  accentColor,
}: Props) {
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const modelsForType = useMemo(
    () => ALL_MANUFACTURER_MODELS.filter((m) => m.rigType === rigType),
    [rigType]
  );

  const brands = useMemo(
    () => Array.from(new Set(modelsForType.map((m) => m.brand))).sort(),
    [modelsForType]
  );

  const filtered = useMemo(() => {
    if (!search.trim()) return modelsForType;
    const q = search.toLowerCase();
    return modelsForType.filter(
      (m) =>
        m.brand.toLowerCase().includes(q) ||
        m.model.toLowerCase().includes(q) ||
        `${m.brand} ${m.model}`.toLowerCase().includes(q) ||
        String(m.yearFrom).includes(q) ||
        (m.yearTo && String(m.yearTo).includes(q))
    );
  }, [modelsForType, search]);

  const selectedModel = useMemo(
    () =>
      selectedModelId
        ? ALL_MANUFACTURER_MODELS.find((m) => m.id === selectedModelId) ?? null
        : null,
    [selectedModelId]
  );

  useEffect(() => {
    setHighlightedIndex(0);
  }, [search]);

  // Scroll highlighted item into view
  useEffect(() => {
    if (!expanded || !listRef.current) return;
    const el = listRef.current.children[highlightedIndex] as HTMLElement | undefined;
    if (el) el.scrollIntoView({ block: "nearest" });
  }, [highlightedIndex, expanded]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!expanded) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((i) => Math.min(i + 1, filtered.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const model = filtered[highlightedIndex];
      if (model) {
        onSelect(model);
        setSearch("");
        setExpanded(false);
      }
    } else if (e.key === "Escape") {
      setExpanded(false);
      inputRef.current?.blur();
    }
  };

  const usableAh = (model: ManufacturerModel) => {
    const f = model.factory;
    const totalAh = f.batteryAh * f.batteryQty;
    return f.batteryChemistry === "agm" || f.batteryChemistry === "lead-acid"
      ? Math.round(totalAh * 0.5)
      : Math.round(totalAh * 0.95);
  };

  const totalSolarW = (model: ManufacturerModel) => {
    return model.factory.panelWatts * model.factory.panelQty;
  };

  return (
    <div className="flex flex-col gap-4">
      {/* ── DIY vs Pre-built toggle ── */}
      <div>
        <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "#a0a89e" }}>
          Build Origin
        </p>
        <div className="flex gap-2">
          {[
            { id: "diy" as RigOrigin, label: "DIY / Custom Build", icon: "ri-hammer-line", desc: "I designed & installed the electrical system myself" },
            { id: "prebuilt" as RigOrigin, label: "Pre-Built Rig", icon: "ri-caravan-line", desc: "It came with factory electrical — I want to know what I've got" },
          ].map((opt) => (
            <button
              key={opt.id}
              onClick={() => onOriginChange(opt.id)}
              className="flex-1 flex flex-col items-start gap-1.5 p-3 rounded-xl border text-left transition-all cursor-pointer"
              style={
                origin === opt.id
                  ? { background: `${accentColor}10`, borderColor: `${accentColor}40` }
                  : { background: "#faf8f4", borderColor: "#e0dbd0" }
              }
            >
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: origin === opt.id ? `${accentColor}15` : "#f0ece4" }}>
                  <i className={`${opt.icon} text-xs`} style={{ color: origin === opt.id ? accentColor : "#a0a89e" }} />
                </div>
                <span className="text-xs font-bold" style={{ color: origin === opt.id ? accentColor : "#6b7c6e" }}>{opt.label}</span>
              </div>
              <p className="text-[9px] leading-snug" style={{ color: "#a0a89e" }}>{opt.desc}</p>
            </button>
          ))}
        </div>
      </div>

      {/* ── Brand quick-pills (only for pre-built) ── */}
      {origin === "prebuilt" && (
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "#a0a89e" }}>
            Quick select by brand
          </p>
          <div className="flex flex-wrap gap-1.5">
            {brands.map((brand) => (
              <button
                key={brand}
                onClick={() => {
                  setSearch(brand);
                  setExpanded(true);
                  setTimeout(() => inputRef.current?.focus(), 0);
                }}
                className="px-2.5 py-1 rounded-lg text-[10px] font-semibold border cursor-pointer transition-all whitespace-nowrap"
                style={search === brand ? { background: `${accentColor}12`, borderColor: `${accentColor}30`, color: accentColor } : { background: "#faf8f4", borderColor: "#e0dbd0", color: "#6b7c6e" }}
              >
                {brand}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── Search + dropdown (only for pre-built) ── */}
      {origin === "prebuilt" && (
        <div className="relative">
          <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "#a0a89e" }}>
            Model
          </p>
          <div
            className="flex items-center gap-2 px-3 py-2.5 rounded-xl border transition-all"
            style={{
              background: "#fff",
              borderColor: expanded ? `${accentColor}50` : "#e0dbd0",
            }}
          >
            <i className="ri-search-line text-xs" style={{ color: "#a0a89e" }} />
            <input
              ref={inputRef}
              type="text"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setExpanded(true); }}
              onFocus={() => setExpanded(true)}
              onKeyDown={handleKeyDown}
              placeholder="Search brand or model… e.g. Bushwakka Weekender"
              className="flex-1 bg-transparent text-xs outline-none"
              style={{ color: "#1c2b1e" }}
            />
            {search && (
              <button
                onClick={() => { setSearch(""); setExpanded(false); onSelect(null); }}
                className="w-5 h-5 flex items-center justify-center rounded-full cursor-pointer"
                style={{ background: "#f0ece4", color: "#a0a89e" }}
              >
                <i className="ri-close-line text-[10px]" />
              </button>
            )}
            <span className="text-[9px]" style={{ color: "#a0a89e" }}>
              {filtered.length} model{filtered.length !== 1 ? "s" : ""}
            </span>
          </div>

          {/* Dropdown */}
          {expanded && (
            <>
              <div
                ref={listRef}
                className="absolute left-0 right-0 top-full mt-1 max-h-64 overflow-y-auto rounded-xl border z-30"
                style={{ background: "#fff", borderColor: "#e0dbd0" }}
              >
                {filtered.length === 0 ? (
                  <div className="px-3 py-4 text-center">
                    <p className="text-xs" style={{ color: "#a0a89e" }}>No models match &ldquo;{search}&rdquo;</p>
                    <p className="text-[10px] mt-1" style={{ color: "#c0bab0" }}>Try a different brand or model name</p>
                  </div>
                ) : (
                  filtered.map((model, i) => {
                    const isSelected = selectedModelId === model.id;
                    const isHighlighted = i === highlightedIndex;
                    const solarW = totalSolarW(model);
                    const ah = usableAh(model);
                    return (
                      <button
                        key={model.id}
                        onClick={() => {
                          onSelect(model);
                          setSearch("");
                          setExpanded(false);
                        }}
                        className="w-full flex items-start gap-3 px-3 py-2.5 text-left transition-all cursor-pointer"
                        style={
                          isHighlighted || isSelected
                            ? { background: isSelected ? `${accentColor}08` : "#faf8f4" }
                            : { background: "transparent" }
                        }
                        onMouseEnter={() => setHighlightedIndex(i)}
                      >
                        <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: `${accentColor}12` }}>
                          <i className="ri-caravan-line text-xs" style={{ color: accentColor }} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-semibold" style={{ color: "#1c2b1e" }}>
                              {model.brand} {model.model}
                            </span>
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "#f0ece4", color: "#6b7c6e" }}>
                              {model.yearFrom}{model.yearTo ? `–${model.yearTo}` : "+"}
                            </span>
                            {isSelected && (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `${accentColor}15`, color: accentColor }}>
                                Selected
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                            <span className="text-[9px]" style={{ color: "#9a9a8a" }}>
                              {model.factory.batteryAh * model.factory.batteryQty}Ah {model.factory.batteryChemistry.toUpperCase()} · {solarW}W solar
                            </span>
                            <span className="text-[9px]" style={{ color: "#a0a89e" }}>
                              {ah}Ah usable
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
              {/* Backdrop to close */}
              <div className="fixed inset-0 z-20" onClick={() => setExpanded(false)} />
            </>
          )}
        </div>
      )}

      {/* ── Selected model preview card ── */}
      {selectedModel && (
        <div className="rounded-2xl border overflow-hidden" style={{ background: "#fff", borderColor: `${accentColor}30` }}>
          <div className="flex items-center gap-3 px-4 py-3 border-b" style={{ background: `${accentColor}06`, borderColor: `${accentColor}15` }}>
            <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: `${accentColor}15` }}>
              <i className="ri-caravan-line text-sm" style={{ color: accentColor }} />
            </div>
            <div>
              <p className="text-xs font-extrabold" style={{ color: "#1c2b1e" }}>
                {selectedModel.brand} {selectedModel.model}
              </p>
              <p className="text-[10px]" style={{ color: "#a0a89e" }}>
                {selectedModel.yearFrom}{selectedModel.yearTo ? `–${selectedModel.yearTo}` : "+"} · {selectedModel.country.join(", ")}
              </p>
            </div>
          </div>
          <div className="p-4 flex flex-col gap-2">
            <p className="text-[10px] leading-relaxed" style={{ color: "#6b7c6e" }}>
              {selectedModel.description}
            </p>

            {/* Factory spec summary */}
            <div className="grid grid-cols-2 gap-2 mt-1">
              {[
                { icon: "ri-battery-2-charge-line", value: `${selectedModel.factory.batteryAh * selectedModel.factory.batteryQty}Ah`, label: "Battery", color: "#22c55e" },
                { icon: "ri-sun-line", value: `${totalSolarW(selectedModel)}W`, label: "Solar", color: "#f59e0b" },
                { icon: "ri-cpu-line", value: selectedModel.factory.mpptBrand ?? "—", label: "MPPT", color: "#f97316" },
                { icon: "ri-refresh-line", value: selectedModel.factory.dcdcBrand ?? "—", label: "DC-DC", color: "#38bdf8" },
              ].map((s) => (
                <div key={s.label} className="flex items-center gap-2 px-2.5 py-2 rounded-lg" style={{ background: "#faf8f4" }}>
                  <div className="w-5 h-5 flex items-center justify-center rounded-md" style={{ background: `${s.color}12` }}>
                    <i className={`${s.icon} text-[10px]`} style={{ color: s.color }} />
                  </div>
                  <div>
                    <p className="text-[10px] font-bold" style={{ color: "#1c2b1e" }}>{s.value}</p>
                    <p className="text-[8px] font-semibold" style={{ color: "#a0a89e" }}>{s.label}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Known issues preview */}
            {selectedModel.knownIssues.length > 0 && (
              <div className="mt-1">
                <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: "#ef4444" }}>
                  <i className="ri-error-warning-line text-[9px] mr-1" />
                  Known Issues ({selectedModel.knownIssues.length})
                </p>
                <div className="flex flex-col gap-1">
                  {selectedModel.knownIssues.slice(0, 2).map((issue, i) => (
                    <div key={i} className="flex items-start gap-1.5 px-2 py-1.5 rounded-lg" style={{ background: "rgba(239,68,68,0.04)" }}>
                      <span className="text-[9px] font-bold flex-shrink-0" style={{ color: "#ef4444" }}>{i + 1}.</span>
                      <p className="text-[10px] leading-snug" style={{ color: "#7a4a4a" }}>{issue}</p>
                    </div>
                  ))}
                  {selectedModel.knownIssues.length > 2 && (
                    <p className="text-[9px]" style={{ color: "#a0a89e" }}>+ {selectedModel.knownIssues.length - 2} more on your dashboard</p>
                  )}
                </div>
              </div>
            )}

            {/* Upgrade path preview */}
            {selectedModel.commonUpgrades.length > 0 && (
              <div className="mt-1">
                <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: "#22c55e" }}>
                  <i className="ri-arrow-up-circle-line text-[9px] mr-1" />
                  Top Upgrades
                </p>
                <div className="flex flex-wrap gap-1">
                  {selectedModel.commonUpgrades.slice(0, 3).map((up, i) => (
                    <span key={i} className="text-[9px] font-semibold px-2 py-1 rounded-lg" style={{ background: "rgba(34,197,94,0.08)", color: "#15803d" }}>
                      {up}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}