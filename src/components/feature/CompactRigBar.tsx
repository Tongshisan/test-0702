/**
 * CompactRigBar
 * Shows the currently selected rig as a compact horizontal card.
 * "Change rig" link opens the RigSelectorModal.
 * Used anywhere in the app where a rig selector is needed.
 */
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { OffGridSystem, SYSTEM_TYPE_META, getDisplayName, getDisplaySubtitle } from "@/lib/systemData";
import RigSelectorModal from "./RigSelectorModal";
import { systemTotalSolarW, systemTotalBatteryAh, systemHasDcdc } from "@/lib/componentsBridge";

interface Props {
  systems: OffGridSystem[];
  selectedSystemId: string | null;
  onSelect: (id: string) => void;
  isDemoMode?: boolean;
  onSelectDemo?: () => void;
  loading?: boolean;
  accentColor?: string;
}

export default function CompactRigBar({
  systems,
  selectedSystemId,
  onSelect,
  isDemoMode = false,
  onSelectDemo,
  loading = false,
  accentColor = "var(--color-warning)",
}: Props) {
  const [modalOpen, setModalOpen] = useState(false);
  const navigate = useNavigate();

  const selectedSystem = isDemoMode
    ? null
    : systems.find((s) => s.id === selectedSystemId) ?? systems[0] ?? null;

  if (loading) {
    return (
      <div className="h-14 rounded-xl animate-pulse" style={{ background: "var(--color-surface-muted)" }} />
    );
  }

  // No systems at all — show demo + add prompt
  if (systems.length === 0 && !isDemoMode) {
    return (
      <div
        className="flex items-center gap-3 px-4 py-3 rounded-xl border"
        style={{ background: "var(--color-surface)", borderColor: "var(--color-border)" }}
      >
        <div className="w-9 h-9 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "#f9731618" }}>
          <i className="ri-car-line text-sm" style={{ color: "var(--color-warning)" }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>No rigs yet</p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Add your rig to get accurate results</p>
        </div>
        <button
          onClick={() => navigate("/rigs")}
          className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap"
          style={{ background: accentColor }}
        >
          <i className="ri-add-line text-xs" />
          Add Rig
        </button>
      </div>
    );
  }

  // Demo mode active
  if (isDemoMode) {
    return (
      <>
        <div
          className="flex items-center gap-3 px-4 py-3 rounded-xl border"
          style={{ background: "rgba(249,115,22,0.06)", borderColor: "rgba(249,115,22,0.25)" }}
        >
          <div className="w-9 h-9 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "#f9731618", border: "1px solid #f9731628" }}>
            <i className="ri-car-line text-sm" style={{ color: "var(--color-warning)" }} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Demo Van Rig</p>
              <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: "#f9731615", color: "var(--color-warning)", border: "1px solid #f9731625" }}>DEMO</span>
            </div>
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>12V · 400W solar · 200Ah LiFePO4</p>
          </div>
          {systems.length > 0 && (
            <button
              onClick={() => setModalOpen(true)}
              className="text-[10px] font-bold cursor-pointer whitespace-nowrap transition-colors"
              style={{ color: accentColor }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.opacity = "0.7"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}
            >
              Change rig
            </button>
          )}
        </div>

        <RigSelectorModal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          systems={systems}
          selectedSystemId={selectedSystemId}
          onSelect={onSelect}
          isDemoMode={isDemoMode}
          onSelectDemo={onSelectDemo}
          accentColor={accentColor}
        />
      </>
    );
  }

  if (!selectedSystem) return null;

  const meta = SYSTEM_TYPE_META[selectedSystem.type];
  const displayName = getDisplayName(selectedSystem);
  const subtitle = getDisplaySubtitle(selectedSystem);

  const panelWatts = systemTotalSolarW(selectedSystem);
  const batteryAh = systemTotalBatteryAh(selectedSystem);
  const hasDcdc = systemHasDcdc(selectedSystem);

  return (
    <>
      <div
        className="flex items-center gap-3 px-4 py-3 rounded-xl border transition-all"
        style={{ background: `${meta.color}06`, borderColor: `${meta.color}28` }}
      >
        {/* System icon */}
        <div
          className="w-9 h-9 flex items-center justify-center rounded-lg flex-shrink-0"
          style={{ background: `${meta.color}18`, border: `1px solid ${meta.color}28` }}
        >
          <i className={`${meta.icon} text-sm`} style={{ color: meta.color }} />
        </div>

        {/* Name + specs */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm font-bold truncate" style={{ color: "var(--color-ink)" }}>{displayName}</p>
          </div>
          {subtitle ? (
            <p className="text-[10px] truncate" style={{ color: "var(--color-ink-faint)" }}>{subtitle}</p>
          ) : (
            <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
              <span className="text-[9px] font-bold" style={{ color: "var(--color-ink-faint)" }}>{selectedSystem.voltage}V</span>
              {panelWatts > 0 && <><span style={{ color: "var(--color-border)" }}>·</span><span className="text-[9px] font-bold" style={{ color: "var(--color-ink-faint)" }}>{panelWatts}W solar</span></>}
              {batteryAh > 0 && <><span style={{ color: "var(--color-border)" }}>·</span><span className="text-[9px] font-bold" style={{ color: "var(--color-ink-faint)" }}>{batteryAh}Ah</span></>}
              {hasDcdc && <><span style={{ color: "var(--color-border)" }}>·</span><span className="text-[9px] font-bold" style={{ color: "var(--color-ink-faint)" }}>DC-DC</span></>}
            </div>
          )}
        </div>

        {/* Change link — only if multiple systems */}
        {systems.length > 1 && (
          <button
            onClick={() => setModalOpen(true)}
            className="text-[10px] font-bold cursor-pointer whitespace-nowrap transition-opacity flex-shrink-0"
            style={{ color: accentColor }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.opacity = "0.7"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}
          >
            Change rig
          </button>
        )}

        {/* Edit link for single system */}
        {systems.length === 1 && (
          <button
            onClick={() => navigate("/rigs")}
            className="text-[10px] font-bold cursor-pointer whitespace-nowrap transition-opacity flex-shrink-0"
            style={{ color: "var(--color-ink-faint)" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-ink-muted)"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-ink-faint)"; }}
          >
            Edit
          </button>
        )}
      </div>

      <RigSelectorModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        systems={systems}
        selectedSystemId={selectedSystemId}
        onSelect={onSelect}
        isDemoMode={isDemoMode}
        onSelectDemo={onSelectDemo}
        accentColor={accentColor}
      />
    </>
  );
}
