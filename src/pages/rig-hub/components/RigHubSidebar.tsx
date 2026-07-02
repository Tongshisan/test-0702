/**
 * RigHubSidebar — Single identity source for the Rig Hub.
 *
 * Tab-contextual:
 *   overview: DefaultsChecklist (hidden once all verified)
 *   rig: NOT RENDERED (caller suppresses it)
 *   components: Quick-add shortcuts
 *   maintenance: Maintenance tip
 *   location: Active location card + actions
 *   others: Minimal actions
 */

import { useCallback, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { OffGridSystem, LocationProfile, SYSTEM_TYPE_META, getDisplayName, upsertSystemAsync } from "@/lib/systemData";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { supabase } from "@/lib/supabase";
import RigDefaultsChecklist from "./RigDefaultsChecklist";
import RigShoppingListWidget from "./RigShoppingListWidget";

interface Props {
  system: OffGridSystem;
  locationProfile?: LocationProfile | null;
  healthScore: number;
  healthGrade: string;
  activeTab: string;
  onTabChange: (tab: string) => void;
  onNavigate: (path: string) => void;
  onOpenLocationWizard?: () => void;
  onSystemChanged?: () => void;
  onEditChecklistItem?: (type: string) => void;
  smartTipCount?: number;
  onOpenSmartTips?: () => void;
}

export default function RigHubSidebar({
  system,
  locationProfile,
  healthScore,
  healthGrade,
  activeTab,
  onOpenLocationWizard,
  onSystemChanged,
  onEditChecklistItem,
  smartTipCount = 0,
  onOpenSmartTips,
}: Props) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const meta = SYSTEM_TYPE_META[system.type];
  const displayName = getDisplayName(system);

  const healthColor =
    healthScore >= 80 ? "var(--color-success)" :
    healthScore >= 60 ? "var(--color-warning)" :
    healthScore > 0 ? "var(--color-danger)" :
    "var(--color-ink-faint)";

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
      await upsertSystemAsync({ ...system, name: nameValue.trim(), updatedAt: new Date().toISOString() });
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
      await upsertSystemAsync({ ...system, photoUrl: urlData.publicUrl, updatedAt: new Date().toISOString() });
      showToast("Photo updated", "success");
      onSystemChanged?.();
    } catch {
      showToast("Upload failed — try again", "error");
    } finally {
      setUploading(false);
    }
  }, [user, system, showToast, onSystemChanged]);

  /* ── Vehicle identity line ── */
  const vehicleIdentity = (() => {
    const parts: string[] = [];
    if (system.vehicleMake) parts.push(system.vehicleMake);
    if (system.vehicleModel) parts.push(system.vehicleModel);
    if (system.vehicleYear) parts.push(system.vehicleYear);
    return parts.join(" ") || null;
  })();

  const locationLine = locationProfile?.locationName?.split(",")[0] ?? null;

  /* ── Sidebar quick actions ── */
  const ACTIONS = [
    {
      icon: "ri-share-line",
      label: "Share Rig",
      action: () => navigate(`/rigs/${system.id}?share=1`),
    },
    {
      icon: "ri-tools-line",
      label: "Load Planner",
      action: () => navigate(`/rig/${system.id}/planner`),
      color: "var(--color-build)",
    },
    {
      icon: "ri-arrow-left-line",
      label: "All Rigs",
      action: () => navigate("/rigs"),
    },
  ];

  /* ── Rig identity card — the new single source of truth ── */
  const RigIdentityCard = () => (
    <div
      className="rounded-2xl border overflow-hidden"
      style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
    >
      {/* Photo banner or upload slot */}
      {system.photoUrl ? (
        <div className="relative h-28 overflow-hidden group">
          <img
            src={system.photoUrl}
            alt={displayName}
            className="w-full h-full object-cover object-top"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
          {/* Health badge top-right */}
          <div
            className="absolute top-2 right-2 flex items-center gap-1 px-2 py-1 rounded-lg backdrop-blur-sm"
            style={{ background: `${healthColor}25`, border: `1px solid ${healthColor}50` }}
          >
            <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: healthColor }} />
            <span className="text-[9px] font-black text-white">
              {healthScore > 0 ? `${healthScore} · ${healthGrade}` : "Not scored"}
            </span>
          </div>
          {/* Photo replace button on hover */}
          <button
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="absolute top-2 left-2 flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] font-bold text-white cursor-pointer whitespace-nowrap backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity"
            style={{ background: "rgba(255,255,255,0.20)" }}
          >
            {uploading
              ? <i className="ri-loader-4-line animate-spin text-[9px]" />
              : <i className="ri-camera-line text-[9px]" />}
            Change
          </button>
        </div>
      ) : (
        <button
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          className="w-full flex items-center gap-2 px-3 py-2.5 cursor-pointer group"
          style={{
            background: `${meta.color}06`,
            borderBottom: `1px solid ${meta.color}15`,
          }}
        >
          <div
            className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
            style={{ background: `${meta.color}12` }}
          >
            {uploading
              ? <i className="ri-loader-4-line animate-spin text-sm" style={{ color: meta.color }} />
              : <i className="ri-camera-line text-sm" style={{ color: meta.color }} />}
          </div>
          <div className="text-left">
            <p className="text-[10px] font-bold" style={{ color: meta.color }}>Add rig photo</p>
            <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>JPG, PNG, WEBP · up to 25MB</p>
          </div>
        </button>
      )}

      {/* Identity row */}
      <div className="p-3">
        {/* Icon + name */}
        <div className="flex items-start gap-2.5">
          {!system.photoUrl && (
            <div
              className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0 mt-0.5"
              style={{ background: `${meta.color}12` }}
            >
              <i className={`${meta.icon} text-base`} style={{ color: meta.color }} />
            </div>
          )}
          <div className="flex-1 min-w-0">
            {/* Editable name */}
            {editingName ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={nameValue}
                  onChange={(e) => setNameValue(e.target.value)}
                  maxLength={30}
                  autoFocus
                  className="text-sm font-black border-b-2 outline-none bg-transparent flex-1 min-w-0 pb-0.5"
                  style={{ borderColor: meta.color, color: "var(--color-ink)" }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSaveName();
                    if (e.key === "Escape") { setEditingName(false); setNameValue(displayName); }
                  }}
                />
                <button
                  onClick={handleSaveName}
                  disabled={savingName}
                  className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer flex-shrink-0"
                  style={{ background: meta.color }}
                >
                  {savingName
                    ? <i className="ri-loader-4-line animate-spin text-white text-[9px]" />
                    : <i className="ri-check-line text-white text-[9px]" />}
                </button>
                <button
                  onClick={() => { setEditingName(false); setNameValue(displayName); }}
                  className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer flex-shrink-0"
                  style={{ background: "var(--color-surface-subtle)" }}
                >
                  <i className="ri-close-line text-[9px]" style={{ color: "var(--color-ink-faint)" }} />
                </button>
              </div>
            ) : (
              <button
                onClick={() => { setNameValue(displayName); setEditingName(true); }}
                className="group flex items-center gap-1.5 cursor-pointer text-left w-full"
              >
                <p className="text-sm font-extrabold truncate" style={{ color: "var(--color-ink)" }}>
                  {displayName}
                </p>
                <i className="ri-pencil-line text-[9px] opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
              </button>
            )}

            {vehicleIdentity && (
              <p className="text-[10px] truncate mt-0.5" style={{ color: "var(--color-ink-muted)" }}>{vehicleIdentity}</p>
            )}
            {locationLine && (
              <p className="text-[10px] truncate" style={{ color: "var(--color-ink-faint)" }}>
                <i className="ri-map-pin-line text-[9px] mr-0.5" />{locationLine}
              </p>
            )}

            {/* Chips */}
            <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `${meta.color}12`, color: meta.color }}>
                {meta.label.split(" / ")[0]}
              </span>
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>
                {system.voltage}V
              </span>
              {/* Health chip only shown when no photo (already shown in photo overlay) */}
              {!system.photoUrl && (
                <span className="flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `color-mix(in srgb, ${healthColor} 10%, transparent)`, color: healthColor }}>
                  <span className="w-1 h-1 rounded-full" style={{ background: healthColor }} />
                  {healthScore > 0 ? `${healthScore} · ${healthGrade}` : "Not scored"}
                </span>
              )}
            </div>
          </div>
        </div>


      </div>
    </div>
  );

  /* Hidden file input */
  const FileInput = () => (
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
  );

  /* ── Contextual sidebar per tab ── */

  if (activeTab === "overview" || !activeTab) {
    return (
      <div className="flex flex-col gap-4">
        {/* No-Location Nudge */}
        {!locationProfile && onOpenLocationWizard && (
          <button
            onClick={onOpenLocationWizard}
            className="rounded-2xl border p-4 text-left cursor-pointer group transition-all hover:border-amber-500/40 w-full"
            style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
          >
            <div className="flex items-start gap-3">
              <div
                className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0"
                style={{ background: "rgba(251,191,36,0.12)" }}
              >
                <i className="ri-map-pin-line text-sm" style={{ color: "var(--color-warning)" }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>
                  Add a location
                </p>
                <p className="text-[10px] leading-relaxed mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                  Unlock seasonal forecasts, autonomy estimates, and trip planning.
                </p>
              </div>
              <i
                className="ri-arrow-right-line text-xs flex-shrink-0 mt-1 opacity-0 group-hover:opacity-100 transition-opacity"
                style={{ color: "var(--color-warning)" }}
              />
            </div>
          </button>
        )}

        {/* Smart Tips */}
        {smartTipCount > 0 && onOpenSmartTips && (
          <button
            onClick={onOpenSmartTips}
            className="rounded-2xl border p-4 text-left cursor-pointer group transition-all hover:border-emerald-500/40 w-full"
            style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
          >
            <div className="flex items-start gap-3">
              <div
                className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0"
                style={{ background: "rgba(16,185,129,0.12)" }}
              >
                <i className="ri-lightbulb-line text-sm" style={{ color: "var(--color-success)" }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>
                  {smartTipCount} smart tip{smartTipCount !== 1 ? "s" : ""} available
                </p>
                <p className="text-[10px] leading-relaxed mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                  Personalised suggestions to improve your rig setup.
                </p>
              </div>
              <div
                className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0 mt-0.5"
                style={{ background: "var(--color-success)" }}
              >
                <span className="text-[9px] font-black" style={{ color: "#fff" }}>{smartTipCount}</span>
              </div>
            </div>
          </button>
        )}

        <RigDefaultsChecklist
          system={system}
          locationProfile={locationProfile ?? null}
          onSystemChanged={onSystemChanged}
          onEditChecklistItem={onEditChecklistItem}
          onOpenLocationWizard={onOpenLocationWizard}
        />
        {/* Shopping list from Offload captures */}
        <RigShoppingListWidget systemId={system.id} />
      </div>
    );
  }

  if (activeTab === "components") {
    return null;
  }

  if (activeTab === "maintenance") {
    return (
      <div className="flex flex-col gap-4">
        <div
          className="rounded-2xl border p-4"
          style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
        >
          <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: "var(--color-ink-faint)" }}>
            Maintenance tip
          </p>
          <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
            Add recurring reminders for battery checks, oil changes, and tyre rotations. They&apos;ll surface on your dashboard when due.
          </p>
        </div>
      </div>
    );
  }

  if (activeTab === "location") {
    return (
      <div className="flex flex-col gap-4" />
    );
  }

  /* All other tabs */
  return (
    <div className="flex flex-col gap-4" />
  );
}

/* ── Quick Actions card ─────────────────────────────────────────── */
function QuickActionsCard({
  actions,
}: {
  actions: Array<{ icon: string; label: string; action: () => void; color?: string }>;
}) {
  return (
    <div
      className="rounded-2xl border overflow-hidden"
      style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
    >
      <div className="px-4 py-2.5 border-b" style={{ borderColor: "var(--color-surface-border)" }}>
        <p className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>
          Quick actions
        </p>
      </div>
      <div className="flex flex-col py-1">
        {actions.map((action) => (
          <button
            key={action.label}
            onClick={action.action}
            className="flex items-center gap-3 px-4 py-2.5 text-left cursor-pointer transition-all"
            style={{ color: "var(--color-ink-muted)" }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLElement).style.background = "var(--color-surface-subtle)";
              (e.currentTarget as HTMLElement).style.color = "var(--color-ink)";
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLElement).style.background = "transparent";
              (e.currentTarget as HTMLElement).style.color = "var(--color-ink-muted)";
            }}
          >
            <div
              className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0"
              style={{ background: "var(--color-surface-subtle)" }}
            >
              <i
                className={`${action.icon} text-xs`}
                style={{ color: action.color ?? "var(--color-ink-faint)" }}
              />
            </div>
            <span className="text-xs font-medium flex-1 whitespace-nowrap">{action.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}