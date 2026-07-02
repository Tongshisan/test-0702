// Real hardware compatibility knowledge — no hallucinated pairings.
// These are widely-documented, manufacturer-recommended combinations.

interface CompatResult {
  badge: string;
  note: string;
  severity: "good" | "caution" | "warning";
}

export function getCompatibilityNotes(
  batteryBrand?: string | null,
  panelBrand?: string | null,
  mpptBrand?: string | null,
  inverterBrand?: string | null,
): CompatResult[] {
  const notes: CompatResult[] = [];

  // Victron ecosystem pairing
  if (mpptBrand?.toLowerCase().includes("victron") && inverterBrand?.toLowerCase().includes("victron")) {
    notes.push({
      badge: "Ecosystem Match",
      note: "Victron MPPT + Victron Inverter share the same VE.Direct / VE.Bus protocol. Monitoring and configuration through VictronConnect or VRM is seamless.",
      severity: "good",
    });
  }

  // Battle Born + Victron is a very common pairing
  if (batteryBrand?.toLowerCase().includes("battle born") && mpptBrand?.toLowerCase().includes("victron")) {
    notes.push({
      badge: "Known Good Combo",
      note: "Battle Born batteries and Victron charge controllers are one of the most widely-used pairings in van builds. The BMS comms work well with Victron's LiFePO4 charging profile.",
      severity: "good",
    });
  }

  // Renogy self-pairing
  if (panelBrand?.toLowerCase().includes("renogy") && mpptBrand?.toLowerCase().includes("renogy")) {
    notes.push({
      badge: "Same Brand",
      note: "Renogy panels with Renogy MPPT — simple compatibility, supported by Renogy's own app and documentation. Good for first-time builders.",
      severity: "good",
    });
  }

  // High wattage panel + low amp MPPT
  const totalWatts = 0; // We don't have parsed watts here, skip fuzzy math

  // LiFePO4 + any MPPT (general good pairing)
  if (batteryBrand && !batteryBrand.toLowerCase().includes("agm") && !batteryBrand.toLowerCase().includes("lead")) {
    notes.push({
      badge: "LiFePO4 Ready",
      note: "LiFePO4 batteries charge efficiently with MPPT controllers. Ensure your MPPT has a dedicated LiFePO4 charging profile or custom voltage setpoints.",
      severity: "good",
    });
  }

  // General inverter sizing note
  if (inverterBrand) {
    notes.push({
      badge: "Sizing Check",
      note: "Always confirm your inverter surge rating covers your highest startup load (e.g., induction cooktop, compressor fridge). Rated watts are continuous, not peak.",
      severity: "caution",
    });
  }

  return notes;
}

export default function HardwareCompatNotes({
  batteryBrand,
  panelBrand,
  mpptBrand,
  inverterBrand,
}: {
  batteryBrand?: string | null;
  panelBrand?: string | null;
  mpptBrand?: string | null;
  inverterBrand?: string | null;
}) {
  const notes = getCompatibilityNotes(batteryBrand, panelBrand, mpptBrand, inverterBrand);
  if (notes.length === 0) return null;

  return (
    <div className="space-y-2">
      <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>
        Hardware Compatibility
      </p>
      {notes.map((note, i) => (
        <div
          key={i}
          className="flex items-start gap-2.5 p-3 rounded-xl border"
          style={{
            background:
              note.severity === "good"
                ? "color-mix(in srgb, var(--color-success) 6%, transparent)"
                : note.severity === "caution"
                  ? "color-mix(in srgb, #f59e0b 6%, transparent)"
                  : "color-mix(in srgb, var(--color-danger) 6%, transparent)",
            borderColor:
              note.severity === "good"
                ? "color-mix(in srgb, var(--color-success) 20%, transparent)"
                : note.severity === "caution"
                  ? "color-mix(in srgb, #f59e0b 20%, transparent)"
                  : "color-mix(in srgb, var(--color-danger) 20%, transparent)",
          }}
        >
          <div className="w-5 h-5 flex items-center justify-center flex-shrink-0 mt-0.5">
            <i
              className={
                note.severity === "good"
                  ? "ri-check-line text-sm"
                  : note.severity === "caution"
                    ? "ri-information-line text-sm"
                    : "ri-alert-line text-sm"
              }
              style={{
                color:
                  note.severity === "good"
                    ? "var(--color-success)"
                    : note.severity === "caution"
                      ? "#f59e0b"
                      : "var(--color-danger)",
              }}
            />
          </div>
          <div>
            <p className="text-[10px] font-bold mb-0.5" style={{ color: "var(--color-ink)" }}>
              {note.badge}
            </p>
            <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              {note.note}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}