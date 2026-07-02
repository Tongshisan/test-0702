/**
 * DeleteLocationWizard — step-based delete flow for location profiles.
 *
 * Steps (only shown when needed):
 * 1. confirm  — what gets deleted, cascade warnings
 * 2. remap    — if it was active or home, pick which remaining profile takes over
 * 3. theme    — if the new active location has different regional colours, show comparison
 * 4. done     — close automatically
 */

import { useState, useCallback, useMemo } from "react";
import Portal from "@/components/base/Portal";
import { type LocationProfile } from "@/lib/systemData";
import { loadSavedPaletteId, resolvePaletteById, PALETTES } from "@/lib/palette";
import { THEME_PALETTE_VARIANTS } from "@/lib/themePalettes";
import { getSuggestedPaletteForLocation, shouldPromptThemeChange } from "@/components/feature/RegionalThemeConsentBanner";

type WizardStep = "confirm" | "remap" | "theme";

interface Props {
  /** The location profile being deleted */
  profile: LocationProfile;
  /** All remaining profiles (excluding the one being deleted) */
  remainingProfiles: LocationProfile[];
  /** Which profile is currently the active one */
  currentActiveId: string | null;
  onConfirm: (opts: {
    newActiveId: string | null;
    newHomeId: string | null;
    switchTheme: boolean;
    newPaletteId: string | null;
  }) => void;
  onCancel: () => void;
}

export default function DeleteLocationWizard({
  profile,
  remainingProfiles,
  currentActiveId,
  onConfirm,
  onCancel,
}: Props) {
  const isActive = profile.id === currentActiveId;
  const isHome = profile.isHome === true;
  const hasMultipleRemaining = remainingProfiles.length > 1;
  const hasOneRemaining = remainingProfiles.length === 1;
  const hasNoRemaining = remainingProfiles.length === 0;

  // Remap state
  const [selectedActiveId, setSelectedActiveId] = useState<string | null>(
    remainingProfiles[0]?.id ?? null
  );
  const [selectedHomeId, setSelectedHomeId] = useState<string | null>(
    remainingProfiles.find((p) => p.isHome && p.id !== profile.id)?.id
    ?? remainingProfiles[0]?.id
    ?? null
  );
  const [switchTheme, setSwitchTheme] = useState(false);

  // Compute steps needed
  const steps: WizardStep[] = useMemo(() => {
    const s: WizardStep[] = ["confirm"];
    // Need remap step if we're deleting active or home and there are other options
    if ((isActive || isHome) && !hasNoRemaining) s.push("remap");
    return s;
  }, [isActive, isHome, hasNoRemaining]);

  const [stepIdx, setStepIdx] = useState(0);
  const step = steps[stepIdx] as WizardStep | undefined;

  // Theme suggestion for the new active location
  const newActiveProfile = remainingProfiles.find((p) => p.id === selectedActiveId) ?? remainingProfiles[0] ?? null;
  const themeSuggestion = useMemo(() => {
    if (!newActiveProfile?.country) return null;
    return getSuggestedPaletteForLocation(newActiveProfile.country, newActiveProfile.locationName);
  }, [newActiveProfile]);
  const showThemeStep = isActive && !hasNoRemaining && themeSuggestion && shouldPromptThemeChange(themeSuggestion.paletteId);

  // Add theme step if needed
  const allSteps: WizardStep[] = useMemo(() => {
    const s = [...steps];
    if (showThemeStep) s.push("theme");
    return s;
  }, [steps, showThemeStep]);

  const currentStep = allSteps[stepIdx] as WizardStep | undefined;
  const isLast = stepIdx === allSteps.length - 1;

  const goNext = useCallback(() => {
    if (!isLast) {
      setStepIdx((i) => i + 1);
    } else {
      // Execute
      onConfirm({
        newActiveId: isActive ? (selectedActiveId ?? remainingProfiles[0]?.id ?? null) : currentActiveId,
        newHomeId: isHome ? (selectedHomeId ?? remainingProfiles[0]?.id ?? null) : null,
        switchTheme: switchTheme && showThemeStep,
        newPaletteId: switchTheme && themeSuggestion ? themeSuggestion.paletteId : null,
      });
    }
  }, [isLast, isActive, isHome, selectedActiveId, selectedHomeId, currentActiveId, remainingProfiles, switchTheme, showThemeStep, themeSuggestion, onConfirm]);

  const goBack = useCallback(() => {
    if (stepIdx === 0) onCancel();
    else setStepIdx((i) => i - 1);
  }, [stepIdx, onCancel]);

  // ── Theme comparison data ──
  const currentPaletteId = loadSavedPaletteId();
  const currentPalette = resolvePaletteById(currentPaletteId);
  const newPalette = useMemo(() => {
    if (!themeSuggestion) return null;
    const base = PALETTES.find((p) => p.id === themeSuggestion.paletteId);
    if (base) return base;
    for (const variants of Object.values(THEME_PALETTE_VARIANTS)) {
      const found = variants.find((v) => v.id === themeSuggestion.paletteId);
      if (found) return found.palette;
    }
    return null;
  }, [themeSuggestion]);

  return (
    <Portal>
      <div
        className="fixed inset-0 z-[400] flex items-center justify-center p-4"
        style={{ background: "rgba(0,0,0,0.55)", backdropFilter: "blur(8px)" }}
        onClick={(e) => { if (e.target === e.currentTarget) onCancel(); }}
      >
        <div
          className="w-full max-w-md rounded-2xl overflow-hidden flex flex-col"
          style={{
            background: "var(--color-card)",
            border: "1px solid var(--color-surface-border)",
            maxHeight: "90vh",
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div
            className="flex items-center justify-between px-5 py-4 border-b flex-shrink-0"
            style={{ borderColor: "var(--color-surface-border)", background: "color-mix(in srgb, var(--color-danger) 5%, var(--color-card))" }}
          >
            <div className="flex items-center gap-3">
              <div
                className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
                style={{ background: "color-mix(in srgb, var(--color-danger) 12%, var(--color-surface))" }}
              >
                <i className="ri-delete-bin-2-line text-base" style={{ color: "var(--color-danger)" }} />
              </div>
              <div>
                <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>
                  Delete location
                </p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                  {profile.name || profile.locationName || "Unnamed location"}
                </p>
              </div>
            </div>
            <button
              onClick={onCancel}
              className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer"
              style={{ color: "var(--color-ink-faint)", background: "var(--color-surface-subtle)" }}
            >
              <i className="ri-close-line text-sm" />
            </button>
          </div>

          {/* Step indicator */}
          {allSteps.length > 1 && (
            <div
              className="flex items-center px-5 py-3 border-b gap-1 flex-shrink-0"
              style={{ borderColor: "var(--color-surface-border)" }}
            >
              {allSteps.map((s, idx) => {
                const isActive = s === currentStep;
                const isDone = idx < stepIdx;
                const labels: Record<WizardStep, string> = { confirm: "Confirm", remap: "Reassign", theme: "Colours" };
                return (
                  <div key={s} className="flex items-center gap-1 flex-1">
                    <div className="flex items-center gap-1.5 flex-1">
                      <div
                        className="w-6 h-6 flex items-center justify-center rounded-full text-[9px] font-black flex-shrink-0"
                        style={{
                          background: isDone ? "var(--color-success)" : isActive ? "var(--color-danger)" : "var(--color-surface-subtle)",
                          color: isDone || isActive ? "#fff" : "var(--color-ink-faint)",
                        }}
                      >
                        {isDone ? <i className="ri-check-line text-[9px]" /> : idx + 1}
                      </div>
                      <p
                        className="text-[9px] font-bold whitespace-nowrap hidden sm:block"
                        style={{ color: isActive ? "var(--color-ink)" : "var(--color-ink-faint)" }}
                      >
                        {labels[s]}
                      </p>
                    </div>
                    {idx < allSteps.length - 1 && (
                      <div className="h-px flex-1 mx-1" style={{ background: isDone ? "var(--color-success)" : "var(--color-surface-border)" }} />
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">

            {/* STEP 1: Confirm */}
            {currentStep === "confirm" && (
              <>
                <div>
                  <h3 className="text-sm font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>
                    Delete &ldquo;{profile.name || profile.locationName}&rdquo;?
                  </h3>
                  <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                    This permanently removes this location and all its solar history. This cannot be undone.
                  </p>
                </div>

                {/* Cannot delete only location */}
                {hasNoRemaining && (
                  <div
                    className="flex items-start gap-3 p-4 rounded-xl border"
                    style={{ background: "color-mix(in srgb, var(--color-danger) 6%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-danger) 20%, var(--color-border))" }}
                  >
                    <i className="ri-error-warning-line text-base flex-shrink-0 mt-0.5" style={{ color: "var(--color-danger)" }} />
                    <div>
                      <p className="text-xs font-bold" style={{ color: "var(--color-danger)" }}>Can&apos;t delete your only location</p>
                      <p className="text-[11px] mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                        Every rig needs at least one location for solar forecasts to work. Add a new location before removing this one.
                      </p>
                    </div>
                  </div>
                )}

                {/* What's affected */}
                {!hasNoRemaining && (
                  <div className="space-y-2">
                    {isActive && (
                      <div
                        className="flex items-start gap-3 p-3.5 rounded-xl border"
                        style={{ background: "color-mix(in srgb, var(--color-warning) 6%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-warning) 20%, var(--color-border))" }}
                      >
                        <i className="ri-map-pin-range-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
                        <div>
                          <p className="text-xs font-bold" style={{ color: "var(--color-warning)" }}>This is your active location</p>
                          <p className="text-[11px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                            {hasOneRemaining
                              ? `"${remainingProfiles[0]?.name ?? remainingProfiles[0]?.locationName}" will automatically become active.`
                              : "You'll choose which location becomes active in the next step."}
                          </p>
                        </div>
                      </div>
                    )}
                    {isHome && (
                      <div
                        className="flex items-start gap-3 p-3.5 rounded-xl border"
                        style={{ background: "color-mix(in srgb, var(--color-warning) 6%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-warning) 20%, var(--color-border))" }}
                      >
                        <i className="ri-home-heart-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
                        <div>
                          <p className="text-xs font-bold" style={{ color: "var(--color-warning)" }}>This is your home base</p>
                          <p className="text-[11px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                            {hasOneRemaining
                              ? `"${remainingProfiles[0]?.name ?? remainingProfiles[0]?.locationName}" will automatically become your home base.`
                              : "You'll choose which location becomes home base in the next step."}
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Auto-reassign info for single remaining */}
                    {hasOneRemaining && (isActive || isHome) && (
                      <div
                        className="flex items-start gap-3 p-3.5 rounded-xl border"
                        style={{ background: "color-mix(in srgb, var(--color-success) 5%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-success) 20%, var(--color-border))" }}
                      >
                        <i className="ri-arrow-right-circle-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-success)" }} />
                        <div>
                          <p className="text-xs font-bold" style={{ color: "var(--color-success)" }}>
                            Auto-reassign: &ldquo;{remainingProfiles[0]?.name ?? remainingProfiles[0]?.locationName}&rdquo;
                          </p>
                          <p className="text-[11px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                            This location will take over as your {[isActive && "active", isHome && "home base"].filter(Boolean).join(" and ")}.
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {/* STEP 2: Remap */}
            {currentStep === "remap" && (
              <>
                <div>
                  <h3 className="text-sm font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>
                    Reassign locations
                  </h3>
                  <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                    Choose which of your remaining locations takes over.
                  </p>
                </div>

                {isActive && (
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider mb-2 flex items-center gap-1.5" style={{ color: "var(--color-ink-muted)" }}>
                      <i className="ri-map-pin-range-line text-[10px]" />New active location
                    </p>
                    <div className="space-y-2">
                      {remainingProfiles.map((p) => (
                        <button
                          key={p.id}
                          onClick={() => setSelectedActiveId(p.id)}
                          className="w-full flex items-center gap-3 p-3.5 rounded-xl border text-left cursor-pointer transition-all"
                          style={{
                            background: selectedActiveId === p.id ? "color-mix(in srgb, var(--color-travel, var(--color-build)) 8%, var(--color-surface))" : "var(--color-surface-subtle)",
                            borderColor: selectedActiveId === p.id ? "var(--color-travel, var(--color-build))" : "var(--color-surface-border)",
                            borderWidth: selectedActiveId === p.id ? 2 : 1,
                          }}
                        >
                          <div
                            className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
                            style={{ background: "color-mix(in srgb, var(--color-build) 10%, var(--color-surface))" }}
                          >
                            <i className="ri-map-pin-2-fill text-sm" style={{ color: "var(--color-build)" }} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>
                              {p.name || p.locationName}
                            </p>
                            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                              {p.locationName ?? ""}
                              {p.country ? ` · ${p.country}` : ""}
                            </p>
                          </div>
                          {selectedActiveId === p.id && (
                            <div className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: "var(--color-build)" }}>
                              <i className="ri-check-line text-[9px] text-white" />
                            </div>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {isHome && (
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider mb-2 flex items-center gap-1.5" style={{ color: "var(--color-ink-muted)" }}>
                      <i className="ri-home-heart-line text-[10px]" />New home base
                    </p>
                    <div className="space-y-2">
                      {remainingProfiles.map((p) => (
                        <button
                          key={p.id}
                          onClick={() => setSelectedHomeId(p.id)}
                          className="w-full flex items-center gap-3 p-3.5 rounded-xl border text-left cursor-pointer transition-all"
                          style={{
                            background: selectedHomeId === p.id ? "color-mix(in srgb, var(--color-success) 8%, var(--color-surface))" : "var(--color-surface-subtle)",
                            borderColor: selectedHomeId === p.id ? "var(--color-success)" : "var(--color-surface-border)",
                            borderWidth: selectedHomeId === p.id ? 2 : 1,
                          }}
                        >
                          <div
                            className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
                            style={{ background: "color-mix(in srgb, var(--color-success) 10%, var(--color-surface))" }}
                          >
                            <i className="ri-home-heart-line text-sm" style={{ color: "var(--color-success)" }} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>
                              {p.name || p.locationName}
                            </p>
                            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                              {p.locationName ?? ""}
                              {p.country ? ` · ${p.country}` : ""}
                            </p>
                          </div>
                          {selectedHomeId === p.id && (
                            <div className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: "var(--color-success)" }}>
                              <i className="ri-check-line text-[9px] text-white" />
                            </div>
                          )}
                        </button>
                      ))}
                      <button
                        onClick={() => setSelectedHomeId(null)}
                        className="w-full flex items-center gap-3 p-3 rounded-xl border text-left cursor-pointer transition-all"
                        style={{
                          background: selectedHomeId === null ? "color-mix(in srgb, var(--color-ink) 6%, var(--color-surface))" : "var(--color-surface-subtle)",
                          borderColor: selectedHomeId === null ? "var(--color-ink-muted)" : "var(--color-surface-border)",
                          borderWidth: selectedHomeId === null ? 2 : 1,
                        }}
                      >
                        <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "var(--color-surface-muted)" }}>
                          <i className="ri-close-circle-line text-sm" style={{ color: "var(--color-ink-faint)" }} />
                        </div>
                        <div className="flex-1">
                          <p className="text-xs font-bold" style={{ color: "var(--color-ink-muted)" }}>No home base for now</p>
                          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>You can set one later</p>
                        </div>
                        {selectedHomeId === null && (
                          <div className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: "var(--color-ink-muted)" }}>
                            <i className="ri-check-line text-[9px] text-white" />
                          </div>
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}

            {/* STEP 3: Theme */}
            {currentStep === "theme" && newPalette && themeSuggestion && (
              <>
                <div>
                  <h3 className="text-sm font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>
                    Regional colour theme
                  </h3>
                  <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                    Your new active location ({newActiveProfile?.name ?? newActiveProfile?.locationName}) has a different regional palette. Would you like to switch?
                  </p>
                </div>

                {/* Side-by-side palette comparison */}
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
                    <div className="px-3 py-2.5" style={{ background: "var(--color-card)" }}>
                      <p className="text-[9px] font-bold uppercase tracking-wider mb-0.5" style={{ color: "var(--color-ink-faint)" }}>
                        Current theme
                      </p>
                      <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                        {currentPalette?.name ?? "Default"}
                      </p>
                    </div>
                  </div>

                  {/* New */}
                  <div className="rounded-xl overflow-hidden border" style={{ borderColor: `${newPalette.c1}35` }}>
                    <div className="h-8 flex">
                      {[newPalette.c1, newPalette.c2, newPalette.c3, newPalette.c5, newPalette.c6].map((c, i) => (
                        <div key={i} className="flex-1" style={{ background: c }} />
                      ))}
                    </div>
                    <div className="px-3 py-2.5" style={{ background: `${newPalette.c1}0c` }}>
                      <p className="text-[9px] font-bold uppercase tracking-wider mb-0.5" style={{ color: newPalette.c1 }}>
                        {themeSuggestion.regionLabel} theme
                      </p>
                      <p className="text-xs font-bold" style={{ color: newPalette.c1 }}>
                        {newPalette.name}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Choice buttons */}
                <div className="flex gap-2">
                  <button
                    onClick={() => setSwitchTheme(true)}
                    className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-xs font-bold cursor-pointer transition-all text-white"
                    style={{ background: newPalette.c1, border: switchTheme ? `2px solid ${newPalette.c1}` : "2px solid transparent" }}
                  >
                    {switchTheme && <i className="ri-check-line text-[10px]" />}
                    Switch to {newPalette.name}
                  </button>
                  <button
                    onClick={() => setSwitchTheme(false)}
                    className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-xs font-bold border cursor-pointer transition-all"
                    style={{
                      background: !switchTheme ? "color-mix(in srgb, var(--color-ink) 6%, var(--color-surface))" : "var(--color-surface-subtle)",
                      borderColor: !switchTheme ? "var(--color-ink-muted)" : "var(--color-surface-border)",
                      color: "var(--color-ink-muted)",
                    }}
                  >
                    {!switchTheme && <i className="ri-check-line text-[10px]" />}
                    Keep current
                  </button>
                </div>

                <div
                  className="flex items-start gap-2 p-3 rounded-xl border"
                  style={{ background: "color-mix(in srgb, var(--color-build) 5%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-build) 20%, var(--color-border))" }}
                >
                  <i className="ri-information-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-build)" }} />
                  <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                    You can always change your theme later from the colour picker in settings.
                  </p>
                </div>
              </>
            )}
          </div>

          {/* Footer */}
          <div
            className="flex items-center justify-between gap-3 px-5 py-4 border-t flex-shrink-0"
            style={{ borderColor: "var(--color-surface-border)" }}
          >
            <button
              onClick={goBack}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
              style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)", background: "var(--color-surface-subtle)" }}
            >
              <i className="ri-arrow-left-line text-xs" />
              {stepIdx === 0 ? "Cancel" : "Back"}
            </button>

            <button
              onClick={goNext}
              disabled={hasNoRemaining && currentStep === "confirm"}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer whitespace-nowrap transition-all hover:opacity-90 disabled:opacity-40"
              style={{
                background: isLast ? "var(--color-danger)" : "var(--color-build)",
                color: "#fff",
              }}
            >
              {isLast ? (
                <><i className="ri-delete-bin-2-line text-xs" /> Delete location</>
              ) : (
                <>Continue <i className="ri-arrow-right-line text-xs" /></>
              )}
            </button>
          </div>
        </div>
      </div>
    </Portal>
  );
}