import { useEffect } from "react";
import PageSEO from "@/components/base/PageSEO";
import { safeParseJson } from "@/lib/safeStorage";

// ── Types ─────────────────────────────────────────────────────────────────────
interface LoadItem {
  id: string;
  label: string;
  icon: string;
  watts: number;
  continuousWatts?: number;
  peakWatts?: number;
  qty: number;
  enabled: boolean;
  hoursPerDay: number;
}

interface ExtraMode {
  label: string;
  anchorItem: LoadItem;
  combo: LoadItem[];
  total: number;
}

interface PrintData {
  voltNum: number;
  inverterModel: string;
  setupName: string;
  practicalMax: number;
  killerItem: LoadItem | null;
  secondItem: LoadItem | null;
  scenarioACompanions: LoadItem[];
  scenarioATotal: number;
  scenarioBCombo: LoadItem[];
  scenarioBTotal: number;
  scenarioCCombo: LoadItem[];
  scenarioCTotal: number;
  extraModes: ExtraMode[];
  trulySoloItems: LoadItem[];
  headroom: number;
  acLoads: LoadItem[];
  dcLoads: LoadItem[];
  // Smart sizing
  realisticContinuous: number;
  realisticPeak: number;
  recommendedInverterSize: number;
  killerDuration: "burst" | "intermittent" | "sustained";
  savings: number;
  theoreticalContinuous: number;
  theoreticalPeak: number;
  theoreticalMinInverter: number;
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function fmtW(w: number) {
  return w >= 1000 ? `${(w / 1000).toFixed(1)}kW` : `${Math.round(w)}W`;
}

function lw(l: LoadItem) {
  return (l.continuousWatts ?? l.watts) * l.qty;
}

type LoadDuration = "burst" | "intermittent" | "sustained";

const DURATION_LABEL: Record<LoadDuration, { label: string; color: string; bg: string; border: string; desc: string }> = {
  burst:        { label: "BURST",        color: "#10b981", bg: "#10b98115", border: "#10b98130", desc: "Short run — fine near inverter limit" },
  intermittent: { label: "INTERMITTENT", color: "#f59e0b", bg: "#f59e0b15", border: "#f59e0b30", desc: "Moderate use — monitor heat on long runs" },
  sustained:    { label: "SUSTAINED",    color: "#f97316", bg: "#f9731615", border: "#f9731630", desc: "Long run — size inverter carefully" },
};

// ── Mode Table ────────────────────────────────────────────────────────────────
function ModeTable({
  title,
  accentColor,
  badgeLetter,
  items,
  total,
  practicalMax,
  anchorId,
  anchorDuration,
}: {
  title: string;
  accentColor: string;
  badgeLetter: string;
  items: LoadItem[];
  total: number;
  practicalMax: number;
  anchorId?: string;
  anchorDuration?: LoadDuration;
}) {
  const fits = total <= practicalMax;
  return (
    <div className="mb-6">
      <div className="flex items-center gap-2 mb-2">
        <div
          className="w-6 h-6 flex items-center justify-center rounded-full text-xs font-black flex-shrink-0"
          style={{ backgroundColor: `${accentColor}20`, color: accentColor }}
        >
          {badgeLetter}
        </div>
        <h3 className="text-sm font-black text-gray-900">{title}</h3>
      </div>
      <div className="border border-gray-200 rounded-xl overflow-hidden">
        {items.map((load) => {
          const isAnchor = load.id === anchorId;
          const dur = anchorDuration && isAnchor ? anchorDuration : null;
          const durInfo = dur ? DURATION_LABEL[dur] : null;
          const hasPeak = load.peakWatts && load.peakWatts * load.qty > lw(load);
          return (
            <div
              key={load.id}
              className="flex items-center gap-3 px-4 py-2.5 border-b border-gray-100 last:border-0"
              style={{ backgroundColor: isAnchor ? "#fff7ed" : "white" }}
            >
              <span className="text-sm text-gray-700 flex-1">{load.label}</span>
              <span className="text-sm font-bold text-gray-900">{fmtW(lw(load))}</span>
              {hasPeak && (
                <span className="text-xs text-[var(--color-warning)] font-semibold">
                  / {fmtW((load.peakWatts ?? load.watts) * load.qty)} peak
                </span>
              )}
              {isAnchor && durInfo ? (
                <span
                  className="text-[9px] px-2 py-0.5 rounded-full font-bold whitespace-nowrap"
                  style={{ backgroundColor: durInfo.bg, color: durInfo.color, border: `1px solid ${durInfo.border}` }}
                >
                  {durInfo.label}
                </span>
              ) : (
                <span className="text-[9px] px-2 py-0.5 rounded-full font-bold bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)] text-[var(--color-success)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]">
                  OK
                </span>
              )}
            </div>
          );
        })}
        <div className="bg-gray-50 px-4 py-2 border-t border-gray-200 flex justify-between items-center">
          <span className="text-xs text-gray-400">Total draw</span>
          <span className={`text-sm font-black ${fits ? "text-[var(--color-success)]" : "text-[var(--color-danger)]"}`}>
            {fmtW(total)} / {fmtW(practicalMax)}
          </span>
        </div>
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function InverterLoadPlanPage() {
  const raw = sessionStorage.getItem("inverterPrintData");
  const data: PrintData | null = safeParseJson(raw, null) as PrintData | null;

  useEffect(() => {
    if (data) setTimeout(() => window.print(), 600);
  }, []);

  const today = new Date().toLocaleDateString("en-AU", {
    day: "numeric", month: "long", year: "numeric",
  });

  if (!data) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <PageSEO
          title="Inverter Load Plan | DIY Off-Grid Advisor"
          description="Printable inverter load plan showing operating modes, smart sizing summary, and what you can run simultaneously on your off-grid inverter."
          keywords="inverter load plan, off-grid inverter sizing, AC load modes"
          ogType="website"
        />
        <div className="text-center">
          <p className="text-gray-500 text-sm mb-2">No load plan data found.</p>
          <p className="text-gray-400 text-xs">Open this page from the Component Wizard inverter step.</p>
        </div>
      </div>
    );
  }

  const {
    voltNum, inverterModel, setupName, practicalMax,
    killerItem, secondItem,
    scenarioACompanions, scenarioATotal,
    scenarioBCombo, scenarioBTotal,
    scenarioCCombo, scenarioCTotal,
    extraModes = [],
    trulySoloItems,
    acLoads, dcLoads,
    realisticContinuous, realisticPeak, recommendedInverterSize,
    killerDuration, savings,
    theoreticalContinuous, theoreticalPeak, theoreticalMinInverter,
  } = data;

  const hasConflicts = killerItem !== null;
  const durInfo = DURATION_LABEL[killerDuration ?? "burst"];
  const savingsPct = theoreticalMinInverter > 0
    ? Math.round((1 - recommendedInverterSize / theoreticalMinInverter) * 100)
    : 0;

  // All modes to render
  const allModes: Array<{
    label: string; accentColor: string; badgeLetter: string;
    items: LoadItem[]; total: number; anchorId?: string; anchorDuration?: LoadDuration;
    offItems?: LoadItem[]; soloItems?: LoadItem[];
  }> = [];

  if (hasConflicts && killerItem) {
    // Mode A
    allModes.push({
      label: `Mode A — Run the ${killerItem.label}`,
      accentColor: "#f97316", badgeLetter: "A",
      items: [killerItem, ...scenarioACompanions],
      total: scenarioATotal,
      anchorId: killerItem.id,
      anchorDuration: killerDuration,
      offItems: (() => {
        const aIds = new Set([killerItem.id, ...scenarioACompanions.map((l) => l.id)]);
        return acLoads.filter((l) => !aIds.has(l.id));
      })(),
    });

    // Mode B
    if (scenarioBCombo.length > 0) {
      const bIds = new Set(scenarioBCombo.map((l) => l.id));
      const soloInB = acLoads.filter(
        (l) => l.id !== killerItem.id && !bIds.has(l.id) && !trulySoloItems.some((s) => s.id === l.id) && lw(l) <= practicalMax
      );
      allModes.push({
        label: `Mode B — Skip the ${killerItem.label}, run more together`,
        accentColor: "#f59e0b", badgeLetter: "B",
        items: scenarioBCombo,
        total: scenarioBTotal,
        soloItems: soloInB,
      });
    }

    // Mode C
    if (secondItem && scenarioCCombo.length > 0) {
      allModes.push({
        label: `Mode C — Run the ${secondItem.label} + others`,
        accentColor: "#10b981", badgeLetter: "C",
        items: scenarioCCombo,
        total: scenarioCTotal,
        anchorId: secondItem.id,
      });
    }

    // Extra modes D, E, F...
    extraModes.forEach((em, i) => {
      const letters = ["D", "E", "F", "G", "H"];
      allModes.push({
        label: `${em.label} — Run the ${em.anchorItem.label} + others`,
        accentColor: "#6366f1", badgeLetter: letters[i] ?? em.label.slice(-1),
        items: em.combo,
        total: em.total,
        anchorId: em.anchorItem.id,
      });
    });
  }

  return (
    <div className="min-h-screen bg-white font-sans">
      <PageSEO
        title="Inverter Load Plan | DIY Off-Grid Advisor"
        description="Printable inverter load plan showing operating modes, smart sizing summary, and what you can run simultaneously on your off-grid inverter."
        keywords="inverter load plan, off-grid inverter sizing, AC load modes"
        ogType="website"
      />
      {/* Print controls */}
      <div className="print:hidden bg-gray-900 text-white px-6 py-3 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <div className="w-5 h-5 flex items-center justify-center">
            <i className="ri-plug-2-line text-[var(--color-warning)]" />
          </div>
          <span className="text-sm font-semibold">Inverter Load Plan — Print Preview</span>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => window.close()}
            className="px-3 py-1.5 text-xs text-white/50 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            Close
          </button>
          <button
            onClick={() => window.print()}
            className="flex items-center gap-2 px-4 py-1.5 bg-[var(--color-warning)] hover:bg-[var(--color-warning)] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <i className="ri-printer-line" /> Print / Save PDF
          </button>
        </div>
      </div>

      <div className="max-w-[800px] mx-auto px-8 py-10 print:px-6 print:py-8">

        {/* ── Header ── */}
        <div className="flex items-start justify-between mb-8 pb-6 border-b-2 border-gray-900">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <i className="ri-plug-2-line text-[var(--color-warning)]" />
              <span className="text-xs font-bold text-[var(--color-warning)] uppercase tracking-widest">Van Life Electrical</span>
            </div>
            <h1 className="text-2xl font-black text-gray-900">Inverter Load Plan</h1>
            <p className="text-sm text-gray-500 mt-1">What you can run on your inverter — and when</p>
          </div>
          <div className="text-right">
            {setupName && <p className="text-sm font-semibold text-gray-700">{setupName}</p>}
            {inverterModel && <p className="text-xs text-gray-500 mt-0.5">{inverterModel}</p>}
            <p className="text-xs text-gray-400 mt-1">{today}</p>
            <div className="mt-2 inline-flex items-center gap-1.5 bg-[var(--color-warning)]/8 border border-[var(--color-warning)]/20 rounded-full px-3 py-1">
              <span className="text-xs font-bold text-[var(--color-warning)]">{voltNum}V System</span>
              <span className="text-xs text-[var(--color-warning)]/60">·</span>
              <span className="text-xs text-[var(--color-warning)]">{fmtW(practicalMax)} max</span>
            </div>
          </div>
        </div>

        {/* ── Smart Sizing Summary ── */}
        <div className="mb-8 rounded-xl border-2 border-gray-900 overflow-hidden">
          <div className="bg-gray-900 px-5 py-3 flex items-center justify-between">
            <span className="text-xs font-bold text-white uppercase tracking-widest">Smart Sizing Summary</span>
            {savings > 0 && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-success)_20%,transparent)] text-[var(--color-success)] border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)]">
                SMART SIZING — saves {fmtW(savings)} vs theoretical
              </span>
            )}
          </div>

          {/* Stat boxes */}
          <div className="grid grid-cols-3 divide-x divide-gray-200 border-b border-gray-200">
            <div className="px-5 py-4">
              <p className="text-[9px] text-gray-400 uppercase tracking-wide font-semibold mb-1">Realistic Continuous</p>
              <p className="text-2xl font-black text-gray-900">{fmtW(realisticContinuous)}</p>
              <p className="text-[10px] text-gray-400 mt-0.5">usage rules applied</p>
            </div>
            <div className="px-5 py-4">
              <p className="text-[9px] text-gray-400 uppercase tracking-wide font-semibold mb-1">Realistic Peak</p>
              <p className="text-2xl font-black text-[var(--color-warning)]">{fmtW(realisticPeak)}</p>
              <p className="text-[10px] text-gray-400 mt-0.5">worst-case startup</p>
            </div>
            <div className="px-5 py-4">
              <p className="text-[9px] text-gray-400 uppercase tracking-wide font-semibold mb-1">Buy This Size</p>
              <p className="text-2xl font-black text-[var(--color-success)]">{fmtW(recommendedInverterSize)}</p>
              <p className="text-[10px] text-gray-400 mt-0.5">next standard size up</p>
            </div>
          </div>

          {/* Theoretical comparison row */}
          <div className="px-5 py-3 bg-gray-50 border-b border-gray-200 flex items-center gap-2">
            <i className="ri-information-line text-gray-400 text-xs flex-shrink-0" />
            <p className="text-xs text-gray-500">
              Theoretical (all loads at once):{" "}
              <span className="font-semibold text-gray-700">{fmtW(theoreticalContinuous)} cont.</span>
              {" "}/ <span className="font-semibold text-gray-700">{fmtW(theoreticalPeak)} peak</span>
              {" "}— would need a{" "}
              <span className="font-bold text-[var(--color-danger)]">{fmtW(theoreticalMinInverter)}</span> inverter
              {savingsPct > 0 && (
                <span className="text-[var(--color-success)] font-semibold"> ({savingsPct}% smaller with smart sizing)</span>
              )}
            </p>
          </div>

          {/* Dominant load context */}
          {killerItem && (
            <div className="px-5 py-3 flex items-start gap-3">
              <div
                className="mt-0.5 text-[9px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap flex-shrink-0"
                style={{ backgroundColor: durInfo.bg, color: durInfo.color, border: `1px solid ${durInfo.border}` }}
              >
                {durInfo.label}
              </div>
              <p className="text-xs text-gray-600 leading-relaxed">
                <span className="font-semibold text-gray-800">{killerItem.label}</span> is your highest-demand load
                {" "}({fmtW(lw(killerItem))} continuous
                {killerItem.peakWatts && killerItem.peakWatts * killerItem.qty > lw(killerItem)
                  ? ` / ${fmtW(killerItem.peakWatts * killerItem.qty)} peak`
                  : ""}).{" "}
                {killerDuration === "burst"
                  ? `It runs briefly (~${Math.round((killerItem.hoursPerDay ?? 0.1) * 60)} min/day) so running near the inverter limit is fine.`
                  : killerDuration === "intermittent"
                  ? "It runs for moderate periods — monitor inverter temperature on longer sessions."
                  : "It runs for extended periods — the inverter is sized carefully to avoid sustained overload."}
              </p>
            </div>
          )}
        </div>

        {/* ── No conflicts — all loads fit ── */}
        {!hasConflicts && (
          <ModeTable
            title="All loads can run simultaneously"
            accentColor="#10b981" badgeLetter="✓"
            items={acLoads} total={acLoads.reduce((s, l) => s + lw(l), 0)}
            practicalMax={practicalMax}
          />
        )}

        {/* ── Operating Modes ── */}
        {hasConflicts && allModes.length > 0 && (
          <div className="mb-6">
            <h2 className="text-base font-black text-gray-900 mb-1">Operating Modes</h2>
            <p className="text-xs text-gray-400 mb-5">
              Not everything can run at once — these modes show how to get everything done safely.
            </p>

            {allModes.map((mode) => (
              <div key={mode.label}>
                <ModeTable
                  title={mode.label}
                  accentColor={mode.accentColor}
                  badgeLetter={mode.badgeLetter}
                  items={mode.items}
                  total={mode.total}
                  practicalMax={practicalMax}
                  anchorId={mode.anchorId}
                  anchorDuration={mode.anchorDuration}
                />

                {/* Must be OFF in this mode */}
                {mode.offItems && mode.offItems.length > 0 && (
                  <div className="mb-5 flex items-start gap-2 bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] rounded-xl px-4 py-3 -mt-3">
                    <i className="ri-close-circle-line text-[var(--color-danger)] mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-[var(--color-danger)] mb-0.5">Must be OFF in this mode:</p>
                      <p className="text-xs text-[var(--color-danger)]">{mode.offItems.map((l) => l.label).join(", ")}</p>
                    </div>
                  </div>
                )}

                {/* Run separately in Mode B */}
                {mode.soloItems && mode.soloItems.length > 0 && (
                  <div className="mb-5 flex items-start gap-2 bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] rounded-xl px-4 py-3 -mt-3">
                    <i className="ri-time-line text-[var(--color-warning)] mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-[var(--color-warning)] mb-1">Run separately (one at a time):</p>
                      <div className="flex flex-wrap gap-2">
                        {mode.soloItems.map((l) => (
                          <span key={l.id} className="text-xs text-[var(--color-warning)] bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] px-2 py-0.5 rounded-full">
                            {l.label} ({fmtW(lw(l))})
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* ── Truly solo / over limit ── */}
        {trulySoloItems.length > 0 && (
          <div className="mb-7">
            <div className="flex items-center gap-2 mb-3">
              <i className="ri-error-warning-fill text-[var(--color-danger)]" />
              <h2 className="text-base font-black text-gray-900">Exceeds system capacity</h2>
            </div>
            <div className="border-2 border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] rounded-xl overflow-hidden">
              {trulySoloItems.map((load) => (
                <div key={load.id} className="flex items-center gap-3 px-4 py-3 border-b border-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] last:border-0 bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]/30">
                  <div className="flex-1">
                    <p className="text-sm text-gray-700">{load.label}</p>
                    <p className="text-[10px] text-[var(--color-danger)] mt-0.5">
                      Exceeds {fmtW(data.headroom)} limit — needs higher voltage or generator
                    </p>
                  </div>
                  <span className="text-sm font-bold text-[var(--color-danger)]">{fmtW(lw(load))}</span>
                  <span className="text-[9px] px-2 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] text-[var(--color-danger)] font-bold border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]">
                    OVER LIMIT
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── Quick Reference ── */}
        <div className="mb-8">
          <h2 className="text-base font-black text-gray-900 mb-4">Quick Reference</h2>
          <div className="grid grid-cols-2 gap-3">
            {allModes.slice(0, 4).map((mode) => (
              <div key={mode.label} className="border border-gray-200 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-2">
                  <div
                    className="w-5 h-5 flex items-center justify-center rounded-full text-[10px] font-black flex-shrink-0"
                    style={{ backgroundColor: `${mode.accentColor}20`, color: mode.accentColor }}
                  >
                    {mode.badgeLetter}
                  </div>
                  <span className="text-xs font-bold text-gray-700 uppercase tracking-wide">{mode.badgeLetter === "✓" ? "All loads" : `Mode ${mode.badgeLetter}`}</span>
                </div>
                <p className="text-xs text-gray-500 leading-relaxed">
                  {mode.items.map((l) => l.label).join(", ")} — {fmtW(mode.total)} total
                </p>
              </div>
            ))}
            {!hasConflicts && (
              <div className="border border-gray-200 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-2">
                  <i className="ri-checkbox-circle-line text-[var(--color-success)] text-sm" />
                  <span className="text-xs font-bold text-gray-700 uppercase tracking-wide">No restrictions</span>
                </div>
                <p className="text-xs text-gray-500 leading-relaxed">All AC loads are compatible — no conflicts detected.</p>
              </div>
            )}
          </div>
        </div>

        {/* ── DC loads note ── */}
        {dcLoads.length > 0 && (
          <div className="mb-8 bg-gray-50 border border-gray-200 rounded-xl p-4">
            <p className="text-xs font-bold text-gray-600 mb-2">DC Loads (battery direct — not through inverter)</p>
            <p className="text-xs text-gray-500 leading-relaxed">
              {dcLoads.map((l) => `${l.label} (${fmtW(lw(l))})`).join(" · ")}
            </p>
            <p className="text-[10px] text-gray-400 mt-1.5">
              These run directly from your battery and do not count toward inverter capacity.
            </p>
          </div>
        )}

        {/* ── Footer ── */}
        <div className="border-t border-gray-200 pt-6 flex items-center justify-between">
          <div>
            <p className="text-xs text-gray-400">Generated by Van Life Electrical · vanlifeelectrical.com.au</p>
            <p className="text-[10px] text-gray-300 mt-0.5">
              For reference only — verify with a qualified auto electrician before installation.
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-gray-400">{today}</p>
            {setupName && <p className="text-xs text-gray-400">{setupName}</p>}
          </div>
        </div>
      </div>

      <style>{`
        @media print {
          @page { margin: 15mm; size: A4; }
          body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .print\\:hidden { display: none !important; }
        }
      `}</style>
    </div>
  );
}
