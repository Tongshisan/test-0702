import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import {
  getActivePalette,
  PALETTES,
  savePalette,
  applyPalette,
  PALETTE_STORAGE_KEY,
  type SitePalette,
} from "@/lib/palette";
import { clearLocaleOverride, getSavedLocaleOverride, detectLocaleTheme, saveLocaleOverride } from "@/lib/themeLocale";
import { safeParseJson } from "@/lib/safeStorage";

interface PulseStats {
  answersThisWeek: number;
  buildsThisMonth: number;
  solarScoredCampsites: number;
}

const BORDER = "var(--color-border-light)";
const TEXT_FAINT = "var(--color-ink-faint)";

// Palette groups mirroring the navbar
const PALETTE_GROUPS: Array<{ label: string; ids: string[] }> = [
  { label: "Australia",                ids: ["queensland-tropical", "coastal-nsw", "temperate-south", "western-australia", "south-australia", "outback"] },
  { label: "South Africa",             ids: ["fynbos", "highveld"] },
  { label: "New Zealand",              ids: ["aotearoa"] },
  { label: "Europe & UK",              ids: ["nordic", "mediterranean", "uk-moorland", "dark-forest"] },
  { label: "North America",            ids: ["pacific-nw", "california-sw", "rocky-mountain", "great-plains", "eastern-seaboard"] },
  { label: "Asia & Tropics",           ids: ["tropical-monsoon", "indian-subcontinent"] },
  { label: "Africa",                   ids: ["savanna"] },
  { label: "Latin America",            ids: ["andes-amazon", "patagonia"] },
  { label: "East Asia",                ids: ["east-asian"] },
  { label: "Middle East & N. Africa",  ids: ["desert-oasis"] },
  { label: "Global",                   ids: ["coastal", "earthy"] },
];

function StatSkeleton({ accent }: { accent: string }) {
  return (
    <div className="flex items-center gap-2 px-4 py-3 flex-shrink-0">
      <div className="w-6 h-6 rounded-lg flex-shrink-0 animate-pulse" style={{ backgroundColor: `${accent}12` }} />
      <div className="flex flex-col gap-1">
        <div className="h-3.5 w-8 rounded animate-pulse" style={{ backgroundColor: `${accent}18` }} />
        <div className="h-2 w-12 rounded animate-pulse" style={{ backgroundColor: `${accent}0e` }} />
      </div>
    </div>
  );
}

// ── Theme source detection ──────────────────────────────────────────────────
function getThemeSource(): { label: string; icon: string; color: string } | null {
  // 1. Planning destination (highest priority)
  try {
    const raw = localStorage.getItem("offgrid_active_setup");
    if (raw) {
      const setup = safeParseJson(raw, null) as { planning_destination?: { name?: string; paletteId?: string } | null } | null;
      if (setup?.planning_destination?.name && setup?.planning_destination?.paletteId) {
        return {
          label: `Trip to ${setup.planning_destination.name}`,
          icon: "ri-route-line",
          color: "var(--color-build)",
        };
      }
    }
  } catch { /* ignore */ }

  // 2. Manual override
  const override = getSavedLocaleOverride();
  if (override) {
    return {
      label: "You chose this",
      icon: "ri-user-settings-line",
      color: "var(--color-learn)",
    };
  }

  // 3. Setup location
  try {
    const raw = localStorage.getItem("offgrid_active_setup");
    if (raw) {
      const setup = safeParseJson(raw, null) as { location_country?: string; location_name?: string } | null;
      if (setup?.location_country || setup?.location_name) {
        return {
          label: `Matched to your setup${setup.location_name ? ` in ${setup.location_name}` : ""}`,
          icon: "ri-map-pin-line",
          color: "var(--color-connect)",
        };
      }
    }
  } catch { /* ignore */ }

  // 4. Timezone auto-detect
  try {
    const auto = localStorage.getItem("offgrid-theme-concept-auto");
    if (auto) {
      return {
        label: "Matched to your timezone",
        icon: "ri-time-line",
        color: "var(--color-cool)",
      };
    }
  } catch { /* ignore */ }

  return null;
}

// ── Inline palette dropdown ───────────────────────────────────────────────────
interface PaletteDropdownProps {
  palette: SitePalette;
  onSelect: (p: SitePalette, showToast?: boolean) => void;
  onReset: () => void;
  onClose: () => void;
  dropdownRef: React.RefObject<HTMLDivElement>;
}

function PaletteDropdown({ palette, onSelect, onReset, onClose, dropdownRef }: PaletteDropdownProps) {
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    PALETTE_GROUPS.forEach((g) => {
      init[g.label] = g.ids.includes(palette.id);
    });
    return init;
  });
  const hasOverride = getSavedLocaleOverride() !== null;
  const themeSource = getThemeSource();

  function toggleGroup(label: string) {
    setOpenGroups((prev) => {
      const next: Record<string, boolean> = {};
      PALETTE_GROUPS.forEach((g) => { next[g.label] = false; });
      next[label] = !prev[label];
      return next;
    });
  }

  return (
    <div
      ref={dropdownRef}
      className="absolute top-full left-0 mt-1.5 rounded-xl overflow-hidden z-50 w-[260px]"
      style={{ background: "var(--color-card)", border: `1px solid ${BORDER}`, boxShadow: "0 8px 32px color-mix(in srgb, var(--color-ink) 10%, transparent)" }}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Header */}
      <div className="px-3 py-2.5 flex items-center justify-between" style={{ borderBottom: `1px solid ${BORDER}` }}>
        <div>
          <span className="text-[9px] font-black uppercase tracking-widest" style={{ color: TEXT_FAINT }}>Colour Theme</span>
          <div className="flex items-center gap-1 mt-0.5">
            <div className="flex gap-0.5">
              <div className="w-2 h-2 rounded-full" style={{ background: palette.learn }} />
              <div className="w-2 h-2 rounded-full" style={{ background: palette.build }} />
              <div className="w-2 h-2 rounded-full" style={{ background: palette.connect }} />
            </div>
            <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{palette.name}</span>
          </div>
          {/* Theme source indicator */}
          {themeSource && (
            <div className="flex items-center gap-1 mt-1">
              <div className="w-3 h-3 flex items-center justify-center">
                <i className={`${themeSource.icon} text-[8px]`} style={{ color: themeSource.color }} />
              </div>
              <span className="text-[9px] font-medium" style={{ color: "var(--color-ink-muted)" }}>{themeSource.label}</span>
            </div>
          )}
        </div>
        <button
          onClick={onClose}
          className="w-6 h-6 flex items-center justify-center rounded-full cursor-pointer"
          style={{ background: "color-mix(in srgb, var(--color-ink) 5%, transparent)", color: TEXT_FAINT }}
        >
          <i className="ri-close-line text-xs" />
        </button>
      </div>

      {/* Palette groups */}
      <div className="py-1 max-h-[320px] overflow-y-auto" style={{ scrollbarWidth: "none" }}>
        {PALETTE_GROUPS.map(({ label, ids }) => {
          const palettesInGroup = ids
            .map((id) => PALETTES.find((p) => p.id === id))
            .filter(Boolean) as SitePalette[];
          if (palettesInGroup.length === 0) return null;
          const isOpen = !!openGroups[label];
          const hasActive = ids.includes(palette.id);

          return (
            <div key={label}>
              <button
                onClick={() => toggleGroup(label)}
                className="w-full flex items-center gap-2 px-3 py-1.5 cursor-pointer transition-colors text-left"
                style={{ color: hasActive ? "var(--color-ink)" : TEXT_FAINT }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, var(--color-learn) 4%, transparent)"; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
              >
                <i
                  className={`ri-arrow-right-s-line text-xs transition-transform flex-shrink-0 ${isOpen ? "rotate-90" : ""}`}
                  style={{ color: hasActive ? "var(--color-learn)" : TEXT_FAINT }}
                />
                <span className="text-[9px] font-black uppercase tracking-widest flex-1">{label}</span>
                {hasActive && <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: palette.build }} />}
              </button>

              {isOpen && (
                <div className="pb-1">
                  {palettesInGroup.map((p) => {
                    const isActive = p.id === palette.id;
                    return (
                      <button
                        key={p.id}
                        onClick={() => { onSelect(p, true); onClose(); }}
                        className="w-full flex items-center gap-2 pl-6 pr-3 py-1.5 text-left cursor-pointer transition-colors"
                        style={{ background: isActive ? "color-mix(in srgb, var(--color-learn) 6%, transparent)" : "transparent" }}
                        onMouseEnter={(e) => { if (!isActive) (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, var(--color-learn) 4%, transparent)"; }}
                        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = isActive ? "color-mix(in srgb, var(--color-learn) 6%, transparent)" : "transparent"; }}
                      >
                        <div className="flex gap-0.5 flex-shrink-0">
                          <div className="w-2.5 h-2.5 rounded-full" style={{ background: p.learn }} />
                          <div className="w-2.5 h-2.5 rounded-full" style={{ background: p.build }} />
                          <div className="w-2.5 h-2.5 rounded-full" style={{ background: p.connect }} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-semibold truncate" style={{ color: isActive ? "var(--color-learn)" : "var(--color-ink)" }}>{p.name}</div>
                        </div>
                        {isActive && <i className="ri-check-line text-xs flex-shrink-0" style={{ color: "var(--color-learn)" }} />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Reset footer */}
      <div style={{ borderTop: `1px solid ${BORDER}` }}>
        <button
          onClick={() => { onReset(); onClose(); }}
          className="w-full flex items-center gap-2 px-3 py-2 cursor-pointer transition-colors text-left"
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, var(--color-learn) 4%, transparent)"; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
        >
          <div className="w-4 h-4 flex items-center justify-center flex-shrink-0">
            <i className="ri-refresh-line text-xs" style={{ color: hasOverride ? "var(--color-learn)" : TEXT_FAINT }} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[10px] font-semibold" style={{ color: hasOverride ? "var(--color-ink)" : TEXT_FAINT }}>
              Reset to auto
            </div>
            <div className="text-[9px]" style={{ color: TEXT_FAINT }}>
              {hasOverride ? "Match theme to your location" : "Already auto-detected"}
            </div>
          </div>
          {hasOverride && <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: "var(--color-learn)" }} />}
        </button>
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function CommunityPulse() {
  const [palette, setPalette] = useState<SitePalette>(getActivePalette);
  const ACCENT = palette.learn;
  const BUILD = palette.build;

  const [stats, setStats] = useState<PulseStats | null>(null);
  const [failed, setFailed] = useState(false);
  const [memberCount, setMemberCount] = useState<number>(0);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null!);
  const triggerRef = useRef<HTMLButtonElement>(null);

  // Fetch community stats
  useEffect(() => {
    supabase.functions
      .invoke("community-stats")
      .then(({ data, error }) => {
        if (!error && data) {
          setStats({
            answersThisWeek: data.answersThisWeek ?? 0,
            buildsThisMonth: data.buildsThisMonth ?? 0,
            solarScoredCampsites: data.solarScoredCampsites ?? 0,
          });
          setMemberCount(data.totalMembers ?? 0);
        } else {
          setFailed(true);
        }
      })
      .catch(() => setFailed(true));
  }, []);

  // Palette sync — listen to both cross-tab storage AND same-tab custom event
  useEffect(() => {
    function sync(e: StorageEvent) {
      if (e.key !== PALETTE_STORAGE_KEY) return;
      setPalette(getActivePalette());
    }
    function syncSameTab() {
      setPalette(getActivePalette());
    }
    window.addEventListener("storage", sync);
    window.addEventListener("offgrid:palette-auto-applied", syncSameTab);
    window.addEventListener("offgrid:planning-dest-changed", syncSameTab);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("offgrid:palette-auto-applied", syncSameTab);
      window.removeEventListener("offgrid:planning-dest-changed", syncSameTab);
    };
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    if (!paletteOpen) return;
    function handleClick(e: MouseEvent) {
      if (
        dropdownRef.current && !dropdownRef.current.contains(e.target as Node) &&
        triggerRef.current && !triggerRef.current.contains(e.target as Node)
      ) {
        setPaletteOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [paletteOpen]);

  function handleSelectPalette(p: SitePalette, showToast = false) {
    savePalette(p.id);
    applyPalette(p);
    setPalette(p);
    // Save as a manual locale override so it persists across page loads
    saveLocaleOverride({ paletteId: p.id, themeId: p.id, regionLabel: p.name, regionCode: "manual" });
    // Fire the custom event that usePalette listens to for same-tab updates
    window.dispatchEvent(new CustomEvent("offgrid:palette-auto-applied"));
    // Also fire a storage event for any other listeners
    window.dispatchEvent(new StorageEvent("storage", { key: PALETTE_STORAGE_KEY, newValue: p.id, storageArea: localStorage }));
    if (showToast) showPaletteToast(`${p.name} applied`, p.build);
  }

  function showPaletteToast(message: string, buildColor: string) {
    const existing = document.getElementById("palette-change-toast");
    if (existing) existing.remove();

    // Mobile-safe: detect iOS Safari which is known to crash with backdrop-filter
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as unknown as Record<string, unknown>).MSStream;

    const toast = document.createElement("div");
    toast.id = "palette-change-toast";
    toast.style.cssText = `
      position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%) translateY(12px);
      background: ${isIOS ? "var(--color-ink)" : "color-mix(in srgb, var(--color-ink) 92%, transparent)"};
      -webkit-backdrop-filter: blur(12px);
      backdrop-filter: blur(12px);
      color: white; font-size: 13px; font-weight: 600;
      padding: 10px 18px; border-radius: 999px; z-index: 99999;
      border: 1px solid rgba(168,213,181,0.25);
      display: flex; align-items: center; gap: 8px;
      opacity: 0; transition: opacity 0.3s ease, transform 0.3s ease;
      white-space: nowrap; pointer-events: none;
    `;
    toast.innerHTML = `<span style="color:${buildColor};font-size:14px;">●</span> ${message}`;
    document.body.appendChild(toast);
    requestAnimationFrame(() => {
      toast.style.opacity = "1";
      toast.style.transform = "translateX(-50%) translateY(0)";
    });
    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateX(-50%) translateY(8px)";
      setTimeout(() => toast.remove(), 350);
    }, 2200);
  }

  function handleReset() {
    clearLocaleOverride();
    const auto = detectLocaleTheme();
    const pal = PALETTES.find((p) => p.id === auto.paletteId) ?? PALETTES[0];
    handleSelectPalette(pal);
    showPaletteToast(`Auto-detected: ${pal.name}`, pal.build);
    // Also notify planning dest listeners
    window.dispatchEvent(new CustomEvent("offgrid:planning-dest-changed"));
  }

  const loaded = stats !== null;
  const allZero = loaded && stats.answersThisWeek === 0 && stats.buildsThisMonth === 0 && stats.solarScoredCampsites === 0;

  // Activity-based stats — suppress individual zeros, never show them
  const items = stats ? (
    allZero && memberCount > 0
      ? [
          {
            icon: "ri-group-line",
            value: memberCount,
            label: `member${memberCount === 1 ? "" : "s"} already`,
            color: ACCENT,
            to: "/community-hub",
            isNumber: true,
          },
          {
            icon: "ri-seedling-line",
            value: "Growing",
            label: "every day",
            color: BUILD,
            to: "/community-hub",
            isNumber: false,
          },
        ]
      : allZero
        ? [
            {
              icon: "ri-seedling-line",
              value: "Community growing",
              label: "Be one of the first",
              color: ACCENT,
              to: "/community-hub",
              isNumber: false,
            },
            {
              icon: "ri-camera-line",
              value: "Share your rig",
              label: "Inspire others",
              color: BUILD,
              to: "/community-rigs",
              isNumber: false,
            },
          ]
        : [
            // Only show stats that are non-zero
            ...(stats.answersThisWeek > 0
              ? [{
                  icon: "ri-check-double-line",
                  value: stats.answersThisWeek,
                  label: "answered this week",
                  color: ACCENT,
                  to: "/community",
                  isNumber: true,
                }]
              : []),
            ...(stats.solarScoredCampsites > 0
              ? [{
                  icon: "ri-sun-line",
                  value: stats.solarScoredCampsites,
                  label: "solar-scored campsites",
                  color: BUILD,
                  to: "/campsites",
                  isNumber: true,
                }]
              : []),
            ...(stats.buildsThisMonth > 0
              ? [{
                  icon: "ri-tools-line",
                  value: stats.buildsThisMonth,
                  label: "builds shared this month",
                  color: ACCENT,
                  to: "/community-rigs",
                  isNumber: true,
                }]
              : []),
          ]
  ) : [];

  if (failed) return null;

  return (
    <section id="community-pulse" className="w-full" style={{ background: "white", borderBottom: `1px solid ${BORDER}` }}>
      <style>{`
        @keyframes pulse-dot {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
      `}</style>
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex items-center gap-0 h-[52px]">

          {/* ── Left: label ─────────────────────────────── */}
          <div className="flex items-center gap-3 flex-shrink-0">
            {/* Live dot + label */}
            <div className="flex items-center gap-2">
              <div
                className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                style={{
                  background: ACCENT,
                  animation: "pulse-dot 2s cubic-bezier(0.4,0,0.6,1) infinite",
                }}
              />
              <span className="text-[10px] font-bold uppercase tracking-widest whitespace-nowrap hidden sm:block" style={{ color: TEXT_FAINT }}>
                Live Activity
              </span>
            </div>

            {/* Divider */}
            <div className="w-px h-5 flex-shrink-0" style={{ background: BORDER }} />
          </div>

          {/* ── Centre: stats (no horizontal scroll) ───────────────────── */}
          <div className="flex items-center flex-1 min-w-0 overflow-hidden">
            {!loaded ? (
              <div className="flex items-center">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="flex items-center">
                    <StatSkeleton accent={ACCENT} />
                    {i < 2 && <div className="w-px h-4 flex-shrink-0" style={{ background: BORDER }} />}
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center flex-wrap gap-0">
                {items.map((item, i) => (
                  <div key={item.label} className="flex items-center">
                    <Link
                      to={item.to}
                      className="flex items-center gap-2 px-3 sm:px-4 py-3 transition-colors cursor-pointer group flex-shrink-0"
                      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = `${item.color}06`; }}
                      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
                    >
                      <div
                        className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0"
                        style={{ backgroundColor: `${item.color}12` }}
                      >
                        <i className={`${item.icon} text-xs`} style={{ color: item.color }} />
                      </div>
                      <div className="flex items-baseline gap-1">
                        {item.isNumber ? (
                          <>
                            <span className="text-sm font-black leading-none" style={{ color: item.color }}>
                              {(item.value as number).toLocaleString()}
                            </span>
                            <span className="text-[10px] whitespace-nowrap hidden sm:block" style={{ color: TEXT_FAINT }}>
                              {item.label}
                            </span>
                          </>
                        ) : (
                          <div className="flex flex-col leading-none">
                            <span className="text-[10px] font-black whitespace-nowrap" style={{ color: item.color }}>
                              {item.value}
                            </span>
                            <span className="text-[9px] whitespace-nowrap hidden sm:block" style={{ color: TEXT_FAINT }}>
                              {item.label}
                            </span>
                          </div>
                        )}
                      </div>
                    </Link>
                    {i < items.length - 1 && (
                      <div className="w-px h-4 flex-shrink-0" style={{ background: BORDER }} />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* ── Right: CTA ─────────────────────────────────────────────── */}
          <div className="hidden lg:flex items-center gap-3 flex-shrink-0 ml-2">
            <div className="w-px h-5" style={{ background: BORDER }} />
            <Link
              to="/community-hub"
              className="flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              style={{ color: ACCENT }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.opacity = "0.7"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}
            >
              Browse Community
              <i className="ri-arrow-right-line text-xs" />
            </Link>
          </div>

        </div>
      </div>
    </section>
  );
}
