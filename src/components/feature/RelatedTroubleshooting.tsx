import { useState } from "react";
import { Link } from "react-router-dom";

// ── Shared issue data (subset of troubleshooting page) ──────────────────────
const ISSUE_MAP: Record<string, { id: number; problem: string; icon: string; color: string; category: string; severity: string; fix: string }[]> = {
  "Fundamentals": [
    { id: 22, problem: "Voltage drop causing poor performance", icon: "ri-flashlight-line", color: "var(--color-build)", category: "wiring", severity: "high", fix: "Measure voltage at both ends of the cable under load. Use the Cable Checker to find the correct cable size." },
    { id: 24, problem: "Hot connection — terminal or cable warm to the touch", icon: "ri-flashlight-line", color: "var(--color-build)", category: "wiring", severity: "high", fix: "Re-torque all connections. If still hot after re-torquing, remake the crimp." },
    { id: 23, problem: "Fuse blowing repeatedly", icon: "ri-flashlight-line", color: "var(--color-build)", category: "wiring", severity: "high", fix: "Measure actual current draw. Compare to fuse rating. Inspect cable run for damage." },
  ],
  "Battery": [
    { id: 6, problem: "Battery not reaching full charge (stuck at 80–90%)", icon: "ri-battery-charge-line", color: "text-[var(--color-success)]", category: "battery", severity: "medium", fix: "Verify charger voltage settings against battery spec sheet. Check for parasitic loads." },
    { id: 7, problem: "Battery voltage dropping rapidly under load", icon: "ri-battery-charge-line", color: "var(--color-success)", category: "battery", severity: "high", fix: "Measure voltage at battery terminals under load. If fine there but low at load, issue is in the cable." },
    { id: 9, problem: "LiFePO4 battery losing capacity faster than expected", icon: "ri-battery-charge-line", color: "var(--color-success)", category: "battery", severity: "medium", fix: "Check charge voltage settings. Verify BMS low-temperature protection is active." },
    { id: 10, problem: "Battery getting hot during charging", icon: "ri-battery-charge-line", color: "var(--color-success)", category: "battery", severity: "high", fix: "Stop charging immediately if hot to touch. Check charge current settings." },
  ],
  "Solar Panels": [
    { id: 1, problem: "MPPT underperforming — less output than expected", icon: "ri-sun-line", color: "text-yellow-400", category: "solar", severity: "medium", fix: "Check cable sizing and shading first. Clean panels. Verify MPPT input voltage is well above battery voltage." },
    { id: 2, problem: "Solar panels producing zero output", icon: "ri-sun-line", color: "var(--color-warning)", category: "solar", severity: "low", fix: "Check MC4 connections first, then fuses, then verify polarity with a multimeter." },
    { id: 3, problem: "Solar output drops dramatically in the afternoon", icon: "ri-sun-line", color: "var(--color-warning)", category: "solar", severity: "medium", fix: "Check for afternoon shading. Verify MPPT and panel temperatures." },
    { id: 4, problem: "MC4 connector arcing or burning smell from solar wiring", icon: "ri-sun-line", color: "var(--color-warning)", category: "solar", severity: "high", fix: "Cover panels immediately to stop current flow. Inspect all MC4 connections. Replace damaged connectors." },
  ],
  "MPPT": [
    { id: 27, problem: "MPPT showing error or fault code", icon: "ri-cpu-line", color: "var(--color-build)", category: "mppt", severity: "medium", fix: "Check the MPPT error code in the manual or app. Victron shows error codes in VictronConnect with explanations." },
    { id: 28, problem: "MPPT output current lower than expected", icon: "ri-cpu-line", color: "var(--color-build)", category: "mppt", severity: "medium", fix: "Check battery SoC. If battery is full, reduced output is correct. Verify array Vmp is well above battery voltage." },
    { id: 37, problem: "MPPT damaged — no display after overvoltage", icon: "ri-cpu-line", color: "var(--color-build)", category: "mppt", severity: "high", fix: "Recalculate cold Voc before replacing. Ensure new controller's max input voltage exceeds cold Voc." },
  ],
  "Cable Sizing": [
    { id: 22, problem: "Voltage drop causing poor performance", icon: "ri-flashlight-line", color: "var(--color-build)", category: "wiring", severity: "high", fix: "Measure voltage at both ends of the cable under load. Use the Cable Checker to find the correct cable size." },
    { id: 24, problem: "Hot connection — terminal or cable warm to the touch", icon: "ri-flashlight-line", color: "var(--color-build)", category: "wiring", severity: "high", fix: "Re-torque all connections. If still hot after re-torquing, remake the crimp." },
  ],
  "Inverter": [
    { id: 12, problem: "Inverter shutting down under load", icon: "ri-plug-2-line", color: "text-[var(--color-accent)]", category: "inverter", severity: "high", fix: "Check battery cable sizing first — most common cause. Measure voltage at inverter DC terminals under load." },
    { id: 13, problem: "Inverter producing AC but appliances not working", icon: "ri-plug-2-line", color: "var(--color-connect)", category: "inverter", severity: "medium", fix: "Verify inverter output voltage and frequency settings. Test with a simple resistive load." },
    { id: 14, problem: "Inverter idle draw draining battery overnight", icon: "ri-plug-2-line", color: "var(--color-connect)", category: "inverter", severity: "medium", fix: "Enable search/eco mode. Turn inverter off when not needed." },
  ],
  "DC-DC": [
    { id: 16, problem: "DC-DC charger not charging (no output)", icon: "ri-car-line", color: "text-[var(--color-warning)]", category: "dcdc", severity: "medium", fix: "Measure input voltage at DC-DC charger with engine running. Should be 13.5–14.8V." },
    { id: 17, problem: "DC-DC charger overheating and throttling", icon: "ri-car-line", color: "var(--color-warning)", category: "dcdc", severity: "medium", fix: "Improve ventilation around the charger. Check input voltage is within spec." },
    { id: 34, problem: "Start battery going flat when leisure battery is charging", icon: "ri-car-line", color: "var(--color-warning)", category: "dcdc", severity: "medium", fix: "Verify DC-DC charger activates only when engine is running. Check alternator output." },
  ],
  "Fuses": [
    { id: 23, problem: "Fuse blowing repeatedly", icon: "ri-flashlight-line", color: "var(--color-build)", category: "wiring", severity: "high", fix: "Measure actual current draw. Compare to fuse rating. Inspect cable run for damage." },
    { id: 24, problem: "Hot connection — terminal or cable warm to the touch", icon: "ri-flashlight-line", color: "var(--color-build)", category: "wiring", severity: "high", fix: "Re-torque all connections. If still hot after re-torquing, remake the crimp." },
  ],
  "Sizing": [
    { id: 1, problem: "MPPT underperforming — less output than expected", icon: "ri-sun-line", color: "text-yellow-400", category: "solar", severity: "medium", fix: "Check cable sizing and shading first. Clean panels. Verify MPPT input voltage is well above battery voltage." },
    { id: 6, problem: "Battery not reaching full charge (stuck at 80–90%)", icon: "ri-battery-charge-line", color: "text-[var(--color-success)]", category: "battery", severity: "medium", fix: "Verify charger voltage settings against battery spec sheet. Check for parasitic loads." },
  ],
  "Troubleshooting": [
    { id: 19, problem: "BMS tripping unexpectedly", icon: "ri-shield-line", color: "var(--color-danger)", category: "bms", severity: "high", fix: "Connect a Bluetooth BMS app to see which protection triggered." },
    { id: 35, problem: "Battery completely dead — BMS won't reconnect", icon: "ri-shield-line", color: "var(--color-danger)", category: "bms", severity: "high", fix: "Check battery voltage. If below 10V (12V system), battery is over-discharged. Follow manufacturer recovery procedure." },
  ],
  "Van": [
    { id: 16, problem: "DC-DC charger not charging (no output)", icon: "ri-car-line", color: "text-[var(--color-warning)]", category: "dcdc", severity: "medium", fix: "Measure input voltage at DC-DC charger with engine running. Should be 13.5–14.8V." },
    { id: 12, problem: "Inverter shutting down under load", icon: "ri-plug-2-line", color: "text-[var(--color-accent)]", category: "inverter", severity: "high", fix: "Check battery cable sizing first — most common cause. Measure voltage at inverter DC terminals under load." },
  ],
};

const SEVERITY_CONFIG = {
  high: { label: "High Priority", color: "var(--color-danger)", bg: "color-mix(in srgb, var(--color-danger) 8%, transparent)", border: "color-mix(in srgb, var(--color-danger) 20%, transparent)", dot: "bg-[var(--color-danger)]" },
  medium: { label: "Medium", color: "var(--color-warning)", bg: "color-mix(in srgb, var(--color-warning) 8%, transparent)", border: "color-mix(in srgb, var(--color-warning) 20%, transparent)", dot: "bg-[var(--color-warning)]" },
  low: { label: "Low", color: "var(--color-success)", bg: "color-mix(in srgb, var(--color-success) 8%, transparent)", border: "color-mix(in srgb, var(--color-success) 20%, transparent)", dot: "bg-[var(--color-success)]" },
};

interface Props {
  tags: string[];
  title?: string;
  maxItems?: number;
}

export default function RelatedTroubleshooting({ tags, title = "Related Troubleshooting Issues", maxItems = 4 }: Props) {
  const [expandedId, setExpandedId] = useState<number | null>(null);

  // Collect unique issues matching the tags, preserving order by severity
  const seen = new Set<number>();
  const issues: typeof ISSUE_MAP[string] = [];
  for (const tag of tags) {
    const tagIssues = ISSUE_MAP[tag] ?? [];
    for (const issue of tagIssues) {
      if (!seen.has(issue.id)) {
        seen.add(issue.id);
        issues.push(issue);
      }
    }
  }

  // Sort: high first, then medium, then low
  const severityOrder = { high: 0, medium: 1, low: 2 };
  const sorted = [...issues].sort(
    (a, b) => (severityOrder[a.severity as keyof typeof severityOrder] ?? 2) - (severityOrder[b.severity as keyof typeof severityOrder] ?? 2)
  );

  const displayed = sorted.slice(0, maxItems);

  if (displayed.length === 0) return null;

  return (
    <div className="my-8 bg-[#141414] border border-white/8 rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 flex items-center justify-center bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] rounded-xl border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]">
            <i className="ri-tools-line text-[var(--color-danger)] text-sm" />
          </div>
          <div>
            <p className="text-sm font-bold text-white">{title}</p>
            <p className="text-[10px] text-white/30 mt-0.5">Common issues related to what you just read</p>
          </div>
        </div>
        <Link
          to="/troubleshooting"
          className="flex items-center gap-1.5 text-xs text-white/35 hover:text-[var(--color-danger)] transition-colors cursor-pointer whitespace-nowrap"
        >
          View all <i className="ri-arrow-right-line text-xs" />
        </Link>
      </div>

      {/* Issue list */}
      <div className="divide-y divide-white/5">
        {displayed.map((issue) => {
          const sev = SEVERITY_CONFIG[issue.severity as keyof typeof SEVERITY_CONFIG];
          const isOpen = expandedId === issue.id;
          return (
            <div key={issue.id}>
              <button
                onClick={() => setExpandedId(isOpen ? null : issue.id)}
                className="w-full flex items-center gap-4 px-5 py-3.5 text-left hover:bg-white/[0.02] transition-colors cursor-pointer group"
              >
                {/* Severity dot */}
                <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: sev.color }} />

                {/* Icon */}
                <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: sev.bg, border: `1px solid ${sev.border}` }}>
                  <i className={`${issue.icon} text-xs`} style={{ color: issue.color }} />
                </div>

                {/* Text */}
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-white/80 group-hover:text-white transition-colors leading-snug">{issue.problem}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className={`text-[9px] font-bold uppercase tracking-wider`} style={{ color: sev.color }}>{sev.label}</span>
                    <span className="text-[9px] text-white/20 capitalize">{issue.category}</span>
                  </div>
                </div>

                {/* Expand arrow */}
                <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
                  <i className={`text-white/25 text-xs transition-transform group-hover:text-white/50 ${isOpen ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"}`} />
                </div>
              </button>

              {/* Expanded fix */}
              {isOpen && (
                <div className="px-5 pb-4 border-t border-white/5 bg-white/[0.01]">
                  <div className="flex items-start gap-3 pt-3">
                    <div className="w-6 h-6 flex items-center justify-center bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] rounded-lg flex-shrink-0 mt-0.5">
                      <i className="ri-lightbulb-line text-[var(--color-success)] text-xs" />
                    </div>
                    <div className="flex-1">
                      <p className="text-[10px] font-bold text-[var(--color-success)] uppercase tracking-wider mb-1">Quick Fix</p>
                      <p className="text-xs text-white/50 leading-relaxed">{issue.fix}</p>
                    </div>
                    <Link
                      to="/troubleshooting"
                      className="flex items-center gap-1 text-[10px] text-[var(--color-danger)] hover:text-[color-mix(in_srgb,var(--color-danger)_70%,transparent)] transition-colors cursor-pointer whitespace-nowrap flex-shrink-0 mt-0.5"
                    >
                      Full diagnosis <i className="ri-arrow-right-line text-[10px]" />
                    </Link>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer */}
      <div className="px-5 py-3 border-t border-white/5 flex items-center justify-between">
        <p className="text-[10px] text-white/20">
          {sorted.length > maxItems ? `${sorted.length - maxItems} more issues on the troubleshooting page` : "Click any issue to see the quick fix"}
        </p>
        <Link
          to="/troubleshooting"
          className="flex items-center gap-1.5 text-xs font-semibold text-[var(--color-danger)] hover:text-[color-mix(in_srgb,var(--color-danger)_70%,transparent)] transition-colors cursor-pointer whitespace-nowrap"
        >
          Open Troubleshooting Guide <i className="ri-arrow-right-line text-xs" />
        </Link>
      </div>
    </div>
  );
}
