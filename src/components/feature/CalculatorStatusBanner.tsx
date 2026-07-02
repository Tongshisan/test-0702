/**
 * CalculatorStatusBanner
 *
 * Shows a contextual banner on calculator pages based on feature_status:
 * - "in_testing" / "needs_retest" → amber "We're reviewing this calculator" warning
 * - "failed" → red "Known issue" warning
 * - "passing" → green "Verified" badge (subtle)
 *
 * Also shows the ReportCalculatorIssue inline flag button.
 */

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import ReportCalculatorIssue from "@/components/feature/ReportCalculatorIssue";
import SaveResultToSystemV2 from "@/components/feature/SaveResultToSystemV2";
import type { WriteBackComponent } from "@/components/feature/SaveResultToSystemV2";

interface TestStatus {
  test_status: "untested" | "passing" | "failing" | "needs_retest" | null;
  last_tested_at: string | null;
  test_pass_count: number | null;
  test_case_count: number | null;
}

interface CalculatorStatusBannerProps {
  featureId: string;
  featureLabel: string;
  calculatorInput?: Record<string, unknown>;
  calculatorOutput?: Record<string, unknown>;
  compact?: boolean;
  resultSummary?: string;
  writeBack?: {
    component: WriteBackComponent;
    payload: Record<string, unknown>;
    description: string;
  };
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const d = Math.floor(diff / 86400000);
  if (d === 0) return "today";
  if (d === 1) return "yesterday";
  if (d < 30) return `${d} days ago`;
  const m = Math.floor(d / 30);
  return `${m} month${m > 1 ? "s" : ""} ago`;
}

export default function CalculatorStatusBanner({
  featureId,
  featureLabel,
  calculatorInput,
  calculatorOutput,
  compact = false,
  resultSummary,
  writeBack,
}: CalculatorStatusBannerProps) {
  const [status, setStatus] = useState<TestStatus | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    supabase
      .from("feature_status")
      .select("test_status, last_tested_at, test_pass_count, test_case_count")
      .eq("id", featureId)
      .maybeSingle()
      .then(({ data }) => {
        setStatus(data as TestStatus | null);
        setLoaded(true);
      });
  }, [featureId]);

  if (!loaded) return null;

  const ts = status?.test_status;
  const lastTested = status?.last_tested_at;
  const passCount = status?.test_pass_count ?? 0;
  const totalCount = status?.test_case_count ?? 0;
  const passRate = totalCount > 0 ? Math.round((passCount / totalCount) * 100) : null;

  return (
    <div className="flex flex-col gap-2">
      {/* Known issue / in-testing banner */}
      {(ts === "failing" || ts === "needs_retest") && (
        <div className="flex items-start gap-3 rounded-xl px-4 py-3 border" style={{
          background: ts === "failing" ? "color-mix(in srgb, var(--color-danger) 6%, transparent)" : "color-mix(in srgb, var(--color-warning) 6%, transparent)",
          borderColor: ts === "failing" ? "color-mix(in srgb, var(--color-danger) 20%, transparent)" : "color-mix(in srgb, var(--color-warning) 20%, transparent)",
        }}>
          <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{
            background: ts === "failing" ? "color-mix(in srgb, var(--color-danger) 12%, transparent)" : "color-mix(in srgb, var(--color-warning) 12%, transparent)",
          }}>
            <i className={`text-sm ${ts === "failing" ? "ri-alarm-warning-line" : "ri-refresh-line"}`} style={{ color: ts === "failing" ? "var(--color-danger)" : "var(--color-warning)" }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold" style={{ color: ts === "failing" ? "var(--color-danger)" : "var(--color-warning)" }}>
              {ts === "failing"
                ? "Known issue with this calculator"
                : "This calculator is under review"}
            </p>
            <p className="text-[11px] mt-0.5 leading-relaxed" style={{ color: ts === "failing" ? "color-mix(in srgb, var(--color-danger) 80%, transparent)" : "color-mix(in srgb, var(--color-warning) 80%, transparent)" }}>
              {ts === "failing"
                ? "Our team is aware of a potential issue and is working on a fix. Results may not be accurate — please double-check critical values."
                : "We're reviewing this calculator to ensure accuracy. Results should be correct but we're running additional validation."}
              {lastTested && <span className="ml-1 opacity-70">Last reviewed {timeAgo(lastTested)}.</span>}
            </p>
          </div>
        </div>
      )}

      {/* Verified badge — only show when passing with test cases */}
      {ts === "passing" && totalCount > 0 && !compact && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl w-fit" style={{ background: "color-mix(in srgb, var(--color-success) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-success) 20%, transparent)" }}>
          <div className="w-5 h-5 flex items-center justify-center">
            <i className="ri-shield-check-line text-sm" style={{ color: "var(--color-success)" }} />
          </div>
          <span className="text-[11px] font-semibold" style={{ color: "var(--color-success)" }}>
            Verified — {passRate !== null ? `${passRate}% pass rate` : "all tests passing"}
            {lastTested && <span className="text-[color-mix(in_srgb,var(--color-success)_70%,transparent)] ml-1">· tested {timeAgo(lastTested)}</span>}
          </span>
        </div>
      )}

      {/* Action row — save result + report issue */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        {resultSummary && (
          <SaveResultToSystemV2
            toolLabel={featureLabel}
            resultSummary={resultSummary}
            resultData={calculatorOutput}
            writeBack={writeBack}
          />
        )}
        <div className="ml-auto">
          <ReportCalculatorIssue
            featureId={featureId}
            featureLabel={featureLabel}
            calculatorInput={calculatorInput}
            calculatorOutput={calculatorOutput}
            compact={compact}
          />
        </div>
      </div>
    </div>
  );
}
