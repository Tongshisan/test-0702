import { useState, useEffect } from "react";
import { loadJournalEntries, comparePredictionsVsActuals, buildPredictionsFromViability, calculateTripAccuracySummary, type TripJournalEntry, type StopAccuracy } from "@/lib/tripJournal";
import type { TripViabilityResult } from "@/lib/tripViability";

interface Props {
  tripId: string;
  viabilityResult: TripViabilityResult | null;
}

function AccuracyBadge({ accuracy, label }: { accuracy: number | null; label: string }) {
  if (accuracy == null) return (
    <div className="flex flex-col gap-0.5 p-2.5 rounded-xl" style={{ background: "var(--color-surface)" }}>
      <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>{label}</span>
      <span className="text-sm font-black" style={{ color: "var(--color-ink-faint)" }}>—</span>
    </div>
  );

  const color = accuracy >= 90 ? "var(--color-success)" : accuracy >= 70 ? "var(--color-warning)" : "var(--color-danger)";
  return (
    <div className="flex flex-col gap-0.5 p-2.5 rounded-xl" style={{ background: "var(--color-surface)" }}>
      <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "#a0b0a4" }}>{label}</span>
      <span className="text-sm font-black" style={{ color }}>{accuracy}%</span>
    </div>
  );
}

function StopAccuracyRow({ stop }: { stop: StopAccuracy }) {
  const hasData = stop.actualSocDepart != null || stop.actualYieldWh != null;
  if (!hasData) return null;

  const combined = (stop.socAccuracy ?? 50) + (stop.yieldAccuracy ?? 50) + (stop.weatherAccuracy ?? 50);
  const avg = Math.round(combined / 3);
  const color = avg >= 85 ? "var(--color-success)" : avg >= 60 ? "var(--color-warning)" : "var(--color-danger)";

  return (
    <div className="flex items-center gap-3 p-3 rounded-xl" style={{ background: "var(--color-surface)" }}>
      <div className="w-8 h-8 flex items-center justify-center rounded-full flex-shrink-0 text-[10px] font-black" style={{ background: `${color}15`, color }}>
        {avg}%
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>{stop.stopName}</p>
        <div className="flex items-center gap-2 flex-wrap mt-0.5">
          {stop.actualSocDepart != null && (
            <span className="text-[9px]" style={{ color: "var(--color-ink-muted)" }}>
              SOC: predicted {stop.predictedSocDepart}% → actual {stop.actualSocDepart}%
            </span>
          )}
          {stop.actualYieldWh != null && (
            <span className="text-[9px]" style={{ color: "var(--color-ink-muted)" }}>
              Yield: predicted {stop.predictedYieldWh.toLocaleString()}Wh → actual {stop.actualYieldWh.toLocaleString()}Wh
            </span>
          )}
        </div>
        {stop.mood && (
          <span className="text-[9px] mt-0.5 inline-block" style={{ color: "var(--color-ink-faint)" }}>
            Mood: {stop.mood}
          </span>
        )}
      </div>
    </div>
  );
}

export default function TripJournalSummary({ tripId, viabilityResult }: Props) {
  const [entries, setEntries] = useState<TripJournalEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const data = await loadJournalEntries(tripId);
      setEntries(data);
      setLoading(false);
    };
    load();
  }, [tripId]);

  if (loading) {
    return (
      <div className="rounded-2xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-border-light)" }}>
        <div className="h-4 w-32 rounded animate-pulse mb-3" style={{ background: "var(--color-surface-muted)" }} />
        <div className="h-16 rounded-xl animate-pulse" style={{ background: "var(--color-surface-muted)" }} />
      </div>
    );
  }

  if (entries.length === 0) {
    return (
      <div className="rounded-2xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-border-light)" }}>
        <div className="flex items-center gap-2 mb-2">
          <i className="ri-book-open-line text-sm" style={{ color: "var(--color-ink-faint)" }} />
          <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Trip Journal</p>
        </div>
        <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>
          Check in after each stop to track how accurate our predictions were. This helps us get better over time.
        </p>
      </div>
    );
  }

  const predictions = viabilityResult ? buildPredictionsFromViability(viabilityResult) : [];
  const stopAccuracies = comparePredictionsVsActuals(predictions, entries);
  const summary = calculateTripAccuracySummary(stopAccuracies);

  const hasAnyData = summary.stopsWithData > 0;

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-border-light)" }}>
      {/* Header */}
      <div className="p-4 border-b" style={{ borderColor: "var(--color-border-light)" }}>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <i className="ri-book-open-line text-sm" style={{ color: "var(--color-warning)" }} />
            <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Trip Journal</p>
          </div>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}>
            {summary.stopsWithData}/{summary.totalStops} checked in
          </span>
        </div>

        {hasAnyData && (
          <>
            {/* Accuracy grid */}
            <div className="grid grid-cols-3 gap-2 mb-3">
              <AccuracyBadge accuracy={summary.overallSocAccuracy} label="SOC Accuracy" />
              <AccuracyBadge accuracy={summary.overallYieldAccuracy} label="Yield Accuracy" />
              <AccuracyBadge accuracy={summary.overallWeatherAccuracy} label="Weather Accuracy" />
            </div>

            {/* Trend insight */}
            {summary.trend && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{
                background: summary.trend === "on-target" ? "rgba(34,197,94,0.06)" : "rgba(234,179,8,0.06)",
                border: summary.trend === "on-target" ? "1px solid rgba(34,197,94,0.15)" : "1px solid rgba(234,179,8,0.15)",
              }}>
                <i className={summary.trend === "on-target" ? "ri-check-double-line" : "ri-information-line"} style={{ color: summary.trend === "on-target" ? "var(--color-success)" : "var(--color-warning)" }} />
                <span className="text-[11px]" style={{ color: "#1c2b1e" }}>
                  {summary.trend === "on-target" && "Our predictions are on target — great!"}
                  {summary.trend === "over-predicting" && "We're over-predicting yield. Your system gets less sun than we estimate."}
                  {summary.trend === "under-predicting" && "We're under-predicting — your system outperforms our estimates!"}
                </span>
              </div>
            )}

            {/* Yield comparison */}
            {summary.avgActualYield != null && summary.avgPredictedYield != null && (
              <div className="flex items-center gap-3 mt-2">
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[9px] font-bold" style={{ color: "var(--color-ink-faint)" }}>Avg yield</span>
                    <span className="text-[9px]" style={{ color: "var(--color-ink-muted)" }}>
                      Predicted {summary.avgPredictedYield.toLocaleString()}Wh · Actual {summary.avgActualYield.toLocaleString()}Wh
                    </span>
                  </div>
                  <div className="h-2 rounded-full overflow-hidden flex" style={{ background: "var(--color-surface-muted)" }}>
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, (summary.avgPredictedYield / Math.max(summary.avgActualYield, summary.avgPredictedYield)) * 100)}%`,
                        background: "var(--color-ink-faint)",
                      }}
                    />
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, (summary.avgActualYield / Math.max(summary.avgActualYield, summary.avgPredictedYield)) * 100)}%`,
                        background: summary.avgActualYield >= summary.avgPredictedYield ? "var(--color-success)" : "var(--color-danger)",
                      }}
                    />
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Per-stop details */}
      {hasAnyData && (
        <div className="p-4">
          <button
            onClick={() => setExpanded(!expanded)}
            className="flex items-center justify-between w-full cursor-pointer"
          >
            <span className="text-[11px] font-bold" style={{ color: "var(--color-ink-muted)" }}>Per-stop breakdown</span>
            <i className={`${expanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-xs`} style={{ color: "var(--color-ink-faint)" }} />
          </button>
          {expanded && (
            <div className="flex flex-col gap-2 mt-2">
              {stopAccuracies.map((stop) => (
                <StopAccuracyRow key={stop.stopId} stop={stop} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}