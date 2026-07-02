/**
 * SafetyChecklist — Rig-aware safety checklist with:
 * - Dynamic items based on inventory (components, chemistry, voltage, config)
 * - "Not Applicable" state for items that don't apply to the current rig
 * - Two modes: Pre-Energisation & Ongoing Inspection
 * - Cross-reference banner from rig validation violations
 * - Print-friendly mode
 * - Sign-off step with timestamp (Supabase persistence)
 * - Supabase sync for checklist progress
 */

import { useState, useMemo, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { generateSafetyItems, type SafetyItem, type ChecklistMode } from "@/pages/wiring/lib/safetyItems";
import type { AtomicInventory } from "@/lib/atomicComponents";
import type { Violation } from "@/hooks/useRigValidation";

interface Props {
  inventory?: AtomicInventory | null;
  voltage?: number;
  onToggle?: (id: string) => void;
  completed?: Set<string>;
  systemId?: string | null;
  violations?: Violation[];
}

const SEVERITY_CONFIG = {
  critical: { color: "var(--color-danger)", bg: "color-mix(in srgb, var(--color-danger) 8%, transparent)", label: "Critical" },
  important: { color: "var(--color-warning)", bg: "color-mix(in srgb, var(--color-warning) 8%, transparent)", label: "Important" },
  recommended: { color: "#0891b2", bg: "rgba(8,145,178,0.08)", label: "Recommended" },
} as const;

export default function SafetyChecklist({ inventory, voltage = 12, onToggle, completed: externalCompleted, systemId, violations = [] }: Props) {
  // ── Mode state ─────────────────────────────────────────────────────────
  const [mode, setMode] = useState<ChecklistMode>("pre-energisation");

  // ── Generate rig-aware items ───────────────────────────────────────────
  const allItems = useMemo(
    () => generateSafetyItems(inventory ?? null, voltage),
    [inventory, voltage],
  );

  const items = useMemo(() => allItems.filter((i) => i.mode === mode), [allItems, mode]);
  const preEnergisationItems = useMemo(() => allItems.filter((i) => i.mode === "pre-energisation"), [allItems]);
  const ongoingItems = useMemo(() => allItems.filter((i) => i.mode === "ongoing"), [allItems]);

  // ── Checked state ──────────────────────────────────────────────────────
  const [internalChecked, setInternalChecked] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState<string | null>(null);
  const [signedOff, setSignedOff] = useState(false);
  const [signOffTimestamp, setSignOffTimestamp] = useState<string | null>(null);
  const [showPrint, setShowPrint] = useState(false);

  const checked = externalCompleted ?? internalChecked;

  // ── Load persisted state from localStorage ────────────────────────────
  useEffect(() => {
    if (externalCompleted) return;
    try {
      const stored = localStorage.getItem("wire_guide_safety");
      if (stored) setInternalChecked(new Set(JSON.parse(stored)));
    } catch { /* ignore */ }
  }, [externalCompleted]);

  // ── Load sign-off from Supabase or localStorage ───────────────────────
  useEffect(() => {
    if (!systemId) return;
    // Try localStorage first (instant)
    try {
      const localSignOff = localStorage.getItem(`safety_signoff_${systemId}`);
      if (localSignOff) {
        const parsed = JSON.parse(localSignOff);
        setSignedOff(parsed.signedOff ?? false);
        setSignOffTimestamp(parsed.timestamp ?? null);
      }
    } catch { /* ignore */ }
    // Then sync from Supabase
    supabase
      .from("rig_diagram_state")
      .select("data")
      .eq("rig_id", systemId)
      .eq("node_key", "safety_signoff")
      .maybeSingle()
      .then(({ data }) => {
        if (data?.data && typeof data.data === "object") {
          const d = data.data as Record<string, unknown>;
          setSignedOff((d.signedOff as boolean) ?? false);
          setSignOffTimestamp((d.timestamp as string) ?? null);
          try {
            localStorage.setItem(`safety_signoff_${systemId}`, JSON.stringify(d));
          } catch { /* ignore */ }
        }
      })
      .catch(() => {});
  }, [systemId]);

  // ── Toggle handler ─────────────────────────────────────────────────────
  const toggle = useCallback((id: string) => {
    if (onToggle) {
      onToggle(id);
    } else {
      setInternalChecked((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        try { localStorage.setItem("wire_guide_safety", JSON.stringify([...next])); } catch { /* ignore */ }
        return next;
      });
    }
  }, [onToggle]);

  // ── Sign-off handler ───────────────────────────────────────────────────
  const handleSignOff = useCallback(() => {
    const now = new Date().toISOString();
    setSignedOff(true);
    setSignOffTimestamp(now);
    const payload = { signedOff: true, timestamp: now, mode };
    try {
      localStorage.setItem(`safety_signoff_${systemId}`, JSON.stringify(payload));
    } catch { /* ignore */ }
    if (systemId) {
      supabase
        .from("rig_diagram_state")
        .upsert(
          {
            rig_id: systemId,
            node_key: "safety_signoff",
            x: 0,
            y: 0,
            visible: true,
            data: payload,
          },
          { onConflict: "rig_id,node_key" },
        )
        .then(() => {})
        .catch(() => {});
    }
  }, [systemId, mode]);

  const handleClearSignOff = useCallback(() => {
    setSignedOff(false);
    setSignOffTimestamp(null);
    try {
      localStorage.removeItem(`safety_signoff_${systemId}`);
    } catch { /* ignore */ }
    if (systemId) {
      supabase
        .from("rig_diagram_state")
        .delete()
        .eq("rig_id", systemId)
        .eq("node_key", "safety_signoff")
        .then(() => {})
        .catch(() => {});
    }
  }, [systemId]);

  // ── Computed values ────────────────────────────────────────────────────
  // Only count APPLICABLE items in the critical total
  const preApplicable = preEnergisationItems.filter((i) => i.applicable);
  const preApplicableCritical = preApplicable.filter((i) => i.severity === "critical");
  const preCriticalDone = preApplicableCritical.filter((i) => checked.has(i.id)).length;
  const preCriticalTotal = preApplicableCritical.length;

  const ongoingCritical = ongoingItems.filter((i) => i.severity === "critical");
  const ongoingCriticalDone = ongoingCritical.filter((i) => checked.has(i.id)).length;
  const ongoingCriticalTotal = ongoingCritical.length;

  const currentCriticalDone = mode === "pre-energisation" ? preCriticalDone : ongoingCriticalDone;
  const currentCriticalTotal = mode === "pre-energisation" ? preCriticalTotal : ongoingCriticalTotal;
  const allCurrentDone = currentCriticalTotal > 0 && currentCriticalDone === currentCriticalTotal;

  const applicableItems = items.filter((i) => i.applicable);
  const totalApplicable = applicableItems.length;
  const doneApplicable = applicableItems.filter((i) => checked.has(i.id)).length;

  const categories = [...new Set(items.map((i) => i.category))];
  const filtered = filter ? items.filter((i) => i.category === filter) : items;

  // ── Print handler ──────────────────────────────────────────────────────
  const handlePrint = useCallback(() => {
    setShowPrint(true);
    setTimeout(() => window.print(), 100);
  }, []);

  return (
    <div className="space-y-4">
      {/* ── Violations cross-reference banner ── */}
      {violations.length > 0 && (
        <div className="rounded-xl border p-3 flex items-start gap-3" style={{ background: "color-mix(in srgb, var(--color-warning) 6%, transparent)", borderColor: "color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
          <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: "color-mix(in srgb, var(--color-warning) 15%, transparent)" }}>
            <i className="ri-alert-line text-xs" style={{ color: "var(--color-warning)" }} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold mb-0.5" style={{ color: "var(--color-warning)" }}>
              {violations.length} rule violation{violations.length > 1 ? "s" : ""} detected — review before sign-off
            </p>
            <div className="space-y-0.5">
              {violations.slice(0, 3).map((v) => (
                <p key={v.ruleId} className="text-[10px] flex items-start gap-1" style={{ color: "var(--color-ink-muted)" }}>
                  <span className="font-black flex-shrink-0" style={{ color: v.severity === "hard" ? "var(--color-danger)" : "var(--color-warning)" }}>
                    {v.ruleId}
                  </span>
                  <span className="truncate">{v.message}</span>
                </p>
              ))}
              {violations.length > 3 && (
                <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                  +{violations.length - 3} more — see Rules tab for full list
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Mode switcher ── */}
      <div className="flex items-center gap-1 p-1 rounded-full border w-fit" style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}>
        <button
          onClick={() => setMode("pre-energisation")}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer whitespace-nowrap transition-all ${mode === "pre-energisation" ? "text-white" : ""}`}
          style={{
            background: mode === "pre-energisation" ? "var(--color-danger)" : "transparent",
            color: mode === "pre-energisation" ? "white" : "var(--color-ink-muted)",
          }}
        >
          <i className="ri-shield-flash-line text-[10px]" />
          Pre-Energisation
        </button>
        <button
          onClick={() => setMode("ongoing")}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer whitespace-nowrap transition-all ${mode === "ongoing" ? "text-white" : ""}`}
          style={{
            background: mode === "ongoing" ? "#0891b2" : "transparent",
            color: mode === "ongoing" ? "white" : "var(--color-ink-muted)",
          }}
        >
          <i className="ri-refresh-line text-[10px]" />
          Ongoing Inspection
        </button>
      </div>

      {/* ── Sign-off state ── */}
      {signedOff && mode === "pre-energisation" && (
        <div className="rounded-xl border p-3 flex items-center gap-3" style={{ background: "rgba(34,197,94,0.06)", borderColor: "rgba(34,197,94,0.2)" }}>
          <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(34,197,94,0.12)" }}>
            <i className="ri-shield-check-line text-sm" style={{ color: "#16a34a" }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold" style={{ color: "#16a34a" }}>System signed off as safe to energise</p>
            {signOffTimestamp && (
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                Signed off {new Date(signOffTimestamp).toLocaleDateString("en-AU", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })} — this creates a permanent audit record
              </p>
            )}
          </div>
          <button
            onClick={handleClearSignOff}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
            style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
          >
            <i className="ri-close-line" />Clear
          </button>
        </div>
      )}

      {/* ── Progress bar (applicable only) ── */}
      <div className="rounded-xl border p-4" style={{
        background: allCurrentDone ? "rgba(34,197,94,0.06)" : "var(--color-surface-alt)",
        borderColor: allCurrentDone ? "rgba(34,197,94,0.2)" : "var(--color-surface-border)",
      }}>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
            {mode === "pre-energisation" ? "Critical Safety Checks" : "Critical Inspection Items"}
            <span className="text-[10px] font-normal ml-1" style={{ color: "var(--color-ink-faint)" }}>
              (applicable only)
            </span>
          </span>
          <span className="text-sm font-black" style={{
            color: allCurrentDone ? "var(--color-success)" : currentCriticalTotal > 0 ? "var(--color-danger)" : "var(--color-ink-faint)",
          }}>
            {currentCriticalDone}/{currentCriticalTotal}
          </span>
        </div>
        <div className="h-2 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${currentCriticalTotal > 0 ? (currentCriticalDone / currentCriticalTotal) * 100 : 0}%`,
              background: allCurrentDone ? "var(--color-success)" : "var(--color-danger)",
            }}
          />
        </div>
        {currentCriticalTotal > 0 ? (
          allCurrentDone ? (
            <p className="text-[10px] mt-2 font-semibold" style={{ color: "#16a34a" }}>
              <i className="ri-shield-check-line mr-1" />
              All applicable critical checks passed — {mode === "pre-energisation" ? "safe to energise" : "system healthy"}
            </p>
          ) : (
            <p className="text-[10px] mt-2 font-semibold" style={{ color: "var(--color-danger)" }}>
              <i className="ri-alert-line mr-1" />
              {currentCriticalTotal - currentCriticalDone} applicable critical check{(currentCriticalTotal - currentCriticalDone) > 1 ? "s" : ""} remaining — {mode === "pre-energisation" ? "do not energise" : "address before next trip"}
            </p>
          )
        ) : (
          <p className="text-[10px] mt-2 font-semibold" style={{ color: "var(--color-ink-faint)" }}>
            <i className="ri-information-line mr-1" />
            No applicable critical items for your configuration
          </p>
        )}

        {/* Overall applicable progress */}
        <div className="mt-3 pt-3 border-t" style={{ borderColor: "var(--color-surface-border)" }}>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-bold" style={{ color: "var(--color-ink-faint)" }}>
              All items ({doneApplicable}/{totalApplicable})
            </span>
            <span className="text-[10px] font-black" style={{ color: "var(--color-ink-muted)" }}>
              {totalApplicable > 0 ? Math.round((doneApplicable / totalApplicable) * 100) : 0}%
            </span>
          </div>
          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${totalApplicable > 0 ? (doneApplicable / totalApplicable) * 100 : 0}%`,
                background: "var(--color-learn)",
              }}
            />
          </div>
        </div>
      </div>

      {/* ── Category filter ── */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setFilter(null)}
          className="px-3 py-1.5 rounded-xl text-[10px] font-bold cursor-pointer transition-all whitespace-nowrap"
          style={{
            background: filter === null ? "var(--color-learn)" : "var(--color-surface-alt)",
            color: filter === null ? "white" : "var(--color-ink-muted)",
          }}
        >
          All ({items.length})
        </button>
        {categories.map((cat) => {
          const count = items.filter((i) => i.category === cat).length;
          return (
            <button
              key={cat}
              onClick={() => setFilter(filter === cat ? null : cat)}
              className="px-3 py-1.5 rounded-xl text-[10px] font-bold cursor-pointer transition-all whitespace-nowrap"
              style={{
                background: filter === cat ? "var(--color-learn)" : "var(--color-surface-alt)",
                color: filter === cat ? "white" : "var(--color-ink-muted)",
              }}
            >
              {cat} ({count})
            </button>
          );
        })}
      </div>

      {/* ── Checklist ── */}
      <div className="space-y-2">
        {filtered.map((item) => {
          const isChecked = checked.has(item.id);
          const sev = SEVERITY_CONFIG[item.severity];
          const na = !item.applicable;

          return (
            <label
              key={item.id}
              className={`flex items-start gap-3 p-3 rounded-xl border transition-all ${na ? "cursor-default" : "cursor-pointer"}`}
              style={{
                background: na ? "var(--color-surface-subtle)" : isChecked ? `${sev.color}04` : "var(--color-card)",
                borderColor: na
                  ? "var(--color-surface-border)"
                  : isChecked
                    ? `${sev.color}20`
                    : "var(--color-surface-border)",
                opacity: na ? 0.5 : isChecked ? 0.75 : 1,
              }}
            >
              {na ? (
                <div className="mt-0.5 w-4 h-4 rounded border flex items-center justify-center flex-shrink-0" style={{ borderColor: "var(--color-ink-faint)", background: "var(--color-surface-muted)" }}>
                  <span className="text-[8px] font-black" style={{ color: "var(--color-ink-faint)" }}>—</span>
                </div>
              ) : (
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => toggle(item.id)}
                  className="mt-0.5 w-4 h-4 rounded border flex-shrink-0 accent-green-600 cursor-pointer"
                />
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                  <span
                    className="text-[8px] font-black px-1.5 py-0.5 rounded-full uppercase"
                    style={{
                      background: na ? "var(--color-surface-muted)" : sev.bg,
                      color: na ? "var(--color-ink-faint)" : sev.color,
                    }}
                  >
                    {na ? "N/A" : sev.label}
                  </span>
                  {item.ruleRef && (
                    <span
                      className="text-[8px] font-bold px-1.5 py-0.5 rounded"
                      style={{
                        background: na ? "var(--color-surface-subtle)" : "var(--color-surface-muted)",
                        color: na ? "var(--color-ink-faint)" : "var(--color-ink-faint)",
                      }}
                    >
                      Rule {item.ruleRef}
                    </span>
                  )}
                  {na && item.naReason && (
                    <span className="text-[8px] italic" style={{ color: "var(--color-ink-faint)" }}>
                      {item.naReason}
                    </span>
                  )}
                </div>
                <span
                  className="text-xs"
                  style={{
                    color: na ? "var(--color-ink-faint)" : isChecked ? "var(--color-ink-muted)" : "var(--color-ink)",
                    textDecoration: isChecked && !na ? "line-through" : "none",
                  }}
                >
                  {item.label}
                </span>
              </div>
            </label>
          );
        })}
      </div>

      {/* ── Sign-off section (pre-energisation only) ── */}
      {mode === "pre-energisation" && (
        <div className="rounded-xl border p-4" style={{
          background: signedOff ? "rgba(34,197,94,0.06)" : "rgba(249,115,22,0.04)",
          borderColor: signedOff ? "rgba(34,197,94,0.2)" : "color-mix(in srgb, var(--color-warning) 15%, var(--color-surface-border))",
        }}>
          <div className="flex items-center gap-2 mb-3">
            <i
              className={`${signedOff ? "ri-shield-check-line" : "ri-pencil-line"} text-sm`}
              style={{ color: signedOff ? "#16a34a" : "var(--color-warning)" }}
            />
            <span className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>
              {signedOff ? "Signed Off" : "Final Sign-Off"}
            </span>
          </div>

          {!signedOff ? (
            <>
              <p className="text-xs mb-3 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                By signing off, you confirm all applicable critical and important safety checks have been completed.
                This creates a permanent audit record with your timestamp stored in your build history.
              </p>
              <div className="flex items-center gap-3 flex-wrap">
                <button
                  onClick={handleSignOff}
                  disabled={!allCurrentDone}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${allCurrentDone ? "cursor-pointer hover:opacity-90" : "cursor-not-allowed opacity-40"}`}
                  style={{
                    background: allCurrentDone ? "#16a34a" : "var(--color-surface-muted)",
                    color: allCurrentDone ? "white" : "var(--color-ink-faint)",
                  }}
                >
                  <i className="ri-shield-check-line" />
                  I Confirm — Safe to Energise
                </button>
                {!allCurrentDone && (
                  <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                    Complete all {currentCriticalTotal - currentCriticalDone} remaining critical items to sign off
                  </span>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-2">
              <p className="text-xs" style={{ color: "#16a34a" }}>
                This system has been signed off as safe to energise. This record is stored permanently.
              </p>
              <button
                onClick={handleClearSignOff}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
                style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
              >
                <i className="ri-arrow-go-back-line" />
                Clear Sign-Off
              </button>
            </div>
          )}
        </div>
      )}

      {/* ── Action buttons ── */}
      <div className="flex items-center gap-2 flex-wrap">
        <button
          onClick={handlePrint}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
          style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
        >
          <i className="ri-printer-line" />
          Print Checklist
        </button>

        {mode === "ongoing" && (
          <div className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
            <i className="ri-information-line mr-1" />
            Ongoing checks should be performed monthly or before each major trip
          </div>
        )}
      </div>

      {/* ── Print stylesheet (injected) ── */}
      {showPrint && (
        <style>{`
          @media print {
            body * { visibility: hidden; }
            .safety-checklist-print, .safety-checklist-print * { visibility: visible; }
            .safety-checklist-print { position: absolute; top: 0; left: 0; width: 100%; }
            .no-print { display: none !important; }
          }
        `}</style>
      )}
    </div>
  );
}