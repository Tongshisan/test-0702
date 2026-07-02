import { useNavigate } from "react-router-dom";

interface VoltageChangeModalProps {
  currentVoltage: number;
  onClose: () => void;
  onForceChange: () => void;
}

export default function VoltageChangeModal({ currentVoltage, onClose, onForceChange }: VoltageChangeModalProps) {
  const navigate = useNavigate();

  return (
    <div
      className="fixed inset-0 z-[300] flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.45)", backdropFilter: "blur(4px)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="w-full max-w-md rounded-2xl overflow-hidden"
        style={{
          background: "var(--color-card)",
          border: "1px solid var(--color-border-light)",
        }}
      >
        {/* Header */}
        <div
          className="px-6 pt-6 pb-4 border-b"
          style={{ borderColor: "var(--color-border-light)" }}
        >
          <div className="flex items-center gap-3 mb-1">
            <div
              className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
              style={{
                background: "color-mix(in srgb, var(--color-warning) 15%, transparent)",
                border: "1px solid color-mix(in srgb, var(--color-warning) 25%, transparent)",
              }}
            >
              <i className="ri-flashlight-line text-base" style={{ color: "var(--color-warning)" }} />
            </div>
            <h2 className="text-base font-bold" style={{ color: "var(--color-ink)" }}>
              Changing System Voltage
            </h2>
          </div>
          <p className="text-xs leading-relaxed mt-1" style={{ color: "var(--color-ink-muted)" }}>
            Changing from{" "}
            <span className="font-bold" style={{ color: "var(--color-ink)" }}>{currentVoltage}V</span>{" "}
            has major implications for every component in your system.
          </p>
        </div>

        {/* Body */}
        <div className="px-6 py-4 flex flex-col gap-3">
          <div
            className="flex flex-col gap-2 px-4 py-3 rounded-xl"
            style={{
              background: "color-mix(in srgb, var(--color-warning) 6%, transparent)",
              border: "1px solid color-mix(in srgb, var(--color-warning) 20%, transparent)",
            }}
          >
            <p
              className="text-xs font-bold"
              style={{ color: "color-mix(in srgb, var(--color-warning) 80%, var(--color-ink))" }}
            >
              What changes when you upgrade voltage:
            </p>
            <ul className="flex flex-col gap-1.5">
              {[
                { icon: "ri-battery-2-charge-line", text: "Battery bank — rewire in series or replace" },
                { icon: "ri-sun-line", text: "MPPT controller — may need replacement" },
                { icon: "ri-flashlight-line", text: "Inverter — likely 12V-only, needs replacing" },
                { icon: "ri-lightbulb-line", text: "12V loads — need step-down converters" },
                { icon: "ri-refresh-line", text: "DC-DC charger — needs voltage-matched unit" },
              ].map((item) => (
                <li key={item.text} className="flex items-center gap-2">
                  <i
                    className={`${item.icon} text-[10px] flex-shrink-0`}
                    style={{ color: "color-mix(in srgb, var(--color-warning) 60%, var(--color-ink-faint))" }}
                  />
                  <span className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>{item.text}</span>
                </li>
              ))}
            </ul>
          </div>

          <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
            We have a{" "}
            <span className="font-semibold" style={{ color: "var(--color-ink)" }}>Voltage Upgrade Wizard</span>{" "}
            that walks you through every component that needs to change, recommends step-down converters for your 12V loads, and produces a personalised upgrade checklist.
          </p>
        </div>

        {/* Actions */}
        <div className="px-6 pb-6 flex flex-col gap-2">
          <button
            onClick={() => { onClose(); navigate("/voltage-upgrade"); }}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-opacity hover:opacity-90"
            style={{ background: "var(--color-warning)" }}
          >
            <i className="ri-magic-line text-sm" />
            Guide Me Through the Upgrade
          </button>
          <button
            onClick={onForceChange}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap transition-all"
            style={{
              border: "1px solid var(--color-border-light)",
              color: "var(--color-ink-muted)",
            }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-ink)"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-ink-muted)"; }}
          >
            Just change the number (I know what I&apos;m doing)
          </button>
          <button
            onClick={onClose}
            className="w-full text-center text-[11px] cursor-pointer py-1 transition-colors"
            style={{ color: "var(--color-ink-faint)" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-ink-muted)"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-ink-faint)"; }}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}