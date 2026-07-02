import { Component, type ReactNode } from "react";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export default class TripErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("Trip planner error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        this.props.fallback ?? (
          <div className="min-h-screen flex items-center justify-center px-6" style={{ background: "#f8f6f1" }}>
            <div className="text-center max-w-md">
              <div className="w-16 h-16 flex items-center justify-center rounded-2xl mx-auto mb-5" style={{ background: "#f0ece4", border: "1px solid #e8e3da" }}>
                <i className="ri-error-warning-line text-2xl" style={{ color: "var(--color-danger)" }} />
              </div>
              <h2 className="text-lg font-black mb-2" style={{ color: "#1c2b1e" }}>Something went wrong</h2>
              <p className="text-sm mb-4" style={{ color: "#7a8a7c" }}>
                The trip planner encountered an error. Your data is safe — try refreshing the page.
              </p>
              <button
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
                style={{ background: "var(--color-build, var(--color-warning))" }}
              >
                <i className="ri-refresh-line" />Reload Page
              </button>
            </div>
          </div>
        )
      );
    }
    return this.props.children;
  }
}