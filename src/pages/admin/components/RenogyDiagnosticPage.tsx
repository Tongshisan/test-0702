import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";

export default function RenogyDiagnosticPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<unknown>(null);
  const [connectionId, setConnectionId] = useState("");

  const runDiagnostic = async () => {
    if (!connectionId.trim()) {
      setError("Enter a connection ID");
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const { data, error: fnError } = await supabase.functions.invoke("diagnose-renogy-data", {
        body: { connection_id: connectionId.trim() },
      });
      if (fnError) throw fnError;
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--color-surface)] p-6">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 flex items-center justify-center rounded-xl bg-[var(--color-primary)]/10">
            <i className="ri-bug-line text-[var(--color-primary)]" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[var(--color-ink)]">Renogy Diagnostic Probe</h1>
            <p className="text-sm text-[var(--color-ink-muted)]">
              Dumps raw API responses from every sub-device on your hub
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 mb-6">
          <input
            type="text"
            value={connectionId}
            onChange={(e) => setConnectionId(e.target.value)}
            placeholder="Connection ID (e.g., c1d5f6f8-e4f7-49c4-8bc6-b0000acabc79)"
            className="flex-1 px-4 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink-faint)]"
          />
          <button
            onClick={runDiagnostic}
            disabled={loading}
            className="px-5 py-2.5 rounded-xl bg-[var(--color-primary)] text-white text-sm font-bold cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <i className="ri-loader-4-line animate-spin" />
                Probing...
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <i className="ri-radar-line" />
                Run Probe
              </span>
            )}
          </button>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 text-sm mb-6">
            <i className="ri-error-warning-line mr-2" />
            {error}
          </div>
        )}

        {result && (
          <div className="space-y-4">
            {/* Hub summary */}
            <div className="p-4 rounded-xl bg-[var(--color-card)] border border-[var(--color-border)]">
              <h2 className="text-sm font-bold text-[var(--color-ink)] mb-2">Hub Summary</h2>
              <pre className="text-xs text-[var(--color-ink-muted)] overflow-auto max-h-40 p-2 bg-[var(--color-surface)] rounded-lg">
                {JSON.stringify((result as Record<string, unknown>)?.hub, null, 2)}
              </pre>
            </div>

            {/* Device probes */}
            <div className="p-4 rounded-xl bg-[var(--color-card)] border border-[var(--color-border)]">
              <h2 className="text-sm font-bold text-[var(--color-ink)] mb-2">
                Device Probes ({((result as Record<string, unknown>)?.probes as Array<unknown>)?.length ?? 0} devices)
              </h2>
              <div className="space-y-3">
                {(((result as Record<string, unknown>)?.probes as Array<Record<string, unknown>>) ?? []).map((probe, i) => (
                  <div key={i} className="border border-[var(--color-border)] rounded-lg overflow-hidden">
                    <div className="px-3 py-2 bg-[var(--color-surface)] flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[var(--color-ink)]">{String(probe.name ?? "Unknown")}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[var(--color-primary)]/10 text-[var(--color-primary)]">
                          {String(probe.category ?? "?")}
                        </span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${String(probe.onlineStatus ?? "").toLowerCase() === "online" ? "bg-green-500/10 text-green-500" : "bg-red-500/10 text-red-500"}`}>
                          {String(probe.onlineStatus ?? "?")}
                        </span>
                      </div>
                      <span className="text-[10px] text-[var(--color-ink-faint)] font-mono">{String(probe.deviceId ?? "")}</span>
                    </div>
                    <div className="px-3 py-2">
                      {probe.error ? (
                        <div className="text-xs text-red-500">{String(probe.error)}</div>
                      ) : (
                        <div className="space-y-2">
                          {/* Latest Data */}
                          <div>
                            <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-ink-faint)] mb-1">Latest Data</p>
                            <pre className="text-[11px] text-[var(--color-ink-muted)] overflow-auto max-h-60 p-2 bg-[var(--color-surface)] rounded-lg">
                              {JSON.stringify(probe.latestData, null, 2)}
                            </pre>
                          </div>
                          {/* Datamap */}
                          {probe.datamap && (
                            <div>
                              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-ink-faint)] mb-1">Datamap (Schema)</p>
                              <pre className="text-[11px] text-[var(--color-ink-muted)] overflow-auto max-h-40 p-2 bg-[var(--color-surface)] rounded-lg">
                                {JSON.stringify(probe.datamap, null, 2)}
                              </pre>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Historical attempt */}
            <div className="p-4 rounded-xl bg-[var(--color-card)] border border-[var(--color-border)]">
              <h2 className="text-sm font-bold text-[var(--color-ink)] mb-2">Historical Data Attempt</h2>
              <pre className="text-xs text-[var(--color-ink-muted)] overflow-auto max-h-40 p-2 bg-[var(--color-surface)] rounded-lg">
                {JSON.stringify((result as Record<string, unknown>)?.historicalAttempt, null, 2)}
              </pre>
            </div>

            {/* Full raw JSON */}
            <div className="p-4 rounded-xl bg-[var(--color-card)] border border-[var(--color-border)]">
              <h2 className="text-sm font-bold text-[var(--color-ink)] mb-2">Full Raw JSON</h2>
              <pre className="text-xs text-[var(--color-ink-muted)] overflow-auto max-h-[600px] p-2 bg-[var(--color-surface)] rounded-lg">
                {JSON.stringify(result, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}