import { type SeasonKey } from "@/lib/seasonDetect";
import { type QuickLoad } from "@/lib/rigTypeConfig";
import { type TimelineBar } from "./types";
import { fmtWh } from "./utils";
import TimeBucketSection from "./TimeBucketSection";
import SeasonalLoadBreakdown from "./SeasonalLoadBreakdown";
import PowerEnvelopeGraph from "./PowerEnvelopeGraph";

interface Props {
  bars: TimelineBar[];
  powerConsumptionBars: TimelineBar[];
  activeLoads: QuickLoad[];
  selectedSeasons: SeasonKey[];
  loadEdits: Record<string, unknown>;
  timeOverrides: Record<string, unknown>;
  acPeak: number;
  peakHour: number;
  surgePeak: number | null;
  capacityWatts: number;
  staggeredPeak: number;
  allPeakContributors: TimelineBar[];
  localVoltage: number;
  needs24VNudge: boolean;
  dbStaggerPrompt: { loadLabel: string; loadWatts: number } | null;
  staggerCalculating: boolean;
  staggerSummary: Array<{ label: string; watts: number; from: string; to: string }> | null;
  onAutoStagger: () => void;
  onDismissStaggerPrompt: () => void;
  isGuest: boolean;
  activeSeasonTotalWh: number;
  totalWithBuffer: number;
  bufferPct: number;
  worstCaseDailyWh: number;
  worstCaseSeason: SeasonKey | null;
  validActiveSeason: SeasonKey | null;
  allSeasonTotals: Array<{ season: SeasonKey; total: number }>;
  canonicalPeakW: number | undefined;
  hoveredBarId: string | null;
  onHoverBar: (barId: string | null) => void;
}

const SEASON_META_INLINE: Record<SeasonKey, { label: string; icon: string; color: string }> = {
  summer: { label: "Summer", icon: "ri-sun-line",       color: "var(--color-season-summer)" },
  autumn: { label: "Autumn", icon: "ri-leaf-line",      color: "var(--color-season-autumn)" },
  winter: { label: "Winter", icon: "ri-snowflake-line", color: "var(--color-season-winter)" },
  spring: { label: "Spring", icon: "ri-flower-line",    color: "var(--color-season-spring)" },
};

export default function PowerConsumptionTabContent({
  bars,
  powerConsumptionBars,
  activeLoads,
  selectedSeasons,
  loadEdits,
  timeOverrides,
  acPeak,
  peakHour: _peakHour,
  surgePeak: _surgePeak,
  capacityWatts,
  staggeredPeak: _staggeredPeak,
  allPeakContributors: _allPeakContributors,
  localVoltage,
  needs24VNudge,
  dbStaggerPrompt,
  staggerCalculating,
  staggerSummary,
  onAutoStagger,
  onDismissStaggerPrompt,
  isGuest,
  activeSeasonTotalWh,
  totalWithBuffer,
  bufferPct,
  worstCaseDailyWh,
  worstCaseSeason,
  validActiveSeason,
  allSeasonTotals,
  canonicalPeakW,
  hoveredBarId,
  onHoverBar,
}: Props) {
  return (
    <div>
      {/* Subtitle */}
      <p className="text-[11px] mb-4 flex items-center gap-1.5" style={{ color: "var(--color-ink-faint)" }}>
        <i className="ri-bar-chart-grouped-line" />
        Power chart shows when loads run — tap <strong>Help</strong> for detail
      </p>

      {/* How we keep costs down — show to guest users or users with no loads yet */}
      {(isGuest || activeLoads.length === 0) && (
        <div
          className="rounded-2xl p-4 mb-4"
          style={{
            background: "color-mix(in srgb, var(--color-learn) 6%, var(--color-surface))",
            border: "1px solid color-mix(in srgb, var(--color-learn) 15%, var(--color-border))",
          }}
        >
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))" }}>
              <i className="ri-lightbulb-line text-sm" style={{ color: "var(--color-learn)" }} />
            </div>
            <div>
              <p className="text-xs font-bold mb-1" style={{ color: "var(--color-learn)" }}>
                How we keep costs down
              </p>
              <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                Two rigs with the <em>same</em> daily Wh can need very different batteries. If you run kettle + microwave + induction at the same time, you need a huge inverter and thick cables. If you stagger them 30 min apart, you need half the inverter. The timeline below lets you shift when things run — we default to realistic stagger, but drag them together if that&apos;s how you actually live.
              </p>
              <p className="text-[10px] mt-2 font-semibold" style={{ color: "var(--color-ink-faint)" }}>
                <i className="ri-information-line mr-1" />
                Every appliance feeds into: (1) total daily Wh → battery size, (2) peak concurrent load → inverter size, (3) timeline overlap → simultaneous run feasibility. AC loads also carry an inverter efficiency penalty (~10% extra Wh drawn from the battery).
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 24V recommendation */}
      {needs24VNudge && (
        <div
          className="rounded-xl p-3 mb-3 flex items-start gap-2.5"
          style={{ background: "color-mix(in srgb, var(--color-warning) 6%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-warning) 20%, var(--color-border))" }}
        >
          <i className="ri-flashlight-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold" style={{ color: "var(--color-warning)" }}>These loads suit a 24V system</p>
            <p className="text-[10px] mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              You have sustained AC loads drawing over 2000W continuously. At 12V that&apos;s 167A+ sustained — requiring very thick cables (70mm²+) and large fuse blocks. 24V halves that current, making the install practical and safer. You can set your system voltage on the next step.
            </p>
          </div>
        </div>
      )}

      {/* Stagger-all smart prompt after DB load add */}
      {dbStaggerPrompt && (
        <div
          className="rounded-xl p-3 mb-3 flex items-start gap-2.5"
          style={{ background: "color-mix(in srgb, var(--color-learn) 6%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-learn) 20%, var(--color-border))" }}
        >
          <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))" }}>
            <i className="ri-magic-line text-xs" style={{ color: "var(--color-learn)" }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
              {dbStaggerPrompt.loadLabel} ({dbStaggerPrompt.loadWatts}W) added
            </p>
            <p className="text-[10px] mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              High-wattage loads can stack on top of existing ones and spike your peak demand. One tap spreads everything out so your inverter and cables stay smaller.
            </p>
            <button
              onClick={() => { onDismissStaggerPrompt(); onAutoStagger(); }}
              disabled={staggerCalculating}
              className="mt-1.5 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-90 disabled:opacity-60"
              style={{ background: "var(--color-learn)", color: "white" }}
            >
              {staggerCalculating ? (
                <><i className="ri-loader-4-line animate-spin" /> Calculating...</>
              ) : (
                <><i className="ri-arrow-left-right-line" /> Stagger all loads</>
              )}
            </button>
          </div>
          <button
            onClick={() => onDismissStaggerPrompt()}
            className="w-6 h-6 flex items-center justify-center rounded-md cursor-pointer flex-shrink-0"
            style={{ color: "var(--color-ink-faint)" }}
            title="Dismiss"
          >
            <i className="ri-close-line text-sm" />
          </button>
        </div>
      )}

      {/* Power envelope graph */}
      <div className="rounded-2xl pt-3 pb-2 px-4 mb-4" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
        {/* View header — matches Power Planner layout: label + season on left, stagger on right */}
        <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-bold px-2 py-1 rounded-full" style={{ background: "var(--color-learn)", color: "#fff" }}>
              <i className="ri-bar-chart-grouped-line mr-0.5" /> Power consumption
            </span>
            {validActiveSeason && SEASON_META_INLINE[validActiveSeason] && (
              <span
                className="text-[10px] font-bold px-2 py-1 rounded-full flex items-center gap-1"
                style={{
                  background: `color-mix(in srgb, ${SEASON_META_INLINE[validActiveSeason].color} 12%, var(--color-surface))`,
                  color: SEASON_META_INLINE[validActiveSeason].color,
                  border: `1px solid ${SEASON_META_INLINE[validActiveSeason].color}30`,
                }}
              >
                <i className={SEASON_META_INLINE[validActiveSeason].icon} style={{ fontSize: "9px" }} />
                {SEASON_META_INLINE[validActiveSeason].label} view
              </span>
            )}
          </div>
          {/* Auto-stagger — right side */}
          <button
            onClick={onAutoStagger}
            disabled={staggerCalculating}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all disabled:opacity-60"
            style={{ background: "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))", color: "var(--color-learn)", border: "1px solid color-mix(in srgb, var(--color-learn) 25%, var(--color-border))" }}
          >
            {staggerCalculating ? (
              <><i className="ri-loader-4-line animate-spin" /> Calculating...</>
            ) : (
              <><i className="ri-magic-line" /> Auto-Stagger</>
            )}
          </button>
        </div>

        {/* When things run — time bucket section lives inside the card now, below the header */}
        {bars.length >= 2 && (
          <TimeBucketSection
            bars={bars}
            highlightedBarId={hoveredBarId}
            onHoverBar={onHoverBar}
            voltage={localVoltage}
            activeSeason={validActiveSeason}
          />
        )}

        {/* Stagger summary banner */}
        {staggerSummary !== null && (
          <div
            className="rounded-xl p-3 sm:p-4 mb-2 transition-all"
            style={{
              background: staggerSummary.length > 0 ? "color-mix(in srgb, var(--color-learn) 6%, var(--color-card))" : "color-mix(in srgb, var(--color-success) 6%, var(--color-card))",
              border: `1px solid ${staggerSummary.length > 0 ? "color-mix(in srgb, var(--color-learn) 20%, var(--color-border))" : "color-mix(in srgb, var(--color-success) 20%, var(--color-border))"}`,
            }}
          >
            {staggerSummary.length === 0 ? (
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-success) 10%, var(--color-surface))" }}>
                  <i className="ri-check-line text-xs" style={{ color: "var(--color-success)" }} />
                </div>
                <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>No stagger needed — peak is already as low as it can go.</p>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))" }}>
                    <i className="ri-arrow-left-right-line text-xs" style={{ color: "var(--color-learn)" }} />
                  </div>
                  <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>
                    Staggered {staggerSummary.length} load{staggerSummary.length !== 1 ? "s" : ""} to spread the peak
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {staggerSummary.map((s, i) => (
                    <span key={i} className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)", border: "1px solid var(--color-border)" }}>
                      {s.label} <span className="font-bold" style={{ color: "var(--color-ink)" }}>{s.watts}W</span>
                      <i className="ri-arrow-right-line text-[9px]" />
                      {s.from} → {s.to}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Power Envelope Graph */}
        {powerConsumptionBars.length > 0 && (() => {
          const dailySummaryContent = (
            <div className="space-y-3">
              {/* Peak warning inline */}
              {Math.round(acPeak) > capacityWatts && (
                <div className="rounded-lg p-2.5 flex items-start gap-2" style={{ background: "color-mix(in srgb, var(--color-warning) 6%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-warning) 20%, var(--color-border))" }}>
                  <i className="ri-error-warning-line text-xs flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
                  <p className="text-[10px] font-semibold" style={{ color: "var(--color-warning)" }}>
                    Peak {Math.round(acPeak)}W exceeds {capacityWatts}W inverter — use Auto-Stagger to reduce it
                  </p>
                </div>
              )}

              {/* Row 1: Daily Energy | Peak Load */}
              <div className="grid grid-cols-2 gap-2">
                {/* Daily Energy cell */}
                <div className="rounded-lg p-2.5" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)" }}>
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Daily energy</p>
                    {selectedSeasons.length === 1 ? (
                      <span
                        className="inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                        style={{
                          background: `color-mix(in srgb, ${SEASON_META_INLINE[selectedSeasons[0]].color} 10%, var(--color-surface))`,
                          color: SEASON_META_INLINE[selectedSeasons[0]].color,
                          border: `1px solid ${SEASON_META_INLINE[selectedSeasons[0]].color}30`,
                        }}
                      >
                        <i className={SEASON_META_INLINE[selectedSeasons[0]].icon} style={{ fontSize: "8px" }} />
                        {SEASON_META_INLINE[selectedSeasons[0]].label}
                      </span>
                    ) : validActiveSeason ? (
                      <span
                        className="inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                        style={{
                          background: `color-mix(in srgb, ${SEASON_META_INLINE[validActiveSeason].color} 10%, var(--color-surface))`,
                          color: SEASON_META_INLINE[validActiveSeason].color,
                          border: `1px solid ${SEASON_META_INLINE[validActiveSeason].color}30`,
                        }}
                      >
                        <i className={SEASON_META_INLINE[validActiveSeason].icon} style={{ fontSize: "8px" }} />
                        {SEASON_META_INLINE[validActiveSeason].label}
                      </span>
                    ) : null}
                  </div>
                  <p className="text-sm font-black" style={{ color: "var(--color-learn)" }}>{fmtWh(activeSeasonTotalWh)}</p>
                  <p className="text-[9px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
                    {fmtWh(totalWithBuffer)} with {bufferPct}% buffer
                  </p>
                </div>

                {/* Peak Load cell */}
                {(() => {
                  const displayPeakW = canonicalPeakW != null ? Math.ceil(canonicalPeakW / 10) * 10 : Math.ceil(acPeak / 10) * 10;
                  const peakFmt = displayPeakW >= 1000 ? `${(displayPeakW / 1000).toFixed(1)}kW` : `${displayPeakW}W`;
                  return (
                    <div className="rounded-lg p-2.5 flex flex-col justify-between" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)" }}>
                      <p className="text-[9px] font-bold uppercase tracking-wider mb-0.5" style={{ color: "var(--color-ink-faint)" }}>Peak load</p>
                      <p className="text-sm font-black" style={{ color: displayPeakW > capacityWatts ? "var(--color-warning)" : "var(--color-ink)" }}>{peakFmt}</p>
                      <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>concurrent worst case</p>
                    </div>
                  );
                })()}
              </div>

              {/* Row 2: Sizing Basis */}
              <div className="rounded-lg p-2.5" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)" }}>
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Sizing basis</p>
                  {worstCaseSeason && (
                    <span
                      className="inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                      style={{
                        background: `color-mix(in srgb, ${SEASON_META_INLINE[worstCaseSeason].color} 10%, var(--color-surface))`,
                        color: SEASON_META_INLINE[worstCaseSeason].color,
                        border: `1px solid ${SEASON_META_INLINE[worstCaseSeason].color}30`,
                      }}
                    >
                      <i className={SEASON_META_INLINE[worstCaseSeason].icon} style={{ fontSize: "8px" }} />
                      {SEASON_META_INLINE[worstCaseSeason].label} worst case
                    </span>
                  )}
                </div>
                <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>
                  {worstCaseSeason ? `${SEASON_META_INLINE[worstCaseSeason].label} — ${fmtWh(worstCaseDailyWh)}` : fmtWh(worstCaseDailyWh)}
                </p>
                <p className="text-[9px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
                  Battery and solar sized for the worst-case season
                </p>

                {/* Mini season pills */}
                {allSeasonTotals.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {allSeasonTotals.map(({ season, total }) => {
                      const meta = SEASON_META_INLINE[season];
                      const isActive = season === (validActiveSeason ?? selectedSeasons[0]);
                      const isWorst = season === worstCaseSeason;
                      return (
                        <span
                          key={season}
                          className="inline-flex items-center gap-1 text-[9px] font-semibold px-1.5 py-0.5 rounded-full"
                          style={{
                            background: isActive
                              ? `color-mix(in srgb, ${meta.color} 12%, var(--color-surface))`
                              : "var(--color-surface)",
                            color: meta.color,
                            border: isActive
                              ? `1px solid ${meta.color}40`
                              : isWorst
                                ? `1px dashed ${meta.color}40`
                                : "1px solid var(--color-border)",
                            opacity: isActive ? 1 : 0.75,
                          }}
                        >
                          <i className={meta.icon} style={{ fontSize: "8px" }} />
                          {meta.label} {fmtWh(total)}
                          {isWorst && <i className="ri-trophy-line" style={{ fontSize: "8px" }} />}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          );
          return (
            <PowerEnvelopeGraph
              bars={powerConsumptionBars}
              capacityWatts={capacityWatts}
              systemVoltage={localVoltage}
              highlightedBarId={hoveredBarId}
              onHoverBar={onHoverBar}
              activeSeason={validActiveSeason}
              defaultPanelContent={dailySummaryContent}
            />
          );
        })()}

        {powerConsumptionBars.length === 0 && (
          <div className="text-center py-3">
            <p className="text-[11px]" style={{ color: "var(--color-ink-faint)" }}>Select loads above to see timeline</p>
          </div>
        )}
      </div>

      {/* Seasonal load breakdown */}
      {selectedSeasons.length > 1 && (
        <SeasonalLoadBreakdown
          activeLoads={activeLoads}
          selectedSeasons={selectedSeasons}
          loadEdits={loadEdits}
          timeOverrides={timeOverrides}
          worstCaseSeason={worstCaseSeason ?? null}
        />
      )}
    </div>
  );
}