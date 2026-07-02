/**
 * PowerCoreCard — Voltage, battery, inverter. The heart of the build.
 */

import { OffGridSystem, type ExistingComponents } from "@/lib/systemData";
type ExistingBattery = NonNullable<ExistingComponents["battery"]>;
type ExistingInverter = NonNullable<ExistingComponents["inverter"]>;
import { P } from "../constants";
import type { IdentityCardProps } from "../types";
import InlineInput from "../primitives/InlineInput";

export function getPowerCompletion(system: OffGridSystem): number {
  const ec = system.existingComponents ?? {};
  let filled = 0;
  if (system.voltage) filled++;
  if (ec.battery) filled++;
  if (ec.inverter) filled++;
  return Math.round((filled / 3) * 100);
}

export function getPowerSummary(system: OffGridSystem): { text: string; color?: string } {
  const ec = system.existingComponents ?? {};
  if (ec.battery && ec.inverter) {
    const ah = (ec.battery.ah ?? 0) * (ec.battery.qty ?? 1);
    return { text: `${ah}Ah · ${ec.inverter.watts ?? 0}W inverter · ${system.voltage}V` };
  }
  if (ec.battery) {
    const ah = (ec.battery.ah ?? 0) * (ec.battery.qty ?? 1);
    return { text: `${ah}Ah ${ec.battery.chemistry ?? ""} · ${system.voltage}V` };
  }
  if (system.voltage) return { text: `${system.voltage}V — add battery next` };
  return { text: "" };
}

const voltageOpts = [
  { value: 12 as const, label: "12V" },
  { value: 24 as const, label: "24V" },
];

export default function PowerCoreCard({
  system,
  onQueue,
}: IdentityCardProps) {
  const ec = system.existingComponents ?? {};
  const hasBattery = !!ec.battery;
  const hasInverter = !!ec.inverter;

  return (
    <div className="space-y-4 pt-1">
      {/* Voltage */}
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: P.inkFaint }}>System voltage</p>
        <div className="flex gap-2">
          {voltageOpts.map((opt) => {
            const active = system.voltage === opt.value;
            return (
              <button
                key={opt.value}
                onClick={() => onQueue("voltage", opt.value)}
                className="flex-1 py-2.5 rounded-xl text-sm font-bold border cursor-pointer transition-all"
                style={active
                  ? { background: P.a, borderColor: P.a, color: "#fff" }
                  : { background: P.surface, borderColor: P.border, color: P.inkMuted }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Battery */}
      <div className="rounded-xl border p-3" style={{ background: P.surface, borderColor: P.border }}>
        <div className="flex items-center gap-2.5 mb-2">
          <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: `${P.ok}10` }}>
            <i className="ri-battery-2-charge-line text-sm" style={{ color: P.ok }} />
          </div>
          <p className="text-xs font-bold" style={{ color: P.ink }}>Battery</p>
        </div>
        {hasBattery ? (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-bold" style={{ color: P.ink }}>
              {(ec.battery!.ah ?? 0) * (ec.battery!.qty ?? 1)}Ah
            </span>
            <span className="text-[11px] px-2 py-0.5 rounded-full" style={{ background: P.aSoft, color: P.aText }}>
              {ec.battery!.chemistry === "lifepo4" ? "LiFePO4" : ec.battery!.chemistry}
            </span>
            <span className="text-[11px]" style={{ color: P.inkMuted }}>
              {ec.battery!.brand} {ec.battery!.model}
            </span>
            <button
              onClick={() => {
                const next: Partial<OffGridSystem["existingComponents"]> = { ...ec, battery: undefined };
                onQueue("existingComponents", next);
              }}
              className="ml-auto text-[10px] font-semibold cursor-pointer"
              style={{ color: P.inkFaint }}
            >
              Remove
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <input
              type="text"
              placeholder="Brand Model 200Ah LiFePO4"
              className="flex-1 px-3 py-2 rounded-xl text-xs border outline-none"
              style={{ background: P.bg, borderColor: P.border, color: P.ink }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  const v = e.currentTarget.value.trim();
                  if (!v) return;
                  const ahMatch = v.match(/(\d+)\s*[Aa][Hh]/);
                  const ah = ahMatch ? parseInt(ahMatch[1], 10) : 100;
                  const chem: ExistingBattery["chemistry"] =
                    v.toLowerCase().includes("lifepo4") || v.toLowerCase().includes("li")
                      ? "lifepo4"
                      : v.toLowerCase().includes("agm")
                        ? "agm"
                        : "lead-acid";
                  const brand = v.split(" ")[0] ?? "Generic";
                  const model = v.split(" ").slice(1).join(" ") || "Battery";
                  onQueue("existingComponents", {
                    ...ec,
                    battery: { brand, model, ah, qty: 1, chemistry: chem, voltageV: system.voltage },
                  });
                  e.currentTarget.value = "";
                }
              }}
            />
          </div>
        )}
      </div>

      {/* Inverter */}
      <div className="rounded-xl border p-3" style={{ background: P.surface, borderColor: P.border }}>
        <div className="flex items-center gap-2.5 mb-2">
          <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: `${P.a}10` }}>
            <i className="ri-plug-2-line text-sm" style={{ color: P.a }} />
          </div>
          <p className="text-xs font-bold" style={{ color: P.ink }}>Inverter</p>
        </div>
        {hasInverter ? (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-bold" style={{ color: P.ink }}>{ec.inverter!.watts ?? 0}W</span>
            <span className="text-[11px] px-2 py-0.5 rounded-full" style={{ background: P.aSoft, color: P.aText }}>
              {ec.inverter!.type?.replace("-", " ") ?? ""}
            </span>
            <button
              onClick={() => {
                const next: Partial<OffGridSystem["existingComponents"]> = { ...ec, inverter: undefined };
                onQueue("existingComponents", next);
              }}
              className="ml-auto text-[10px] font-semibold cursor-pointer"
              style={{ color: P.inkFaint }}
            >
              Remove
            </button>
          </div>
        ) : (
          <input
            type="text"
            placeholder="e.g. Victron 2000W pure-sine"
            className="w-full px-3 py-2 rounded-xl text-xs border outline-none"
            style={{ background: P.bg, borderColor: P.border, color: P.ink }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                const v = e.currentTarget.value.trim();
                if (!v) return;
                const wMatch = v.match(/(\d+)\s*[Ww]/);
                const watts = wMatch ? parseInt(wMatch[1], 10) : 2000;
                const type: ExistingInverter["type"] = v.toLowerCase().includes("inverter-charger")
                  ? "inverter-charger"
                  : v.toLowerCase().includes("all-in-one")
                    ? "all-in-one"
                    : "pure-sine";
                const brand = v.split(" ")[0] ?? "Generic";
                onQueue("existingComponents", {
                  ...ec,
                  inverter: { brand, model: v, watts, type },
                });
                e.currentTarget.value = "";
              }
            }}
          />
        )}
      </div>
    </div>
  );
}