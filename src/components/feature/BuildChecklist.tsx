import { useState, useEffect } from "react";
import { safeParseJson } from "@/lib/safeStorage";

interface ChecklistItem {
  id: string;
  label: string;
  page: string;
  pageLabel: string;
  pageLink: string;
  icon: string;
  color: string;
  phase: string;
}

const CHECKLIST_ITEMS: ChecklistItem[] = [
  // ── PHASE 1: LEARN ──
  { id: "units",          label: "Understand V, A, W, Wh, Ah",                    phase: "Learn",    page: "electrical-basics",    pageLabel: "Electrical 101 — Units",          pageLink: "/electrical-basics#s1-units",         icon: "ri-flashlight-line",         color: "text-[var(--color-info)]" },
  { id: "formulas",       label: "Learn the essential formulas (Ohm's, Power, Wh)", phase: "Learn",   page: "electrical-basics",    pageLabel: "Electrical 101 — Formulas",       pageLink: "/electrical-basics#s1-formulas",      icon: "ri-calculator-line",         color: "text-[#f97316]" },
  { id: "cable-sizing",   label: "Understand cable sizing & the 3% voltage drop rule", phase: "Learn", page: "electrical-basics",   pageLabel: "Electrical 101 — Cable Sizing",   pageLink: "/electrical-basics#s1-cable-sizing",  icon: "ri-ruler-line",              color: "text-[var(--color-success)]" },
  { id: "fuse-types",     label: "Know which fuse type goes where (Class T for LiFePO4)", phase: "Learn", page: "electrical-basics", pageLabel: "Electrical 101 — Fuse Types",   pageLink: "/electrical-basics#s1-fuses",         icon: "ri-shield-line",             color: "text-[var(--color-danger)]" },
  { id: "deep-dive",      label: "Read the Electrical Deep Dive for your build type", phase: "Learn",  page: "electrical-deep-dive", pageLabel: "Electrical Deep Dive",            pageLink: "/electrical-deep-dive",               icon: "ri-microscope-line",         color: "text-[var(--color-accent)]" },
  { id: "regulations",    label: "Check regulations for your build type & region",  phase: "Learn",    page: "regulations",          pageLabel: "Regulations",                     pageLink: "/regulations",                        icon: "ri-shield-check-line",       color: "text-[var(--color-warning)]" },

  // ── PHASE 2: PLAN ──
  { id: "system-type",    label: "Define your rig: van / boat / cabin / portable", phase: "Plan",  page: "rigs",             pageLabel: "My Rigs",                      pageLink: "/rigs",                         icon: "ri-stack-line",              color: "text-[var(--color-info)]" },
  { id: "load-calc",      label: "Calculate your daily energy load (Wh/day)",       phase: "Plan",    page: "loads",                pageLabel: "Load Planner",                  pageLink: "/rigs",                              icon: "ri-plug-2-line",             color: "text-yellow-400" },
  { id: "system-sizing",  label: "Size solar, battery & MPPT from your load total", phase: "Plan",    page: "electrical-basics",    pageLabel: "Electrical 101 — Sizing",         pageLink: "/electrical-basics#s3-sizing",        icon: "ri-bar-chart-line",          color: "text-[#f97316]" },
  { id: "battery-choice", label: "Choose battery chemistry & bank configuration",   phase: "Plan",    page: "electrical-basics",    pageLabel: "Electrical 101 — Batteries",      pageLink: "/electrical-basics#s2-batteries",     icon: "ri-battery-2-charge-line",   color: "text-[var(--color-success)]" },
  { id: "mppt-voc",       label: "Verify cold Voc doesn't exceed MPPT input limit", phase: "Plan",    page: "electrical-deep-dive", pageLabel: "Deep Dive — Charge Controllers",  pageLink: "/electrical-deep-dive#charge-controllers", icon: "ri-cpu-line",          color: "text-[#f97316]" },
  { id: "component-sel",  label: "Select specific components (panels, MPPT, inverter)", phase: "Plan", page: "components",          pageLabel: "Component Wizard",                pageLink: "/components",                         icon: "ri-magic-line",              color: "text-[var(--color-accent)]" },
  { id: "buyers-guide",   label: "Review buyer's guide for your chosen components", phase: "Plan",    page: "buyers-guide",         pageLabel: "Buyer's Guide",                   pageLink: "/buyers-guide",                       icon: "ri-price-tag-3-line",        color: "text-yellow-400" },

  // ── PHASE 3: WIRE ──
  { id: "wire-calc",      label: "Run the wire calculator for every circuit",       phase: "Wire",    page: "cable-checker",        pageLabel: "Cable & Fuse Checker",            pageLink: "/cable-checker",                      icon: "ri-git-branch-line",         color: "text-teal-400" },
  { id: "solar-wiring",   label: "Configure solar panel wiring (series/parallel)",  phase: "Wire",    page: "solar-wiring",         pageLabel: "Solar Wiring Config",             pageLink: "/solar-wiring",                       icon: "ri-sun-line",                color: "text-yellow-400" },
  { id: "panel-compat",   label: "Check panel compatibility with your MPPT",        phase: "Wire",    page: "panel-checker",        pageLabel: "Panel Compatibility Checker",     pageLink: "/panel-checker",                      icon: "ri-cpu-line",                color: "text-[var(--color-info)]" },
  { id: "crimp-guide",    label: "Read the crimping & lug installation guide",      phase: "Wire",    page: "guides",               pageLabel: "How-To Guides",                   pageLink: "/guides",                             icon: "ri-hammer-line",             color: "text-[var(--color-warning)]" },
  { id: "battery-monitor",label: "Install a shunt-based battery monitor",           phase: "Wire",    page: "electrical-basics",    pageLabel: "Electrical 101 — Monitoring",     pageLink: "/electrical-basics#s3-monitoring",    icon: "ri-dashboard-3-line",        color: "text-[var(--color-success)]" },

  // ── PHASE 4: COMMISSION ──
  { id: "commissioning",  label: "Follow the commissioning & testing checklist",    phase: "Commission", page: "guides",            pageLabel: "How-To Guides",                   pageLink: "/guides",                             icon: "ri-checkbox-multiple-line",  color: "text-[var(--color-success)]" },
  { id: "troubleshoot",   label: "Know how to troubleshoot common issues",          phase: "Commission", page: "troubleshooting",   pageLabel: "Troubleshooting Guide",           pageLink: "/troubleshooting",                    icon: "ri-tools-line",              color: "text-[var(--color-danger)]" },
];

const PHASES = ["Learn", "Plan", "Wire", "Commission"];

const PHASE_COLORS: Record<string, { text: string; bg: string; border: string }> = {
  Learn:      { text: "text-[var(--color-info)]",      bg: "bg-[var(--color-info)]/10",      border: "border-[var(--color-info)]/20" },
  Plan:       { text: "text-[#f97316]",    bg: "bg-[#f97316]/10",    border: "border-[#f97316]/20" },
  Wire:       { text: "text-[var(--color-success)]",  bg: "bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)]",  border: "border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]" },
  Commission: { text: "text-[var(--color-accent)]",   bg: "bg-[var(--color-accent)]/10",   border: "border-[var(--color-accent)]/20" },
};

const STORAGE_KEY = "offgrid_build_checklist";

function loadChecked(): Set<string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return new Set();
    return new Set(safeParseJson(raw, [] as string[]));
  } catch {
    return new Set();
  }
}

function saveChecked(checked: Set<string>) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify([...checked]));
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export default function BuildChecklist({ isOpen, onClose }: Props) {
  const [checked, setChecked] = useState<Set<string>>(loadChecked);

  useEffect(() => {
    saveChecked(checked);
  }, [checked]);

  const toggle = (id: string) => {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const completedCount = checked.size;
  const totalCount = CHECKLIST_ITEMS.length;
  const progress = Math.round((completedCount / totalCount) * 100);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div
        className="relative w-full max-w-md max-h-[88vh] flex flex-col overflow-hidden rounded-2xl"
        style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}
      >

        {/* Header */}
        <div
          className="px-5 py-4 flex items-center justify-between flex-shrink-0"
          style={{ borderBottom: "1px solid var(--color-surface-border)" }}
        >
          <div className="flex items-center gap-3">
            <div
              className="w-8 h-8 flex items-center justify-center rounded-lg"
              style={{ background: "color-mix(in srgb, var(--color-accent) 10%, transparent)" }}
            >
              <i className="ri-checkbox-multiple-line text-sm" style={{ color: "var(--color-accent)" }} />
            </div>
            <div>
              <h3 className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Rig Checklist</h3>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{completedCount} of {totalCount} steps complete</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg transition-colors cursor-pointer"
            style={{ color: "var(--color-ink-faint)" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "var(--color-surface-subtle)"; (e.currentTarget as HTMLElement).style.color = "var(--color-ink)"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.color = "var(--color-ink-faint)"; }}
          >
            <i className="ri-close-line text-sm" />
          </button>
        </div>

        {/* Progress bar */}
        <div className="px-5 py-3 flex-shrink-0" style={{ borderBottom: "1px solid var(--color-surface-border)" }}>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Overall progress</span>
            <span className="text-[10px] font-bold" style={{ color: "var(--color-accent)" }}>{progress}%</span>
          </div>
          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--color-surface-subtle)" }}>
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${progress}%`, background: "var(--color-accent)" }}
            />
          </div>
          {/* Phase mini-progress */}
          <div className="flex gap-1 mt-2">
            {PHASES.map((phase) => {
              const phaseItems = CHECKLIST_ITEMS.filter((i) => i.phase === phase);
              const phaseDone = phaseItems.filter((i) => checked.has(i.id)).length;
              const pct = Math.round((phaseDone / phaseItems.length) * 100);
              const c = PHASE_COLORS[phase];
              return (
                <div key={phase} className="flex-1">
                  <div className={`h-1 rounded-full ${c.bg} overflow-hidden`}>
                    <div className={`h-full rounded-full transition-all duration-300 ${c.text.replace("text-", "bg-")}`} style={{ width: `${pct}%` }} />
                  </div>
                  <p className={`text-[8px] font-bold mt-0.5 text-center ${c.text} opacity-60`}>{phase}</p>
                </div>
              );
            })}
          </div>
          {progress === 100 && (
            <p className="text-xs font-semibold mt-2 text-center" style={{ color: "var(--color-success)" }}>
              Build-ready! You&apos;ve covered everything.
            </p>
          )}
        </div>

        {/* Items grouped by phase */}
        <div className="overflow-y-auto flex-1 p-3">
          {PHASES.map((phase) => {
            const phaseItems = CHECKLIST_ITEMS.filter((i) => i.phase === phase);
            const phaseDone = phaseItems.filter((i) => checked.has(i.id)).length;
            const c = PHASE_COLORS[phase];
            return (
              <div key={phase} className="mb-4">
                <div className={`flex items-center justify-between px-2 py-1.5 mb-1 rounded-lg ${c.bg} border ${c.border}`}>
                  <span className={`text-[10px] font-black uppercase tracking-widest ${c.text}`}>{phase}</span>
                  <span className={`text-[10px] font-bold ${c.text} opacity-60`}>{phaseDone}/{phaseItems.length}</span>
                </div>
                {phaseItems.map((item) => {
                  const isDone = checked.has(item.id);
                  return (
                    <div
                      key={item.id}
                      className="flex items-start gap-3 p-3 rounded-xl mb-0.5 transition-all"
                      style={{
                        background: isDone ? "var(--color-surface-subtle)" : "transparent",
                        opacity: isDone ? 0.5 : 1,
                      }}
                    >
                      <button
                        onClick={() => toggle(item.id)}
                        className="w-5 h-5 flex items-center justify-center rounded-md border flex-shrink-0 mt-0.5 transition-all cursor-pointer"
                        style={
                          isDone
                            ? { background: "color-mix(in srgb, #22c55e 20%, transparent)", borderColor: "color-mix(in srgb, #22c55e 40%, transparent)" }
                            : { background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }
                        }
                      >
                        {isDone && <i className="ri-check-line text-xs" style={{ color: "var(--color-success)" }} />}
                      </button>
                      <div className="flex-1 min-w-0">
                        <p
                          className="text-xs font-medium leading-snug"
                          style={{
                            color: isDone ? "var(--color-ink-faint)" : "var(--color-ink)",
                            textDecoration: isDone ? "line-through" : "none",
                          }}
                        >
                          {item.label}
                        </p>
                        <a
                          href={item.pageLink}
                          className="text-[10px] flex items-center gap-1 mt-0.5 transition-colors hover:opacity-80"
                          style={{ color: item.color }}
                        >
                          <i className={`${item.icon} text-[10px]`} />
                          {item.pageLabel}
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div
          className="px-5 py-3 flex items-center justify-between flex-shrink-0"
          style={{ borderTop: "1px solid var(--color-surface-border)" }}
        >
          <button
            onClick={() => setChecked(new Set())}
            className="text-xs transition-colors cursor-pointer"
            style={{ color: "var(--color-ink-faint)" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-ink-muted)"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-ink-faint)"; }}
          >
            Reset checklist
          </button>
          <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Saved locally on this device</span>
        </div>
      </div>
    </div>
  );
}

// Floating trigger button
export function BuildChecklistButton() {
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(0);
  const total = CHECKLIST_ITEMS.length;

  useEffect(() => {
    setCount(loadChecked().size);
  }, [open]);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-24 right-6 z-30 flex items-center gap-2 px-3 py-2 rounded-full border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
        style={{
          background: "var(--color-surface)",
          borderColor: "var(--color-surface-border)",
          color: "var(--color-ink-muted)",
        }}
        onMouseEnter={(e) => {
          (e.currentTarget as HTMLElement).style.borderColor = "var(--color-accent)";
          (e.currentTarget as HTMLElement).style.color = "var(--color-ink)";
        }}
        onMouseLeave={(e) => {
          (e.currentTarget as HTMLElement).style.borderColor = "var(--color-surface-border)";
          (e.currentTarget as HTMLElement).style.color = "var(--color-ink-muted)";
        }}
        title="Rig Checklist"
      >
        <div className="w-4 h-4 flex items-center justify-center">
          <i className="ri-checkbox-multiple-line text-sm" style={{ color: "var(--color-accent)" }} />
        </div>
        <span className="hidden sm:inline">Rig Checklist</span>
        <span
          className="text-[10px] font-bold px-1.5 py-0.5 rounded-full"
          style={{ background: "color-mix(in srgb, var(--color-accent) 20%, transparent)", color: "var(--color-accent)" }}
        >
          {count}/{total}
        </span>
      </button>
      <BuildChecklist isOpen={open} onClose={() => setOpen(false)} />
    </>
  );
}
