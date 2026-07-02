import { Component, type ReactNode, useState, useEffect } from "react";

interface SafeRenderState {
  hasError: boolean;
  error: Error | null;
  errorInfo: string | null;
  reported: boolean;
  showDetails: boolean;
}

interface SafeRenderProps {
  children: ReactNode;
  fallback?: ReactNode;
  name?: string;
  /** Show a "What's wrong?" diagnostic button in the fallback. Default: true */
  showDiagnostic?: boolean;
  /** Auto-log crash to Supabase feedback table. Default: true */
  autoLog?: boolean;
}

// ── Extract hook fingerprint from stack trace ────────────────────────────────
// Scans the stack for known hook names to identify which hook threw
function extractHookFromStack(stack: string | undefined): string | null {
  if (!stack) return null;
  const KNOWN_HOOKS = [
    "useRigBriefing", "useActiveRig", "useUnifiedPowerModel", "useRigSolarForecast",
    "useLiveMonitoring", "useSocHistory", "useMonitoringAnomalies", "useRigHealthScore",
    "useMaintenanceReminders", "usePredictiveMaintenance", "useSeasonalProfile",
    "useHealthInsights", "useHealthScoreHistory", "useHealth", "useAuth",
    "useDynamicDecisions", "useWattDailyBriefing", "useEnhancedDiagnostics",
  ];
  for (const hook of KNOWN_HOOKS) {
    if (stack.includes(hook)) return hook;
  }
  // Try to extract function names from frames
  const frameMatch = stack.match(/at (\w+)\s/);
  if (frameMatch) return frameMatch[1];
  return null;
}

// ── Build diagnostic report ───────────────────────────────────────────────────
function buildDiagnosticReport(name: string, error: Error, errorInfo: string | null): Record<string, unknown> {
  const hookName = extractHookFromStack(error.stack);
  const firstFrame = error.stack?.split("\n").find((l) => l.includes(".tsx:") || l.includes(".ts:"));

  return {
    component: name,
    message: error.message,
    stack: error.stack,
    componentStack: errorInfo,
    hookName,
    firstFrame,
    url: window.location.href,
    pathname: window.location.pathname,
    userAgent: navigator.userAgent,
    timestamp: new Date().toISOString(),
    authReady: typeof window !== "undefined" ? (window as Record<string, unknown>).__offgrid_auth_ready__ ?? "unknown" : "unknown",
  };
}

// ── Log crash to Supabase feedback table (silent) ────────────────────────────
async function logCrashToFeedback(name: string, error: Error, errorInfo: string | null): Promise<void> {
  try {
    const { supabase } = await import("@/lib/supabase");
    const report = buildDiagnosticReport(name, error, errorInfo);
    const hookMsg = report.hookName ? ` [Hook: ${report.hookName}]` : "";
    await supabase.from("feedback").insert({
      type: "bug",
      title: `[AUTO CRASH] ${name}${hookMsg}`,
      message: [
        `[AUTO CRASH REPORT] Component: ${name}${hookMsg}`,
        `Error: ${error.message}`,
        `Page: ${window.location.pathname}`,
        report.firstFrame ? `At: ${report.firstFrame}` : null,
        `\nStack:\n${error.stack?.split("\n").slice(0, 12).join("\n") ?? "N/A"}`,
        errorInfo ? `\nComponent Stack:\n${errorInfo.split("\n").slice(0, 8).join("\n")}` : null,
        `\nUser Agent: ${navigator.userAgent}`,
      ].filter(Boolean).join("\n"),
      page: window.location.pathname,
      created_at: new Date().toISOString(),
    });
  } catch {
    // Silently fail — error reporting must never cause more errors
  }
}

// ── Send full report to edge function ────────────────────────────────────────
async function reportToEdgeFunction(name: string, error: Error, errorInfo: string | null): Promise<void> {
  try {
    const { supabase } = await import("@/lib/supabase");
    const report = buildDiagnosticReport(name, error, errorInfo);
    await supabase.functions.invoke("log-client-error", { body: report });
  } catch {
    console.warn("[SafeRender] Could not send error report to server");
  }
}

// ── Diagnostic fallback UI ────────────────────────────────────────────────────
function DiagnosticFallback({
  name,
  error,
  errorInfo,
  showDiagnostic,
  autoReported,
}: {
  name: string;
  error: Error | null;
  errorInfo: string | null;
  showDiagnostic: boolean;
  autoReported: boolean;
}) {
  const [reported, setReported] = useState(autoReported);
  const [reporting, setReporting] = useState(false);
  // Unified: one toggle for the combined diagnostics panel
  const [showDiagPanel, setShowDiagPanel] = useState(false);

  const hookName = error ? extractHookFromStack(error.stack) : null;
  const firstFrame = error?.stack?.split("\n").find((l) => l.includes(".tsx:") || l.includes(".ts:"));

  const handleReport = async () => {
    if (!error || reported) return;
    setReporting(true);
    await Promise.all([
      logCrashToFeedback(name, error, errorInfo),
      reportToEdgeFunction(name, error, errorInfo),
    ]);
    setReported(true);
    setReporting(false);
  };

  const handleReload = () => window.location.reload();

  return (
    <div
      className="rounded-2xl border overflow-hidden"
      style={{
        background: "var(--color-card)",
        borderColor: "color-mix(in srgb, var(--color-warning) 30%, var(--color-border-light))",
      }}
    >
      {/* Header */}
      <div
        className="px-4 py-3 flex items-center gap-3"
        style={{
          background: "color-mix(in srgb, var(--color-warning) 6%, var(--color-surface))",
          borderBottom: "1px solid color-mix(in srgb, var(--color-warning) 20%, var(--color-border-light))",
        }}
      >
        <div
          className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0"
          style={{ background: "color-mix(in srgb, var(--color-warning) 12%, transparent)" }}
        >
          <i className="ri-alert-line text-sm" style={{ color: "var(--color-warning)" }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
            {name ? `${name} couldn't load` : "This section couldn't load"}
          </p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
            Your data is safe — just this widget hit a snag
          </p>
        </div>
      </div>

      {/* Unified diagnostics panel */}
      {showDiagPanel && (
        <div
          className="mx-3 mt-3 rounded-xl p-3 text-left"
          style={{ background: "color-mix(in srgb, var(--color-ink) 4%, transparent)", border: "1px solid color-mix(in srgb, var(--color-danger) 25%, transparent)" }}
        >
          <div className="flex items-center gap-1.5 mb-2">
            <i className="ri-stethoscope-line text-sm" style={{ color: "var(--color-danger)" }} />
            <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-danger)" }}>
              Dashboard Diagnostics — {name}
            </p>
          </div>

          {hookName && (
            <div className="mb-2 flex items-start gap-2">
              <span className="text-[9px] font-bold uppercase tracking-wider mt-0.5 whitespace-nowrap" style={{ color: "var(--color-ink-faint)", minWidth: 56 }}>Hook</span>
              <code className="text-[10px] font-mono px-1.5 py-0.5 rounded" style={{ background: "color-mix(in srgb, var(--color-danger) 8%, transparent)", color: "var(--color-danger)" }}>
                {hookName}
              </code>
              <span className="text-[9px]" style={{ color: "var(--color-ink-muted)" }}>— likely crash source</span>
            </div>
          )}

          {error && (
            <div className="mb-2">
              <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>Error message</p>
              <pre className="text-[9px] whitespace-pre-wrap break-all leading-relaxed p-2 rounded" style={{ background: "color-mix(in srgb, var(--color-danger) 6%, transparent)", color: "var(--color-danger)" }}>
                {error.message}
              </pre>
            </div>
          )}

          {firstFrame && (
            <div className="mb-2">
              <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>Crash location</p>
              <pre className="text-[9px] whitespace-pre-wrap break-all leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                {firstFrame.trim()}
              </pre>
            </div>
          )}

          {error?.stack && (
            <div>
              <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>Stack (first 10 frames)</p>
              <pre className="text-[8px] whitespace-pre-wrap break-all leading-relaxed max-h-32 overflow-auto" style={{ color: "var(--color-ink-faint)" }}>
                {error.stack.split("\n").slice(0, 10).join("\n")}
              </pre>
            </div>
          )}

          {errorInfo && (
            <div className="mt-2">
              <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>React component tree</p>
              <pre className="text-[8px] whitespace-pre-wrap break-all leading-relaxed max-h-24 overflow-auto" style={{ color: "var(--color-ink-faint)" }}>
                {errorInfo.split("\n").slice(0, 8).join("\n")}
              </pre>
            </div>
          )}
        </div>
      )}

      {/* Actions */}
      {showDiagnostic && (
        <div className="px-4 py-3 flex flex-wrap items-center gap-2">
          <button
            onClick={handleReload}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: "var(--color-primary)" }}
          >
            <i className="ri-refresh-line text-xs" />
            Refresh page
          </button>

          {!reported ? (
            <button
              onClick={handleReport}
              disabled={reporting}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
              style={{
                background: "color-mix(in srgb, var(--color-warning) 10%, transparent)",
                color: "var(--color-warning)",
                border: "1px solid color-mix(in srgb, var(--color-warning) 25%, transparent)",
                opacity: reporting ? 0.6 : 1,
              }}
            >
              <i className={`${reporting ? "ri-loader-4-line animate-spin" : "ri-bug-line"} text-xs`} />
              {reporting ? "Sending..." : "Report sent — we're on it"}
            </button>
          ) : (
            <span
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold"
              style={{
                background: "color-mix(in srgb, var(--color-success) 10%, transparent)",
                color: "var(--color-success)",
                border: "1px solid color-mix(in srgb, var(--color-success) 25%, transparent)",
              }}
            >
              <i className="ri-check-line text-xs" />
              Report sent — we&apos;re on it
            </span>
          )}

          {/* Single unified toggle — replaces both "Debug" and "Show technical details" */}
          <button
            onClick={() => setShowDiagPanel((v) => !v)}
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-[10px] font-medium cursor-pointer whitespace-nowrap"
            style={{
              background: showDiagPanel ? "color-mix(in srgb, var(--color-danger) 10%, transparent)" : "transparent",
              color: showDiagPanel ? "var(--color-danger)" : "var(--color-ink-faint)",
              border: `1px solid ${showDiagPanel ? "color-mix(in srgb, var(--color-danger) 25%, transparent)" : "var(--color-border-light)"}`,
            }}
          >
            <i className="ri-bug-2-line text-[10px]" />
            {showDiagPanel ? "Hide details" : "Show details"}
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * SafeRender — Isolated error boundary for individual sections.
 *
 * Features:
 * - Wraps a component tree so crashes show a fallback, not a full-page crash
 * - Dashboard diagnostics debug mode: identifies which hook threw and shows exact frame
 * - Auto-logs crashes to Supabase feedback table for every dashboard failure
 * - Manual "What's wrong? Report this" button for user-initiated reporting
 * - "Show technical details" toggle for dev troubleshooting
 */
export class SafeRender extends Component<SafeRenderProps, SafeRenderState> {
  constructor(props: SafeRenderProps) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null, reported: false, showDetails: false };
  }

  static getDerivedStateFromError(error: Error): Partial<SafeRenderState> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: { componentStack: string }) {
    const name = this.props.name ?? "unknown";
    console.error(`[SafeRender:${name}]`, error, errorInfo);
    this.setState({ errorInfo: errorInfo.componentStack });

    const shouldAutoLog = this.props.autoLog !== false;
    if (shouldAutoLog) {
      // Always log to Supabase feedback — even if the user never clicks "Report"
      logCrashToFeedback(name, error, errorInfo.componentStack).catch(() => null);
    }

    // Also send to edge function in non-dev environments for real-time alerting
    if (import.meta.env.MODE !== "development") {
      reportToEdgeFunction(name, error, errorInfo.componentStack).catch(() => null);
    }
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;

      const showDiagnostic = this.props.showDiagnostic !== false;

      return (
        <DiagnosticFallback
          name={this.props.name ?? "Dashboard section"}
          error={this.state.error}
          errorInfo={this.state.errorInfo}
          showDiagnostic={showDiagnostic}
          // Already auto-reported in componentDidCatch — tell the UI not to show "pending" state
          autoReported={this.props.autoLog !== false && import.meta.env.MODE !== "development"}
        />
      );
    }
    return this.props.children;
  }
}

/** Hook-style wrapper for SafeRender */
export function SafeRenderSection({
  children,
  fallback,
  name,
  showDiagnostic,
  autoLog,
}: SafeRenderProps) {
  return (
    <SafeRender fallback={fallback} name={name} showDiagnostic={showDiagnostic} autoLog={autoLog}>
      {children}
    </SafeRender>
  );
}