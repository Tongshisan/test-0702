import { useState } from "react";
import { supabase } from "@/lib/supabase";

interface ProbeResult {
  deviceId: string;
  name: string;
  category: string;
  sku: string;
  onlineStatus: string;
  latestData: unknown;
  datamap: unknown;
  error: string | null;
}

interface HistoricalAttempt {
  deviceId: string;
  deviceName: string;
  endpoint: string;
  params: Record<string, string>;
  data: unknown;
  error: string | null;
}

interface DiagnosticResult {
  success: boolean;
  timestamp: string;
  hub: {
    deviceId: string;
    name: string;
    online: string | null;
    firmware: string | null;
    sku: string | null;
  };
  deviceCount: number;
  probes: ProbeResult[];
  historicalAttempts?: HistoricalAttempt[];
  historicalAttempt?: {
    endpoint: string;
    params: Record<string, string>;
    data: unknown;
    error: string | null;
  };
  rawDeviceList: unknown[];
}

interface Props {
  connectionId: string;
}

export default function RenogyDiagnosticPanel({ connectionId }: Props) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<DiagnosticResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expandedDevices, setExpandedDevices] = useState<Set<number>>(new Set());
  const [expandedHistory, setExpandedHistory] = useState<Set<number>>(new Set());

  const runDiagnostic = async () => {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const { data, error: fnError } = await supabase.functions.invoke("diagnose-renogy-data", {
        body: { connection_id: connectionId },
      });
      if (fnError) throw fnError;
      if (!data?.success) throw new Error(data?.error || "Diagnostic failed");
      setResult(data as DiagnosticResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  };

  const toggleDevice = (idx: number) => {
    setExpandedDevices((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const toggleHistory = (idx: number) => {
    setExpandedHistory((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  return (
    <div className="space-y-4">
      {/* Header card */}
      <div
        className="rounded-2xl border p-5"
        style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
      >
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 flex items-center justify-center rounded-xl"
              style={{ background: "color-mix(in srgb, var(--color-learn) 12%, transparent)" }}
            >
              <i className="ri-bug-line text-lg" style={{ color: "var(--color-learn)" }} />
            </div>
            <div>
              <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>
                Renogy Diagnostic Probe
              </p>
              <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
                Dumps raw API responses from each sub-device to map field names
              </p>
            </div>
          </div>
          <button
            onClick={runDiagnostic}
            disabled={loading}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
            style={{
              background: loading
                ? "var(--color-surface-muted)"
                : "var(--color-build)",
              color: loading ? "var(--color-ink-faint)" : "#fff",
            }}
          >
            <i className={`ri-bug-line text-xs ${loading ? "animate-spin" : ""}`} />
            {loading ? "Probing Renogy API..." : "Run Probe"}
          </button>
        </div>

        {error && (
          <div
            className="mt-3 p-3 rounded-lg text-[11px] font-semibold"
            style={{
              background: "color-mix(in srgb, var(--color-danger) 8%, transparent)",
              color: "var(--color-danger)",
            }}
          >
            {error}
          </div>
        )}

        {result && (
          <div className="mt-3 flex items-center gap-2 text-[10px] flex-wrap" style={{ color: "var(--color-ink-muted)" }}>
            <span className="font-bold" style={{ color: "var(--color-ink)" }}>
              {result.hub.name}
            </span>
            <span>·</span>
            <span>{result.hub.deviceId}</span>
            {result.hub.sku && (
              <>
                <span>·</span>
                <span className="font-mono" style={{ color: "var(--color-ink)" }}>{result.hub.sku}</span>
              </>
            )}
            <span>·</span>
            <span>{result.deviceCount} sub-devices</span>
            <span>·</span>
            <span>{new Date(result.timestamp).toLocaleTimeString()}</span>
          </div>
        )}
      </div>

      {/* Probe results */}
      {result && (
        <div className="space-y-3">
          {result.probes.map((probe, idx) => (
            <div
              key={probe.deviceId || idx}
              className="rounded-xl border overflow-hidden"
              style={{ borderColor: "var(--color-surface-border)" }}
            >
              <button
                onClick={() => toggleDevice(idx)}
                className="w-full flex items-center justify-between p-3 text-left cursor-pointer"
                style={{ background: "var(--color-surface-subtle)" }}
              >
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                    {probe.name || "Unknown Device"}
                  </span>
                  <span
                    className="text-[8px] font-black px-1.5 py-0.5 rounded-full"
                    style={{
                      background:
                        probe.onlineStatus === "online"
                          ? "color-mix(in srgb, var(--color-success) 10%, transparent)"
                          : "color-mix(in srgb, var(--color-danger) 10%, transparent)",
                      color:
                        probe.onlineStatus === "online"
                          ? "var(--color-success)"
                          : "var(--color-danger)",
                    }}
                  >
                    {probe.onlineStatus.toUpperCase()}
                  </span>
                  <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                    {probe.category}
                  </span>
                  <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                    {probe.sku}
                  </span>
                </div>
                <i
                  className={`ri-arrow-down-s-line text-sm transition-transform ${
                    expandedDevices.has(idx) ? "rotate-180" : ""
                  }`}
                  style={{ color: "var(--color-ink-faint)" }}
                />
              </button>

              {expandedDevices.has(idx) && (
                <div className="p-3 space-y-3" style={{ background: "var(--color-card)" }}>
                  {probe.error ? (
                    <p
                      className="text-[10px] font-semibold"
                      style={{ color: "var(--color-danger)" }}
                    >
                      Error: {probe.error}
                    </p>
                  ) : (
                    <>
                      <div>
                        <p
                          className="text-[9px] font-bold uppercase tracking-wider mb-1"
                          style={{ color: "var(--color-ink-faint)" }}
                        >
                          Latest Data (raw JSON)
                        </p>
                        <pre
                          className="text-[10px] p-3 rounded-lg overflow-x-auto leading-relaxed"
                          style={{
                            background: "var(--color-surface-subtle)",
                            color: "var(--color-ink)",
                            fontFamily: "ui-monospace, SFMono-Regular, monospace",
                          }}
                        >
                          {JSON.stringify(probe.latestData, null, 2)}
                        </pre>
                      </div>

                      {probe.datamap && (
                        <div>
                          <p
                            className="text-[9px] font-bold uppercase tracking-wider mb-1"
                            style={{ color: "var(--color-ink-faint)" }}
                          >
                            Datamap (Schema)
                          </p>
                          <pre
                            className="text-[10px] p-3 rounded-lg overflow-x-auto leading-relaxed"
                            style={{
                              background: "var(--color-surface-subtle)",
                              color: "var(--color-ink)",
                              fontFamily: "ui-monospace, SFMono-Regular, monospace",
                            }}
                          >
                            {JSON.stringify(probe.datamap, null, 2)}
                          </pre>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          ))}

          {/* ── Historical Energy Data ── */}
          <div
            className="rounded-xl border overflow-hidden"
            style={{ borderColor: "var(--color-surface-border)" }}
          >
            <div
              className="p-3 flex items-center justify-between"
              style={{ background: "var(--color-surface-subtle)" }}
            >
              <div>
                <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                  Historical Energy Data
                </p>
                <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                  Per-device history endpoint probes
                </p>
              </div>
            </div>

            {(() => {
              const attempts = result.historicalAttempts ?? (result.historicalAttempt ? [result.historicalAttempt] : []);
              if (attempts.length === 0) {
                return (
                  <div className="p-6 text-center" style={{ background: "var(--color-card)" }}>
                    <i className="ri-history-line text-2xl mb-2" style={{ color: "var(--color-ink-faint)" }} />
                    <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>
                      No historical endpoints attempted
                    </p>
                    <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                      The function didn't find any devices to probe for history data.
                    </p>
                  </div>
                );
              }

              return (
                <div className="p-3 space-y-2" style={{ background: "var(--color-card)" }}>
                  {attempts.map((attempt, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border overflow-hidden"
                      style={{ borderColor: "var(--color-surface-border)" }}
                    >
                      <button
                        onClick={() => toggleHistory(idx)}
                        className="w-full flex items-center justify-between p-2.5 text-left cursor-pointer"
                        style={{ background: "var(--color-surface-subtle)" }}
                      >
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>
                            {attempt.deviceName || "Unknown"}
                          </span>
                          {attempt.error ? (
                            <span
                              className="text-[8px] font-black px-1.5 py-0.5 rounded-full"
                              style={{
                                background: "color-mix(in srgb, var(--color-danger) 10%, transparent)",
                                color: "var(--color-danger)",
                              }}
                            >
                              ERROR
                            </span>
                          ) : attempt.data ? (
                            <span
                              className="text-[8px] font-black px-1.5 py-0.5 rounded-full"
                              style={{
                                background: "color-mix(in srgb, var(--color-success) 10%, transparent)",
                                color: "var(--color-success)",
                              }}
                            >
                              DATA
                            </span>
                          ) : (
                            <span
                              className="text-[8px] font-black px-1.5 py-0.5 rounded-full"
                              style={{
                                background: "color-mix(in srgb, var(--color-warning) 10%, transparent)",
                                color: "var(--color-warning)",
                              }}
                            >
                              EMPTY
                            </span>
                          )}
                        </div>
                        <i
                          className={`ri-arrow-down-s-line text-sm transition-transform ${
                            expandedHistory.has(idx) ? "rotate-180" : ""
                          }`}
                          style={{ color: "var(--color-ink-faint)" }}
                        />
                      </button>
                      {expandedHistory.has(idx) && (
                        <div className="p-3" style={{ background: "var(--color-card)" }}>
                          <p className="text-[9px] mb-1.5" style={{ color: "var(--color-ink-faint)" }}>
                            {attempt.endpoint}?year={attempt.params.year}&month={attempt.params.month}
                          </p>
                          {attempt.error ? (
                            <div
                              className="p-2.5 rounded-lg text-[10px] font-semibold"
                              style={{
                                background: "color-mix(in srgb, var(--color-danger) 8%, transparent)",
                                color: "var(--color-danger)",
                              }}
                            >
                              {attempt.error}
                            </div>
                          ) : attempt.data != null ? (
                            <pre
                              className="text-[10px] p-3 rounded-lg overflow-x-auto leading-relaxed"
                              style={{
                                background: "var(--color-surface-subtle)",
                                color: "var(--color-ink)",
                                fontFamily: "ui-monospace, SFMono-Regular, monospace",
                              }}
                            >
                              {JSON.stringify(attempt.data, null, 2)}
                            </pre>
                          ) : (
                            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                              No data returned from this endpoint.
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>

          {/* Raw device list */}
          {result.rawDeviceList && result.rawDeviceList.length > 0 && (
            <div
              className="rounded-xl border overflow-hidden"
              style={{ borderColor: "var(--color-surface-border)" }}
            >
              <div className="p-3" style={{ background: "var(--color-surface-subtle)" }}>
                <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                  Raw Device List
                </p>
              </div>
              <div className="p-3" style={{ background: "var(--color-card)" }}>
                <pre
                  className="text-[10px] p-3 rounded-lg overflow-x-auto leading-relaxed"
                  style={{
                    background: "var(--color-surface-subtle)",
                    color: "var(--color-ink)",
                    fontFamily: "ui-monospace, SFMono-Regular, monospace",
                  }}
                >
                  {JSON.stringify(result.rawDeviceList, null, 2)}
                </pre>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}