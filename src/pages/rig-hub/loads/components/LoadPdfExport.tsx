/**
 * LoadPdfExport — C2
 *
 * Rich PDF export with hardware specs, solar data, load breakdowns,
 * SOC projection, and concurrent warnings.
 */

import { useMemo } from "react";
import { LoadItem, SavedLoadProfile } from "@/pages/rig-hub/loads/data";
import { calcDailyWh } from "@/pages/rig-hub/loads/lib/concurrentWarnings";

interface HardwareSpec {
  batteryAh: number | null;
  batteryVoltage: number | null;
  solarWatts: number | null;
  inverterWatts: number | null;
}

interface Props {
  profile: SavedLoadProfile;
  setupName: string;
  setupType: string;
  voltage: number;
  color: string;
  hardware: HardwareSpec;
  avgSunHours: number | null;
  autonomyDays: number;
  onClose: () => void;
}

function formatWh(wh: number): string {
  return wh >= 1000 ? `${(wh / 1000).toFixed(2)}kWh` : `${Math.round(wh)}Wh`;
}

function buildPdfHtml(
  profile: SavedLoadProfile,
  setupName: string,
  setupType: string,
  voltage: number,
  color: string,
  hardware: HardwareSpec,
  avgSunHours: number | null,
  autonomyDays: number,
): string {
  const dcLoads = profile.dcLoads.filter((l) => l.enabled);
  const acLoads = profile.acLoads.filter((l) => l.enabled);
  const totalDcWh = dcLoads.reduce((s, l) => s + calcDailyWh(l), 0);
  const totalAcWh = acLoads.reduce((s, l) => s + calcDailyWh(l), 0);
  const totalWh = totalDcWh + totalAcWh;
  const batteryWh = (hardware.batteryAh ?? 0) * (hardware.batteryVoltage ?? voltage);
  const usableBatteryWh = batteryWh * 0.8;
  const solarDailyWh = (hardware.solarWatts ?? 0) * (avgSunHours ?? 4);
  const autonomyHours = usableBatteryWh > 0 && totalWh > 0 ? (usableBatteryWh / totalWh) * 24 : 0;
  const solarSurplus = solarDailyWh - totalWh;

  const loadRow = (l: LoadItem, type: string) => {
    const wh = calcDailyWh(l);
    const pct = totalWh > 0 ? ((wh / totalWh) * 100).toFixed(1) : "0";
    return `
      <tr>
        <td style="padding:6px 10px;border-bottom:1px solid #f0ece4;font-size:12px;color:#1c2b1e;">${l.label}</td>
        <td style="padding:6px 10px;border-bottom:1px solid #f0ece4;font-size:12px;color:#6b7c6e;text-align:center;">${type}</td>
        <td style="padding:6px 10px;border-bottom:1px solid #f0ece4;font-size:12px;color:#6b7c6e;text-align:center;">${l.watts}W</td>
        <td style="padding:6px 10px;border-bottom:1px solid #f0ece4;font-size:12px;color:#6b7c6e;text-align:center;">${l.hoursPerDay}h</td>
        <td style="padding:6px 10px;border-bottom:1px solid #f0ece4;font-size:12px;color:#6b7c6e;text-align:center;">${l.qty}</td>
        <td style="padding:6px 10px;border-bottom:1px solid #f0ece4;font-size:12px;font-weight:600;color:#1c2b1e;text-align:right;">${formatWh(wh)}</td>
        <td style="padding:6px 10px;border-bottom:1px solid #f0ece4;font-size:11px;color:#a0b0a4;text-align:right;">${pct}%</td>
      </tr>
    `;
  };

  const allLoadRows = [
    ...dcLoads.map((l) => loadRow(l, "DC")),
    ...acLoads.map((l) => loadRow(l, "AC")),
  ].join("");

  const statCard = (label: string, value: string, sub: string, accent: string) => `
    <div style="flex:1;min-width:120px;background:#faf8f4;border:1px solid #e8e3da;border-radius:10px;padding:12px 14px;">
      <div style="font-size:10px;font-weight:700;color:#a0b0a4;text-transform:uppercase;letter-spacing:0.08em;margin-bottom:4px;">${label}</div>
      <div style="font-size:18px;font-weight:800;color:${accent};">${value}</div>
      <div style="font-size:10px;color:#a0b0a4;margin-top:2px;">${sub}</div>
    </div>
  `;

  const hwRow = (label: string, value: string) => `
    <tr>
      <td style="padding:5px 10px;font-size:12px;color:#6b7c6e;border-bottom:1px solid #f0ece4;">${label}</td>
      <td style="padding:5px 10px;font-size:12px;font-weight:600;color:#1c2b1e;text-align:right;border-bottom:1px solid #f0ece4;">${value}</td>
    </tr>
  `;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${setupName} — Load Report</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Inter', sans-serif; background: #fff; color: #1c2b1e; padding: 32px; max-width: 900px; margin: 0 auto; }
    @media print {
      body { padding: 16px; }
      .no-print { display: none !important; }
    }
    table { width: 100%; border-collapse: collapse; }
    th { background: #f5f2ec; padding: 8px 10px; font-size: 10px; font-weight: 700; color: #a0b0a4; text-transform: uppercase; letter-spacing: 0.08em; text-align: left; }
    th:last-child, th:nth-last-child(2) { text-align: right; }
    th:nth-child(3), th:nth-child(4), th:nth-child(5) { text-align: center; }
  </style>
</head>
<body>
  <!-- Header -->
  <div style="display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:28px;padding-bottom:20px;border-bottom:2px solid ${color};">
    <div>
      <div style="font-size:10px;font-weight:700;color:${color};text-transform:uppercase;letter-spacing:0.1em;margin-bottom:4px;">Load Report</div>
      <h1 style="font-size:24px;font-weight:800;color:#1c2b1e;margin-bottom:4px;">${setupName}</h1>
      <p style="font-size:13px;color:#6b7c6e;">${profile.name} · ${setupType} · ${voltage}V system</p>
    </div>
    <div style="text-align:right;">
      <div style="font-size:10px;color:#a0b0a4;">Generated</div>
      <div style="font-size:12px;font-weight:600;color:#1c2b1e;">${new Date().toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" })}</div>
      <div style="font-size:10px;color:#a0b0a4;margin-top:4px;">DIY Off-Grid Advisor</div>
    </div>
  </div>

  <!-- Summary stats -->
  <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:24px;">
    ${statCard("Total Daily Load", formatWh(totalWh), "All enabled loads", color)}
    ${statCard("DC Energy", formatWh(totalDcWh), `${dcLoads.length} loads`, "#2d6a4f")}
    ${statCard("AC Energy", formatWh(totalAcWh), `${acLoads.length} loads`, "#e8a020")}
    ${batteryWh > 0 ? statCard("Battery Capacity", formatWh(batteryWh), `${hardware.batteryAh}Ah × ${hardware.batteryVoltage ?? voltage}V`, "#6366f1") : ""}
    ${solarDailyWh > 0 ? statCard("Solar Daily Yield", formatWh(solarDailyWh), `${hardware.solarWatts}W × ${avgSunHours ?? 4}h`, "#f59e0b") : ""}
  </div>

  <!-- Hardware + Energy Balance side by side -->
  <div style="display:flex;gap:16px;margin-bottom:24px;">
    <!-- Hardware specs -->
    ${(hardware.batteryAh || hardware.solarWatts || hardware.inverterWatts) ? `
    <div style="flex:1;border:1px solid #e8e3da;border-radius:10px;overflow:hidden;">
      <div style="background:#f5f2ec;padding:10px 14px;font-size:10px;font-weight:700;color:#a0b0a4;text-transform:uppercase;letter-spacing:0.08em;">Hardware Specs</div>
      <table>
        ${hardware.batteryAh ? hwRow("Battery Capacity", `${hardware.batteryAh}Ah @ ${hardware.batteryVoltage ?? voltage}V = ${formatWh(batteryWh)}`) : ""}
        ${hardware.batteryAh ? hwRow("Usable Capacity (80%)", formatWh(usableBatteryWh)) : ""}
        ${hardware.solarWatts ? hwRow("Solar Array", `${hardware.solarWatts}W`) : ""}
        ${avgSunHours ? hwRow("Avg Sun Hours", `${avgSunHours}h/day`) : ""}
        ${hardware.inverterWatts ? hwRow("Inverter Rating", `${hardware.inverterWatts}W`) : ""}
        ${hwRow("System Voltage", `${voltage}V`)}
        ${hwRow("Autonomy Target", `${autonomyDays} day${autonomyDays !== 1 ? "s" : ""}`)}
      </table>
    </div>
    ` : ""}

    <!-- Energy balance -->
    <div style="flex:1;border:1px solid #e8e3da;border-radius:10px;overflow:hidden;">
      <div style="background:#f5f2ec;padding:10px 14px;font-size:10px;font-weight:700;color:#a0b0a4;text-transform:uppercase;letter-spacing:0.08em;">Energy Balance</div>
      <table>
        ${hwRow("Daily Load", formatWh(totalWh))}
        ${solarDailyWh > 0 ? hwRow("Solar Yield", formatWh(solarDailyWh)) : ""}
        ${solarDailyWh > 0 ? hwRow("Solar Surplus / Deficit", `${solarSurplus >= 0 ? "+" : ""}${formatWh(solarSurplus)}`) : ""}
        ${usableBatteryWh > 0 && totalWh > 0 ? hwRow("Battery Autonomy", `${autonomyHours.toFixed(1)}h (${(autonomyHours / 24).toFixed(1)} days)`) : ""}
        ${usableBatteryWh > 0 && totalWh > 0 ? hwRow("Autonomy Target Met", autonomyHours / 24 >= autonomyDays ? "Yes ✓" : `No — need ${formatWh(totalWh * autonomyDays)} usable`) : ""}
      </table>
    </div>
  </div>

  <!-- Load breakdown table -->
  <div style="border:1px solid #e8e3da;border-radius:10px;overflow:hidden;margin-bottom:24px;">
    <div style="background:#f5f2ec;padding:10px 14px;font-size:10px;font-weight:700;color:#a0b0a4;text-transform:uppercase;letter-spacing:0.08em;">
      Load Breakdown — ${dcLoads.length + acLoads.length} Enabled Loads
    </div>
    <table>
      <thead>
        <tr>
          <th>Load</th>
          <th style="text-align:center;">Type</th>
          <th style="text-align:center;">Watts</th>
          <th style="text-align:center;">Hours/Day</th>
          <th style="text-align:center;">Qty</th>
          <th style="text-align:right;">Daily Wh</th>
          <th style="text-align:right;">% of Total</th>
        </tr>
      </thead>
      <tbody>
        ${allLoadRows}
        <tr style="background:#f5f2ec;">
          <td colspan="5" style="padding:8px 10px;font-size:12px;font-weight:700;color:#1c2b1e;">Total</td>
          <td style="padding:8px 10px;font-size:13px;font-weight:800;color:${color};text-align:right;">${formatWh(totalWh)}</td>
          <td style="padding:8px 10px;font-size:11px;color:#a0b0a4;text-align:right;">100%</td>
        </tr>
      </tbody>
    </table>
  </div>

  <!-- Top consumers -->
  <div style="border:1px solid #e8e3da;border-radius:10px;overflow:hidden;margin-bottom:24px;">
    <div style="background:#f5f2ec;padding:10px 14px;font-size:10px;font-weight:700;color:#a0b0a4;text-transform:uppercase;letter-spacing:0.08em;">Top 5 Energy Consumers</div>
    <div style="padding:14px;">
      ${[...dcLoads, ...acLoads]
        .sort((a, b) => calcDailyWh(b) - calcDailyWh(a))
        .slice(0, 5)
        .map((l, i) => {
          const wh = calcDailyWh(l);
          const pct = totalWh > 0 ? (wh / totalWh) * 100 : 0;
          return `
            <div style="margin-bottom:10px;">
              <div style="display:flex;justify-content:space-between;margin-bottom:3px;">
                <span style="font-size:12px;font-weight:600;color:#1c2b1e;">${i + 1}. ${l.label}</span>
                <span style="font-size:12px;font-weight:700;color:${color};">${formatWh(wh)} (${pct.toFixed(1)}%)</span>
              </div>
              <div style="height:6px;background:#f0ece4;border-radius:3px;overflow:hidden;">
                <div style="height:100%;width:${pct}%;background:${color};border-radius:3px;"></div>
              </div>
            </div>
          `;
        }).join("")}
    </div>
  </div>

  <!-- Footer -->
  <div style="border-top:1px solid #e8e3da;padding-top:16px;display:flex;justify-content:space-between;align-items:center;">
    <p style="font-size:10px;color:#a0b0a4;">Generated by DIY Off-Grid Advisor · diysolaradvisor.com.au</p>
    <p style="font-size:10px;color:#a0b0a4;">${new Date().toISOString().split("T")[0]}</p>
  </div>

  <div class="no-print" style="margin-top:24px;text-align:center;">
    <button onclick="window.print()" style="background:${color};color:#fff;border:none;padding:10px 24px;border-radius:8px;font-size:13px;font-weight:700;cursor:pointer;">Print / Save as PDF</button>
  </div>
</body>
</html>`;
}

export function openLoadPdfWindow(props: Omit<Props, "onClose">): void {
  const html = buildPdfHtml(
    props.profile,
    props.setupName,
    props.setupType,
    props.voltage,
    props.color,
    props.hardware,
    props.avgSunHours,
    props.autonomyDays,
  );
  const win = window.open("", "_blank");
  if (!win) return;
  win.document.write(html);
  win.document.close();
}

export default function LoadPdfExport({ profile, setupName, setupType, voltage, color, hardware, avgSunHours, autonomyDays, onClose }: Props) {
  const dcLoads = profile.dcLoads.filter((l) => l.enabled);
  const acLoads = profile.acLoads.filter((l) => l.enabled);
  const totalDcWh = useMemo(() => dcLoads.reduce((s, l) => s + calcDailyWh(l), 0), [dcLoads]);
  const totalAcWh = useMemo(() => acLoads.reduce((s, l) => s + calcDailyWh(l), 0), [acLoads]);
  const totalWh = totalDcWh + totalAcWh;
  const batteryWh = (hardware.batteryAh ?? 0) * (hardware.batteryVoltage ?? voltage);
  const solarDailyWh = (hardware.solarWatts ?? 0) * (avgSunHours ?? 4);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-[#1a1a1a] border border-white/15 rounded-2xl w-full max-w-lg p-5 shadow-2xl">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 flex items-center justify-center rounded-xl bg-white/5 border border-white/10">
            <i className="ri-file-pdf-line text-white/60 text-lg" />
          </div>
          <div>
            <p className="text-sm font-bold text-white">Export Load Report</p>
            <p className="text-xs text-white/40">Rich PDF with hardware specs and energy analysis</p>
          </div>
          <button onClick={onClose} className="ml-auto w-7 h-7 flex items-center justify-center rounded-lg text-white/30 hover:text-white/60 transition-colors cursor-pointer">
            <i className="ri-close-line text-sm" />
          </button>
        </div>

        {/* Preview summary */}
        <div className="grid grid-cols-2 gap-2 mb-4">
          <div className="bg-white/[0.03] border border-white/8 rounded-xl p-3">
            <p className="text-[10px] text-white/30 uppercase tracking-wider mb-1">Total Load</p>
            <p className="text-base font-bold" style={{ color }}>{formatWh(totalWh)}/day</p>
            <p className="text-[10px] text-white/25">{dcLoads.length + acLoads.length} enabled loads</p>
          </div>
          <div className="bg-white/[0.03] border border-white/8 rounded-xl p-3">
            <p className="text-[10px] text-white/30 uppercase tracking-wider mb-1">Battery</p>
            <p className="text-base font-bold text-white">{batteryWh > 0 ? formatWh(batteryWh) : "—"}</p>
            <p className="text-[10px] text-white/25">{hardware.batteryAh ? `${hardware.batteryAh}Ah` : "Not configured"}</p>
          </div>
          <div className="bg-white/[0.03] border border-white/8 rounded-xl p-3">
            <p className="text-[10px] text-white/30 uppercase tracking-wider mb-1">Solar Yield</p>
            <p className="text-base font-bold text-white">{solarDailyWh > 0 ? formatWh(solarDailyWh) : "—"}</p>
            <p className="text-[10px] text-white/25">{hardware.solarWatts ? `${hardware.solarWatts}W array` : "Not configured"}</p>
          </div>
          <div className="bg-white/[0.03] border border-white/8 rounded-xl p-3">
            <p className="text-[10px] text-white/30 uppercase tracking-wider mb-1">Inverter</p>
            <p className="text-base font-bold text-white">{hardware.inverterWatts ? `${hardware.inverterWatts}W` : "—"}</p>
            <p className="text-[10px] text-white/25">{hardware.inverterWatts ? "Configured" : "Not configured"}</p>
          </div>
        </div>

        {/* What's included */}
        <div className="bg-white/[0.02] border border-white/8 rounded-xl p-3 mb-4">
          <p className="text-[10px] font-bold text-white/30 uppercase tracking-wider mb-2">Report Includes</p>
          <div className="grid grid-cols-2 gap-1">
            {[
              "Full load breakdown table",
              "Hardware specs summary",
              "Energy balance analysis",
              "Top 5 energy consumers",
              "Battery autonomy calc",
              "Solar surplus/deficit",
            ].map((item) => (
              <div key={item} className="flex items-center gap-1.5">
                <i className="ri-check-line text-[var(--color-success)] text-[10px]" />
                <span className="text-[11px] text-white/50">{item}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex gap-2">
          <button onClick={onClose} className="flex-1 px-4 py-2.5 rounded-xl text-xs font-semibold text-white/50 border border-white/10 hover:border-white/20 transition-all cursor-pointer">
            Cancel
          </button>
          <button
            onClick={() => {
              openLoadPdfWindow({ profile, setupName, setupType, voltage, color, hardware, avgSunHours, autonomyDays });
              onClose();
            }}
            className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white transition-all cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: color }}
          >
            <i className="ri-file-pdf-line" />
            Open PDF Report
          </button>
        </div>
      </div>
    </div>
  );
}