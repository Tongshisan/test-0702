/**
 * SpecCompletenessGate — 30% spec-completeness gate banner
 *
 * Shows a warning banner on builder screens when <30% of the user's components
 * have verified specs. Helps surface data quality issues before they affect
 * Watt recommendations.
 *
 * Placement: Top of RigComponentsTab and RigOverviewTab.
 * Dismissible per-session.
 */

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import type { AtomicInventory } from "@/lib/atomicComponents";

// Key used to persist the user's excludeUnverified preference across sessions
export const EXCLUDE_UNVERIFIED_KEY = "watt_exclude_unverified_specs";

export function getExcludeUnverified(): boolean {
  try { return localStorage.getItem(EXCLUDE_UNVERIFIED_KEY) === "1"; } catch { return false; }
}

export function setExcludeUnverified(val: boolean): void {
  try { localStorage.setItem(EXCLUDE_UNVERIFIED_KEY, val ? "1" : "0"); } catch { /* ignore */ }
  window.dispatchEvent(new CustomEvent("watt:exclude-unverified-changed", { detail: { value: val } }));
}

interface Props {
  inventory: AtomicInventory | null;
  systemId: string;
}

interface SpecStatus {
  productId: string;
  brand: string;
  model: string;
  verified: boolean;
  physicsPass: boolean | null;
  specSource: "manufacturer_datasheet" | "estimated" | "community" | "unknown" | null;
}

function computeCompleteness(statuses: SpecStatus[]): number {
  if (statuses.length === 0) return 100; // Nothing to verify = no penalty
  const verified = statuses.filter((s) => s.verified || s.specSource === "manufacturer_datasheet").length;
  return Math.round((verified / statuses.length) * 100);
}

export default function SpecCompletenessGate({ inventory, systemId }: Props) {
  const [dismissed, setDismissed] = useState(false);
  const [statuses, setStatuses] = useState<SpecStatus[]>([]);
  const [loading, setLoading] = useState(false);
  const [excludeUnverified, setExcludeUnverifiedState] = useState(getExcludeUnverified);

  const handleToggleExclude = () => {
    const next = !excludeUnverified;
    setExcludeUnverifiedState(next);
    setExcludeUnverified(next);
  };

  // Build flat list of component IDs from inventory
  const componentIds: Array<{ id: string; brand: string; model: string }> = [];
  if (inventory) {
    inventory.batteries.forEach((b) => componentIds.push({ id: b.id, brand: b.brand, model: b.model }));
    inventory.solarArrays.forEach((a) => componentIds.push({ id: a.id, brand: a.brand, model: a.model }));
    inventory.chargeControllers.forEach((c) => componentIds.push({ id: c.id, brand: c.brand, model: c.model }));
    inventory.inverters.forEach((i) => componentIds.push({ id: i.id, brand: i.brand, model: i.model }));
    inventory.dcdcChargers.forEach((d) => componentIds.push({ id: d.id, brand: d.brand, model: d.model }));
  }

  // Skip "stub_" and "suggested-" IDs — they're not real DB products
  const realIds = componentIds.filter(
    (c) => !c.id.startsWith("stub_") && !c.id.startsWith("suggested-")
  );

  useEffect(() => {
    if (realIds.length === 0) return;

    const dismissKey = `spec_gate_dismissed_${systemId}`;
    const isDismissed = sessionStorage.getItem(dismissKey) === "1";
    if (isDismissed) { setDismissed(true); return; }

    setLoading(true);

    supabase
      .from("products")
      .select("id, brand, model, spec_verified_at, spec_physics_check_passed, spec_source")
      .in("id", realIds.map((r) => r.id))
      .then(({ data }) => {
        if (!data) { setLoading(false); return; }
        const mapped: SpecStatus[] = data.map((p) => ({
          productId: p.id,
          brand: p.brand ?? "",
          model: p.model ?? "",
          verified: !!p.spec_verified_at,
          physicsPass: p.spec_physics_check_passed,
          specSource: p.spec_source,
        }));
        setStatuses(mapped);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [realIds.map((r) => r.id).join(","), systemId]);

  const handleDismiss = () => {
    sessionStorage.setItem(`spec_gate_dismissed_${systemId}`, "1");
    setDismissed(true);
  };

  if (dismissed || loading || realIds.length === 0 || statuses.length === 0) return null;

  const completeness = computeCompleteness(statuses);
  const unverifiedCount = statuses.filter((s) => !s.verified && s.specSource !== "manufacturer_datasheet").length;
  const physicsFailCount = statuses.filter((s) => s.physicsPass === false).length;

  // Only show the gate if completeness is <70% or there are physics failures
  if (completeness >= 70 && physicsFailCount === 0) return null;

  const isLow = completeness < 30;
  const hasFails = physicsFailCount > 0;

  return (
    <div
      className="rounded-xl border p-4 mb-4"
      style={{
        background: isLow || hasFails ? "rgba(220,38,38,0.04)" : "rgba(249,115,22,0.04)",
        borderColor: isLow || hasFails ? "rgba(220,38,38,0.18)" : "rgba(249,115,22,0.18)",
      }}
    >
      <div className="flex items-start gap-3">
        <div
          className="w-9 h-9 flex items-center justify-center rounded-lg flex-shrink-0"
          style={{
            background: isLow || hasFails ? "rgba(220,38,38,0.08)" : "rgba(249,115,22,0.08)",
          }}
        >
          <i
            className={`${hasFails ? "ri-test-tube-line" : "ri-shield-flash-line"} text-sm`}
            style={{ color: isLow || hasFails ? "#dc2626" : "var(--color-warning)" }}
          />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <p
              className="text-xs font-bold"
              style={{ color: isLow || hasFails ? "#dc2626" : "var(--color-warning)" }}
            >
              {hasFails
                ? `${physicsFailCount} component${physicsFailCount > 1 ? "s" : ""} failed physics checks`
                : isLow
                  ? `Only ${completeness}% of your components have verified specs`
                  : `${completeness}% spec verification — ${unverifiedCount} unverified`}
            </p>
            <span
              className="text-[9px] font-black px-1.5 py-0.5 rounded-full"
              style={{
                background: isLow || hasFails ? "rgba(220,38,38,0.1)" : "rgba(249,115,22,0.1)",
                color: isLow || hasFails ? "#dc2626" : "var(--color-warning)",
              }}
            >
              {completeness}% verified
            </span>
          </div>

          <p className="text-[11px] leading-relaxed mb-3" style={{ color: "var(--color-ink-muted)" }}>
            {hasFails
              ? "Some component specs failed sanity checks (e.g. impossible Voc/Vmp ratios). Watt may produce inaccurate sizing recommendations. Check the spec review page."
              : isLow
                ? "Watt's sizing recommendations rely on component specs. With less than 30% verified, estimates could be off by 20-40%. Help verify your components to improve accuracy."
                : `${unverifiedCount} of your components use estimated specs. Watt will flag these as \"[estimated]\" in answers. Verify them for better accuracy.`}
          </p>

          {/* Progress bar */}
          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "color-mix(in srgb, #000 6%, transparent)" }}>
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{
                width: `${completeness}%`,
                background: completeness >= 70 ? "var(--color-success)" : completeness >= 30 ? "var(--color-warning)" : "#dc2626",
              }}
            />
          </div>

          {/* Watt unverified exclusion toggle */}
          <div className="flex items-center gap-2 mb-3 p-2 rounded-lg" style={{ background: "color-mix(in srgb, #000 3%, transparent)" }}>
            <button
              onClick={handleToggleExclude}
              className="relative w-8 h-4 rounded-full transition-all cursor-pointer flex-shrink-0"
              style={{ background: excludeUnverified ? "var(--color-success)" : "color-mix(in srgb, #000 15%, transparent)" }}
            >
              <span
                className="absolute top-0.5 w-3 h-3 rounded-full bg-white transition-all"
                style={{ left: excludeUnverified ? "18px" : "2px" }}
              />
            </button>
            <div className="flex-1 min-w-0">
              <p className="text-[10px] font-bold" style={{ color: "var(--color-ink)" }}>
                Exclude unverified specs from Watt answers
              </p>
              <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                {excludeUnverified
                  ? "ON — Watt will only use verified component specs. Unverified components flagged."
                  : "OFF — Watt uses all available specs including unverified estimates."}
              </p>
            </div>
          </div>

          {/* Unverified component list */}
          {statuses.filter((s) => !s.verified && s.specSource !== "manufacturer_datasheet").length > 0 && (
            <div className="flex flex-wrap gap-1 mb-2">
              {statuses
                .filter((s) => !s.verified && s.specSource !== "manufacturer_datasheet")
                .slice(0, 4)
                .map((s) => (
                  <span
                    key={s.productId}
                    className="text-[9px] font-bold px-1.5 py-0.5 rounded"
                    style={{
                      background: s.physicsPass === false ? "rgba(220,38,38,0.08)" : "color-mix(in srgb, #000 4%, transparent)",
                      color: s.physicsPass === false ? "#dc2626" : "var(--color-ink-muted)",
                    }}
                  >
                    {s.brand} {s.model}
                    {s.physicsPass === false && " ⚠"}
                  </span>
                ))}
              {statuses.filter((s) => !s.verified && s.specSource !== "manufacturer_datasheet").length > 4 && (
                <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                  +{statuses.filter((s) => !s.verified && s.specSource !== "manufacturer_datasheet").length - 4} more
                </span>
              )}
            </div>
          )}
        </div>

        <button
          onClick={handleDismiss}
          className="flex-shrink-0 w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer transition-opacity hover:opacity-60"
          style={{ color: "var(--color-ink-faint)" }}
        >
          <i className="ri-close-line text-xs" />
        </button>
      </div>
    </div>
  );
}