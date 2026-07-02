import { useState, useMemo } from "react";
import type { OffGridSystem, LocationProfile } from "@/lib/systemData";
import { SYSTEM_TYPE_META } from "@/lib/systemData";
import { useEscClose } from "@/hooks/useEscClose";
import RigModalShell from "@/components/feature/RigModalShell";
import { loadSavedPaletteId, resolvePaletteById, PALETTES } from "@/lib/palette";
import { getSuggestedPaletteForLocation, shouldPromptThemeChange } from "@/components/feature/RegionalThemeConsentBanner";
import { THEME_PALETTE_VARIANTS } from "@/lib/themePalettes";

function resolveFullPalette(paletteId: string) {
  for (const variants of Object.values(THEME_PALETTE_VARIANTS)) {
    const found = variants.find((v) => v.id === paletteId);
    if (found) return found.palette;
  }
  return PALETTES.find((p) => p.id === paletteId) ?? null;
}

interface DeleteSystemModalProps {
  system: OffGridSystem;
  locationProfileCount: number;
  /** All remaining rigs after deletion — used to show what takes over active/home base */
  remainingSystems: OffGridSystem[];
  /** All location profiles (for finding home bases on remaining rigs) */
  locationProfiles: LocationProfile[];
  onConfirm: (newActiveRigId?: string, newHomeRigId?: string, switchTheme?: string) => void;
  onCancel: () => void;
}

type Step = "confirm" | "choose" | "theme";

export default function DeleteSystemModal({
  system,
  locationProfileCount,
  remainingSystems,
  locationProfiles,
  onConfirm,
  onCancel,
}: DeleteSystemModalProps) {
  useEscClose(onCancel);
  const [confirmed, setConfirmed] = useState(false);
  const [step, setStep] = useState<Step>(() => {
    if (remainingSystems.length === 0) return "confirm";
    return "choose";
  });
  const [selectedActiveId, setSelectedActiveId] = useState<string>(remainingSystems[0]?.id ?? "");
  const [selectedHomeId, setSelectedHomeId] = useState<string>(remainingSystems[0]?.id ?? "");
  const [themeChoice, setThemeChoice] = useState<"switch" | "keep" | null>(null);

  const meta = SYSTEM_TYPE_META[system.type];
  const isActive = system.id === (remainingSystems.length > 0 ? "" : ""); // will compute properly
  const currentPaletteId = loadSavedPaletteId();
  const currentPalette = useMemo(() => resolveFullPalette(currentPaletteId), [currentPaletteId]);

  // Find the rig that is currently active (among all rigs before deletion)
  const allSystems = [system, ...remainingSystems];

  // Check if THIS rig is the current active rig (has activeLocationProfileId that matches)
  const deletingRigLocations = locationProfiles.filter((p) => p.systemId === system.id);
  const deletingRigHome = deletingRigLocations.find((p) => p.isHome);
  // The active rig is the one whose id matches one of our systems' activeLocationProfileId
  const someLocationIsActive = deletingRigLocations.some((p) =>
    allSystems.some((s) => s.activeLocationProfileId === p.id)
  );
  // Check if this rig has any location that is home
  const isDeletingHomeRig = !!deletingRigHome;

  // The remaining rig that has a home location
  const remainingHomeRig = remainingSystems.find((s) =>
    locationProfiles.some((p) => p.systemId === s.id && p.isHome)
  );

  // When deleting → which remaining rig will take over?
  const takeoverRig = remainingSystems.length === 1 ? remainingSystems[0] : null;
  const singleTakeoverName = takeoverRig ? (takeoverRig.name ?? "your other rig") : null;

  // Theme comparison: if deleting changes the effective active palette
  const selectedRig = remainingSystems.find((s) => s.id === selectedActiveId);
  const selectedRigLocation = selectedRig
    ? locationProfiles.find((p) => p.systemId === selectedRig.id && p.isHome)
       ?? locationProfiles.find((p) => p.systemId === selectedRig.id)
    : null;
  const newCountry = selectedRigLocation?.country ?? null;
  const newLocationName = selectedRigLocation?.locationName ?? null;
  const themeSuggestion = useMemo(() => {
    if (!newCountry) return null;
    return getSuggestedPaletteForLocation(newCountry, newLocationName);
  }, [newCountry, newLocationName]);
  const newPalette = themeSuggestion ? resolveFullPalette(themeSuggestion.paletteId) : null;
  const themeWouldChange = themeSuggestion && shouldPromptThemeChange(themeSuggestion.paletteId);

  const cascadeItems = [
    { icon: "ri-map-pin-line", label: `${locationProfileCount} location profile${locationProfileCount !== 1 ? "s" : ""}`, show: locationProfileCount > 0 },
    { icon: "ri-book-2-line", label: "All rig journal entries", show: true },
    { icon: "ri-bar-chart-line", label: "All usage logs", show: true },
    { icon: "ri-file-list-3-line", label: "All saved quotes for this system", show: true },
    { icon: "ri-plug-2-line", label: "All load profiles linked to this system", show: true },
  ].filter((i) => i.show);

  const handleFinalConfirm = () => {
    const switchThemeId = themeChoice === "switch" && themeSuggestion ? themeSuggestion.paletteId : undefined;
    onConfirm(
      selectedActiveId || undefined,
      selectedHomeId || undefined,
      switchThemeId,
    );
  };

  // Step 1: Confirmation (no remaining rigs)
  if (step === "confirm") {
    return (
      <RigModalShell
        open={true}
        onClose={onCancel}
        title={`Delete "${system.name}"?`}
        subtitle={`${meta.label} · ${system.voltage}V`}
        icon="ri-delete-bin-line"
        iconColor="#ef4444"
        persistent
        footer={
          <>
            <button
              onClick={onCancel}
              className="flex-1 py-2.5 rounded-xl border text-sm font-semibold cursor-pointer whitespace-nowrap"
              style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}
            >
              Cancel
            </button>
            <button
              onClick={handleFinalConfirm}
              disabled={!confirmed}
              className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white transition-all cursor-pointer whitespace-nowrap disabled:opacity-30 disabled:cursor-not-allowed"
              style={{ backgroundColor: confirmed ? "#ef4444" : "#ef444460" }}
            >
              Delete System
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          {/* Cascade warning */}
          <div className="rounded-xl p-4" style={{ background: "color-mix(in srgb, var(--color-danger) 5%, transparent)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
            <p className="text-xs font-bold mb-3 flex items-center gap-1.5" style={{ color: "var(--color-danger)" }}>
              <i className="ri-alert-line text-sm" />
              The following will also be permanently deleted:
            </p>
            <div className="flex flex-col gap-2">
              {cascadeItems.map((item) => (
                <div key={item.label} className="flex items-center gap-2">
                  <div className="w-4 h-4 flex items-center justify-center flex-shrink-0">
                    <i className={`${item.icon} text-xs`} style={{ color: "var(--color-danger)" }} />
                  </div>
                  <span className="text-xs" style={{ color: "var(--color-danger)" }}>{item.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* No other rigs warning */}
          {remainingSystems.length === 0 && (
            <div className="rounded-xl px-4 py-3 flex items-start gap-2" style={{ background: "color-mix(in srgb, var(--color-warning) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
              <i className="ri-error-warning-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
              <p className="text-xs leading-relaxed" style={{ color: "var(--color-warning)" }}>
                <strong>This is your only rig.</strong> Deleting it means you won&apos;t have an active rig until you create a new one.
              </p>
            </div>
          )}

          {/* Recovery note */}
          <div className="rounded-xl px-4 py-3 flex items-start gap-2" style={{ background: "color-mix(in srgb, var(--color-warning) 5%, transparent)", border: "1px solid color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
            <i className="ri-time-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
            <p className="text-xs leading-relaxed" style={{ color: "var(--color-warning)" }}>
              The system itself can be restored from <strong>Recently Deleted</strong> within 30 days. Child data is permanently removed immediately.
            </p>
          </div>

          {/* Confirm checkbox */}
          <label className="flex items-center gap-3 cursor-pointer select-none">
            <div
              onClick={() => setConfirmed((v) => !v)}
              className="w-5 h-5 flex items-center justify-center rounded-md border transition-all flex-shrink-0 cursor-pointer"
              style={confirmed
                ? { backgroundColor: "#ef4444", borderColor: "#ef4444" }
                : { backgroundColor: "transparent", borderColor: "var(--color-surface-border)" }
              }
            >
              {confirmed && <i className="ri-check-line text-white text-xs" />}
            </div>
            <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>I understand this will delete all associated data</span>
          </label>
        </div>
      </RigModalShell>
    );
  }

  // Step 2: Choose which rig takes over (multiple remaining)
  if (step === "choose") {
    const needsHomeSelection = isDeletingHomeRig && remainingSystems.length > 1;
    const needsActiveSelection = someLocationIsActive && remainingSystems.length > 1;
    const isSimpleCase = remainingSystems.length === 1;

    return (
      <RigModalShell
        open={true}
        onClose={onCancel}
        title={`Delete "${system.name}"?`}
        subtitle={isSimpleCase
          ? `${singleTakeoverName} will become your active rig`
          : "Choose which rig takes over"}
        icon="ri-delete-bin-line"
        iconColor="#ef4444"
        persistent
        footer={
          <>
            <button
              onClick={onCancel}
              className="flex-1 py-2.5 rounded-xl border text-sm font-semibold cursor-pointer whitespace-nowrap"
              style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}
            >
              Cancel
            </button>
            <button
              onClick={() => {
                if (isSimpleCase) {
                  // Single remaining — auto-select it, go to theme check if needed
                  if (themeWouldChange) {
                    setStep("theme");
                  } else {
                    handleFinalConfirm();
                  }
                } else if (themeWouldChange) {
                  setStep("theme");
                } else {
                  handleFinalConfirm();
                }
              }}
              className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white transition-all cursor-pointer whitespace-nowrap"
              style={{ backgroundColor: "#ef4444" }}
            >
              {isSimpleCase ? "Continue" : "Next"}
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          {/* Context banner */}
          <div className="rounded-xl p-4" style={{ background: "color-mix(in srgb, var(--color-warning) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
            <div className="flex items-start gap-2">
              <i className="ri-arrow-right-circle-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
              <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                {isSimpleCase ? (
                  <><strong style={{ color: "var(--color-ink)" }}>{singleTakeoverName}</strong> is your only remaining rig. It will automatically become your active rig{isDeletingHomeRig ? " and home base" : ""}.</>
                ) : (
                  <>You have {remainingSystems.length} other rigs. Choose which becomes your active rig{needsHomeSelection ? " and which stays as your home base" : ""}.</>
                )}
              </p>
            </div>
          </div>

          {/* Single rig takeover — simple card */}
          {isSimpleCase && takeoverRig && (
            <div className="rounded-xl border p-4" style={{ background: "color-mix(in srgb, var(--color-build) 5%, transparent)", borderColor: "color-mix(in srgb, var(--color-build) 25%, transparent)" }}>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }}>
                  <i className={`${SYSTEM_TYPE_META[takeoverRig.type]?.icon ?? "ri-tools-line"} text-sm`} style={{ color: "var(--color-build)" }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{takeoverRig.name}</p>
                  <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                    {isDeletingHomeRig ? "Will become your active rig & home base" : "Will become your active rig"}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)", color: "var(--color-build)" }}>
                    Active
                  </span>
                  {isDeletingHomeRig && (
                    <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 12%, transparent)", color: "var(--color-success)" }}>
                      Home
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Multiple rigs — selection lists */}
          {!isSimpleCase && (
            <>
              {needsActiveSelection && (
                <div className="space-y-2">
                  <p className="text-[10px] font-black uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
                    <i className="ri-map-pin-range-line mr-1 text-[9px]" />Set as Active
                  </p>
                  <div className="space-y-1.5">
                    {remainingSystems.map((rig) => {
                      const rigMeta = SYSTEM_TYPE_META[rig.type];
                      const isSelected = selectedActiveId === rig.id;
                      return (
                        <button
                          key={rig.id}
                          onClick={() => setSelectedActiveId(rig.id)}
                          className="w-full flex items-center gap-3 p-3 rounded-xl border text-left cursor-pointer transition-all"
                          style={{
                            background: isSelected ? "color-mix(in srgb, var(--color-build) 6%, transparent)" : "var(--color-surface-subtle)",
                            borderColor: isSelected ? "var(--color-build)" : "var(--color-surface-border)",
                            borderWidth: isSelected ? 2 : 1,
                          }}
                        >
                          <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `color-mix(in srgb, ${isSelected ? "var(--color-build)" : "var(--color-ink-faint)"} 12%, transparent)` }}>
                            <i className={`${rigMeta?.icon ?? "ri-tools-line"} text-sm`} style={{ color: isSelected ? "var(--color-build)" : "var(--color-ink-faint)" }} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{rig.name}</p>
                            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{rigMeta?.label ?? rig.type}</p>
                          </div>
                          {isSelected && (
                            <div className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: "var(--color-build)" }}>
                              <i className="ri-check-line text-[9px] text-white" />
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {needsHomeSelection && (
                <div className="space-y-2">
                  <p className="text-[10px] font-black uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
                    <i className="ri-home-heart-line mr-1 text-[9px]" />Set as Home Base
                  </p>
                  <div className="space-y-1.5">
                    {remainingSystems.map((rig) => {
                      const rigMeta = SYSTEM_TYPE_META[rig.type];
                      const isSelected = selectedHomeId === rig.id;
                      return (
                        <button
                          key={rig.id}
                          onClick={() => setSelectedHomeId(rig.id)}
                          className="w-full flex items-center gap-3 p-3 rounded-xl border text-left cursor-pointer transition-all"
                          style={{
                            background: isSelected ? "color-mix(in srgb, var(--color-success) 6%, transparent)" : "var(--color-surface-subtle)",
                            borderColor: isSelected ? "var(--color-success)" : "var(--color-surface-border)",
                            borderWidth: isSelected ? 2 : 1,
                          }}
                        >
                          <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `color-mix(in srgb, ${isSelected ? "var(--color-success)" : "var(--color-ink-faint)"} 12%, transparent)` }}>
                            <i className={`${rigMeta?.icon ?? "ri-tools-line"} text-sm`} style={{ color: isSelected ? "var(--color-success)" : "var(--color-ink-faint)" }} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{rig.name}</p>
                            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{rigMeta?.label ?? rig.type}</p>
                          </div>
                          {isSelected && (
                            <div className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: "var(--color-success)" }}>
                              <i className="ri-check-line text-[9px] text-white" />
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {!needsActiveSelection && !needsHomeSelection && (
                <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>
                  No special roles assigned to this rig. Your other rigs will be unaffected.
                </p>
              )}
            </>
          )}
        </div>
      </RigModalShell>
    );
  }

  // Step 3: Theme comparison
  if (step === "theme") {
    return (
      <RigModalShell
        open={true}
        onClose={onCancel}
        title="Regional theme change"
        subtitle={`Your active rig's region is changing to ${themeSuggestion?.regionLabel ?? "a new region"}`}
        icon="ri-palette-line"
        iconColor={newPalette?.c1 ?? "var(--color-build)"}
        persistent
        footer={
          <>
            <button
              onClick={() => { setThemeChoice("keep"); handleFinalConfirm(); }}
              className="flex-1 py-2.5 rounded-xl border text-sm font-semibold cursor-pointer whitespace-nowrap"
              style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}
            >
              Keep current theme
            </button>
            <button
              onClick={() => { setThemeChoice("switch"); handleFinalConfirm(); }}
              className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white transition-all cursor-pointer whitespace-nowrap"
              style={{ backgroundColor: newPalette?.c1 ?? "var(--color-build)" }}
            >
              Switch to {newPalette?.name ?? "new theme"}
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
            The new active rig is in <strong style={{ color: "var(--color-ink)" }}>{themeSuggestion?.regionLabel}</strong> which has a different regional colour theme.
          </p>

          {/* Side-by-side swatch comparison */}
          <div className="grid grid-cols-2 gap-3">
            {/* Current */}
            <div className="rounded-xl overflow-hidden border" style={{ borderColor: "var(--color-surface-border)" }}>
              <div className="h-8 flex">
                {currentPalette
                  ? [currentPalette.c1, currentPalette.c2, currentPalette.c3, currentPalette.c5, currentPalette.c6].map((c, i) => (
                      <div key={i} className="flex-1" style={{ background: c }} />
                    ))
                  : <div className="flex-1" style={{ background: "var(--color-surface-muted)" }} />
                }
              </div>
              <div className="px-3 py-2" style={{ background: "var(--color-card)" }}>
                <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
                  Current theme
                </p>
                <p className="text-[10px] font-semibold" style={{ color: "var(--color-ink)" }}>
                  {currentPalette?.name ?? "Default"}
                </p>
              </div>
            </div>

            {/* New */}
            <div className="rounded-xl overflow-hidden border" style={{ borderColor: newPalette ? `${newPalette.c1}35` : "var(--color-surface-border)" }}>
              <div className="h-8 flex">
                {newPalette
                  ? [newPalette.c1, newPalette.c2, newPalette.c3, newPalette.c5, newPalette.c6].map((c, i) => (
                      <div key={i} className="flex-1" style={{ background: c }} />
                    ))
                  : <div className="flex-1" style={{ background: "var(--color-surface-muted)" }} />
                }
              </div>
              <div className="px-3 py-2" style={{ background: newPalette ? `${newPalette.c1}0c` : "var(--color-card)" }}>
                <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: newPalette?.c1 ?? "var(--color-ink-faint)" }}>
                  {themeSuggestion?.regionLabel ?? "New region"} theme
                </p>
                <p className="text-[10px] font-semibold" style={{ color: newPalette?.c1 ?? "var(--color-ink)" }}>
                  {newPalette?.name ?? "Regional"}
                </p>
              </div>
            </div>
          </div>
        </div>
      </RigModalShell>
    );
  }

  return null;
}