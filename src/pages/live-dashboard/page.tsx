import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import PageShell from "@/components/feature/PageShell";
import PageSEO from "@/components/base/PageSEO";
import { useAuth } from "@/contexts/AuthContext";
import { useGuestMonitoring } from "@/hooks/useGuestMonitoring";
import { useLiveMonitoring } from "@/hooks/useLiveMonitoring";
import { useMonitoringAnomalies } from "@/hooks/useMonitoringAnomalies";
import { loadAllSystemsAsync, getActiveSystemId, SYSTEM_TYPE_META, getDisplayName, deriveExistingComponents, type OffGridSystem, loadLocationProfilesAsync, type LocationProfile } from "@/lib/systemData";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/contexts/ToastContext";
import BatteryDrainPrediction from "@/components/feature/BatteryDrainPrediction";
import DarkMonitorDashboard from "@/components/feature/DarkMonitorDashboard";
import PredictiveMaintenancePanel from "@/components/feature/PredictiveMaintenancePanel";
import { useRigSolarForecast } from "@/hooks/useRigSolarForecast";
import FeatureTasteStrip from "@/components/feature/FeatureTasteStrip";
import type { GuestCredentials } from "@/lib/guestMonitoring";
import { loadAllLoadProfilesAsync } from "@/pages/rig-hub/loads/data";
import type { SavedLoadProfile } from "@/pages/rig-hub/loads/data";

// ── Raw API Debugger Modal ──────────────────────────────────────────
function RawDebuggerModal({
  data,
  onClose,
  loading,
}: {
  data: unknown;
  onClose: () => void;
  loading: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [expandAll, setExpandAll] = useState(false);

  const jsonStr = useMemo(() => {
    try {
      return JSON.stringify(data, null, 2);
    } catch {
      return "Error: Could not serialize data";
    }
  }, [data]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(jsonStr);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard failed
    }
  };

  // Extract structured data for better display
  const rawData = data as Record<string, unknown> | null;
  const hub = rawData?.hub as Record<string, unknown> | undefined;
  const allDevices = rawData?.allDevices as Array<Record<string, unknown>> | undefined;
  const deviceProbes = rawData?.deviceProbes as Array<Record<string, unknown>> | undefined;
  const probes = rawData?.probes as Array<Record<string, unknown>> | undefined;
  const historicalAttempts = rawData?.historicalAttempts as Array<Record<string, unknown>> | undefined;

  const renderDeviceCard = (device: Record<string, unknown>, idx: number) => {
    const name = String(device.name ?? device.category ?? `Device ${idx + 1}`);
    const deviceId = String(device.deviceId ?? "?");
    const online = String(device.onlineStatus ?? "");
    const isError = device.error && String(device.error).length > 0;
    const readings = device.readings as Record<string, unknown> | undefined;
    const datamap = device.datamap;

    return (
      <div key={idx} className="rounded-xl border overflow-hidden mb-3" style={{ background: "#1a1a1a", borderColor: "#333" }}>
        <div className="flex items-center gap-2 px-4 py-3 border-b" style={{ borderColor: "#333" }}>
          <div className="w-2 h-2 rounded-full" style={{ background: isError ? "#f43f5e" : online.toLowerCase() === "online" ? "#22c55e" : "#666" }} />
          <span className="text-xs font-bold text-white">{name}</span>
          <span className="text-[10px] font-mono text-gray-500 ml-auto">{deviceId}</span>
        </div>
        <div className="px-4 py-3">
          {isError && (
            <p className="text-[11px] font-mono mb-2" style={{ color: "#f43f5e" }}>Error: {String(device.error)}</p>
          )}
          {readings && Object.keys(readings).length > 0 && (
            <div className="mb-2">
              <p className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "#888" }}>Latest Readings</p>
              <div className="grid grid-cols-2 gap-1">
                {Object.entries(readings).map(([k, v]) => (
                  <div key={k} className="flex items-center gap-2 text-[10px] font-mono">
                    <span className="text-gray-500 truncate flex-1">{k}</span>
                    <span className="text-white flex-shrink-0">{String(v)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {datamap && (
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "#888" }}>Datamap</p>
              <pre className="text-[10px] font-mono overflow-x-auto whitespace-pre-wrap" style={{ color: "#ccc" }}>
                {JSON.stringify(datamap, null, 2)}
              </pre>
            </div>
          )}
          {!readings && !datamap && !isError && (
            <p className="text-[11px] font-mono" style={{ color: "#666" }}>No data available</p>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.85)" }}>
      <div className="w-full max-w-4xl max-h-[90vh] rounded-2xl overflow-hidden flex flex-col" style={{ background: "#111" }}>
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: "#333" }}>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "#E8651A20" }}>
              <i className="ri-terminal-line text-sm" style={{ color: "#E8651A" }} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Renogy API Diagnostic Probe</h3>
              <p className="text-[10px] text-gray-500">Raw device tree, latest readings, and datamap schemas</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap transition-all"
              style={{ background: "#222", color: "#ccc", border: "1px solid #333" }}
            >
              <i className={`${copied ? "ri-check-line" : "ri-clipboard-line"} text-[11px]`} />
              {copied ? "Copied" : "Copy JSON"}
            </button>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-400 cursor-pointer transition-all hover:text-white"
              style={{ background: "#222" }}
            >
              <i className="ri-close-line text-sm" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4">
          {loading ? (
            <div className="flex items-center justify-center py-12 gap-2">
              <i className="ri-loader-4-line animate-spin text-sm" style={{ color: "#888" }} />
              <span className="text-sm text-gray-500">Probing Renogy API...</span>
            </div>
          ) : !rawData ? (
            <div className="text-center py-12">
              <i className="ri-error-warning-line text-2xl mb-2" style={{ color: "#666" }} />
              <p className="text-sm text-gray-500">No data available. Try refreshing.</p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {/* Hub info */}
              {hub && (
                <div className="rounded-xl border p-4" style={{ background: "#1a1a1a", borderColor: "#333" }}>
                  <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "#888" }}>Hub</p>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-[10px] font-mono">
                    <div><span className="text-gray-500">deviceId:</span> <span className="text-white">{String(hub.deviceId ?? "?")}</span></div>
                    <div><span className="text-gray-500">name:</span> <span className="text-white">{String(hub.name ?? "?")}</span></div>
                    <div><span className="text-gray-500">category:</span> <span className="text-white">{String(hub.category ?? "?")}</span></div>
                    <div><span className="text-gray-500">online:</span> <span className="text-white">{String(hub.onlineStatus ?? "?")}</span></div>
                    <div><span className="text-gray-500">firmware:</span> <span className="text-white">{String(hub.firmware ?? "?")}</span></div>
                    <div><span className="text-gray-500">sku:</span> <span className="text-white">{String(hub.sku ?? "?")}</span></div>
                  </div>
                </div>
              )}

              {/* Device tree */}
              {(deviceProbes || probes) && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "#888" }}>
                      Devices ({(deviceProbes || probes)?.length ?? 0})
                    </p>
                    <button
                      onClick={() => setExpandAll(!expandAll)}
                      className="text-[10px] font-bold cursor-pointer"
                      style={{ color: "#E8651A" }}
                    >
                      {expandAll ? "Collapse All" : "Expand All"}
                    </button>
                  </div>
                  {(deviceProbes || probes || []).map((d, i) => renderDeviceCard(d, i))}
                </div>
              )}

              {/* Historical attempts */}
              {historicalAttempts && historicalAttempts.length > 0 && (
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "#888" }}>Historical Data Attempts</p>
                  {historicalAttempts.map((h, i) => (
                    <div key={i} className="rounded-xl border p-3 mb-2" style={{ background: "#1a1a1a", borderColor: "#333" }}>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[10px] font-bold text-white">{String(h.deviceName ?? h.deviceId ?? "?")}</span>
                        <span className="text-[10px] font-mono text-gray-500">{String(h.endpoint ?? "?")}</span>
                        {h.error ? (
                          <span className="text-[10px] font-mono" style={{ color: "#f43f5e" }}>Error</span>
                        ) : (
                          <span className="text-[10px] font-mono" style={{ color: "#22c55e" }}>Success</span>
                        )}
                      </div>
                      {h.error && (
                        <p className="text-[10px] font-mono" style={{ color: "#f43f5e" }}>{String(h.error)}</p>
                      )}
                      {h.data && (
                        <pre className="text-[10px] font-mono overflow-x-auto whitespace-pre-wrap mt-1" style={{ color: "#ccc" }}>
                          {JSON.stringify(h.data, null, 2)}
                        </pre>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* All devices list (auth mode) */}
              {allDevices && allDevices.length > 0 && (
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "#888" }}>Full Device List</p>
                  <pre className="text-[10px] font-mono overflow-x-auto whitespace-pre-wrap p-3 rounded-xl" style={{ background: "#1a1a1a", color: "#ccc", border: "1px solid #333" }}>
                    {JSON.stringify(allDevices, null, 2)}
                  </pre>
                </div>
              )}

              {/* Full raw JSON (fallback) */}
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "#888" }}>Complete Raw Response</p>
                <pre className="text-[10px] font-mono overflow-x-auto whitespace-pre-wrap p-3 rounded-xl" style={{ background: "#1a1a1a", color: "#ccc", border: "1px solid #333" }}>
                  {jsonStr}
                </pre>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Theme Constants ──────────────────────────────────────────────────
const BG_PAGE = "#f8f7f4";
const BG_CARD = "#ffffff";
const BORDER_CARD = "#e5e2dc";
const LABEL_TEXT = "#a8a399";
const VALUE_TEXT = "#3d3b36";
const GREEN_VALUE = "#5a8a5a";

// ── Guest Connect Card ──────────────────────────────────────────────────
function GuestConnectCard({ onConnect }: { onConnect: (creds: GuestCredentials) => Promise<void> }) {
  const [accessKey, setAccessKey] = useState("");
  const [secretKey, setSecretKey] = useState("");
  const [deviceId, setDeviceId] = useState("");
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; error?: string; soc?: number | null } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const allFilled = accessKey.trim().length > 0 && secretKey.trim().length > 0;

  const handleTest = async () => {
    if (!allFilled) return;
    setTesting(true);
    setTestResult(null);
    setError(null);
    try {
      const { data, error: invokeError } = await supabase.functions.invoke("fetch-monitoring-data-guest", {
        body: {
          provider: "renogy_one",
          renogy_access_key: accessKey.trim(),
          renogy_secret_key: secretKey.trim(),
          renogy_device_id: deviceId.trim() || undefined,
        },
      });
      if (invokeError || !data?.success) {
        const msg = data?.error ?? invokeError?.message ?? "Could not connect to Renogy API";
        setTestResult({ success: false, error: msg });
      } else {
        setTestResult({ success: true, soc: data.reading?.soc_percent ?? null });
      }
    } catch (e) {
      setTestResult({ success: false, error: e instanceof Error ? e.message : "Unknown error" });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async () => {
    if (!allFilled) return;
    setError(null);
    try {
      await onConnect({
        provider: "renogy_one",
        renogy_access_key: accessKey.trim(),
        renogy_secret_key: secretKey.trim(),
        renogy_device_id: deviceId.trim() || undefined,
        savedAt: new Date().toISOString(),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save credentials");
    }
  };

  return (
    <div className="rounded-3xl border p-6 mb-6" style={{ background: BG_CARD, borderColor: BORDER_CARD }}>
      <div className="flex items-center gap-3 mb-5">
        <div className="w-10 h-10 flex items-center justify-center rounded-2xl flex-shrink-0" style={{ background: "#E8651A15" }}>
          <i className="ri-cpu-line text-xl" style={{ color: "#E8651A" }} />
        </div>
        <div>
          <p className="text-base font-black" style={{ color: VALUE_TEXT }}>Try Live Monitoring — Guest Mode</p>
          <p className="text-[11px]" style={{ color: LABEL_TEXT }}>
            Enter your Renogy API credentials to see your live battery SOC and solar data. No account required.
          </p>
        </div>
      </div>

      <div className="flex items-start gap-3 p-3.5 rounded-xl mb-4" style={{ background: "rgba(245,158,11,0.07)", border: "1px solid rgba(245,158,11,0.30)" }}>
        <i className="ri-alert-line text-base flex-shrink-0 mt-0.5" style={{ color: "#f59e0b" }} />
        <p className="text-[11px] leading-relaxed" style={{ color: "#78350f" }}>
          Your <strong>platform.renogy.com</strong> email must match the DC Home App email your hub is paired to.
        </p>
      </div>

      <div className="flex flex-col gap-3.5 mb-4">
        <div>
          <label className="block text-[11px] font-bold mb-1.5" style={{ color: VALUE_TEXT }}>API Access Key</label>
          <input
            type="text"
            value={accessKey}
            onChange={(e) => setAccessKey(e.target.value)}
            className="w-full px-4 py-3 rounded-xl text-sm border outline-none font-mono"
            style={{ borderColor: BORDER_CARD, background: "#faf8f4" }}
            placeholder="e.g. ak_..."
            autoComplete="off"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold mb-1.5" style={{ color: VALUE_TEXT }}>API Secret Key</label>
          <input
            type="password"
            value={secretKey}
            onChange={(e) => setSecretKey(e.target.value)}
            className="w-full px-4 py-3 rounded-xl text-sm border outline-none font-mono"
            style={{ borderColor: BORDER_CARD, background: "#faf8f4" }}
            placeholder="e.g. sk_..."
            autoComplete="off"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold mb-1.5" style={{ color: VALUE_TEXT }}>Device ID (optional)</label>
          <input
            type="text"
            value={deviceId}
            onChange={(e) => setDeviceId(e.target.value)}
            className="w-full px-4 py-3 rounded-xl text-sm border outline-none font-mono"
            style={{ borderColor: BORDER_CARD, background: "#faf8f4" }}
            placeholder="Leave blank to auto-detect"
            autoComplete="off"
          />
        </div>
      </div>

      {testResult && (
        <div className="flex items-start gap-3 p-4 rounded-xl mb-4"
          style={{
            background: testResult.success ? "rgba(34,197,94,0.06)" : "rgba(244,63,94,0.06)",
            border: `1px solid ${testResult.success ? "rgba(34,197,94,0.20)" : "rgba(244,63,94,0.20)"}`,
          }}>
          <i className={`${testResult.success ? "ri-checkbox-circle-line" : "ri-error-warning-line"} text-base flex-shrink-0 mt-0.5`}
            style={{ color: testResult.success ? GREEN_VALUE : "#f43f5e" }} />
          <div>
            <p className="text-sm font-bold" style={{ color: testResult.success ? GREEN_VALUE : "#f43f5e" }}>
              {testResult.success ? "Connection successful!" : "Connection failed"}
            </p>
            {testResult.success && testResult.soc !== null && (
              <p className="text-[11px] mt-0.5" style={{ color: LABEL_TEXT }}>Battery SOC: {testResult.soc}%</p>
            )}
            {testResult.error && (
              <p className="text-[11px] mt-0.5" style={{ color: LABEL_TEXT }}>{testResult.error}</p>
            )}
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-3 p-3 rounded-xl mb-4" style={{ background: "rgba(244,63,94,0.06)", border: "1px solid rgba(244,63,94,0.20)" }}>
          <i className="ri-error-warning-line text-sm flex-shrink-0 mt-0.5" style={{ color: "#f43f5e" }} />
          <p className="text-[11px]" style={{ color: "#f43f5e" }}>{error}</p>
        </div>
      )}

      <div className="flex items-center gap-2.5">
        <button
          onClick={handleTest}
          disabled={testing || !allFilled}
          className="flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap transition-all"
          style={{ background: "#E8651A12", color: "#E8651A", border: "1px solid #E8651A25", opacity: testing || !allFilled ? 0.6 : 1 }}
        >
          {testing ? <><i className="ri-loader-4-line animate-spin text-sm" />Testing...</> : <><i className="ri-signal-wifi-line text-sm" />Test</>}
        </button>
        <button
          onClick={handleSave}
          disabled={!allFilled}
          className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap transition-all text-white"
          style={{ background: VALUE_TEXT, opacity: !allFilled ? 0.6 : 1 }}
        >
          <i className="ri-eye-line text-sm" />See Live Data
        </button>
      </div>

      <p className="text-[10px] mt-4 text-center" style={{ color: LABEL_TEXT }}>
        Credentials are stored locally on your device only. Sign up to save them to your account and unlock history, predictions, and more.
      </p>
    </div>
  );
}

// ── Sign Up CTA Block ────────────────────────────────────────────────
function SignUpCtaBlock({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-2xl border p-5 flex items-center gap-4" style={{ background: "#faf8f4", borderColor: BORDER_CARD, borderStyle: "dashed" }}>
      <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "#f5f3ef" }}>
        <i className="ri-lock-unlock-line text-lg" style={{ color: VALUE_TEXT }} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-bold" style={{ color: VALUE_TEXT }}>{title}</p>
        <p className="text-[11px] mt-0.5" style={{ color: LABEL_TEXT }}>{description}</p>
      </div>
      <Link
        to="/auth"
        className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-[11px] font-bold cursor-pointer whitespace-nowrap text-white flex-shrink-0"
        style={{ background: VALUE_TEXT }}
      >
        <i className="ri-user-add-line text-[11px]" />Sign Up
      </Link>
    </div>
  );
}

// ── FAQ Accordion ───────────────────────────────────────────────────
function FaqAccordion({ question, answer }: { question: string; answer: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: BG_CARD, border: `1px solid ${BORDER_CARD}` }}>
      <button onClick={() => setOpen(!open)} className="w-full flex items-center justify-between p-5 text-left cursor-pointer">
        <span className="text-sm font-semibold" style={{ color: VALUE_TEXT }}>{question}</span>
        <i className={`ri-arrow-down-s-line transition-transform duration-300 ${open ? "rotate-180" : ""}`} style={{ color: LABEL_TEXT }} />
      </button>
      <div className="overflow-hidden transition-all duration-300" style={{ maxHeight: open ? 200 : 0, opacity: open ? 1 : 0 }}>
        <p className="px-5 pb-5 text-sm leading-relaxed" style={{ color: LABEL_TEXT }}>{answer}</p>
      </div>
    </div>
  );
}

// ── Feature Card ────────────────────────────────────────────────────
function FeatureCard({ icon, title, description }: { icon: string; title: string; description: string }) {
  return (
    <div className="rounded-2xl p-6" style={{ background: BG_CARD, border: `1px solid ${BORDER_CARD}` }}>
      <div className="w-10 h-10 flex items-center justify-center rounded-full mb-4" style={{ background: "#f5f3ef" }}>
        <i className={`${icon} text-lg`} style={{ color: VALUE_TEXT }} />
      </div>
      <h3 className="text-base font-bold mb-2" style={{ color: VALUE_TEXT }}>{title}</h3>
      <p className="text-sm leading-relaxed" style={{ color: LABEL_TEXT }}>{description}</p>
    </div>
  );
}

// ── History Sparkline ─────────────────────────────────────────────────
function HistoryChart({ readings, color, label }: { readings: number[]; color: string; label: string }) {
  if (readings.length < 2) return null;
  const max = Math.max(...readings);
  const min = Math.min(...readings);
  const range = max - min || 1;
  const w = 200;
  const h = 50;
  const pts = readings.map((v, i) => {
    const x = (i / (readings.length - 1)) * w;
    const y = h - ((v - min) / range) * (h - 8) - 4;
    return `${x},${y}`;
  }).join(" ");

  return (
    <div className="rounded-xl p-3" style={{ background: "#faf8f4", border: `1px solid ${BORDER_CARD}` }}>
      <p className="text-[9px] font-bold uppercase tracking-wider mb-2" style={{ color: LABEL_TEXT }}>{label} (last {readings.length} readings)</p>
      <svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
        <polyline points={pts} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={pts.split(" ").pop()?.split(",")[0] ?? 0} cy={pts.split(" ").pop()?.split(",")[1] ?? 0} r="3" fill={color} />
      </svg>
      <div className="flex items-center justify-between mt-1">
        <span className="text-[9px]" style={{ color: LABEL_TEXT }}>Min: {min.toFixed(1)}</span>
        <span className="text-[9px]" style={{ color: LABEL_TEXT }}>Max: {max.toFixed(1)}</span>
      </div>
    </div>
  );
}

// ── Main Page ───────────────────────────────────────────────────────────
export default function LiveDashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [systems, setSystems] = useState<OffGridSystem[]>([]);
  const [activeSystemId, setActiveSystemId] = useState<string>("");
  const [loadingSystem, setLoadingSystem] = useState(true);
  const [historicalSoc, setHistoricalSoc] = useState<number[]>([]);
  const [historicalPv, setHistoricalPv] = useState<number[]>([]);

  // Easter egg debug mode
  const [debugUnlocked, setDebugUnlocked] = useState(false);
  const [showRawDebugger, setShowRawDebugger] = useState(false);
  const [rawApiData, setRawApiData] = useState<unknown>(null);
  const [loadingRawData, setLoadingRawData] = useState(false);
  const tapCountRef = useRef(0);
  const lastTapRef = useRef(0);

  const isGuestMode = !user;

  // ── Easter egg: 5-tap on status bar to unlock debug mode ──
  const handleStatusBarTap = useCallback(() => {
    const now = Date.now();
    if (now - lastTapRef.current > 2000) {
      tapCountRef.current = 1;
    } else {
      tapCountRef.current += 1;
    }
    lastTapRef.current = now;

    if (tapCountRef.current >= 5 && !debugUnlocked) {
      setDebugUnlocked(true);
      showToast("Debug mode unlocked — raw API probe available", "success");
    }
  }, [debugUnlocked, showToast]);

  // ── Fetch raw API data for debug probe ──
  const fetchRawData = useCallback(async () => {
    setLoadingRawData(true);
    setRawApiData(null);
    try {
      if (isGuestMode && guestCreds) {
        const { data, error } = await supabase.functions.invoke("fetch-monitoring-data-guest", {
          body: {
            provider: "renogy_one",
            renogy_access_key: guestCreds.renogy_access_key,
            renogy_secret_key: guestCreds.renogy_secret_key,
            renogy_device_id: guestCreds.renogy_device_id,
            raw: true,
          },
        });
        if (error || !data?.success) {
          throw new Error(data?.error ?? error?.message ?? "Failed to fetch raw data");
        }
        setRawApiData(data);
      } else if (!isGuestMode && activeConnection?.id) {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData?.session?.access_token;
        if (!token) throw new Error("Not authenticated");

        const { data, error } = await supabase.functions.invoke("diagnose-renogy-data", {
          body: { connection_id: activeConnection.id },
        });
        if (error || !data?.success) {
          throw new Error(data?.error ?? error?.message ?? "Failed to fetch raw data");
        }
        setRawApiData(data);
      } else {
        throw new Error("No monitoring connection available");
      }
    } catch (err) {
      setRawApiData({ error: err instanceof Error ? err.message : "Unknown error", timestamp: new Date().toISOString() });
      showToast("Raw API probe failed — see details in modal", "error");
    } finally {
      setLoadingRawData(false);
    }
  }, [isGuestMode, guestCreds, activeConnection, showToast]);

  // Guest monitoring hook
  const {
    credentials: guestCreds,
    latestReading: guestReading,
    isConnected: guestConnected,
    isFetching: guestFetching,
    fetchError: guestFetchError,
    refresh: guestRefresh,
    saveCredentials: guestSaveCredentials,
    clearCredentials: guestClearCredentials,
  } = useGuestMonitoring();

  // Auth monitoring hook
  const { latestReading, isConnected, isFetching, refresh, activeConnection } = useLiveMonitoring(activeSystemId);
  const { anomalies } = useMonitoringAnomalies(activeSystemId || null, systems.find((s) => s.id === activeSystemId)?.voltage ?? null);

  useEffect(() => {
    loadAllSystemsAsync().then((s) => {
      setSystems(s);
      setActiveSystemId(getActiveSystemId() ?? s[0]?.id ?? "");
      setLoadingSystem(false);
    });
  }, []);

  const activeSystem = systems.find((s) => s.id === activeSystemId);
  const meta = activeSystem ? SYSTEM_TYPE_META[activeSystem.type] : null;

  // Compute battery capacity from system (needed for AH Remaining in dashboard)
  const batteryCapacityAh = useMemo(() => {
    if (!activeSystem) return null;
    const ec = deriveExistingComponents(activeSystem);
    const ah = ec.battery?.ah ?? 0;
    const qty = ec.battery?.qty ?? 0;
    return ah * qty > 0 ? ah * qty : null;
  }, [activeSystem]);

  const batteryChemistry = useMemo(() => {
    if (!activeSystem) return null;
    const ec = deriveExistingComponents(activeSystem);
    return ec.battery?.chemistry ?? null;
  }, [activeSystem]);

  // ── Location profile for solar forecast (auth only) ──────────────────
  const [liveLocationProfile, setLiveLocationProfile] = useState<LocationProfile | null>(null);
  const [liveLoadProfile, setLiveLoadProfile] = useState<SavedLoadProfile | null>(null);

  useEffect(() => {
    if (!user || !activeSystemId) {
      setLiveLocationProfile(null);
      setLiveLoadProfile(null);
      return;
    }
    // Load location profile and load profile in parallel
    Promise.all([
      loadLocationProfilesAsync(activeSystemId).catch(() => [] as LocationProfile[]),
      loadAllLoadProfilesAsync(activeSystemId).catch(() => [] as SavedLoadProfile[]),
    ]).then(([profiles, loadProfiles]) => {
      const active = activeSystem?.activeLocationProfileId
        ? profiles.find((p: LocationProfile) => p.id === activeSystem.activeLocationProfileId)
        : profiles[0];
      setLiveLocationProfile(active ?? null);
      setLiveLoadProfile(loadProfiles[0] ?? null);
    }).catch(() => {
      setLiveLocationProfile(null);
      setLiveLoadProfile(null);
    });
  }, [user, activeSystemId]);

  // ── Solar forecast (same data source as home dashboard) ─────────────
  const solarForecast = useRigSolarForecast(
    !user ? null : (activeSystem ?? null),
    !user ? null : liveLocationProfile,
    0, // dailyLoadWh not available on live-dashboard — yieldVsLoad is unused here
  );

  // Load historical readings (auth only)
  useEffect(() => {
    if (!user || !activeSystemId) return;
    supabase
      .from("monitoring_readings")
      .select("soc_percent, pv_power_w, recorded_at")
      .eq("user_id", user.id)
      .eq("system_id", activeSystemId)
      .order("recorded_at", { ascending: false })
      .limit(24)
      .then(({ data }) => {
        if (data) {
          const reversed = [...data].reverse();
          setHistoricalSoc(reversed.map((r) => r.soc_percent ?? 0).filter((v) => v > 0));
          setHistoricalPv(reversed.map((r) => r.pv_power_w ?? 0).filter((v) => v >= 0));
        }
      });
  }, [user, activeSystemId, latestReading]);

  // Determine which data to display
  const displayReading = isGuestMode ? guestReading : latestReading;
  const displayConnected = isGuestMode ? guestConnected : isConnected;
  const displayFetching = isGuestMode ? guestFetching : isFetching;
  const displayRefresh = isGuestMode ? guestRefresh : refresh;
  const displayFetchError = isGuestMode ? guestFetchError : null;
  const displayProviderName = isGuestMode ? (guestReading?.hub_name ?? "Renogy ONE Core") : (activeConnection?.display_name ?? activeConnection?.provider ?? "Monitoring");

  const lastSyncLabel = (() => {
    if (isGuestMode) {
      if (!guestReading) return "Never";
      const mins = Math.floor((Date.now() - new Date(guestReading.recorded_at).getTime()) / 60000);
      if (mins < 1) return "Just now";
      if (mins < 60) return `${mins}m ago`;
      return `${Math.floor(mins / 60)}h ago`;
    }
    if (!activeConnection?.last_sync_at) return "Never";
    const mins = Math.floor((Date.now() - new Date(activeConnection.last_sync_at).getTime()) / 60000);
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins}m ago`;
    return `${Math.floor(mins / 60)}h ago`;
  })();


  return (
    <PageShell
      seoTitle="Live Solar & Battery Monitoring Dashboard | Real-Time Off-Grid Power"
      seoDescription="Monitor your battery SOC, solar yield, and power flow in real time. Connect your Renogy, Victron, or solar setup and see live voltage, current, and remaining runtime."
      seoKeywords="live solar monitoring, battery SOC dashboard, off-grid power monitoring, real-time battery voltage, solar yield tracker, Renogy monitoring, Victron VRM dashboard"
      canonical="/live-monitoring"
    >
      <div style={{ background: BG_PAGE, minHeight: "100vh" }}>
        {/* ── Hero / Dashboard Section ───────────────────────────────── */}
        <div className="max-w-6xl mx-auto px-4 py-8 md:py-12">
          {/* Page title */}
          <div className="text-center mb-8 md:mb-10">
            <h1 className="text-3xl md:text-4xl font-extrabold mb-3" style={{ color: VALUE_TEXT }}>
              Real-Time Solar & Battery Monitoring
            </h1>
            <p className="text-sm md:text-base max-w-2xl mx-auto leading-relaxed" style={{ color: LABEL_TEXT }}>
              See your battery SOC, solar yield, voltage, current, and remaining runtime — live from your Renogy or Victron system. No more guessing how much power you have left.
            </p>
            {!isGuestMode && activeSystem && meta && (
              <p className="text-xs mt-2" style={{ color: LABEL_TEXT }}>
                {getDisplayName(activeSystem)} · {activeSystem.voltage}V {meta.label}
              </p>
            )}
          </div>

          {/* System selector (auth only) */}
          {!isGuestMode && systems.length > 1 && (
            <div className="flex items-center justify-center gap-2 mb-6">
              <span className="text-[11px] font-bold" style={{ color: LABEL_TEXT }}>System:</span>
              <select
                value={activeSystemId}
                onChange={(e) => setActiveSystemId(e.target.value)}
                className="px-4 py-2.5 rounded-xl text-sm border cursor-pointer focus:outline-none"
                style={{ background: BG_CARD, borderColor: BORDER_CARD, color: VALUE_TEXT }}
              >
                {systems.map((s) => (
                  <option key={s.id} value={s.id}>{getDisplayName(s)}</option>
                ))}
              </select>
            </div>
          )}

          {/* Guest connect card (when not connected) */}
          {isGuestMode && !guestConnected && (
            <GuestConnectCard onConnect={guestSaveCredentials} />
          )}

          {/* Not connected state (auth only) */}
          {!isGuestMode && !loadingSystem && !isConnected && (
            <div className="rounded-3xl border p-8 text-center mb-6" style={{ background: BG_CARD, borderColor: BORDER_CARD }}>
              <div className="w-16 h-16 flex items-center justify-center rounded-2xl mx-auto mb-4" style={{ background: "#f5f3ef" }}>
                <i className="ri-wifi-off-line text-2xl" style={{ color: LABEL_TEXT }} />
              </div>
              <h2 className="text-lg font-bold mb-2" style={{ color: VALUE_TEXT }}>No monitoring connected</h2>
              <p className="text-sm mb-6 max-w-md mx-auto" style={{ color: LABEL_TEXT }}>
                Connect your Victron VRM, Renogy ONE, EcoFlow, or Bluetti to see live battery SOC, solar yield, and power flow in real time.
              </p>
              <div className="flex items-center justify-center gap-3 flex-wrap">
                <Link to="/monitoring-connect" className="flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: VALUE_TEXT }}>
                  <i className="ri-plug-line" />Connect Monitoring
                </Link>
                <Link to="/monitoring-selector" className="flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap border" style={{ borderColor: BORDER_CARD, color: LABEL_TEXT }}>
                  <i className="ri-question-line" />Which system do I have?
                </Link>
              </div>
            </div>
          )}

          {/* ── FUNCTIONAL DASHBOARD (when connected) ────────────────── */}
          {displayConnected && (
            <>
              {/* Status bar */}
              <div className="flex items-center gap-3 mb-5 p-3 rounded-xl" style={{ background: BG_CARD, border: `1px solid ${BORDER_CARD}` }} onClick={handleStatusBarTap}>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full animate-pulse" style={{ background: displayReading?.is_live ? GREEN_VALUE : "#b8a060" }} />
                  <span className="text-xs font-bold" style={{ color: displayReading?.is_live ? GREEN_VALUE : "#b8a060" }}>
                    {displayReading?.is_live ? "Live" : "Stale data"}
                  </span>
                </div>
                <span className="text-[10px]" style={{ color: LABEL_TEXT }}>Last sync: {lastSyncLabel}</span>
                <span className="text-[10px]" style={{ color: LABEL_TEXT }}>via {displayProviderName}</span>
                {isGuestMode && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full flex-shrink-0" style={{ background: "#f5f3ef", color: "#b8a060", border: `1px solid ${BORDER_CARD}` }}>
                    Guest
                  </span>
                )}
                {!isGuestMode && (
                  <div className="ml-auto flex items-center gap-1.5">
                    <span className="text-[10px]" style={{ color: LABEL_TEXT }}>Auto-refresh every {activeConnection?.sync_interval_minutes ?? 5}min</span>
                  </div>
                )}
                <button
                  onClick={displayRefresh}
                  disabled={displayFetching}
                  className="ml-auto flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
                  style={{ background: "#f5f3ef", color: VALUE_TEXT, border: `1px solid ${BORDER_CARD}` }}
                >
                  <i className={`ri-refresh-line text-xs ${displayFetching ? "animate-spin" : ""}`} />
                  Refresh
                </button>
                {debugUnlocked && (
                  <button
                    onClick={(e) => { e.stopPropagation(); fetchRawData(); setShowRawDebugger(true); }}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
                    style={{ background: "#1a1a1a", color: "#E8651A", border: "1px solid #E8651A40" }}
                  >
                    <i className="ri-terminal-line text-xs" />Raw API
                  </button>
                )}
                {isGuestMode && guestConnected && (
                  <button
                    onClick={guestClearCredentials}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
                    style={{ background: "#f5f3ef", color: LABEL_TEXT, border: `1px solid ${BORDER_CARD}` }}
                  >
                    <i className="ri-delete-bin-line text-xs" />Clear
                  </button>
                )}
                {!isGuestMode && (
                  <Link
                    to="/monitoring-connect"
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap text-white"
                    style={{ background: VALUE_TEXT }}
                  >
                    <i className="ri-settings-3-line text-xs" />Manage
                  </Link>
                )}
              </div>

              {/* ── MAIN DASHBOARD ─── */}
              <div className="mb-5">
                <DarkMonitorDashboard
                  liveReading={displayReading}
                  isLive={displayReading?.is_live ?? false}
                  batteryCapacityAh={batteryCapacityAh}
                  batteryChemistry={batteryChemistry}
                  chargingSources={[]}
                  deviceMetrics={[]}
                  loadProfile={liveLoadProfile}
                  dailyLoadWh={0}
                  solarHourlyToday={solarForecast.hourly[0] ?? null}
                  solarTomorrow={solarForecast.tomorrow}
                />
              </div>

              {/* Historical charts — auth only */}
              {!isGuestMode && (historicalSoc.length > 1 || historicalPv.length > 1) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-5">
                  {historicalSoc.length > 1 && (
                    <HistoryChart readings={historicalSoc} color={GREEN_VALUE} label="Battery SOC (%)" />
                  )}
                  {historicalPv.length > 1 && (
                    <HistoryChart readings={historicalPv} color="#b8a060" label="Solar Power (W)" />
                  )}
                </div>
              )}
              {isGuestMode && (
                <div className="mb-5">
                  <SignUpCtaBlock
                    title="Historical charts & trends"
                    description="Track your battery SOC and solar yield over time. Spot patterns and optimise your energy usage."
                  />
                </div>
              )}

              {/* Battery drain prediction — auth only (below dashboard & charts) */}
              {!isGuestMode && latestReading && activeSystem && (
                <div className="mb-5">
                  <BatteryDrainPrediction
                    currentSoc={latestReading.soc_percent ?? 0}
                    batteryAh={activeSystem.battery?.ah ?? 100}
                    systemVoltage={activeSystem.voltage ?? 12}
                    dcLoadW={latestReading.dc_load_w ?? 0}
                    acLoadW={latestReading.ac_load_w ?? 0}
                    solarW={latestReading.pv_power_w}
                  />
                </div>
              )}
              {isGuestMode && (
                <div className="mb-5">
                  <SignUpCtaBlock
                    title="Battery drain prediction"
                    description="See how long your battery will last at current load, and get alerts before you hit empty."
                  />
                </div>
              )}

              {/* Fetch error (guest only) */}
              {isGuestMode && displayFetchError && (
                <div className="rounded-2xl border overflow-hidden mb-5" style={{ background: BG_CARD, borderColor: BORDER_CARD }}>
                  <div className="flex items-start gap-3 p-4" style={{ background: "rgba(244,63,94,0.06)", border: "1px solid rgba(244,63,94,0.20)" }}>
                    <i className="ri-error-warning-line text-sm flex-shrink-0 mt-0.5" style={{ color: "#f43f5e" }} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold" style={{ color: "#f43f5e" }}>Fetch error</p>
                      <p className="text-[11px] mt-0.5" style={{ color: LABEL_TEXT }}>{displayFetchError}</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Anomaly alerts — auth only */}
              {!isGuestMode && anomalies.length > 0 && (
                <div className="rounded-2xl border overflow-hidden mb-5" style={{ background: BG_CARD, borderColor: BORDER_CARD }}>
                  <div className="px-5 py-3 border-b" style={{ borderColor: "#f5f3ef" }}>
                    <p className="text-xs font-black uppercase tracking-widest" style={{ color: LABEL_TEXT }}>Anomaly Detection</p>
                  </div>
                  <div className="p-4 flex flex-col gap-3">
                    {anomalies.map((a, i) => {
                      const color = a.severity === "critical" ? "#f43f5e" : a.severity === "warning" ? "#b8a060" : "#06b6d4";
                      return (
                        <div key={i} className="flex items-start gap-3 p-3 rounded-xl" style={{ background: `${color}06`, border: `1px solid ${color}20` }}>
                          <i className={`${a.icon} text-sm flex-shrink-0 mt-0.5`} style={{ color }} />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-bold" style={{ color: VALUE_TEXT }}>{a.title}</p>
                            <p className="text-xs mt-0.5" style={{ color: LABEL_TEXT }}>{a.description}</p>
                            <Link to={a.learnUrl} className="inline-flex items-center gap-1 mt-1 text-[10px] font-bold cursor-pointer" style={{ color }}>
                              {a.learnLabel} <i className="ri-arrow-right-line text-[9px]" />
                            </Link>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
              {isGuestMode && (
                <div className="mb-5">
                  <SignUpCtaBlock
                    title="Anomaly detection & alerts"
                    description="Get automatic alerts when your system behaves unexpectedly — before damage happens."
                  />
                </div>
              )}

              {/* Predictive Maintenance — auth only */}
              {!isGuestMode && (
                <div className="mb-5">
                  <PredictiveMaintenancePanel systemId={activeSystemId} />
                </div>
              )}
              {isGuestMode && (
                <div className="mb-5">
                  <SignUpCtaBlock
                    title="Predictive maintenance"
                    description="Get maintenance reminders based on your actual usage patterns, not just calendar dates."
                  />
                </div>
              )}

              {/* Smart Monitoring taste — auth only */}
              {!isGuestMode && (
                <FeatureTasteStrip feature="smart_monitoring" variant="partial" className="mb-5" />
              )}
            </>
          )}

          {/* CTA bar (shown when not connected) */}
          {!displayConnected && (
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-12">
              <Link to="/monitoring-connect" className="flex items-center gap-2 px-6 py-3.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90" style={{ background: VALUE_TEXT }}>
                <i className="ri-plug-line text-sm" />Connect Your System
              </Link>
              <Link to="/monitoring-selector" className="flex items-center gap-2 px-6 py-3.5 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap transition-all" style={{ background: BG_CARD, color: VALUE_TEXT, border: `1px solid ${BORDER_CARD}` }}>
                <i className="ri-question-line text-sm" />Which System Do I Have?
              </Link>
            </div>
          )}
        </div>

        {/* ── Feature Grid Section ─────────────────────────────────────── */}
        <div className="max-w-6xl mx-auto px-4 py-12 md:py-16" style={{ borderTop: `1px solid ${BORDER_CARD}` }}>
          <div className="text-center mb-10">
            <h2 className="text-2xl md:text-3xl font-extrabold mb-3" style={{ color: VALUE_TEXT }}>What You Can Monitor in Real Time</h2>
            <p className="text-sm max-w-xl mx-auto" style={{ color: LABEL_TEXT }}>
              Connect your off-grid power system and see every critical metric update automatically. No spreadsheets, no manual checks.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <FeatureCard icon="ri-battery-2-charge-line" title="Battery State of Charge (SOC)" description="Know exactly how much battery you have left at a glance. Our circular gauge shows SOC percentage with color-coded alerts when you drop below safe levels." />
            <FeatureCard icon="ri-flashlight-line" title="Live Voltage & Current" description="See real-time voltage readings and current flow. Positive current means charging, negative means draining — instantly spot problems." />
            <FeatureCard icon="ri-sun-line" title="Solar Yield Tracking" description="Monitor how much solar power your panels are producing right now. Compare against your daily target and see if you need to adjust tilt or shade." />
            <FeatureCard icon="ri-plug-line" title="AC & DC Load Monitoring" description="Track how much power your inverter, fridge, lights, and devices are drawing. Identify phantom loads that drain your battery overnight." />
            <FeatureCard icon="ri-temp-hot-line" title="Battery Temperature" description="Overheating kills batteries fast. Monitor cell temperature in real time and get warnings before you hit dangerous thermal thresholds." />
            <FeatureCard icon="ri-time-line" title="Remaining Runtime" description="See how many hours and minutes your battery will last at current load. Plan your generator use or load shedding before you hit empty." />
          </div>
        </div>

        {/* ── How It Works Section ─────────────────────────────────────── */}
        <div className="max-w-6xl mx-auto px-4 py-12 md:py-16" style={{ borderTop: `1px solid ${BORDER_CARD}` }}>
          <div className="text-center mb-10">
            <h2 className="text-2xl md:text-3xl font-extrabold mb-3" style={{ color: VALUE_TEXT }}>How Live Monitoring Works</h2>
            <p className="text-sm max-w-xl mx-auto" style={{ color: LABEL_TEXT }}>
              Connect in under 2 minutes. No wiring, no hardware installation, no subscription for basic monitoring.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { step: "01", title: "Connect Your System", desc: "Link your Renogy ONE Core, Victron VRM, or other supported monitoring hub. Just enter your API credentials — we handle the rest." },
              { step: "02", title: "See Live Data", desc: "Your dashboard updates every 5 minutes automatically. SOC, voltage, current, solar watts, and battery temperature all in one view." },
              { step: "03", title: "Get Smart Alerts", desc: "Sign up for free and unlock anomaly detection, battery drain predictions, and predictive maintenance reminders based on your actual usage." },
            ].map((item) => (
              <div key={item.step} className="rounded-2xl p-6" style={{ background: BG_CARD, border: `1px solid ${BORDER_CARD}` }}>
                <span className="text-3xl font-extrabold" style={{ color: BORDER_CARD }}>{item.step}</span>
                <h3 className="text-base font-bold mt-3 mb-2" style={{ color: VALUE_TEXT }}>{item.title}</h3>
                <p className="text-sm leading-relaxed" style={{ color: LABEL_TEXT }}>{item.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ── Supported Systems ────────────────────────────────────────── */}
        <div className="max-w-6xl mx-auto px-4 py-12 md:py-16" style={{ borderTop: `1px solid ${BORDER_CARD}` }}>
          <div className="text-center mb-10">
            <h2 className="text-2xl md:text-3xl font-extrabold mb-3" style={{ color: VALUE_TEXT }}>Supported Monitoring Systems</h2>
            <p className="text-sm max-w-xl mx-auto" style={{ color: LABEL_TEXT }}>
              We integrate directly with the most popular off-grid and solar monitoring platforms. More integrations added every month.
            </p>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { name: "Renogy ONE Core", status: "Available Now", icon: "ri-battery-line" },
              { name: "Victron VRM", status: "Available Now", icon: "ri-thunderstorms-line" },
              { name: "EcoFlow", status: "Coming Soon", icon: "ri-battery-charge-line" },
              { name: "Bluetti", status: "Coming Soon", icon: "ri-battery-2-line" },
            ].map((sys) => (
              <div key={sys.name} className="rounded-2xl p-5 text-center" style={{ background: BG_CARD, border: `1px solid ${BORDER_CARD}` }}>
                <div className="w-12 h-12 flex items-center justify-center rounded-xl mx-auto mb-3" style={{ background: "#f5f3ef" }}>
                  <i className={`${sys.icon} text-xl`} style={{ color: VALUE_TEXT }} />
                </div>
                <p className="text-sm font-bold" style={{ color: VALUE_TEXT }}>{sys.name}</p>
                <p className="text-[10px] mt-1 font-medium" style={{ color: sys.status === "Available Now" ? GREEN_VALUE : "#b8a060" }}>
                  {sys.status}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* ── FAQ Section ──────────────────────────────────────────────── */}
        <div className="max-w-3xl mx-auto px-4 py-12 md:py-16" style={{ borderTop: `1px solid ${BORDER_CARD}` }}>
          <div className="text-center mb-10">
            <h2 className="text-2xl md:text-3xl font-extrabold mb-3" style={{ color: VALUE_TEXT }}>Common Questions</h2>
          </div>
          <div className="flex flex-col gap-3">
            <FaqAccordion question="Do I need to install any hardware?" answer="No. If you already have a Renogy ONE Core, Victron GX device, or compatible monitoring hub, you just connect via API. No additional hardware, no wiring, no sensors." />
            <FaqAccordion question="Is live monitoring free?" answer="Yes — basic live monitoring is free for all users. You can see SOC, voltage, current, solar yield, and battery temperature in real time without paying. Historical charts, predictions, and smart alerts are included with a free account." />
            <FaqAccordion question="How often does the data update?" answer="Data refreshes every 5 minutes automatically. You can also hit the Refresh button to pull the latest reading on demand. The LIVE indicator shows when data was last fetched." />
            <FaqAccordion question="Can I use this without creating an account?" answer="Yes. Our guest mode lets you enter your Renogy API credentials and see live data immediately — no sign-up required. Create a free account to save your connection, unlock history, and get predictive alerts." />
            <FaqAccordion question="What if I have multiple battery systems?" answer="You can connect multiple monitoring systems and switch between them from the dropdown. Each system gets its own dashboard, history, and alerts." />
            <FaqAccordion question="Is my data safe?" answer="Yes. API credentials are encrypted at rest. In guest mode, credentials are stored locally on your device only and never touch our servers. We only read monitoring data — we cannot control your devices." />
          </div>
        </div>

        {/* ── Bottom CTA ───────────────────────────────────────────────── */}
        <div className="max-w-4xl mx-auto px-4 py-12 md:py-16 text-center" style={{ borderTop: `1px solid ${BORDER_CARD}` }}>
          <h2 className="text-2xl md:text-3xl font-extrabold mb-3" style={{ color: VALUE_TEXT }}>Stop Guessing Your Battery Level</h2>
          <p className="text-sm max-w-lg mx-auto mb-6 leading-relaxed" style={{ color: LABEL_TEXT }}>
            Connect your system in 2 minutes and see your real-time battery SOC, solar yield, and remaining runtime. Know exactly where you stand before every trip.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link to="/monitoring-connect" className="flex items-center gap-2 px-8 py-4 rounded-xl text-base font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90" style={{ background: VALUE_TEXT }}>
              <i className="ri-plug-line text-base" />Connect Your System
            </Link>
            <Link to="/auth" className="flex items-center gap-2 px-8 py-4 rounded-xl text-base font-bold cursor-pointer whitespace-nowrap transition-all" style={{ background: BG_CARD, color: VALUE_TEXT, border: `1px solid ${BORDER_CARD}` }}>
              <i className="ri-user-add-line text-base" />Create Free Account
            </Link>
          </div>
        </div>

        {/* ── Footer strip ─────────────────────────────────────────────── */}
        <div className="max-w-6xl mx-auto px-4 py-6 text-center" style={{ borderTop: `1px solid ${BORDER_CARD}` }}>
          <p className="text-[11px]" style={{ color: LABEL_TEXT }}>
            Live monitoring supports Renogy ONE Core, Victron VRM, and more. Data refreshes every 5 minutes.
          </p>
          <div className="flex items-center justify-center gap-4 mt-3">
            <Link to="/monitoring-connect" className="text-[11px] font-medium cursor-pointer" style={{ color: VALUE_TEXT }}>Connect Your System</Link>
            <Link to="/monitoring-selector" className="text-[11px] font-medium cursor-pointer" style={{ color: VALUE_TEXT }}>System Selector</Link>
            <Link to="/faq" className="text-[11px] font-medium cursor-pointer" style={{ color: VALUE_TEXT }}>Help Center</Link>
          </div>
        </div>
        {showRawDebugger && (
          <RawDebuggerModal
            data={rawApiData}
            loading={loadingRawData}
            onClose={() => setShowRawDebugger(false)}
          />
        )}
      </div>
    </PageShell>
  );
}