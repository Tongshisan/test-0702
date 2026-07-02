/**
 * WizardErrorBoundary — REAL error boundary that catches React render crashes.
 *
 * The previous version was a functional component listening to window.addEventListener("error"),
 * which does NOT catch React render errors. Only class-based componentDidCatch catches render crashes.
 */

import { Component, type ReactNode, type ErrorInfo } from "react";

interface Props {
  children: ReactNode;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export default class WizardErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[WizardErrorBoundary] Render crash:", error);
    console.error("[WizardErrorBoundary] Component stack:", info.componentStack);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    this.props.onReset?.();
  };

  render() {
    if (this.state.hasError) {
      const { error } = this.state;
      return (
        <div className="min-h-[400px] flex items-center justify-center p-6">
          <div
            className="w-full max-w-md rounded-2xl border p-6 text-center"
            style={{
              background: "var(--color-card)",
              borderColor: "color-mix(in srgb, var(--color-danger, #ef4444) 20%, var(--color-border))",
            }}
          >
            <div
              className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-4"
              style={{
                background: "color-mix(in srgb, var(--color-danger, #ef4444) 8%, var(--color-surface))",
                border: "1px solid color-mix(in srgb, var(--color-danger, #ef4444) 20%, var(--color-border))",
              }}
            >
              <i className="ri-error-warning-line text-2xl" style={{ color: "var(--color-danger, #ef4444)" }} />
            </div>
            <h3 className="text-lg font-black mb-2" style={{ color: "var(--color-ink)" }}>
              Wizard step crashed
            </h3>
            <p className="text-sm mb-4" style={{ color: "var(--color-ink-muted)" }}>
              We caught an error loading this step. Your answers are saved.
              Check the browser console for the full stack trace.
            </p>
            {error && (
              <div
                className="rounded-xl p-3 mb-4 text-left"
                style={{
                  background: "color-mix(in srgb, var(--color-danger, #ef4444) 4%, var(--color-surface))",
                  border: "1px solid color-mix(in srgb, var(--color-danger, #ef4444) 15%, var(--color-border))",
                }}
              >
                <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-danger, #ef4444)" }}>
                  Error
                </p>
                <p className="text-[11px] font-mono break-all" style={{ color: "var(--color-ink-muted)" }}>
                  {error.message}
                </p>
                {error.stack && (
                  <pre className="text-[9px] mt-2 overflow-auto max-h-32" style={{ color: "var(--color-ink-faint)" }}>
                    {error.stack}
                  </pre>
                )}
              </div>
            )}
            <div className="flex flex-col gap-2">
              <button
                onClick={this.handleReset}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
                style={{ background: "var(--color-learn)" }}
              >
                <i className="ri-refresh-line" /> Try again
              </button>
              <button
                onClick={() => window.location.reload()}
                className="w-full py-2.5 rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
                style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)", background: "var(--color-surface)" }}
              >
                <i className="ri-restart-line mr-1" /> Reload page
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}