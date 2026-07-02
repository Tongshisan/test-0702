/**
 * ChargingCard — Toggle + configure solar, alternator, and shore power sources.
 */

import { OffGridSystem, SYSTEM_TYPE_META } from "@/lib/systemData";
import { P } from "../constants";
import type { IdentityCardProps } from "../types";
import { systemHasDcdc } from "@/lib/componentsBridge";

export function getChargingCompletion(system: OffGridSystem): number {
  const ec = system.existingComponents ?? {};
  let filled = 0;
  const total = 3;
  if (ec.panels) filled++;
  // DCDC in atomic inventory implies alternator is in use
  if (system.alternator?.hasAlternator || systemHasDcdc(system)) filled++;
  if (system.shorePower?.hasInlet) filled++;
  return Math.round((filled / total) * 100);
}

export function getChargingSummary(system: OffGridSystem): { text: string; color?: string } {
  const ec = system.existingComponents ?? {};
  const sources: string[] = [];
  if (ec.panels) sources.push("Solar");
  if (system.alternator?.hasAlternator || systemHasDcdc(system)) sources.push("Alternator");
  if (system.shorePower?.hasInlet) sources.push("Shore");
  if (sources.length === 3) return { text: "All 3 sources active" };
  if (sources.length > 0) return { text: `${sources.length} source${sources.length > 1 ? "s" : ""} active` };
  return { text: "" };
}

type AlternatorType = "standard" | "smart" | "variable";

export default function ChargingCard({
  system,
  onQueue,
}: IdentityCardProps) {
  const meta = SYSTEM_TYPE_META[system.type];
  const ec = system.existingComponents ?? {};

  const solarActive = !!ec.panels;
  // DCDC charger in atomic inventory implies alternator source is active
  const altActive = !!(system.alternator?.hasAlternator || systemHasDcdc(system));
  const shoreActive = !!system.shorePower?.hasInlet;

  return (
    <div className="space-y-3 pt-1">
      {/* Solar toggle */}
      <div className="rounded-xl border p-3" style={{ background: P.surface, borderColor: P.border }}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-build) 10%, transparent)" }}>
              <i className="ri-sun-line text-sm" style={{ color: "var(--color-build)" }} />
            </div>
            <div>
              <p className="text-xs font-bold" style={{ color: P.ink }}>Solar charging</p>
              <p className="text-[10px]" style={{ color: P.inkFaint }}>
                {solarActive ? `${(ec.panels!.watts ?? 0) * (ec.panels!.qty ?? 1)}W panels` : "No panels configured"}
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              if (solarActive) {
                onQueue("existingComponents", { ...ec, panels: undefined });
              } else {
                onQueue("existingComponents", {
                  ...ec,
                  panels: { brand: "Generic", model: "", watts: 200, qty: 1, voc: null, isc: null, tilt: null, orientation: null },
                });
              }
            }}
            className="relative w-11 h-6 rounded-full transition-colors cursor-pointer"
            style={{ background: solarActive ? "var(--color-build)" : P.border }}
          >
            <div
              className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform"
              style={{ transform: solarActive ? "translateX(22px)" : "translateX(2px)" }}
            />
          </button>
        </div>
      </div>

      {/* Alternator toggle (vehicle only) */}
      {meta.hasAlternator && (
        <div className="rounded-xl border p-3" style={{ background: P.surface, borderColor: P.border }}>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)" }}>
                <i className="ri-battery-charge-line text-sm" style={{ color: "var(--color-success)" }} />
              </div>
              <div>
                <p className="text-xs font-bold" style={{ color: P.ink }}>Alternator charging</p>
                <p className="text-[10px]" style={{ color: P.inkFaint }}>
                  {altActive ? `${system.alternator!.alternatorAmps}A ${system.alternator!.alternatorType}` : "No alternator configured"}
                </p>
              </div>
            </div>
            <button
              onClick={() => {
                if (altActive) {
                  onQueue("alternator", null);
                } else {
                  onQueue("alternator", { hasAlternator: true, alternatorAmps: 100, alternatorType: "standard", engineType: "diesel" });
                }
              }}
              className="relative w-11 h-6 rounded-full transition-colors cursor-pointer"
              style={{ background: altActive ? "var(--color-success)" : P.border }}
            >
              <div
                className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform"
                style={{ transform: altActive ? "translateX(22px)" : "translateX(2px)" }}
              />
            </button>
          </div>

          {altActive && (
            <div className="flex items-center gap-2 flex-wrap animate-fade-up">
              <input
                type="number"
                value={system.alternator!.alternatorAmps}
                onChange={(e) => onQueue("alternator", {
                  ...system.alternator!,
                  alternatorAmps: parseInt(e.target.value || "0", 10),
                })}
                className="w-20 px-2.5 py-1.5 rounded-lg text-xs border outline-none"
                style={{ background: P.bg, borderColor: P.border, color: P.ink }}
              />
              <span className="text-xs" style={{ color: P.inkMuted }}>A</span>
              {(["standard", "smart", "variable"] as AlternatorType[]).map((t) => (
                <button
                  key={t}
                  onClick={() => onQueue("alternator", { ...system.alternator!, alternatorType: t })}
                  className="px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer transition-all"
                  style={system.alternator!.alternatorType === t
                    ? { background: "color-mix(in srgb, var(--color-success) 8%, transparent)", borderColor: "color-mix(in srgb, var(--color-success) 30%, transparent)", color: "var(--color-success)" }
                    : { background: P.bg, borderColor: P.border, color: P.inkMuted }}
                >
                  {t}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Shore power toggle */}
      <div className="rounded-xl border p-3" style={{ background: P.surface, borderColor: P.border }}>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: `${P.a}10` }}>
              <i className="ri-plug-line text-sm" style={{ color: P.a }} />
            </div>
            <div>
              <p className="text-xs font-bold" style={{ color: P.ink }}>Shore power inlet</p>
              <p className="text-[10px]" style={{ color: P.inkFaint }}>
                {shoreActive ? `${system.shorePower!.inletAmps}A inlet` : "No AC inlet fitted"}
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              if (shoreActive) {
                onQueue("shorePower", null);
              } else {
                onQueue("shorePower", { hasInlet: true, inletAmps: 15, inletType: "15a_standard" });
              }
            }}
            className="relative w-11 h-6 rounded-full transition-colors cursor-pointer"
            style={{ background: shoreActive ? P.a : P.border }}
          >
            <div
              className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform"
              style={{ transform: shoreActive ? "translateX(22px)" : "translateX(2px)" }}
            />
          </button>
        </div>

        {shoreActive && (
          <div className="flex flex-wrap gap-2 animate-fade-up">
            {[
              { label: "10A caravan", val: 10, type: "10a_aus" as const },
              { label: "15A heavy", val: 15, type: "15a_standard" as const },
              { label: "32A caravan", val: 32, type: "30a_rv" as const },
              { label: "50A RV", val: 50, type: "50a_rv" as const },
            ].map((opt) => {
              const isSel = system.shorePower!.inletAmps === opt.val;
              return (
                <button
                  key={opt.val}
                  onClick={() => onQueue("shorePower", { hasInlet: true, inletAmps: opt.val, inletType: opt.type })}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer transition-all"
                  style={isSel
                    ? { background: P.aSoft, borderColor: P.aMed, color: P.aText }
                    : { background: P.bg, borderColor: P.border, color: P.inkMuted }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}