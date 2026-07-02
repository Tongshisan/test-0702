// ── Build Category Card — Dual entry points per component category ───────────
// "I have this" (log existing) vs "Help me choose" (guided sizing)

import { useState, useCallback } from "react";
import type { BuildCategory, BuildMode } from "@/mocks/buildHub";

interface Props {
  category: BuildCategory;
  mode: BuildMode;
  systemVoltage: number;
  onLogDevice: (categoryId?: string) => void;
  onHelpChoose: (categoryId: string) => void;
  onManage: (categoryId: string) => void;
  onEditDevice: (categoryId: string, deviceId: string) => void;
  onRemoveDevice: (categoryId: string, deviceId: string) => void;
}

export default function BuildCategoryCard({
  category,
  mode,
  systemVoltage,
  onLogDevice,
  onHelpChoose,
  onManage,
  onEditDevice,
  onRemoveDevice,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const [hoveredAction, setHoveredAction] = useState<string | null>(null);

  const hasDevices = category.devices.length > 0;
  const hasWarnings = category.warnings.length > 0;
  const isSizingComplete = category.sizingComplete;

  // Determine which action is primary based on mode
  const primaryAction = mode === "assessment" ? "log" : "help";

  const handlePrimaryClick = useCallback(() => {
    if (primaryAction === "log") onLogDevice(category.id);
    else onHelpChoose(category.id);
  }, [primaryAction, onLogDevice, onHelpChoose, category.id]);

  const handleSecondaryClick = useCallback(() => {
    if (primaryAction === "log") onHelpChoose(category.id);
    else onLogDevice(category.id);
  }, [primaryAction, onHelpChoose, onLogDevice, category.id]);

  return (
    <div
      className="rounded-2xl border transition-all"
      style={{
        background: "var(--color-card)",
        borderColor: hasWarnings ? "#fde68a" : "var(--color-surface-border)",
        boxShadow: hasWarnings ? "0 0 0 1px #fef3c7" : "none",
      }}
    >
      {/* Card header */}
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
              style={{ background: `${category.color}12` }}
            >
              <i className={`${category.icon} text-sm`} style={{ color: category.color }} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
                  {category.label}
                </h3>
                {hasWarnings && (
                  <div className="w-4 h-4 flex items-center justify-center rounded-full" style={{ background: "#fef3c7" }}>
                    <i className="ri-error-warning-line text-[9px]" style={{ color: "#d97706" }} />
                  </div>
                )}
                {isSizingComplete && !hasWarnings && hasDevices && (
                  <div className="w-4 h-4 flex items-center justify-center rounded-full" style={{ background: "#dcfce7" }}>
                    <i className="ri-check-line text-[9px]" style={{ color: "var(--color-success)" }} />
                  </div>
                )}
              </div>
              <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
                {category.description}
              </p>
            </div>
          </div>

          {/* Device count badge */}
          {hasDevices && (
            <span
              className="text-[10px] font-bold px-2 py-0.5 rounded-full flex-shrink-0"
              style={{ background: `${category.color}10`, color: category.color }}
            >
              {category.devices.length} device{category.devices.length !== 1 ? "s" : ""}
            </span>
          )}
        </div>

        {/* Warnings */}
        {hasWarnings && (
          <div className="mt-3 flex flex-col gap-1.5">
            {category.warnings.map((w, i) => (
              <div key={i} className="flex items-start gap-1.5 px-2.5 py-1.5 rounded-lg" style={{ background: "#fef3c7" }}>
                <i className="ri-error-warning-line text-[9px] mt-0.5 flex-shrink-0" style={{ color: "#d97706" }} />
                <p className="text-[10px] leading-relaxed" style={{ color: "#92400e" }}>{w}</p>
              </div>
            ))}
          </div>
        )}

        {/* Device list (compact) */}
        {hasDevices && (
          <div className="mt-3 flex flex-col gap-1.5">
            {category.devices.slice(0, expanded ? undefined : 3).map((device) => (
              <div
                key={device.id}
                className="flex items-center justify-between px-2.5 py-2 rounded-xl border"
                style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0"
                    style={{ background: `${category.color}10` }}
                  >
                    <i className="ri-cpu-line text-[9px]" style={{ color: category.color }} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold truncate" style={{ color: "var(--color-ink)" }}>
                      {device.qty > 1 ? `${device.qty}x ` : ""}{device.brand} {device.model}
                    </p>
                    <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                      {Object.entries(device.specs ?? {}).slice(0, 2).map(([k, v]) => `${k}: ${v}`).join(" · ")}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <button
                    onClick={() => onEditDevice(category.id, device.id)}
                    className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer transition-all"
                    style={{ color: "var(--color-ink-faint)" }}
                    onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "#f0ece4"; (e.currentTarget as HTMLElement).style.color = "#6b7c6e"; }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.color = "#a0a89e"; }}
                    title="Edit"
                  >
                    <i className="ri-pencil-line text-[10px]" />
                  </button>
                  <button
                    onClick={() => onRemoveDevice(category.id, device.id)}
                    className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer transition-all"
                    style={{ color: "var(--color-ink-faint)" }}
                    onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, var(--color-danger) 10%, transparent)"; (e.currentTarget as HTMLElement).style.color = "var(--color-danger)"; }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.color = "#a0a89e"; }}
                    title="Remove"
                  >
                    <i className="ri-close-line text-[10px]" />
                  </button>
                </div>
              </div>
            ))}
            {category.devices.length > 3 && !expanded && (
              <button
                onClick={() => setExpanded(true)}
                className="text-[10px] font-semibold cursor-pointer whitespace-nowrap text-center py-1"
                style={{ color: "var(--color-ink-faint)" }}
              >
                + {category.devices.length - 3} more — show all
              </button>
            )}
          </div>
        )}
      </div>

      {/* Action bar */}
      <div className="px-4 pb-4">
        <div className="flex items-center gap-2 flex-wrap">
          {/* Primary action — big button */}
          <button
            onClick={handlePrimaryClick}
            onMouseEnter={() => setHoveredAction("primary")}
            onMouseLeave={() => setHoveredAction(null)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-bold cursor-pointer whitespace-nowrap transition-all border"
            style={{
              background: hoveredAction === "primary" ? `${category.color}15` : `${category.color}08`,
              borderColor: hoveredAction === "primary" ? `${category.color}40` : `${category.color}25`,
              color: category.color,
            }}
          >
            <i className={primaryAction === "log" ? "ri-add-circle-line text-[10px]" : "ri-questionnaire-line text-[10px]"} />
            {primaryAction === "log" ? "I have one" : "Help me choose"}
          </button>

          {/* Secondary action — subtle */}
          <button
            onClick={handleSecondaryClick}
            onMouseEnter={() => setHoveredAction("secondary")}
            onMouseLeave={() => setHoveredAction(null)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-all border"
            style={{
              background: hoveredAction === "secondary" ? "#f5f2ec" : "transparent",
              borderColor: "#e0dbd0",
              color: hoveredAction === "secondary" ? "#6b7c6e" : "#a0a89e",
            }}
          >
            <i className={primaryAction === "log" ? "ri-questionnaire-line text-[10px]" : "ri-add-circle-line text-[10px]"} />
            {primaryAction === "log" ? "Help me choose" : "I have one"}
          </button>

          {/* Manage link — only if devices exist */}
          {hasDevices && (
            <button
              onClick={() => onManage(category.id)}
              className="ml-auto flex items-center gap-1 text-[10px] font-semibold cursor-pointer whitespace-nowrap transition-colors"
              style={{ color: "var(--color-ink-faint)" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "#6b7c6e"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "#a0a89e"; }}
            >
              Manage
              <i className="ri-arrow-right-line text-[9px]" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}