import { useMemo, useState, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  OffGridSystem,
  LocationProfile,
  SYSTEM_TYPE_META,
  getDisplayName,
  upsertSystemAsync,
} from "@/lib/systemData";
import { systemHasBattery, systemHasSolar } from "@/lib/componentsBridge";
import { useWatt } from "@/contexts/WattContext";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { supabase } from "@/lib/supabase";
import type { RigHubReadinessResult } from "@/hooks/useRigReadiness";

/* ── Palette ── */
const P = {
  ink: "var(--color-ink)",
  inkMuted: "var(--color-ink-muted)",
  inkFaint: "var(--color-ink-faint)",
  ok: "var(--color-success)",
  critical: "var(--color-danger)",
  amber: "var(--color-warning)",
  cardBg: "var(--color-card)",
  pageBg: "var(--color-surface)",
  border: "var(--color-border-light)",
  surface: "var(--color-surface-muted)",
};

interface Props {
  system: OffGridSystem;
  locationProfile: LocationProfile | null;
  healthScore: number;
  healthGrade: string;
  topImprovement: string | null;
  totalAh: number;
  totalSolarW: number;
  dailyWh: number;
  autonomyDays: string | number | null;
  loadsCount: number;
  activeIssuesCount: number;
  onNavigate: (path: string) => void;
  onOpenLocationWizard: () => void;
  onSystemChanged?: () => void;
  readiness?: RigHubReadinessResult | null;
  /** Detected region from useWizardRegionDetection — shown as "Approximate" when no location is set */
  detectedRegionLabel?: string | null;
}

/* ═══════════════════════════════════════════════════════════════
   RIG PULSE — Human header with rig photo, editable name,
   tagline, natural language status, and a single CTA.
   ═══════════════════════════════════════════════════════════════ */
export default function RigPulseHero({
  system,
  locationProfile,
  healthScore,
  healthGrade,
  topImprovement,
  totalAh,
  totalSolarW,
  dailyWh,
  autonomyDays,
  loadsCount,
  activeIssuesCount,
  onNavigate,
  onOpenLocationWizard,
  onSystemChanged,
  readiness,
  detectedRegionLabel,
}: Props) {
  const navigate = useNavigate();
  const { openWatt } = useWatt();
  const { user } = useAuth();
  const { showToast } = useToast();
  const meta = SYSTEM_TYPE_META[system.type];
  const accent = meta.color;

  const displayName = getDisplayName(system);

  /* ── Inline name editing ── */
  const [editingName, setEditingName] = useState(false);
  const [nameValue, setNameValue] = useState(displayName);
  const [savingName, setSavingName] = useState(false);

  const handleSaveName = useCallback(async () => {
    if (!nameValue.trim() || nameValue.trim() === displayName) {
      setEditingName(false);
      return;
    }
    setSavingName(true);
    try {
      await upsertSystemAsync({
        ...system,
        name: nameValue.trim(),
        updatedAt: new Date().toISOString(),
      });
      showToast("Rig name updated", "success");
      setEditingName(false);
      onSystemChanged?.();
    } catch {
      showToast("Couldn't save name", "error");
    } finally {
      setSavingName(false);
    }
  }, [nameValue, displayName, system, showToast, onSystemChanged]);

  /* ── Photo upload ── */
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const handlePhotoUpload = useCallback(async (file: File) => {
    if (!user) { showToast("Sign in to upload photos", "error"); return; }
    if (!file.type.startsWith("image/")) { showToast("Please upload an image file", "error"); return; }
    if (file.size > 25 * 1024 * 1024) { showToast("Image must be under 25MB", "error"); return; }

    setUploading(true);
    try {
      const ext = file.name.split(".").pop() ?? "jpg";
      const path = `${user.id}/${system.id}/rig-cover.${ext}`;
      const { error: upErr } = await supabase.storage
        .from("rig-photos")
        .upload(path, file, { upsert: true, contentType: file.type });
      if (upErr) throw upErr;

      const { data: urlData } = supabase.storage.from("rig-photos").getPublicUrl(path);
      const publicUrl = `${urlData.publicUrl}?t=${Date.now()}`;

      await upsertSystemAsync({
        ...system,
        photoUrl: publicUrl,
        updatedAt: new Date().toISOString(),
      });

      showToast("Photo uploaded", "success");
      onSystemChanged?.();
    } catch {
      showToast("Upload failed — try again", "error");
    } finally {
      setUploading(false);
    }
  }, [user, system, showToast, onSystemChanged]);

  const handleRemovePhoto = useCallback(async () => {
    if (!user) return;
    const storedUrl = system.photoUrl;
    const ext = (() => {
      if (!storedUrl) return "jpg";
      const parts = storedUrl.split(".");
      const e = parts[parts.length - 1]?.split("?")[0]?.split("#")[0] ?? "jpg";
      return e.length <= 5 ? e : "jpg";
    })();
    try {
      const path = `${user.id}/${system.id}/rig-cover.${ext}`;
      await supabase.storage.from("rig-photos").remove([path]);
      await upsertSystemAsync({
        ...system,
        photoUrl: null,
        updatedAt: new Date().toISOString(),
      });
      showToast("Photo removed", "success");
      onSystemChanged?.();
    } catch {
      showToast("Couldn't remove photo", "error");
    }
  }, [user, system, showToast, onSystemChanged]);

  /* ── Human tagline based on build state ── */
  const tagline = useMemo(() => {
    const hasBattery = totalAh > 0;
    const hasSolar = totalSolarW > 0;
    const hasLoads = loadsCount > 0;
    if (!hasBattery && !hasSolar) return "Your build starts here";
    if (hasBattery && !hasSolar) return "Battery ready — solar's next";
    if (hasBattery && hasSolar && !hasLoads) return "Power's in — add your devices";
    if (hasBattery && hasSolar && hasLoads) return "Ready for off-grid weekends";
    return "Your off-grid home on wheels";
  }, [totalAh, totalSolarW, loadsCount]);

  /* ── Natural language one-liner status ── */
  const statusLine = useMemo(() => {
    const parts: string[] = [];
    if (totalAh > 0) parts.push("Battery ready");
    if (totalSolarW > 0) parts.push("Solar ready");
    else if (totalAh > 0) parts.push("Solar needs setup");
    if (loadsCount > 0) parts.push(`${loadsCount} device${loadsCount > 1 ? "s" : ""} tracked`);
    if (locationProfile) parts.push("Location set");
    // If no explicit location but detection is available, nudge rather than just say "missing"
    else if (totalAh > 0 && totalSolarW > 0) parts.push("Location needs confirming");
    if (parts.length === 0) return "Let's build your rig";
    return parts.join(" · ");
  }, [totalAh, totalSolarW, loadsCount, locationProfile]);

  /* ── Health: tiny dot ── */
  const healthColor = healthScore >= 80 ? P.ok : healthScore >= 60 ? P.amber : healthScore > 0 ? P.critical : P.inkFaint;
  const healthLabel = healthScore > 0 ? `${healthScore} · ${healthGrade}` : "Not tracked";

  /* ── Next step CTA ── */
  const hasBattery = systemHasBattery(system);
  const hasSolar = systemHasSolar(system);

  const nextStep = useMemo(() => {
    // Identity-related gaps → navigate to Rig tab
    const topGap = readiness?.gaps?.[0] ?? readiness?.vehicleGaps?.[0];
    if (topGap) {
      const isIdentity = topGap.fixPath === "rig";
      return {
        label: `Fix ${topGap.title}`,
        action: isIdentity
          ? () => onNavigate(`/rigs/${system.id}?tab=rig`)
          : () => openWatt({
              prefill: `I need to fix "${topGap.title}" on my ${displayName}. Help me?`,
              page: "rig-hub",
              autoSend: true,
            }),
        icon: isIdentity ? "ri-profile-line" : "ri-arrow-up-circle-line",
        priority: topGap.severity === "critical" ? "high" : "medium" as const,
      };
    }
    if (!hasBattery) {
      return {
        label: "Add battery",
        action: () => onNavigate(`/rigs/${system.id}?tab=overview`),
        icon: "ri-battery-2-charge-line",
        priority: "high" as const,
      };
    }
    if (!hasSolar) {
      return {
        label: "Add solar",
        action: () => onNavigate(`/rigs/${system.id}?tab=overview`),
        icon: "ri-sun-line",
        priority: "medium" as const,
      };
    }
    if (!loadsCount) {
      return {
        label: "Add loads",
        action: () => onNavigate(`/rigs/${system.id}?tab=loads`),
        icon: "ri-plug-2-line",
        priority: "medium" as const,
      };
    }
    if (!locationProfile) {
      // Distinguish: if user explicitly set a region in the wizard, say "Refine location"
      // If only auto-detected (never user-chosen), say "Confirm location"
      // detectedRegionLabel only exists when auto-detected, not when wizard-selected
      const hasDetected = !!detectedRegionLabel;
      return {
        label: hasDetected ? "Confirm location" : "Set location",
        action: () => onOpenLocationWizard(),
        icon: "ri-map-pin-line",
        priority: "medium" as const,
      };
    }
    return {
      label: "Plan a trip",
      action: () => onNavigate(`/trip-planner?systemId=${system.id}`),
      icon: "ri-route-line",
      priority: "low" as const,
    };
  }, [topImprovement, hasBattery, hasSolar, loadsCount, locationProfile, displayName, system.id, openWatt, onNavigate, onOpenLocationWizard, readiness]);

  const ctaColor =
    nextStep.priority === "high" ? P.critical :
    nextStep.priority === "medium" ? P.amber :
    accent;

  return (
    <div
      className="rounded-2xl border overflow-hidden"
      style={{ background: P.cardBg, borderColor: P.border }}
    >
      {/* ── Hidden file input ── */}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handlePhotoUpload(file);
          e.currentTarget.value = "";
        }}
      />

      {/* ── Rig Photo Banner ── */}
      {system.photoUrl ? (
        <div className="relative h-40 md:h-52 overflow-hidden group">
          <img
            src={system.photoUrl}
            alt={displayName}
            className="w-full h-full object-cover object-top"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/15 to-transparent" />

          {/* Health badge */}
          <div
            className="absolute top-3 right-3 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl backdrop-blur-sm"
            style={{ background: `${healthColor}25`, border: `1px solid ${healthColor}50` }}
          >
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: healthColor }} />
            <span className="text-[10px] font-black text-white">{healthLabel}</span>
          </div>

          {/* Photo controls — always visible */}
          <div className="absolute top-3 left-3 flex items-center gap-1.5">
            <button
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold text-white cursor-pointer whitespace-nowrap backdrop-blur-sm"
              style={{ background: "rgba(255,255,255,0.22)", border: "1px solid rgba(255,255,255,0.3)" }}
            >
              {uploading ? <i className="ri-loader-4-line animate-spin text-[10px]" /> : <i className="ri-camera-line text-[10px]" />}
              Replace
            </button>
            <button
              onClick={handleRemovePhoto}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold text-white cursor-pointer whitespace-nowrap backdrop-blur-sm"
              style={{ background: "color-mix(in srgb, var(--color-danger) 60%, transparent)", border: "1px solid rgba(239,68,68,0.4)" }}
            >
              <i className="ri-delete-bin-line text-[10px]" /> Remove
            </button>
          </div>

          {/* Rig name overlay — editable */}
          <div className="absolute bottom-0 left-0 right-0 px-5 pb-4">
            {editingName ? (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={nameValue}
                  onChange={(e) => setNameValue(e.target.value)}
                  maxLength={30}
                  autoFocus
                  className="text-lg font-black bg-transparent border-b-2 border-white/60 text-white outline-none flex-1 min-w-0 pb-0.5"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSaveName();
                    if (e.key === "Escape") { setEditingName(false); setNameValue(displayName); }
                  }}
                />
                <button
                  onClick={handleSaveName}
                  disabled={savingName}
                  className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer flex-shrink-0"
                  style={{ background: "rgba(255,255,255,0.25)" }}
                >
                  {savingName ? <i className="ri-loader-4-line animate-spin text-white text-xs" /> : <i className="ri-check-line text-white text-xs" />}
                </button>
                <button
                  onClick={() => { setEditingName(false); setNameValue(displayName); }}
                  className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer flex-shrink-0"
                  style={{ background: "rgba(255,255,255,0.15)" }}
                >
                  <i className="ri-close-line text-white text-xs" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => { setNameValue(displayName); setEditingName(true); }}
                className="group flex items-center gap-2 cursor-pointer text-left"
              >
                <h1 className="text-lg md:text-xl font-black text-white leading-tight drop-shadow">{displayName}</h1>
                <i className="ri-pencil-line text-white/50 text-sm opacity-0 group-hover:opacity-100 transition-opacity" />
              </button>
            )}
            <p className="text-xs text-white/70 mt-0.5">{tagline}</p>
          </div>
        </div>
      ) : (
        /* ── No photo: upload slot ── */
        <div
          className="relative h-20 flex items-center justify-between px-5 cursor-pointer group"
          style={{ background: `${accent}08`, borderBottom: `1px solid ${accent}15` }}
          onClick={() => fileRef.current?.click()}
        >
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
              style={{ background: `${accent}15` }}
            >
              {uploading
                ? <i className="ri-loader-4-line animate-spin text-lg" style={{ color: accent }} />
                : <i className="ri-camera-line text-lg" style={{ color: accent }} />
              }
            </div>
            <div>
              <p className="text-xs font-bold" style={{ color: accent }}>Add a rig photo</p>
              <p className="text-[10px]" style={{ color: P.inkFaint }}>Click to upload · JPG, PNG, WEBP</p>
            </div>
          </div>
          <i className="ri-arrow-right-line text-sm opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: accent }} />
        </div>
      )}

      <div className="p-5 md:p-6">
        <div className="flex flex-col lg:flex-row items-start lg:items-center gap-5 lg:gap-8">

          {/* ── Left: Identity (no photo state) ── */}
          {!system.photoUrl && (
            <div className="flex items-center gap-4 flex-shrink-0">
              <div
                className="w-14 h-14 md:w-16 md:h-16 flex items-center justify-center rounded-2xl flex-shrink-0"
                style={{ background: `${accent}12` }}
              >
                <i className={`${meta.icon} text-2xl md:text-[26px]`} style={{ color: accent }} />
              </div>
              <div>
                {/* Editable name */}
                {editingName ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={nameValue}
                      onChange={(e) => setNameValue(e.target.value)}
                      maxLength={30}
                      autoFocus
                      className="text-lg font-black border-b-2 outline-none bg-transparent"
                      style={{ borderColor: accent, color: P.ink }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleSaveName();
                        if (e.key === "Escape") { setEditingName(false); setNameValue(displayName); }
                      }}
                    />
                    <button
                      onClick={handleSaveName}
                      disabled={savingName}
                      className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer flex-shrink-0"
                      style={{ background: accent }}
                    >
                      {savingName ? <i className="ri-loader-4-line animate-spin text-white text-[10px]" /> : <i className="ri-check-line text-white text-[10px]" />}
                    </button>
                    <button
                      onClick={() => { setEditingName(false); setNameValue(displayName); }}
                      className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer flex-shrink-0"
                      style={{ background: P.border }}
                    >
                      <i className="ri-close-line text-[10px]" style={{ color: P.inkFaint }} />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => { setNameValue(displayName); setEditingName(true); }}
                    className="group flex items-center gap-2 cursor-pointer text-left"
                  >
                    <h1 className="text-lg md:text-xl font-black leading-tight" style={{ color: P.ink }}>{displayName}</h1>
                    <i className="ri-pencil-line text-xs opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: P.inkFaint }} />
                  </button>
                )}
                <p className="text-xs font-medium mt-0.5" style={{ color: P.inkMuted }}>{tagline}</p>
                <div className="flex items-center gap-2 mt-2 flex-wrap">
                  <span className="text-[9px] font-black px-2 py-0.5 rounded-full" style={{ background: `${accent}12`, color: accent }}>
                    {meta.label}
                  </span>
                  <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>
                    {system.voltage}V
                  </span>
                  <span className="flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: `${healthColor}10`, color: healthColor }}>
                    <span className="w-1.5 h-1.5 rounded-full" style={{ background: healthColor }} />
                    {healthLabel}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* When banner is shown, show compact meta row */}
          {system.photoUrl && (
            <div className="flex items-center gap-2 flex-wrap flex-shrink-0">
              <span className="text-[9px] font-black px-2 py-0.5 rounded-full" style={{ background: `${accent}12`, color: accent }}>
                {meta.label}
              </span>
              <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>
                {system.voltage}V
              </span>
              {/* Editable name chip when photo is shown */}
              {editingName ? (
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={nameValue}
                    onChange={(e) => setNameValue(e.target.value)}
                    maxLength={30}
                    autoFocus
                    className="text-xs font-bold border-b outline-none bg-transparent"
                    style={{ borderColor: accent, color: P.ink }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleSaveName();
                      if (e.key === "Escape") { setEditingName(false); setNameValue(displayName); }
                    }}
                  />
                  <button onClick={handleSaveName} disabled={savingName} className="w-5 h-5 flex items-center justify-center rounded cursor-pointer" style={{ background: accent }}>
                    <i className="ri-check-line text-white text-[9px]" />
                  </button>
                  <button onClick={() => { setEditingName(false); setNameValue(displayName); }} className="w-5 h-5 flex items-center justify-center rounded cursor-pointer" style={{ background: P.border }}>
                    <i className="ri-close-line text-[9px]" style={{ color: P.inkFaint }} />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => { setNameValue(displayName); setEditingName(true); }}
                  className="flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded-full cursor-pointer"
                  style={{ background: P.surface, color: P.inkMuted, border: `1px solid ${P.border}` }}
                >
                  <i className="ri-pencil-line text-[8px]" />
                  Rename
                </button>
              )}
            </div>
          )}

          {/* ── Center: Natural language status — REMOVED per user request ── */}
          <div className="flex-1 min-w-0" />

          {/* ── Right: Single CTA ── */}
          <div className="flex-shrink-0">
            <button
              onClick={nextStep.action}
              className="flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
              style={{ background: ctaColor }}
            >
              <i className={`${nextStep.icon} text-sm`} />
              {nextStep.label}
              <i className="ri-arrow-right-line text-sm" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}