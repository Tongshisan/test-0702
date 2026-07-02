// ── Energy Section — Groups component cards by energy role ───────────────────
// Generation | Storage | Conversion | Distribution & Monitoring

import { useState } from "react";
import type { BuildCategory, BuildMode } from "@/mocks/buildHub";
import BuildCategoryCard from "./BuildCategoryCard";

interface EnergySectionProps {
  title: string;
  subtitle: string;
  icon: string;
  accentColor: string;
  categories: BuildCategory[];
  mode: BuildMode;
  systemVoltage: number;
  onLogDevice: () => void;
  onHelpChoose: (categoryId: string) => void;
  onManage: (categoryId: string) => void;
  onEditDevice: (categoryId: string, deviceId: string) => void;
  onRemoveDevice: (categoryId: string, deviceId: string) => void;
  layout?: "grid" | "row";
}

export default function EnergySection({
  title,
  subtitle,
  icon,
  accentColor,
  categories,
  mode,
  systemVoltage,
  onLogDevice,
  onHelpChoose,
  onManage,
  onEditDevice,
  onRemoveDevice,
  layout = "grid",
}: EnergySectionProps) {
  const [collapsed, setCollapsed] = useState(false);

  const totalDevices = categories.reduce((s, c) => s + c.devices.length, 0);
  const totalWarnings = categories.reduce((s, c) => s + c.warnings.length, 0);
  const completedCount = categories.filter((c) => c.sizingComplete).length;

  return (
    <div className="mb-6">
      {/* Section header */}
      <button
        onClick={() => setCollapsed((v) => !v)}
        className="w-full flex items-center gap-3 mb-3 group cursor-pointer"
      >
        <div
          className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
          style={{ background: `${accentColor}15` }}
        >
          <i className={`${icon} text-sm`} style={{ color: accentColor }} />
        </div>
        <div className="flex-1 text-left">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-extrabold" style={{ color: "#1c1c1c" }}>{title}</h2>
            {totalWarnings > 0 && (
              <span
                className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                style={{ background: "#fef3c7", color: "#d97706" }}
              >
                {totalWarnings} warning{totalWarnings !== 1 ? "s" : ""}
              </span>
            )}
            {totalDevices > 0 && totalWarnings === 0 && (
              <span
                className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                style={{ background: `${accentColor}12`, color: accentColor }}
              >
                {completedCount}/{categories.length} done
              </span>
            )}
          </div>
          <p className="text-[10px]" style={{ color: "#a0a89e" }}>{subtitle}</p>
        </div>
        <div
          className="w-5 h-5 flex items-center justify-center rounded-md transition-all flex-shrink-0"
          style={{ color: "#a0a89e" }}
        >
          <i className={collapsed ? "ri-arrow-down-s-line text-xs" : "ri-arrow-up-s-line text-xs"} />
        </div>
      </button>

      {/* Divider */}
      <div className="h-px mb-3" style={{ background: `${accentColor}20` }} />

      {/* Cards */}
      {!collapsed && (
        <div className={layout === "row"
          ? "flex flex-col gap-3"
          : "grid grid-cols-1 md:grid-cols-2 gap-3"
        }>
          {categories.map((category) => (
            <BuildCategoryCard
              key={category.id}
              category={category}
              mode={mode}
              systemVoltage={systemVoltage}
              onLogDevice={onLogDevice}
              onHelpChoose={onHelpChoose}
              onManage={onManage}
              onEditDevice={onEditDevice}
              onRemoveDevice={onRemoveDevice}
            />
          ))}
        </div>
      )}
    </div>
  );
}
