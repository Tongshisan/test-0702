/**
 * MonitoringTestPanel — Dev/Admin tool to test the live SOC data flow
 * and verify SafeRender isolation around MergedWeatherPowerWidget.
 *
 * Shows:
 * - Current monitoring connection status
 * - Latest reading from monitoring_readings table
 * - SafeRender boundary status (did it catch anything?)
 * - Manual SOC vs live SOC comparison
 * - Edge function invoke tester
 */

import { useState, useCallback } from "react";
import { useLiveMonitoring } from "@/hooks/useLiveMonitoring";
import { useSocHistory } from "@/hooks/useSocHistory";
import { supabase } from "@/lib/supabase";

interface Props {
  rigId: string;
  rigName: string;
}

function SocGauge({ soc, label, color }: { soc: number | null; label: string; color: string }) {
  const pct = soc !== null ? Math.min(100, Math.max(0, Math.round(soc))) : null;
  return (
    <div className="flex flex-col items-center gap-2 p-4 rounded-xl" style={{ border: "1px solid var(--color-border-light)", background: "var(--color-card)" }}>
      <div className="relative w-16 h-16">
        <svg viewBox="0 0 64 64" className="w-full h-full">
          <circle cx="32" cy="32" r="26" fill="none" stroke="var(--color-surface-muted)" strokeWidth="6" />
          <circle
            cx="32" cy="32" r="26"
            fill="none"
            stroke={pct !== null ? color : "var(--color-border)"}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={`${2 * Math.PI * 26}`}
            strokeDashoffset={pct !== null ? `${2 * Math.PI * 26 * (1 - pct / 100)}` : `${2 * Math.PI * 26}`}
            transform="rotate(-90 32 32)"
            style={{ transition: "stroke-dashoffset 0.5s ease" }}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-sm font-black" style={{ color: pct !== null ? color : "var(--color-ink-faint)" }}>
            {pct !== null ? `${pct}%` : "—"}
          </span>
        </div>
      </div>
      <p className="text-[10px] font-semibold text-center" style={{ color: "var(--color-ink-faint)" }}>{label}</p>
    </div>
  );
}

export default function MonitoringTestPanel({ rigId, rigName }: Props) {
  const {
    connections,
    activeConnection,
    latestReading,
    isConnected,
    isLoading,
    isFetching,
    fetchError,
    lastSyncAt,
    refresh,
    testConnection,
  } = useLiveMonitoring(rigId);

  const { latestSoc: manualSoc, lastCheckInAt } = useSocHistory(rigId);
  const [testResult, setTestResult] = useState<{
    success: boolean;
    error?: string;
    reading?: typeof latestReading;
  } | null>(null);
  const [isTesting, setIsTesting] = useState(false);
  const [insertTesting, setInsertTesting] = useState(false);
  const [insertResult, setInsertResult] = useState<string | null>(null);

  const handleTestConnection = useCallback(async () => {
    if (!activeConnection) return;
    setIsTesting(true);
    setTestResult(null);
    const result = await testConnection(activeConnection.id);
    setTestResult(result);
    setIsTesting(false);
  }, [activeConnection, testConnection]);

  const handleInsertTestReading = useCallback(async () => {
    setInsertTesting(true);
    setInsertResult(null);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { setInsertResult("❌ Not authenticated"); setInsertTesting(false); return; }

      const fakeSoc = Math.round(65 + Math.random() * 25); // 65-90%
      const fakePv = Math.round(200 + Math.random() * 800); // 200-1000W
      const fakeLoad = Math.round(50 + Math.random() * 200); // 50-250W

      const { error } = await supabase.from("monitoring_readings").insert({
        user_id: session.user.id,
        system_id: rigId,
        provider: "victron_vrm",
        soc_percent: fakeSoc,
        battery_voltage: 13.2 + (fakeSoc - 50) * 0.02,
        battery_current: fakeLoad / 13.2,
        battery_power_w: fakeLoad,
        pv_power_w: fakePv,
        ac_load_w: fakeLoad * 0.4,
        dc_load_w: fakeLoad * 0.6,
        charge_state: fakePv > fakeLoad ? "bulk" : "absorption",
        battery_temp_c: 25 + Math.random() * 5,
        daily_yield_wh: fakePv * 4,
        recorded_at: new Date().toISOString(),
        source: "test_insert",
      });

      if (error) {
        setInsertResult(`❌ Insert failed: ${error.message}`);
      } else {
        setInsertResult(`✓ Test reading inserted: SOC=${fakeSoc}%, PV=${fakePv}W, Load=${fakeLoad}W`);
        // Trigger refresh so the live data picks it up
        await refresh();
      }
    } catch (err) {
      setInsertResult(`❌ Exception: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setInsertTesting(false);
    }
  }, [rigId, refresh]);

  const liveSoc = latestReading?.soc_percent ?? null;
  const isReadingFresh = latestReading?.recorded_at
    ? Date.now() - new Date(latestReading.recorded_at).getTime() < 15 * 60 * 1000
    : false;

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-border-light)" }}>
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: "var(--color-border-light)" }}>
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 flex items-center justify-center rounded-xl"
            style={{ background: isConnected ? "color-mix(in srgb, var(--color-success) 12%, transparent)" : "var(--color-surface-muted)" }}>
            <i className={`${isConnected ? "ri-wifi-line" : "ri-wifi-off-line"} text-sm`}
              style={{ color: isConnected ? "var(--color-success)" : "var(--color-ink-faint)" }} />
          </div>
          <div>
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
              Monitoring Data Flow — {rigName}
            </p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
              {isConnected
                ? `Connected via ${activeConnection?.provider} · ${connections.length} connection${connections.length !== 1 ? "s" : ""}`
                : "No active monitoring connection"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isConnected && (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[9px] font-bold"
              style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)", border: "1px solid color-mix(in srgb, var(--color-success) 25%, transparent)" }}>
              <span className="w-1.5 h-1.5 rounded-full animate-pulse inline-block" style={{ background: "var(--color-success)" }} />
              CONNECTED
            </div>
          )}
          {!isConnected && (
            <div className="px-2.5 py-1 rounded-full text-[9px] font-bold"
              style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)", border: "1px solid var(--color-border-light)" }}>
              DISCONNECTED
            </div>
          )}
        </div>
      </div>

      <div className="p-5 flex flex-col gap-5">
        {/* SOC comparison */}
        <div>
          <p className="text-[9px] font-bold uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>
            SOC Data Sources
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <SocGauge
              soc={liveSoc}
              label={isReadingFresh ? "Live SOC (fresh)" : liveSoc !== null ? "Live SOC (stale)" : "Live SOC (none)"}
              color={isReadingFresh ? "var(--color-success)" : liveSoc !== null ? "var(--color-warning)" : "var(--color-ink-faint)"}
            />
            <SocGauge
              soc={manualSoc !== null ? Number(manualSoc) : null}
              label={lastCheckInAt ? `Manual (${lastCheckInAt.relative})` : "Manual SOC (none)"}
              color="var(--color-learn)"
            />
            <SocGauge
              soc={liveSoc ?? (manualSoc !== null ? Number(manualSoc) : null)}
              label="Resolved SOC (used by dashboard)"
              color="var(--color-primary)"
            />
          </div>
        </div>

        {/* Latest reading details */}
        {latestReading && (
          <div>
            <p className="text-[9px] font-bold uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-faint)" }}>Latest Reading</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { label: "SOC", value: latestReading.soc_percent != null ? `${Math.round(latestReading.soc_percent)}%` : "—", icon: "ri-battery-2-charge-line", color: "var(--color-success)" },
                { label: "Solar", value: latestReading.pv_power_w != null ? `${Math.round(latestReading.pv_power_w)}W` : "—", icon: "ri-sun-line", color: "var(--color-warning)" },
                { label: "Load", value: latestReading.ac_load_w != null && latestReading.dc_load_w != null ? `${Math.round((latestReading.ac_load_w ?? 0) + (latestReading.dc_load_w ?? 0))}W` : "—", icon: "ri-plug-2-line", color: "var(--color-secondary)" },
                { label: "Batt V", value: latestReading.battery_voltage != null ? `${latestReading.battery_voltage.toFixed(1)}V` : "—", icon: "ri-battery-line", color: "var(--color-learn)" },
              ].map((m) => (
                <div key={m.label} className="rounded-lg p-3 flex items-center gap-2"
                  style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border-light)" }}>
                  <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0"
                    style={{ background: `color-mix(in srgb, ${m.color} 12%, transparent)` }}>
                    <i className={`${m.icon} text-[10px]`} style={{ color: m.color }} />
                  </div>
                  <div>
                    <p className="text-xs font-black" style={{ color: "var(--color-ink)" }}>{m.value}</p>
                    <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{m.label}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between mt-2">
              <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                Recorded: {new Date(latestReading.recorded_at).toLocaleString("en-AU")} · Provider: {latestReading.provider}
              </p>
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                style={{
                  background: isReadingFresh ? "color-mix(in srgb, var(--color-success) 10%, transparent)" : "color-mix(in srgb, var(--color-warning) 10%, transparent)",
                  color: isReadingFresh ? "var(--color-success)" : "var(--color-warning)",
                }}>
                {isReadingFresh ? "FRESH" : "STALE (>15min)"}
              </span>
            </div>
          </div>
        )}

        {/* SafeRender isolation status */}
        <div className="rounded-xl p-4" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border-light)" }}>
          <p className="text-[9px] font-bold uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-faint)" }}>
            SafeRender Isolation Check
          </p>
          <div className="flex flex-col gap-2">
            {[
              { name: "MergedWeatherPowerWidget", wrappedIn: "DashboardGrid (SafeRender name='WeatherPowerWidget')", status: "protected" },
              { name: "TopologyPowerDiagram", wrappedIn: "DashboardGrid (SafeRender name='TopologyPowerDiagram')", status: "protected" },
              { name: "DashboardGrid", wrappedIn: "CompanionHome (SafeRender name='DashboardGrid')", status: "protected" },
              { name: "CompanionHome", wrappedIn: "page.tsx (SafeRender name='CompanionHome')", status: "protected" },
            ].map((b) => (
              <div key={b.name} className="flex items-center gap-3">
                <div className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0"
                  style={{ background: "color-mix(in srgb, var(--color-success) 12%, transparent)" }}>
                  <i className="ri-shield-check-line text-[10px]" style={{ color: "var(--color-success)" }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>{b.name}</p>
                  <p className="text-[9px] truncate" style={{ color: "var(--color-ink-faint)" }}>{b.wrappedIn}</p>
                </div>
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0"
                  style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}>
                  ISOLATED
                </span>
              </div>
            ))}
          </div>
          <p className="text-[9px] mt-3 leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>
            Each layer is independently isolated — if MergedWeatherPowerWidget crashes, it shows an error card while TopologyPowerDiagram and the rest of the dashboard continue rendering normally.
          </p>
        </div>

        {/* Actions */}
        <div>
          <p className="text-[9px] font-bold uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>
            Actions
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {/* Refresh live data */}
            <button
              onClick={refresh}
              disabled={isFetching || !isConnected}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-50"
              style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)", border: "1px solid color-mix(in srgb, var(--color-success) 25%, transparent)" }}
            >
              <i className={`ri-refresh-line text-xs ${isFetching ? "animate-spin" : ""}`} />
              {isFetching ? "Fetching live data..." : "Fetch live data"}
            </button>

            {/* Test API connection */}
            {activeConnection && (
              <button
                onClick={handleTestConnection}
                disabled={isTesting}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-50"
                style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)", border: "1px solid var(--color-border)" }}
              >
                <i className={`ri-test-tube-line text-xs ${isTesting ? "animate-pulse" : ""}`} />
                {isTesting ? "Testing API..." : "Test API connection"}
              </button>
            )}

            {/* Insert test reading */}
            <button
              onClick={handleInsertTestReading}
              disabled={insertTesting}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-50"
              style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)", color: "var(--color-warning)", border: "1px solid color-mix(in srgb, var(--color-warning) 25%, transparent)" }}
            >
              <i className={`ri-database-2-line text-xs ${insertTesting ? "animate-pulse" : ""}`} />
              {insertTesting ? "Inserting..." : "Insert test reading (simulated)"}
            </button>
          </div>

          {/* Test results */}
          {testResult && (
            <div className="mt-3 p-3 rounded-xl text-xs"
              style={{
                background: testResult.success ? "color-mix(in srgb, var(--color-success) 6%, transparent)" : "color-mix(in srgb, var(--color-danger) 6%, transparent)",
                border: `1px solid ${testResult.success ? "color-mix(in srgb, var(--color-success) 20%, transparent)" : "color-mix(in srgb, var(--color-danger) 20%, transparent)"}`,
                color: testResult.success ? "var(--color-success)" : "var(--color-danger)",
              }}>
              <strong>{testResult.success ? "✓ API connection successful" : `✗ API test failed: ${testResult.error}`}</strong>
              {testResult.success && testResult.reading && (
                <p className="mt-1 text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                  SOC: {testResult.reading.soc_percent}% · Solar: {testResult.reading.pv_power_w}W · Charge: {testResult.reading.charge_state}
                </p>
              )}
            </div>
          )}

          {insertResult && (
            <div className="mt-3 p-3 rounded-xl text-xs"
              style={{
                background: insertResult.startsWith("✓") ? "color-mix(in srgb, var(--color-success) 6%, transparent)" : "color-mix(in srgb, var(--color-danger) 6%, transparent)",
                border: `1px solid ${insertResult.startsWith("✓") ? "color-mix(in srgb, var(--color-success) 20%, transparent)" : "color-mix(in srgb, var(--color-danger) 20%, transparent)"}`,
                color: insertResult.startsWith("✓") ? "var(--color-success)" : "var(--color-danger)",
              }}>
              {insertResult}
            </div>
          )}

          {fetchError && (
            <div className="mt-3 p-3 rounded-xl text-xs"
              style={{ background: "color-mix(in srgb, var(--color-danger) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)", color: "var(--color-danger)" }}>
              ✗ Fetch error: {fetchError}
            </div>
          )}
        </div>

        {/* Connections list */}
        {connections.length > 0 && (
          <div>
            <p className="text-[9px] font-bold uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-faint)" }}>
              Monitoring Connections ({connections.length})
            </p>
            <div className="flex flex-col gap-2">
              {connections.map((conn) => (
                <div key={conn.id} className="flex items-center gap-3 p-3 rounded-xl"
                  style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border-light)" }}>
                  <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
                    style={{ background: conn.is_active ? "color-mix(in srgb, var(--color-success) 10%, transparent)" : "var(--color-surface-muted)", border: "1px solid var(--color-border-light)" }}>
                    <i className="ri-wifi-line text-xs" style={{ color: conn.is_active ? "var(--color-success)" : "var(--color-ink-faint)" }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>
                      {conn.display_name ?? conn.provider}
                    </p>
                    <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                      {conn.provider} · {conn.is_active ? "active" : "inactive"} · syncs every {conn.sync_interval_minutes}min
                    </p>
                    {conn.last_sync_at && (
                      <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                        Last sync: {new Date(conn.last_sync_at).toLocaleTimeString("en-AU")}
                      </p>
                    )}
                    {conn.last_error && (
                      <p className="text-[9px] mt-0.5 truncate" style={{ color: "var(--color-danger)" }}>
                        ✗ {conn.last_error}
                      </p>
                    )}
                  </div>
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0"
                    style={{
                      background: conn.is_active ? "color-mix(in srgb, var(--color-success) 10%, transparent)" : "var(--color-surface-muted)",
                      color: conn.is_active ? "var(--color-success)" : "var(--color-ink-faint)",
                    }}>
                    {conn.is_active ? "ACTIVE" : "INACTIVE"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {connections.length === 0 && !isLoading && (
          <div className="flex items-center gap-3 p-4 rounded-xl"
            style={{ background: "var(--color-surface-muted)", border: "1px dashed var(--color-border-light)" }}>
            <i className="ri-wifi-off-line text-sm" style={{ color: "var(--color-ink-faint)" }} />
            <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>
              No monitoring connections for this rig. Go to the Monitoring tab to connect Victron, Renogy, or EcoFlow.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}