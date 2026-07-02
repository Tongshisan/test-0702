import { useState, useCallback, useEffect } from "react";
import { Link } from "react-router-dom";
import type { OffGridSystem } from "@/lib/systemData";
import { SYSTEM_TYPE_META, loadAllSystemsAsync } from "@/lib/systemData";
import { useActiveRig } from "@/hooks/useActiveRig";

interface Props {
  systems: OffGridSystem[];
  activeSystemId: string | null;
  previewSystemId: string | null;
  onPreview: (id: string | null) => void;
  onNavigate: (path: string) => void;
}

export default function LobbyRigSelector({
  systems,
  activeSystemId,
  previewSystemId,
  onPreview,
  onNavigate,
}: Props) {
  const [open, setOpen] = useState(false);
  const [showSwitchModal, setShowSwitchModal] = useState(false);
  const [pendingPrimaryId, setPendingPrimaryId] = useState<string | null>(null);
  const { setActive } = useActiveRig();

  const currentId = previewSystemId ?? activeSystemId;
  const currentSystem = systems.find((s) => s.id === currentId) ?? systems[0];

  // Close dropdown when clicking outside
  useEffect(() => {
    if (!open) return;
    const handler = () => setOpen(false);
    document.addEventListener("click", handler);
    return () => document.removeEventListener("click", handler);
  }, [open]);

  const handlePreview = useCallback(
    (id: string) => {
      setOpen(false);
      onPreview(id);
    },
    [onPreview]
  );

  const handleMakePrimary = useCallback(
    async (id: string) => {
      setOpen(false);
      setPendingPrimaryId(null);
      setShowSwitchModal(false);
      await setActive(id);
      onPreview(null); // Clear preview, now this is the primary
    },
    [setActive, onPreview]
  );

  const initiateMakePrimary = useCallback(
    (id: string) => {
      setPendingPrimaryId(id);
      setShowSwitchModal(true);
      setOpen(false);
    },
    []
  );

  if (systems.length <= 1) {
    return (
      <div className="flex items-center gap-2">
        {currentSystem && (
          <div
            className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold"
            style={{
              background: `${SYSTEM_TYPE_META[currentSystem.type].color}12`,
              border: `1px solid ${SYSTEM_TYPE_META[currentSystem.type].color}25`,
              color: SYSTEM_TYPE_META[currentSystem.type].color,
            }}
          >
            <i className={`${SYSTEM_TYPE_META[currentSystem.type].icon} text-xs`} />
            {currentSystem.name}
          </div>
        )}
        <Link
          to="/rigs"
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap"
          style={{ background: "color-mix(in srgb, #000 4%, transparent)", color: "#6b7c6e", border: "1px solid color-mix(in srgb, #000 8%, transparent)" }}
        >
          <i className="ri-add-line text-xs" />
          Add rig
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="relative" onClick={(e) => e.stopPropagation()}>
        <button
          onClick={() => setOpen((o) => !o)}
          className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap transition-all"
          style={{
            background: currentSystem
              ? `${SYSTEM_TYPE_META[currentSystem.type].color}12`
              : "color-mix(in srgb, #000 4%, transparent)",
            border: currentSystem
              ? `1px solid ${SYSTEM_TYPE_META[currentSystem.type].color}25`
              : "1px solid color-mix(in srgb, #000 8%, transparent)",
            color: currentSystem ? SYSTEM_TYPE_META[currentSystem.type].color : "#6b7c6e",
          }}
        >
          {currentSystem && (
            <i className={`${SYSTEM_TYPE_META[currentSystem.type].icon} text-sm`} />
          )}
          <span className="hidden sm:inline">
            {currentSystem?.name ?? "Select a rig"}
          </span>
          <span className="sm:hidden">
            {currentSystem?.name?.slice(0, 12) ?? "Rigs"}
            {currentSystem && currentSystem.name.length > 12 ? "…" : ""}
          </span>
          {previewSystemId && previewSystemId !== activeSystemId && (
            <span
              className="text-[8px] font-bold px-1 py-0.5 rounded-full"
              style={{ background: "#f59e0b20", color: "#f59e0b" }}
            >
              Preview
            </span>
          )}
          <i
            className={`${open ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-sm`}
          />
        </button>

        {open && (
          <div
            className="absolute top-full right-0 mt-2 w-80 rounded-2xl border overflow-hidden z-50"
            style={{
              background: "#ffffff",
              borderColor: "color-mix(in srgb, #000 8%, transparent)",
              boxShadow: "0 8px 32px color-mix(in srgb, #000 12%, transparent)",
            }}
          >
            {/* Current / Preview info */}
            {currentSystem && (
              <div className="px-4 py-3 border-b" style={{ borderColor: "color-mix(in srgb, #000 6%, transparent)" }}>
                <p
                  className="text-[10px] font-bold uppercase tracking-widest mb-2"
                  style={{ color: "#a0b0a4" }}
                >
                  {previewSystemId && previewSystemId !== activeSystemId
                    ? "Previewing"
                    : "Active rig"}
                </p>
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
                    style={{
                      background: `${SYSTEM_TYPE_META[currentSystem.type].color}15`,
                    }}
                  >
                    <i
                      className={`${SYSTEM_TYPE_META[currentSystem.type].icon} text-sm`}
                      style={{ color: SYSTEM_TYPE_META[currentSystem.type].color }}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p
                      className="text-sm font-bold truncate"
                      style={{ color: "var(--color-ink)" }}
                    >
                      {currentSystem.name}
                    </p>
                    <p className="text-[10px]" style={{ color: "#a0b0a4" }}>
                      {SYSTEM_TYPE_META[currentSystem.type].label} ·{" "}
                      {currentSystem.voltage}V
                    </p>
                  </div>
                  {previewSystemId && previewSystemId !== activeSystemId && (
                    <button
                      onClick={() => initiateMakePrimary(currentSystem.id)}
                      className="text-[9px] font-bold px-2 py-1 rounded-lg cursor-pointer whitespace-nowrap"
                      style={{
                        background: `${SYSTEM_TYPE_META[currentSystem.type].color}12`,
                        color: SYSTEM_TYPE_META[currentSystem.type].color,
                        border: `1px solid ${SYSTEM_TYPE_META[currentSystem.type].color}20`,
                      }}
                    >
                      Make primary
                    </button>
                  )}
                  {!previewSystemId && currentSystem.id === activeSystemId && (
                    <span
                      className="text-[9px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0"
                      style={{ background: "#22c55e15", color: "#22c55e" }}
                    >
                      Primary
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* All rigs */}
            <div className="px-4 py-3">
              <p
                className="text-[10px] font-bold uppercase tracking-widest mb-2"
                style={{ color: "#a0b0a4" }}
              >
                Your rigs
              </p>
              <div className="flex flex-col gap-1">
                {systems.map((system) => {
                  const meta = SYSTEM_TYPE_META[system.type];
                  const isCurrent = system.id === currentId;
                  const isPrimary = system.id === activeSystemId;
                  const isPreview = system.id === previewSystemId && system.id !== activeSystemId;

                  return (
                    <div
                      key={system.id}
                      className="flex items-center gap-2 p-2 rounded-xl transition-all group"
                      style={{ background: "transparent" }}
                      onMouseEnter={(e) => {
                        (e.currentTarget as HTMLElement).style.background =
                          "color-mix(in srgb, #000 2%, transparent)";
                      }}
                      onMouseLeave={(e) => {
                        (e.currentTarget as HTMLElement).style.background =
                          "transparent";
                      }}
                    >
                      {/* Click to preview */}
                      <button
                        onClick={() => handlePreview(system.id)}
                        className="flex items-center gap-2 flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <div
                          className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
                          style={{ background: `${meta.color}12` }}
                        >
                          <i
                            className={`${meta.icon} text-[10px]`}
                            style={{ color: meta.color }}
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p
                            className="text-xs font-semibold truncate"
                            style={{ color: "var(--color-ink)" }}
                          >
                            {system.name}
                          </p>
                          <div className="flex items-center gap-1.5">
                            <p className="text-[9px]" style={{ color: "#a0b0a4" }}>
                              {meta.label}
                            </p>
                            {isPreview && (
                              <span
                                className="text-[8px] font-bold px-1 py-0.5 rounded-full"
                                style={{
                                  background: "#f59e0b15",
                                  color: "#f59e0b",
                                }}
                              >
                                Preview
                              </span>
                            )}
                            {isPrimary && !isPreview && (
                              <span
                                className="text-[8px] font-bold px-1 py-0.5 rounded-full"
                                style={{
                                  background: "#22c55e15",
                                  color: "#22c55e",
                                }}
                              >
                                Primary
                              </span>
                            )}
                          </div>
                        </div>
                      </button>

                      {/* Make primary — only for non-primary rigs */}
                      {!isPrimary && (
                        <button
                          onClick={() => initiateMakePrimary(system.id)}
                          className="text-[9px] font-bold px-2 py-1 rounded-lg cursor-pointer whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity"
                          style={{
                            background: "color-mix(in srgb, #000 4%, transparent)",
                            color: "#6b7c6e",
                          }}
                          title="Make this your primary system"
                        >
                          Make primary
                        </button>
                      )}

                      {/* Edit rig */}
                      <button
                        onClick={() => {
                          setOpen(false);
                          onNavigate(`/rigs/${system.id}`);
                        }}
                        className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
                        style={{ color: "#d1cfc8" }}
                        title="Edit rig"
                      >
                        <i className="ri-pencil-line text-[10px]" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Add new rig */}
            <div
              className="px-4 py-3 border-t"
              style={{ borderColor: "color-mix(in srgb, #000 6%, transparent)" }}
            >
              <button
                onClick={() => {
                  setOpen(false);
                  onNavigate("/rigs");
                }}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
                style={{
                  background: "color-mix(in srgb, #000 3%, transparent)",
                  color: "#6b7c6e",
                  border: "1px solid color-mix(in srgb, #000 8%, transparent)",
                }}
              >
                <i className="ri-add-line" />
                Add New Rig
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Switch Primary System Modal */}
      {showSwitchModal && pendingPrimaryId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: "color-mix(in srgb, #000 40%, transparent)" }}
        >
          <div
            className="w-full max-w-md rounded-2xl p-6"
            style={{ background: "#ffffff" }}
          >
            <div className="flex flex-col items-center gap-3 mb-5">
              <div
                className="w-12 h-12 flex items-center justify-center rounded-2xl"
                style={{ background: "#f59e0b15" }}
              >
                <i className="ri-exchange-line text-xl" style={{ color: "#f59e0b" }} />
              </div>
              <p className="text-base font-bold" style={{ color: "var(--color-ink)" }}>
                Switch primary system?
              </p>
              <p className="text-sm text-center" style={{ color: "var(--color-ink-muted)" }}>
                Making{" "}
                <strong>
                  {systems.find((s) => s.id === pendingPrimaryId)?.name}
                </strong>{" "}
                your primary system will update:
              </p>
            </div>

            <div className="flex flex-col gap-2 mb-5">
              {[
                {
                  icon: "ri-map-pin-line",
                  label: "Regulations",
                  desc: "Local electrical standards and compliance rules",
                },
                {
                  icon: "ri-sun-line",
                  label: "Solar Forecast",
                  desc: "Sun hours and seasonal data for this rig's location",
                },
                {
                  icon: "ri-customer-service-2-line",
                  label: "Support Context",
                  desc: "Component-specific help and troubleshooting",
                },
                {
                  icon: "ri-group-line",
                  label: "Community",
                  desc: "Relevant builds and discussions for your setup type",
                },
                {
                  icon: "ri-palette-line",
                  label: "Theme",
                  desc: "Location-based colour palette and imagery",
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-start gap-3 p-3 rounded-xl"
                  style={{
                    background: "color-mix(in srgb, #000 2%, transparent)",
                    border: "1px solid color-mix(in srgb, #000 5%, transparent)",
                  }}
                >
                  <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5">
                    <i className={`${item.icon} text-xs`} style={{ color: "#a0b0a4" }} />
                  </div>
                  <div>
                    <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>
                      {item.label}
                    </p>
                    <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                      {item.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => {
                  setShowSwitchModal(false);
                  setPendingPrimaryId(null);
                }}
                className="flex-1 py-2.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                style={{
                  background: "color-mix(in srgb, #000 4%, transparent)",
                  color: "#6b7c6e",
                  border: "1px solid color-mix(in srgb, #000 8%, transparent)",
                }}
              >
                Keep current system
              </button>
              <button
                onClick={() => handleMakePrimary(pendingPrimaryId)}
                className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                style={{ background: "#f59e0b" }}
              >
                Switch to{" "}
                {systems.find((s) => s.id === pendingPrimaryId)?.name}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}