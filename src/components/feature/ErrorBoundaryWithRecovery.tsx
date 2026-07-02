import { Component, type ReactNode } from "react";
import FadeIn from "@/components/base/FadeIn";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  sectionName?: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export default class ErrorBoundaryWithRecovery extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("ErrorBoundary caught:", error, info);
  }

  handleReload = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;

      return (
        <FadeIn>
          <div className="flex flex-col items-center py-12 px-6 text-center rounded-2xl" style={{ background: "#faf8f4", border: "1px solid #e0dbd0" }}>
            <div className="w-14 h-14 flex items-center justify-center rounded-2xl mb-4" style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.15)" }}>
              <i className="ri-error-warning-line text-2xl" style={{ color: "#ef4444" }} />
            </div>
            <p className="text-sm font-bold mb-1" style={{ color: "#1c2b1e" }}>
              {this.props.sectionName ? `${this.props.sectionName} had a hiccup` : "Something went wrong"}
            </p>
            <p className="text-xs max-w-xs leading-relaxed mb-4" style={{ color: "#a0b0a4" }}>
              Your data is safe. This is just a temporary issue. Try reloading this section.
            </p>
            <div className="flex gap-2">
              <button
                onClick={this.handleReload}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all"
                style={{ background: "#22c55e" }}
              >
                <i className="ri-refresh-line text-[10px]" />
                Reload section
              </button>
            </div>
            {this.state.error && (
              <p className="text-[10px] mt-3 font-mono max-w-xs truncate" style={{ color: "#c8d4ca" }}>
                {this.state.error.message}
              </p>
            )}
          </div>
        </FadeIn>
      );
    }

    return this.props.children;
  }
}