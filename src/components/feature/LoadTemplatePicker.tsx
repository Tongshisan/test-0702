/**
 * LoadTemplatePicker
 *
 * Shown when a user opens Load Planner for the first time on a rig
 * with no loads yet. Presents 3-5 named templates (Weekend Warrior, etc.)
 * plus a "Start from scratch" option.
 */

import { useState, useEffect } from "react";
import {
  getTemplatesForSetupType,
  resolveTemplateToLoads,
  getSmartDefaultsForSetupType,
  resolveSmartDefaultsToLoads,
  type LoadTemplate,
} from "@/lib/loadIntelligence";
import type { LoadItem } from "@/pages/rig-hub/loads/data";
import { getSavedTemplates, type LoadProfileTemplate } from "@/components/feature/wizard/loads/utils";

interface Props {
  setupType: string;
  setupName: string;
  color: string;
  onSelectTemplate: (dcLoads: LoadItem[], acLoads: LoadItem[]) => void;
  onStartFromScratch: () => void;
  onDismiss: () => void;
}

export default function LoadTemplatePicker({
  setupType,
  setupName,
  color,
  onSelectTemplate,
  onStartFromScratch,
  onDismiss,
}: Props) {
  const [templates, setTemplates] = useState<LoadTemplate[]>([]);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [wizardTemplates, setWizardTemplates] = useState<LoadProfileTemplate[]>([]);

  useEffect(() => {
    const all = getTemplatesForSetupType(setupType);
    const sorted = all.sort((a, b) => {
      if (a.tags.includes("starter") && !b.tags.includes("starter")) return -1;
      if (!a.tags.includes("starter") && b.tags.includes("starter")) return 1;
      return a.estimatedDailyWh - b.estimatedDailyWh;
    });
    setTemplates(sorted);
    // Load wizard-saved templates from localStorage
    setWizardTemplates(getSavedTemplates());
  }, [setupType]);

  const handleWizardTemplate = (_tpl: LoadProfileTemplate) => {
    // Wizard templates use a different schema; apply smart defaults and dismiss
    handleSmartDefault();
  };

  const handleSelect = (template: LoadTemplate) => {
    setSelectedId(template.id);
    const { dc, ac } = resolveTemplateToLoads(template);
    onSelectTemplate(dc, ac);
  };

  const handleSmartDefault = () => {
    const config = getSmartDefaultsForSetupType(setupType);
    const { dc, ac } = resolveSmartDefaultsToLoads(config);
    onSelectTemplate(dc, ac);
  };

  if (templates.length === 0) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onDismiss} />
      <div className="relative bg-[var(--color-card)] border border-[var(--color-surface-border)] rounded-2xl w-full max-w-2xl max-h-[85vh] overflow-y-auto shadow-2xl">
        {/* Header */}
        <div className="p-6 border-b border-[var(--color-surface-border)]">
          <div className="flex items-center gap-3 mb-2">
            <div
              className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
              style={{ backgroundColor: `${color}15`, border: `1px solid ${color}25` }}
            >
              <i className="ri-compass-3-line text-lg" style={{ color }} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[var(--color-ink)]">
                Choose Your Load Plan
              </h2>
              <p className="text-xs text-[var(--color-ink-muted)]">
                {setupName} — pick a starting point, then customise
              </p>
            </div>
          </div>
        </div>

        {/* Templates grid */}
        <div className="p-6">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-ink-faint)] mb-3">
            Named Templates
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
            {templates.map((template) => {
              const isHovered = hoveredId === template.id;
              const isSelected = selectedId === template.id;
              const totalLoads = template.dcPresetIds.length + template.acPresetIds.length;

              return (
                <button
                  key={template.id}
                  onClick={() => handleSelect(template)}
                  onMouseEnter={() => setHoveredId(template.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  className="flex flex-col gap-2 p-4 rounded-xl border text-left transition-all cursor-pointer"
                  style={
                    isSelected
                      ? {
                          backgroundColor: `${color}08`,
                          borderColor: `${color}50`,
                        }
                      : isHovered
                        ? {
                            backgroundColor: `${color}04`,
                            borderColor: `${color}30`,
                          }
                        : {
                            backgroundColor: "var(--color-surface)",
                            borderColor: "#e0dbd0",
                          }
                  }
                >
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-bold text-[var(--color-ink)]">
                      {template.name}
                    </p>
                    {isSelected && (
                      <div className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0" style={{ backgroundColor: color }}>
                        <i className="ri-check-line text-white text-xs" />
                      </div>
                    )}
                  </div>
                  <p className="text-[11px] text-[var(--color-ink-muted)] leading-relaxed">
                    {template.description}
                  </p>
                  <div className="flex items-center gap-2 mt-auto pt-1">
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full" style={{ backgroundColor: `${color}10`, color }}>
                      {totalLoads} loads
                    </span>
                    <span className="text-[10px] text-[var(--color-ink-faint)]">
                      {template.estimatedDailyWh >= 1000
                        ? `${(template.estimatedDailyWh / 1000).toFixed(1)}kWh/day`
                        : `${template.estimatedDailyWh}Wh/day`}
                    </span>
                    {template.tags.map((tag) => (
                      <span
                        key={tag}
                        className="text-[9px] text-[var(--color-ink-faint)] px-1.5 py-0.5 rounded-full bg-[var(--color-surface-muted)]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Wizard-saved templates */}
          {wizardTemplates.length > 0 && (
            <>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-ink-faint)] mb-3 mt-2">
                Your Saved Wizard Templates
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
                {wizardTemplates.map((tpl) => (
                  <button
                    key={tpl.id}
                    onClick={() => handleWizardTemplate(tpl)}
                    className="flex flex-col gap-2 p-4 rounded-xl border text-left transition-all cursor-pointer"
                    style={{ backgroundColor: "var(--color-surface)", borderColor: "#e0dbd0" }}
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ backgroundColor: `${color}12` }}>
                        <i className="ri-bookmark-fill text-xs" style={{ color }} />
                      </div>
                      <p className="text-sm font-bold text-[var(--color-ink)] truncate">{tpl.name}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full" style={{ backgroundColor: `${color}10`, color }}>
                        {tpl.selectedLoads.length} loads
                      </span>
                      <span className="text-[10px] text-[var(--color-ink-faint)]">
                        {new Date(tpl.savedAt).toLocaleDateString()}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}

          {/* Alternative options */}
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              onClick={handleSmartDefault}
              className="flex-1 flex items-center gap-2.5 p-4 rounded-xl border text-left transition-all cursor-pointer"
              style={{ backgroundColor: "var(--color-surface)", borderColor: "#e0dbd0" }}
            >
              <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ backgroundColor: `${color}12` }}>
                <i className="ri-magic-line text-sm" style={{ color }} />
              </div>
              <div>
                <p className="text-sm font-bold text-[var(--color-ink)]">Smart Defaults</p>
                <p className="text-[11px] text-[var(--color-ink-muted)]">Auto-populated based on your rig type</p>
              </div>
            </button>
            <button
              onClick={onStartFromScratch}
              className="flex-1 flex items-center gap-2.5 p-4 rounded-xl border text-left transition-all cursor-pointer"
              style={{ backgroundColor: "var(--color-surface)", borderColor: "#e0dbd0" }}
            >
              <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 bg-[var(--color-surface-muted)]">
                <i className="ri-edit-line text-sm text-[var(--color-ink-muted)]" />
              </div>
              <div>
                <p className="text-sm font-bold text-[var(--color-ink)]">Start from Scratch</p>
                <p className="text-[11px] text-[var(--color-ink-muted)]">Build your plan load by load</p>
              </div>
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-[var(--color-surface-border)] flex items-center justify-between">
          <p className="text-[10px] text-[var(--color-ink-faint)]">
            You can always edit, add, or remove loads after picking a template
          </p>
          <button
            onClick={onDismiss}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-[var(--color-ink-muted)] border border-[var(--color-surface-border)] hover:border-[#a0b0a4] transition-all cursor-pointer whitespace-nowrap"
          >
            Maybe Later
          </button>
        </div>
      </div>
    </div>
  );
}