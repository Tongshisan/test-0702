import { useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useWatt } from "@/contexts/WattContext";
import { loadInbox, saveInbox } from "@/components/feature/GTDCaptureInbox";

// ── Types (mirrored from useRigReadiness to avoid circular deps) ──────────────
interface RigGap {
  id: string;
  severity: "critical" | "important" | "optimise";
  lens: "build" | "location" | "loads" | "infrastructure";
  title: string;
  message: string;
  fixPath?: string;
  fixLabel?: string;
  metric?: string;
  actionType: string;
  actionData?: {
    categoryId?: string;
    route?: string;
    query?: string;
    prefill?: string;
  };
}

interface LensScore {
  score: number;
  color: string;
  summary: string;
}

interface RigSnapshot {
  totalAh: number | null;
  totalSolarW: number | null;
  dailyWh: number | null;
  peakAcW: number | null;
  autonomyDays: number | null;
  solarCoverage: number | null;
}

interface Props {
  systemId: string;
  systemName: string;
  totalScore: number;
  levelLabel: string;
  levelColor: string;
  buildScore: LensScore;
  locationScore: LensScore;
  loadScore: LensScore;
  infraScore: LensScore;
  gaps: RigGap[];
  snapshot: RigSnapshot;
  onAskWatt: (question: string) => void;
  onClose: () => void;
}

const SEVERITY_CONFIG = {
  critical:  { color: "var(--color-danger)", bg: "rgba(239,68,68,0.08)",  border: "rgba(239,68,68,0.2)",  icon: "ri-error-warning-line", label: "Critical",  dot: "var(--color-danger)" },
  important: { color: "var(--color-warning)", bg: "rgba(249,115,22,0.08)", border: "rgba(249,115,22,0.2)", icon: "ri-alert-line",         label: "Important", dot: "var(--color-warning)" },
  optimise:  { color: "#a0a89e", bg: "rgba(160,168,158,0.06)", border: "rgba(160,168,158,0.15)", icon: "ri-lightbulb-line", label: "Optimise",  dot: "#a0a89e" },
};

const LENS_CONFIG = {
  build:          { icon: "ri-tools-line",        label: "Rig",            color: "var(--color-success)" },
  location:       { icon: "ri-map-pin-line",       label: "Location",       color: "#f59e0b" },
  loads:          { icon: "ri-plug-2-line",        label: "Loads",          color: "var(--color-warning)" },
  infrastructure: { icon: "ri-shield-check-line",  label: "Infrastructure", color: "#6366f1" },
};

function ScorePill({ score, color, label, icon }: { score: number; color: string; label: string; icon: string }) {
  return (
    <div className="flex flex-col items-center gap-1 px-3 py-2 rounded-xl" style={{ background: `${color}08`, border: `1px solid ${color}18` }}>
      <div className="flex items-center gap-1">
        <i className={`${icon} text-[9px]`} style={{ color }} />
        <span className="text-[9px] font-bold" style={{ color: "rgba(255,255,255,0.4)" }}>{label}</span>
      </div>
      <span className="text-base font-black" style={{ color }}>{score}</span>
    </div>
  );
}

function GapCard({
  gap,
  index,
  onFix,
  onAsk,
  onPushToGTD,
  pushed,
}: {
  gap: RigGap;
  index: number;
  onFix: () => void;
  onAsk: () => void;
  onPushToGTD: () => void;
  pushed: boolean;
}) {
  const cfg = SEVERITY_CONFIG[gap.severity];
  const lens = LENS_CONFIG[gap.lens];

  return (
    <div
      className="rounded-xl p-3.5 flex flex-col gap-2.5"
      style={{ background: cfg.bg, border: `1px solid ${cfg.border}` }}
    >
      {/* Header row */}
      <div className="flex items-start gap-2.5">
        <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: `${cfg.color}15` }}>
          <i className={`${cfg.icon} text-[10px]`} style={{ color: cfg.color }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
            <span className="text-xs font-bold" style={{ color: "rgba(255,255,255,0.85)" }}>{gap.title}</span>
            <span className="text-[8px] font-black px-1.5 py-0.5 rounded-full" style={{ background: `${cfg.color}15`, color: cfg.color }}>{cfg.label}</span>
            <span className="flex items-center gap-0.5 text-[8px] font-semibold" style={{ color: "rgba(255,255,255,0.3)" }}>
              <i className={`${lens.icon} text-[8px]`} />
              {lens.label}
            </span>
          </div>
          <p className="text-[11px] leading-relaxed" style={{ color: "rgba(255,255,255,0.5)" }}>{gap.message}</p>
          {gap.metric && (
            <span className="inline-flex items-center gap-1 mt-1 text-[9px] font-bold px-1.5 py-0.5 rounded-md" style={{ background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.4)" }}>
              <i className="ri-bar-chart-line text-[8px]" />{gap.metric}
            </span>
          )}
        </div>
        <span className="text-[9px] font-black w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.3)" }}>
          {index + 1}
        </span>
      </div>

      {/* Action row */}
      <div className="flex items-center gap-2 flex-wrap">
        {gap.fixPath && (
          <button
            onClick={onFix}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all"
            style={{ background: cfg.color, color: "#fff" }}
          >
            <i className="ri-arrow-right-line text-[9px]" />
            {gap.fixLabel ?? "Fix this"}
          </button>
        )}
        <button
          onClick={onAsk}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[10px] font-semibold cursor-pointer whitespace-nowrap transition-all"
          style={{ background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.6)", border: "1px solid rgba(255,255,255,0.08)" }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.1)"; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.06)"; }}
        >
          <i className="ri-robot-line text-[9px]" />
          Ask Watt
        </button>
        <button
          onClick={onPushToGTD}
          disabled={pushed}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[10px] font-semibold cursor-pointer whitespace-nowrap transition-all ml-auto disabled:opacity-50"
          style={{ background: pushed ? "rgba(34,197,94,0.1)" : "rgba(255,255,255,0.04)", color: pushed ? "var(--color-success)" : "rgba(255,255,255,0.35)", border: `1px solid ${pushed ? "rgba(34,197,94,0.2)" : "rgba(255,255,255,0.06)"}` }}
        >
          <i className={`${pushed ? "ri-check-line" : "ri-checkbox-circle-line"} text-[9px]`} />
          {pushed ? "In GTD" : "Add to GTD"}
        </button>
      </div>
    </div>
  );
}

export default function WattRigCompletionPanel({
  systemId,
  systemName,
  totalScore,
  levelLabel,
  levelColor,
  buildScore,
  locationScore,
  loadScore,
  infraScore,
  gaps,
  snapshot,
  onAskWatt,
  onClose,
}: Props) {
  const navigate = useNavigate();
  const [pushedToGTD, setPushedToGTD] = useState<Set<string>>(new Set());
  const [showAll, setShowAll] = useState(false);
  const [activeFilter, setActiveFilter] = useState<"all" | "critical" | "important" | "optimise">("all");

  const criticalGaps = gaps.filter((g) => g.severity === "critical");
  const importantGaps = gaps.filter((g) => g.severity === "important");
  const optimiseGaps = gaps.filter((g) => g.severity === "optimise");

  const filteredGaps = activeFilter === "all" ? gaps : gaps.filter((g) => g.severity === activeFilter);
  const displayGaps = showAll ? filteredGaps : filteredGaps.slice(0, 4);

  const handleFix = useCallback((gap: RigGap) => {
    if (gap.fixPath) {
      navigate(gap.fixPath);
      onClose();
    }
  }, [navigate, onClose]);

  const handleAsk = useCallback((gap: RigGap) => {
    const q = gap.actionData?.query
      ?? `Help me fix this issue on my rig: "${gap.title}". ${gap.message}`;
    onAskWatt(q);
  }, [onAskWatt]);

  const handlePushToGTD = useCallback((gap: RigGap) => {
    try {
      const inbox = loadInbox();
      const newItem = {
        id: `gap_${gap.id}_${Date.now()}`,
        text: `[${gap.severity.toUpperCase()}] ${gap.title} — ${systemName}`,
        type: "task" as const,
        dest: "next" as const,
        processed: false,
        createdAt: Date.now(),
        context: `rig:${systemId}`,
        note: gap.message,
      };
      saveInbox([...inbox, newItem]);
      setPushedToGTD((prev) => new Set([...prev, gap.id]));
    } catch { /* ignore */ }
  }, [systemId, systemName]);

  const handleAskAll = useCallback(() => {
    const critCount = criticalGaps.length;
    const impCount = importantGaps.length;
    const q = `My rig "${systemName}" has a readiness score of ${totalScore}/100 (${levelLabel}). I have ${critCount} critical and ${impCount} important issues. Can you walk me through fixing them in priority order? Start with the most important one.`;
    onAskWatt(q);
  }, [systemName, totalScore, levelLabel, criticalGaps.length, importantGaps.length, onAskWatt]);

  const completionPercent = totalScore;
  const nextMilestone = completionPercent < 50 ? 50 : completionPercent < 75 ? 75 : completionPercent < 90 ? 90 : 100;
  const gapsToNextMilestone = Math.max(1, Math.ceil((nextMilestone - completionPercent) / 8));

  return (
    <div className="flex flex-col gap-4 py-2">

      {/* ── Hero score ── */}
      <div
        className="rounded-2xl p-4"
        style={{
          background: "linear-gradient(135deg, rgba(255,255,255,0.04) 0%, rgba(255,255,255,0.02) 100%)",
          border: "1px solid rgba(255,255,255,0.07)",
        }}
      >
        <div className="flex items-center gap-4 mb-3">
          {/* Score ring */}
          <div className="relative flex-shrink-0">
            <svg width="64" height="64" className="-rotate-90">
              <circle cx="32" cy="32" r="26" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="6" />
              <circle
                cx="32" cy="32" r="26" fill="none"
                stroke={levelColor} strokeWidth="6"
                strokeDasharray={`${(completionPercent / 100) * 163.4} 163.4`}
                strokeLinecap="round"
                style={{ transition: "stroke-dasharray 1s ease" }}
              />
            </svg>
            <span className="absolute inset-0 flex items-center justify-center text-lg font-black" style={{ color: levelColor }}>{totalScore}</span>
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-sm font-extrabold" style={{ color: "rgba(255,255,255,0.9)" }}>{systemName}</span>
              <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: `${levelColor}18`, color: levelColor }}>{levelLabel}</span>
            </div>
            <p className="text-[11px] leading-relaxed" style={{ color: "rgba(255,255,255,0.45)" }}>
              {criticalGaps.length > 0
                ? `${criticalGaps.length} critical issue${criticalGaps.length !== 1 ? "s" : ""} blocking trip readiness`
                : importantGaps.length > 0
                ? `${importantGaps.length} important item${importantGaps.length !== 1 ? "s" : ""} to address`
                : "Your rig is dialled in — ready for the way you use it"}
            </p>
            {gaps.length > 0 && (
              <p className="text-[10px] mt-1" style={{ color: "rgba(255,255,255,0.3)" }}>
                Fix {gapsToNextMilestone} more issue{gapsToNextMilestone !== 1 ? "s" : ""} to reach {nextMilestone}/100
              </p>
            )}
          </div>
        </div>

        {/* 4 lens scores */}
        <div className="grid grid-cols-4 gap-2">
          <ScorePill score={buildScore.score} color={buildScore.color} label="Rig" icon="ri-tools-line" />
          <ScorePill score={locationScore.score} color={locationScore.color} label="Location" icon="ri-map-pin-line" />
          <ScorePill score={loadScore.score} color={loadScore.color} label="Loads" icon="ri-plug-2-line" />
          <ScorePill score={infraScore.score} color={infraScore.color} label="Infra" icon="ri-shield-check-line" />
        </div>

        {/* System snapshot pills */}
        {(snapshot.totalAh || snapshot.totalSolarW || snapshot.dailyWh || snapshot.autonomyDays) && (
          <div className="flex items-center gap-2 mt-3 flex-wrap">
            {snapshot.totalAh && (
              <span className="flex items-center gap-1 text-[9px] font-bold px-2 py-1 rounded-lg" style={{ background: "rgba(34,197,94,0.08)", color: "var(--color-success)" }}>
                <i className="ri-battery-2-charge-line text-[8px]" />{snapshot.totalAh}Ah
              </span>
            )}
            {snapshot.totalSolarW && (
              <span className="flex items-center gap-1 text-[9px] font-bold px-2 py-1 rounded-lg" style={{ background: "rgba(245,158,11,0.08)", color: "#f59e0b" }}>
                <i className="ri-sun-line text-[8px]" />{snapshot.totalSolarW}W
              </span>
            )}
            {snapshot.dailyWh && (
              <span className="flex items-center gap-1 text-[9px] font-bold px-2 py-1 rounded-lg" style={{ background: "rgba(249,115,22,0.08)", color: "var(--color-warning)" }}>
                <i className="ri-plug-2-line text-[8px]" />{Math.round(snapshot.dailyWh)}Wh/day
              </span>
            )}
            {snapshot.autonomyDays && (
              <span className="flex items-center gap-1 text-[9px] font-bold px-2 py-1 rounded-lg" style={{ background: "rgba(8,145,178,0.08)", color: "#0891b2" }}>
                <i className="ri-time-line text-[8px]" />{snapshot.autonomyDays.toFixed(1)}d autonomy
              </span>
            )}
            {snapshot.solarCoverage !== null && snapshot.solarCoverage !== undefined && (
              <span className="flex items-center gap-1 text-[9px] font-bold px-2 py-1 rounded-lg" style={{ background: "rgba(234,179,8,0.08)", color: "#eab308" }}>
                <i className="ri-sun-cloudy-line text-[8px]" />{snapshot.solarCoverage}% solar cover
              </span>
            )}
          </div>
        )}
      </div>

      {/* ── No gaps — celebrate ── */}
      {gaps.length === 0 && (
        <div className="rounded-2xl p-5 text-center" style={{ background: "rgba(34,197,94,0.06)", border: "1px solid rgba(34,197,94,0.15)" }}>
          <div className="w-10 h-10 flex items-center justify-center rounded-xl mx-auto mb-3" style={{ background: "rgba(34,197,94,0.12)" }}>
            <i className="ri-checkbox-circle-line text-xl" style={{ color: "var(--color-success)" }} />
          </div>
          <p className="text-sm font-bold mb-1" style={{ color: "rgba(255,255,255,0.85)" }}>Rig is dialled in</p>
          <p className="text-[11px]" style={{ color: "rgba(255,255,255,0.4)" }}>No gaps detected. Ask Watt anything about your system.</p>
        </div>
      )}

      {/* ── Gaps section ── */}
      {gaps.length > 0 && (
        <>
          {/* Filter + ask all row */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1 p-0.5 rounded-lg" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)" }}>
              {(["all", "critical", "important", "optimise"] as const).map((f) => {
                const count = f === "all" ? gaps.length : gaps.filter((g) => g.severity === f).length;
                if (count === 0 && f !== "all") return null;
                return (
                  <button
                    key={f}
                    onClick={() => setActiveFilter(f)}
                    className="px-2.5 py-1 rounded-md text-[9px] font-bold cursor-pointer transition-all whitespace-nowrap"
                    style={{
                      background: activeFilter === f ? "rgba(255,255,255,0.1)" : "transparent",
                      color: activeFilter === f
                        ? f === "critical" ? "var(--color-danger)" : f === "important" ? "var(--color-warning)" : f === "optimise" ? "#a0a89e" : "rgba(255,255,255,0.7)"
                        : "rgba(255,255,255,0.3)",
                    }}
                  >
                    {f === "all" ? `All ${count}` : `${f.charAt(0).toUpperCase() + f.slice(1)} ${count}`}
                  </button>
                );
              })}
            </div>
            <button
              onClick={handleAskAll}
              className="ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all"
              style={{ background: "rgba(34,197,94,0.1)", color: "var(--color-success)", border: "1px solid rgba(34,197,94,0.2)" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(34,197,94,0.15)"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(34,197,94,0.1)"; }}
            >
              <i className="ri-robot-line text-[9px]" />
              Fix all with Watt
            </button>
          </div>

          {/* Gap cards */}
          <div className="flex flex-col gap-2.5">
            {displayGaps.map((gap, i) => (
              <GapCard
                key={gap.id}
                gap={gap}
                index={i}
                onFix={() => handleFix(gap)}
                onAsk={() => handleAsk(gap)}
                onPushToGTD={() => handlePushToGTD(gap)}
                pushed={pushedToGTD.has(gap.id)}
              />
            ))}
          </div>

          {filteredGaps.length > 4 && (
            <button
              onClick={() => setShowAll((v) => !v)}
              className="w-full py-2.5 rounded-xl text-[11px] font-bold cursor-pointer transition-all"
              style={{ background: "rgba(255,255,255,0.04)", color: "rgba(255,255,255,0.4)", border: "1px solid rgba(255,255,255,0.06)" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.07)"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.04)"; }}
            >
              {showAll ? "Show less" : `Show ${filteredGaps.length - 4} more issues`}
            </button>
          )}
        </>
      )}

      {/* ── Quick actions ── */}
      <div className="grid grid-cols-2 gap-2">
        {[
          { icon: "ri-scales-line", label: "Is my system sized right?", q: `Is my ${systemName} correctly sized? Score is ${totalScore}/100.` },
          { icon: "ri-arrow-up-circle-line", label: "What should I add next?", q: `What component should I add next to my ${systemName}?` },
          { icon: "ri-map-pin-line", label: "Check trip readiness", q: `Is my ${systemName} ready for a trip? What's missing?` },
          { icon: "ri-shield-check-line", label: "Safety check", q: `Run a safety check on my ${systemName}. Any compliance issues?` },
        ].map((item) => (
          <button
            key={item.label}
            onClick={() => onAskWatt(item.q)}
            className="flex items-center gap-2 p-3 rounded-xl text-left cursor-pointer transition-all"
            style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.06)"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.03)"; }}
          >
            <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(34,197,94,0.1)" }}>
              <i className={`${item.icon} text-[10px]`} style={{ color: "var(--color-success)" }} />
            </div>
            <span className="text-[10px] font-semibold leading-snug" style={{ color: "rgba(255,255,255,0.55)" }}>{item.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
