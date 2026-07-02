import { useState, useEffect, useRef } from "react";
import { PALETTES, type SitePalette } from "@/lib/palette";
import { REGIONAL_THEMES } from "@/lib/themeLocale";

interface Props {
  currentPaletteId: string;
  onApply: (palette: SitePalette) => void;
  onClose: () => void;
}

export default function RegionPickerModal({ currentPaletteId, onApply, onClose }: Props) {
  const [search, setSearch] = useState("");
  const [hovered, setHovered] = useState<string | null>(null);
  const [selected, setSelected] = useState<string>(currentPaletteId);
  const searchRef = useRef<HTMLInputElement>(null);

  // Focus search on open
  useEffect(() => {
    setTimeout(() => searchRef.current?.focus(), 50);
  }, []);

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  const filteredThemes = REGIONAL_THEMES.filter((t) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return t.label.toLowerCase().includes(q) || t.region.toLowerCase().includes(q);
  });

  const previewPaletteId = hovered ?? selected;
  const previewPalette = PALETTES.find((p) => p.id === previewPaletteId) ?? PALETTES.find((p) => p.id === selected) ?? PALETTES[0];

  const handleApply = () => {
    const pal = PALETTES.find((p) => p.id === selected);
    if (pal) onApply(pal);
  };

  return (
    <div
      className="fixed inset-0 z-[300] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-[var(--color-card)] border border-[var(--color-surface-border)] rounded-2xl w-full max-w-lg overflow-hidden flex flex-col" style={{ maxHeight: "90vh" }}>

        {/* ── Header ── */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-[var(--color-surface-border)]">
          <div
            className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0 transition-colors duration-300"
            style={{ background: `${previewPalette.build}15`, border: `1px solid ${previewPalette.build}30` }}
          >
            <i className="ri-global-line text-base" style={{ color: previewPalette.build }} />
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-sm font-extrabold" style={{ color: "#1c2b1e" }}>Choose Your Region Theme</h2>
            <p className="text-[10px]" style={{ color: "#9aab9d" }}>Colours adapt to your part of the world</p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-xl border border-[var(--color-surface-border)] cursor-pointer transition-colors hover:bg-[var(--color-surface-muted)]"
            style={{ color: "#9aab9d" }}
          >
            <i className="ri-close-line text-sm" />
          </button>
        </div>

        {/* ── Live preview strip ── */}
        <div
          className="px-5 py-4 border-b border-[var(--color-surface-border)] transition-all duration-300"
          style={{ background: `${previewPalette.build}05` }}
        >
          <div className="flex items-center gap-4">
            {/* Mini UI mockup */}
            <div className="flex-shrink-0 rounded-xl overflow-hidden border border-[var(--color-surface-border)]" style={{ width: 140, background: "#f8f6f1" }}>
              {/* Mini nav bar */}
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 transition-colors duration-300" style={{ background: previewPalette.build }}>
                <div className="w-2 h-2 rounded-full bg-[var(--color-card)]/40" />
                <div className="flex-1 h-1.5 rounded-full bg-[var(--color-card)]/30" />
                <div className="w-8 h-1.5 rounded-full bg-[var(--color-card)]/50" />
              </div>
              {/* Mini content */}
              <div className="p-2 flex flex-col gap-1.5">
                {/* Mini card */}
                <div className="rounded-lg p-1.5 border transition-colors duration-300" style={{ background: `${previewPalette.learn}10`, borderColor: `${previewPalette.learn}25` }}>
                  <div className="h-1.5 rounded-full mb-1 w-3/4 transition-colors duration-300" style={{ background: previewPalette.learn }} />
                  <div className="h-1 rounded-full w-full bg-[var(--color-surface-border)]" />
                  <div className="h-1 rounded-full w-2/3 bg-[var(--color-surface-border)] mt-0.5" />
                </div>
                {/* Mini button */}
                <div className="rounded-md px-2 py-1 text-center transition-colors duration-300" style={{ background: previewPalette.build }}>
                  <div className="h-1.5 rounded-full bg-[var(--color-card)]/70 mx-auto w-2/3" />
                </div>
                {/* Mini accent */}
                <div className="flex gap-1">
                  <div className="flex-1 h-1.5 rounded-full transition-colors duration-300" style={{ background: previewPalette.connect }} />
                  <div className="flex-1 h-1.5 rounded-full bg-[var(--color-surface-border)]" />
                </div>
              </div>
            </div>

            {/* Name + tagline + badges */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <p className="text-sm font-bold transition-colors duration-300" style={{ color: previewPalette.build }}>
                  {previewPalette.name}
                </p>
                {hovered && hovered !== selected && (
                  <span className="text-[9px] font-bold px-2 py-0.5 rounded-full flex-shrink-0" style={{ background: `${previewPalette.build}15`, color: previewPalette.build }}>
                    Previewing
                  </span>
                )}
                {!hovered && selected === currentPaletteId && (
                  <span className="text-[9px] font-bold px-2 py-0.5 rounded-full flex-shrink-0" style={{ background: `${previewPalette.build}15`, color: previewPalette.build }}>
                    Current
                  </span>
                )}
              </div>
              <p className="text-[10px] leading-relaxed" style={{ color: "#9aab9d" }}>{previewPalette.tagline}</p>
              <div className="flex items-center gap-1.5 mt-2">
                <div className="w-4 h-4 rounded-full border border-white shadow-sm transition-colors duration-300" style={{ background: previewPalette.learn }} />
                <div className="w-4 h-4 rounded-full border border-white shadow-sm transition-colors duration-300" style={{ background: previewPalette.build }} />
                <div className="w-4 h-4 rounded-full border border-white shadow-sm transition-colors duration-300" style={{ background: previewPalette.connect }} />
                <span className="text-[9px] ml-1" style={{ color: "#b5c4b8" }}>Learn · Build · Connect</span>
              </div>
            </div>
          </div>
        </div>

        {/* ── Search ── */}
        <div className="px-4 py-3 border-b border-[var(--color-surface-border)]">
          <div className="flex items-center gap-2 rounded-xl px-3 py-2 border border-[var(--color-surface-border)] bg-[var(--color-surface)]">
            <i className="ri-search-line text-xs flex-shrink-0" style={{ color: "#9aab9d" }} />
            <input
              ref={searchRef}
              type="text"
              placeholder="Search regions, countries..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1 bg-transparent outline-none text-sm placeholder-[#b5c4b8]"
              style={{ color: "#1c2b1e" }}
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="w-4 h-4 flex items-center justify-center rounded-full cursor-pointer flex-shrink-0"
                style={{ color: "#9aab9d" }}
              >
                <i className="ri-close-line text-xs" />
              </button>
            )}
          </div>
        </div>

        {/* ── Region list ── */}
        <div className="flex-1 overflow-y-auto" style={{ minHeight: 0 }}>
          {filteredThemes.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center px-6">
              <i className="ri-search-line text-2xl" style={{ color: "#d0cbc0" }} />
              <p className="text-sm font-semibold" style={{ color: "#9aab9d" }}>No regions match &ldquo;{search}&rdquo;</p>
              <button onClick={() => setSearch("")} className="text-xs cursor-pointer" style={{ color: "#2d6a4f" }}>Clear search</button>
            </div>
          ) : (
            <div className="p-2">
              {filteredThemes.map((t) => {
                const p = PALETTES.find((pal) => pal.id === t.paletteId);
                if (!p) return null;
                const isSelected = p.id === selected;
                const isHovered = p.id === hovered;

                return (
                  <button
                    key={t.id}
                    onClick={() => setSelected(p.id)}
                    onMouseEnter={() => setHovered(p.id)}
                    onMouseLeave={() => setHovered(null)}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer mb-0.5"
                    style={{
                      background: isSelected
                        ? `${p.build}10`
                        : isHovered
                          ? "#f8f6f1"
                          : "transparent",
                      border: isSelected
                        ? `1px solid ${p.build}30`
                        : "1px solid transparent",
                    }}
                  >
                    {/* Flag */}
                    <span className="text-xl leading-none flex-shrink-0 w-7 text-center">{t.flag}</span>

                    {/* Colour swatches */}
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <div className="w-3 h-3 rounded-full" style={{ background: p.learn }} />
                      <div className="w-3 h-3 rounded-full" style={{ background: p.build }} />
                      <div className="w-3 h-3 rounded-full" style={{ background: p.connect }} />
                    </div>

                    {/* Label */}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold truncate" style={{ color: isSelected ? p.build : "#1c2b1e" }}>
                        {t.label}
                      </p>
                      <p className="text-[10px] truncate" style={{ color: "#9aab9d" }}>{t.region}</p>
                    </div>

                    {/* Selected check */}
                    {isSelected && (
                      <div
                        className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0"
                        style={{ background: p.build }}
                      >
                        <i className="ri-check-line text-[10px] text-white" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* ── Footer actions ── */}
        <div className="px-5 py-4 border-t border-[var(--color-surface-border)] flex items-center gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl border border-[var(--color-surface-border)] text-sm font-semibold cursor-pointer transition-colors hover:bg-[var(--color-surface-muted)] whitespace-nowrap"
            style={{ color: "#6b7c6e" }}
          >
            Cancel
          </button>
          <button
            onClick={handleApply}
            disabled={selected === currentPaletteId}
            className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer transition-all whitespace-nowrap disabled:opacity-40"
            style={{ background: previewPalette.build }}
          >
            Apply {previewPalette.name}
          </button>
        </div>
      </div>
    </div>
  );
}
