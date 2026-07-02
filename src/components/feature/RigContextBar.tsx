/**
 * RigContextBar — Persistent active rig indicator
 *
 * Shows on all rig-connected pages (Learn, Support, Trip, Loads, etc.)
 * Lets users switch rigs or create a new one without leaving the page.
 *
 * Usage:
 *   <RigContextBar />
 *
 * The bar is self-contained — reads from useActiveRig hook.
 */

import { useState, useRef, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useActiveRig } from "@/hooks/useActiveRig";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import {
  SYSTEM_TYPE_META,
  getDisplayName,
  deleteSystemAsync,
} from "@/lib/systemData";
import DeleteSystemModal from "@/components/feature/DeleteSystemModal";

interface Props {
  /** Label for what this page uses the rig for, e.g. "Learning for" */
  contextLabel?: string;
  /** Whether to show the "New Rig" option in the switcher */
  allowCreate?: boolean;
  /** Called when the active rig changes */
  onRigChange?: (rigId: string) => void;
}

export default function RigContextBar({
  contextLabel = "Active rig",
  allowCreate = true,
  onRigChange,
}: Props) {
  const { activeRig, allRigs, setActiveRig } = useActiveRig();
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleSwitch = useCallback(
    async (id: string) => {
      await setActiveRig(id);
      onRigChange?.(id);
      setDropdownOpen(false);
      showToast(
        `Switched to ${allRigs.find((b) => b.id === id)?.name ?? "rig"}`,
        "success"
      );
    },
    [setActiveRig, allRigs, onRigChange, showToast]
  );

  const handleOpenWizard = useCallback(() => {
    setDropdownOpen(false);
    navigate("/new-rig");
  }, [navigate]);

  if (!activeRig && allRigs.length === 0) return null;

  const meta = activeRig ? SYSTEM_TYPE_META[activeRig.type] : null;

  return (
    <>
      <div
        className="w-full border-b px-4 md:px-6 py-2 flex items-center gap-3"
        style={{ background: "#faf8f4", borderColor: "#e8e3da" }}
      >
        {/* Context label */}
        <span className="text-[10px] font-bold uppercase tracking-widest hidden sm:block" style={{ color: "#a0b0a4" }}>
          {contextLabel}:
        </span>

        {/* Active rig chip + switcher */}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setDropdownOpen((v) => !v)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl border cursor-pointer transition-all"
            style={{
              background: meta ? `${meta.color}08` : "#f0ece4",
              borderColor: meta ? `${meta.color}25` : "#e0dbd0",
            }}
          >
            {meta && (
              <div
                className="w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0"
                style={{ background: `${meta.color}15` }}
              >
                <i className={`${meta.icon} text-[10px]`} style={{ color: meta.color }} />
              </div>
            )}
            <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
              {activeRig ? getDisplayName(activeRig) : "No rig selected"}
            </span>
            {allRigs.length > 1 && (
              <i
                className={`ri-arrow-down-s-line text-xs transition-transform duration-150 ${dropdownOpen ? "rotate-180" : ""}`}
                style={{ color: "#a0b0a4" }}
              />
            )}
          </button>

          {/* Dropdown */}
          {dropdownOpen && (
            <div
              className="absolute left-0 top-[calc(100%+6px)] z-50 rounded-2xl overflow-hidden min-w-[260px]"
              style={{ background: "#fff", border: "1px solid #e0dbd0" }}
            >
              <div className="px-3 py-2 border-b" style={{ borderColor: "#f0ece4" }}>
                <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "#a0b0a4" }}>
                  Switch Rig
                </p>
              </div>
              <div className="py-1 max-h-[280px] overflow-y-auto">
                {allRigs.map((rig) => {
                  const bMeta = SYSTEM_TYPE_META[rig.type];
                  const isActive = rig.id === activeRig?.id;
                  return (
                    <div
                      key={rig.id}
                      className="w-full flex items-center gap-1.5 px-3 py-2 transition-all group"
                      style={{
                        background: isActive ? `${bMeta.color}06` : "transparent",
                      }}
                      onMouseEnter={(e) => {
                        if (!isActive)
                          (e.currentTarget as HTMLElement).style.background = "#f8f6f1";
                      }}
                      onMouseLeave={(e) => {
                        if (!isActive)
                          (e.currentTarget as HTMLElement).style.background = "transparent";
                      }}
                    >
                      <button
                        onClick={() => handleSwitch(rig.id)}
                        className="flex-1 flex items-center gap-3 text-left cursor-pointer min-w-0"
                      >
                        <div
                          className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
                          style={{ background: `${bMeta.color}15` }}
                        >
                          <i className={`${bMeta.icon} text-xs`} style={{ color: bMeta.color }} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold truncate" style={{ color: "var(--color-ink)" }}>
                            {getDisplayName(rig)}
                          </p>
                          <p className="text-[10px]" style={{ color: "#a0b0a4" }}>
                            {bMeta.label} · {rig.voltage}V
                          </p>
                        </div>
                        {isActive && (
                          <div
                            className="w-4 h-4 flex items-center justify-center rounded-full flex-shrink-0"
                            style={{ background: bMeta.color }}
                          >
                            <i className="ri-check-line text-[9px] text-white" />
                          </div>
                        )}
                      </button>
                      {!isActive && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteTargetId(rig.id);
                            setDropdownOpen(false);
                          }}
                          className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
                          style={{ color: "#d1cfc8" }}
                          title="Delete rig"
                          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "#ef4444"; }}
                          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "#d1cfc8"; }}
                        >
                          <i className="ri-delete-bin-line text-xs" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {allowCreate && (
                <div className="border-t px-3 py-2" style={{ borderColor: "#f0ece4" }}>
                  <button
                    onClick={handleOpenWizard}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer transition-all"
                    style={{ background: "#f0ece4", color: "#6b7c6e" }}
                    onMouseEnter={(e) => {
                      (e.currentTarget as HTMLElement).style.background =
                        "color-mix(in srgb, var(--color-learn) 8%, transparent)";
                      (e.currentTarget as HTMLElement).style.color = "var(--color-learn)";
                    }}
                    onMouseLeave={(e) => {
                      (e.currentTarget as HTMLElement).style.background = "#f0ece4";
                      (e.currentTarget as HTMLElement).style.color = "#6b7c6e";
                    }}
                  >
                    <i className="ri-add-line text-xs" />
                    Add new rig
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Rig count pill */}
        {allRigs.length > 1 && (
          <span
            className="text-[10px] font-bold px-2 py-0.5 rounded-full hidden sm:block"
            style={{ background: "#f0ece4", color: "#a0b0a4" }}
          >
            {allRigs.length} rigs
          </span>
        )}

        {/* Quick link to Rig Hub */}
        <a
          href="/rigs"
          className="ml-auto text-[10px] font-semibold flex items-center gap-1 cursor-pointer transition-opacity hover:opacity-70 whitespace-nowrap"
          style={{ color: "#a0b0a4" }}
        >
          <i className="ri-tools-line text-[10px]" />
          <span className="hidden sm:block">Rig Hub</span>
        </a>
      </div>

      {/* Delete confirmation from dropdown */}
      {deleteTargetId && (() => {
        const target = allRigs.find((r) => r.id === deleteTargetId);
        if (!target) return null;
        return (
          <DeleteSystemModal
            system={target}
            locationProfileCount={0}
            onConfirm={async () => {
              try {
                await deleteSystemAsync(deleteTargetId);
                showToast(`${getDisplayName(target)} deleted`, "success");
                setDeleteTargetId(null);
                if (activeRig?.id === deleteTargetId) {
                  const remaining = allRigs.filter((r) => r.id !== deleteTargetId);
                  if (remaining.length > 0) {
                    await setActiveRig(remaining[0].id);
                    onRigChange?.(remaining[0].id);
                  }
                }
              } catch {
                showToast("Failed to delete rig", "error");
                setDeleteTargetId(null);
              }
            }}
            onCancel={() => setDeleteTargetId(null)}
          />
        );
      })()}
    </>
  );
}
