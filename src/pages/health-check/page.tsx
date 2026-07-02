import { useState, useCallback } from "react";
import PageShell from "@/components/feature/PageShell";
import { ContentHero } from "@/components/feature/HeroShell";
import WattPageIntroBanner from "@/components/feature/WattPageIntroBanner";
import PageSEO from "@/components/base/PageSEO";

interface HealthReading {
  timestamp: string;
  batteryVoltage: number;
  soc: number;
  chargeCurrent: number;
  pvVoltage: number;
  pvCurrent: number;
  loadCurrent: number;
  temp: number;
}

interface HealthResult {
  batteryHealth: number;
  chargingEfficiency: number;
  drawPatterns: string;
  anomalies: string[];
  recommendations: string[];
}

function parseCSV(csv: string): HealthReading[] {
  const lines = csv.trim().split("\n");
  if (lines.length < 2) return [];
  const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
  return lines.slice(1).map((line) => {
    const vals = line.split(",");
    return {
      timestamp: vals[headers.indexOf("timestamp")] ?? new Date().toISOString(),
      batteryVoltage: parseFloat(vals[headers.indexOf("battery_voltage")] ?? "0"),
      soc: parseFloat(vals[headers.indexOf("soc")] ?? "0"),
      chargeCurrent: parseFloat(vals[headers.indexOf("charge_current")] ?? "0"),
      pvVoltage: parseFloat(vals[headers.indexOf("pv_voltage")] ?? "0"),
      pvCurrent: parseFloat(vals[headers.indexOf("pv_current")] ?? "0"),
      loadCurrent: parseFloat(vals[headers.indexOf("load_current")] ?? "0"),
      temp: parseFloat(vals[headers.indexOf("temp")] ?? "0"),
    };
  }).filter((r) => !isNaN(r.batteryVoltage) && r.batteryVoltage > 0);
}

function analyzeHealth(readings: HealthReading[]): HealthResult {
  if (readings.length === 0) {
    return { batteryHealth: 0, chargingEfficiency: 0, drawPatterns: "No data", anomalies: [], recommendations: [] };
  }

  // Battery health: check voltage stability
  const voltages = readings.map((r) => r.batteryVoltage);
  const avgV = voltages.reduce((a, b) => a + b, 0) / voltages.length;
  const minV = Math.min(...voltages);
  const maxV = Math.max(...voltages);
  const vRange = maxV - minV;

  let batteryHealth = 85;
  if (minV < 12.0) batteryHealth -= 15;
  if (vRange > 0.8) batteryHealth -= 10;
  if (avgV < 12.4) batteryHealth -= 10;
  batteryHealth = Math.max(0, Math.min(100, batteryHealth));

  // Charging efficiency: PV power vs charge current
  const pvPowers = readings.map((r) => r.pvVoltage * r.pvCurrent);
  const chargePowers = readings.map((r) => r.batteryVoltage * r.chargeCurrent);
  const avgPv = pvPowers.reduce((a, b) => a + b, 0) / pvPowers.length;
  const avgCharge = chargePowers.reduce((a, b) => a + b, 0) / chargePowers.length;
  const efficiency = avgPv > 0 ? Math.round((avgCharge / avgPv) * 100) : 0;

  // Anomalies
  const anomalies: string[] = [];
  if (minV < 12.0) anomalies.push("Battery voltage dropped below 12.0V — possible deep discharge");
  if (readings.some((r) => r.temp > 45)) anomalies.push("Battery temperature exceeded 45°C — check ventilation");
  if (efficiency < 70) anomalies.push("Charging efficiency below 70% — possible wiring loss or MPPT issue");
  if (readings.some((r) => r.soc > 0 && r.soc < 20)) anomalies.push("SOC dropped below 20% — insufficient solar or excessive loads");

  // Recommendations
  const recommendations: string[] = [];
  if (batteryHealth < 70) recommendations.push("Consider a battery capacity test to verify actual Ah remaining");
  if (efficiency < 70) recommendations.push("Check cable sizing between panels and MPPT — undersized cable causes significant loss");
  if (anomalies.length === 0) recommendations.push("System looks healthy — keep monitoring and log weekly readings");

  // Draw patterns
  const loads = readings.map((r) => r.loadCurrent * r.batteryVoltage);
  const avgLoad = loads.reduce((a, b) => a + b, 0) / loads.length;
  const drawPatterns = avgLoad > 200 ? "High continuous draw detected" : avgLoad > 50 ? "Moderate draw — typical for van builds" : "Low draw — efficient system";

  return { batteryHealth, chargingEfficiency: efficiency, drawPatterns, anomalies, recommendations };
}

export default function HealthCheckPage() {
  const [readings, setReadings] = useState<HealthReading[]>([]);
  const [result, setResult] = useState<HealthResult | null>(null);
  const [parsing, setParsing] = useState(false);

  const handleFileUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParsing(true);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const csv = ev.target?.result as string;
      const parsed = parseCSV(csv);
      setReadings(parsed);
      setResult(analyzeHealth(parsed));
      setParsing(false);
    };
    reader.readAsText(file);
  }, []);

  const handlePaste = useCallback((csv: string) => {
    const parsed = parseCSV(csv);
    setReadings(parsed);
    setResult(analyzeHealth(parsed));
  }, []);

  return (
    <PageShell
      seoTitle="Component Health Checker — Analyse Your Off-Grid System | DIY Off-Grid Advisor"
      seoDescription="Upload monitoring data or paste CSV to analyse battery health, charging efficiency, and detect anomalies in your off-grid system."
      seoKeywords="battery health check, solar system analysis, off-grid monitoring, charging efficiency"
      canonical="/health-check"
      hero={
        <ContentHero
          breadcrumbs={[{ label: "Home", to: "/" }, { label: "Tools" }, { label: "Health Check" }]}
          title="Component Health Checker"
          subtitle="Upload your monitoring export (CSV) or paste data to analyse battery health, charging efficiency, and detect anomalies."
          badge={{ label: "Tool", color: "var(--color-success)", icon: "ri-heart-pulse-line" }}
        />
      }
    >
      <div className="max-w-3xl mx-auto py-8 md:py-12">
          {/* Watt intro */}
          <WattPageIntroBanner pagePath="/health-check" />

          {/* Upload area */}
          {!result && (
            <div className="space-y-4">
              <div className="border-2 border-dashed border-stone-300 rounded-2xl p-8 text-center bg-white">
                <input
                  type="file"
                  accept=".csv,.txt"
                  className="hidden"
                  id="csv-upload"
                  onChange={handleFileUpload}
                />
                <label htmlFor="csv-upload" className="cursor-pointer">
                  <div className="w-14 h-14 flex items-center justify-center rounded-2xl bg-stone-50 mx-auto mb-4">
                    <i className="ri-upload-cloud-line text-stone-400 text-2xl" />
                  </div>
                  <p className="text-sm font-semibold text-stone-700 mb-1">Upload monitoring CSV</p>
                  <p className="text-xs text-stone-400 mb-3">Or drag and drop a file here</p>
                  <span className="text-xs font-semibold text-[var(--color-success)] bg-[var(--color-success)]/10 px-3 py-1.5 rounded-full border border-[var(--color-success)]/20">
                    Browse files
                  </span>
                </label>
              </div>

              <div className="bg-white border border-stone-200 rounded-2xl p-4">
                <p className="text-xs font-semibold text-stone-500 mb-2">Or paste CSV data directly:</p>
                <textarea
                  className="w-full h-32 px-3 py-2 rounded-xl border border-stone-200 text-xs font-mono resize-none"
                  placeholder={`timestamp,battery_voltage,soc,charge_current,pv_voltage,pv_current,load_current,temp
2026-04-01T08:00:00Z,12.8,85,15.2,35.4,5.2,8.5,25
2026-04-01T09:00:00Z,13.1,87,18.5,36.1,6.1,9.2,26`}
                  onChange={(e) => { if (e.target.value.includes("\n") && e.target.value.includes(",")) handlePaste(e.target.value); }}
                />
              </div>
            </div>
          )}

          {parsing && (
            <div className="flex items-center justify-center py-8">
              <i className="ri-loader-4-line animate-spin text-stone-400 text-2xl" />
            </div>
          )}

          {/* Results */}
          {result && (
            <div className="space-y-6">
              <div className="flex items-center justify-between mb-4">
                <p className="text-sm text-stone-400">{readings.length} readings analysed</p>
                <button
                  onClick={() => { setResult(null); setReadings([]); }}
                  className="text-xs font-semibold text-stone-500 hover:text-stone-700"
                >
                  <i className="ri-restart-line mr-1" />Start over
                </button>
              </div>

              {/* Score cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <ScoreCard
                  label="Battery Health"
                  score={result.batteryHealth}
                  color={result.batteryHealth >= 80 ? "var(--color-success)" : result.batteryHealth >= 60 ? "var(--color-warning)" : "var(--color-danger)"}
                  icon="ri-battery-2-charge-line"
                />
                <ScoreCard
                  label="Charging Efficiency"
                  score={result.chargingEfficiency}
                  color={result.chargingEfficiency >= 80 ? "var(--color-success)" : result.chargingEfficiency >= 60 ? "var(--color-warning)" : "var(--color-danger)"}
                  icon="ri-sun-line"
                />
                <ScoreCard
                  label="Draw Pattern"
                  score={result.drawPatterns.includes("Low") ? 90 : result.drawPatterns.includes("Moderate") ? 70 : 50}
                  color={result.drawPatterns.includes("Low") ? "var(--color-success)" : result.drawPatterns.includes("Moderate") ? "var(--color-warning)" : "var(--color-danger)"}
                  icon="ri-plug-2-line"
                />
              </div>

              {/* Anomalies */}
              {result.anomalies.length > 0 && (
                <div className="bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] rounded-xl p-4">
                  <h3 className="text-sm font-bold text-[var(--color-danger)] mb-3 flex items-center gap-2">
                    <i className="ri-error-warning-line" />
                    Anomalies Detected ({result.anomalies.length})
                  </h3>
                  <div className="space-y-2">
                    {result.anomalies.map((a, i) => (
                      <div key={i} className="flex items-start gap-2 text-xs text-[var(--color-danger)]">
                        <span className="font-bold">{i + 1}.</span>
                        {a}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Recommendations */}
              <div className="bg-white border border-stone-200 rounded-xl p-4">
                <h3 className="text-sm font-bold text-stone-800 mb-3 flex items-center gap-2">
                  <i className="ri-lightbulb-line text-[var(--color-warning)]" />
                  Recommendations
                </h3>
                <div className="space-y-2">
                  {result.recommendations.map((r, i) => (
                    <div key={i} className="flex items-start gap-2 text-xs text-stone-600">
                      <span className="font-bold text-stone-400">{i + 1}.</span>
                      {r}
                    </div>
                  ))}
                </div>
              </div>

              {/* CTA */}
              <div className="flex items-center justify-center gap-3">
                <a
                  href="/troubleshooting"
                  className="px-4 py-2.5 rounded-xl bg-stone-800 text-white text-xs font-bold"
                >
                  Troubleshooting Guide
                </a>
                <a
                  href="/support-hub"
                  className="px-4 py-2.5 rounded-xl border border-stone-200 text-stone-600 text-xs font-bold"
                >
                  Book Expert Consult
                </a>
              </div>
            </div>
          )}
        </div>
    </PageShell>
  );
}

function ScoreCard({ label, score, color, icon }: { label: string; score: number; color: string; icon: string }) {
  return (
    <div className="bg-white border border-stone-200 rounded-xl p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: `${color}15` }}>
            <i className={`${icon} text-sm`} style={{ color }} />
          </div>
          <span className="text-xs font-semibold text-stone-500">{label}</span>
        </div>
        <span className="text-lg font-black" style={{ color }}>{score}%</span>
      </div>
      <div className="h-2 rounded-full bg-stone-100 overflow-hidden">
        <div
          className="h-full rounded-full transition-all"
          style={{ width: `${score}%`, background: color }}
        />
      </div>
    </div>
  );
}