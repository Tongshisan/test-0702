/**
 * SmartQuickAdd — Conversational, one-tap product stub creation
 *
 * Flow:
 *   1. Single text field — user types anything ("Victron 100/30", "my Renogy 200W")
 *   2. Live parse extracts brand, model, key spec
 *   3. User sees "Did you mean: [Brand] [Model] — [Spec]?" with confirm / edit / cancel
 *   4. One tap confirms → product added as a "stub" (partial data, badge shows "incomplete")
 *   5. Rest of specs can be backfilled later from the rig hub
 *
 * Designed for mobile-first: minimal typing, no scrolling through forms,
 * no stopping to take photos. Speed is everything.
 */
import { useState, useRef, useEffect, useCallback } from "react";
import {
  parseQuickAddInput,
  getPrimarySpecPrompt,
  getDefaultPrimaryValue,
  formatQuickAddLabel,
  type ParsedQuickAdd,
} from "@/lib/quickAddParser";
import { type ComponentResult } from "@/hooks/useComponentSearch";

interface Props {
  category: string;           // e.g. "battery", "mppt"
  categoryLabel: string;      // e.g. "Battery", "MPPT Controller"
  categoryIcon: string;
  categoryColor: string;
  systemVoltage: number;
  onAdd: (product: ComponentResult) => void;
  onCancel: () => void;
}

type Step = "typing" | "review" | "ask-spec" | "done";

/* ── Main component ──────────────────────────────────────────────────────── */
export default function SmartQuickAdd({
  category,
  categoryLabel,
  categoryIcon,
  categoryColor,
  systemVoltage,
  onAdd,
  onCancel,
}: Props) {
  const [step, setStep] = useState<Step>("typing");
  const [rawInput, setRawInput] = useState("");
  const [parsed, setParsed] = useState<ParsedQuickAdd | null>(null);
  const [manualSpec, setManualSpec] = useState<string>("");
  const [shake, setShake] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus input on mount
  useEffect(() => {
    setTimeout(() => inputRef.current?.focus(), 100);
  }, []);

  // Live parse as user types
  const handleInputChange = (val: string) => {
    setRawInput(val);
    if (val.length >= 3) {
      const result = parseQuickAddInput(val, category);
      setParsed(result);
    } else {
      setParsed(null);
    }
  };

  // User hits Enter or taps "Looks right"
  const handleReviewConfirm = useCallback(() => {
    if (!parsed) return;
    // If we have a primary spec, we're good
    if (parsed.primaryValue != null && parsed.primaryValue > 0) {
      buildAndSubmit(parsed);
    } else {
      // We need one more piece of info
      setStep("ask-spec");
      setManualSpec("");
      setTimeout(() => {
        const specInput = document.getElementById("spec-followup");
        if (specInput) (specInput as HTMLInputElement).focus();
      }, 100);
    }
  }, [parsed]);

  // Build a ComponentResult stub and submit
  const buildAndSubmit = useCallback((p: ParsedQuickAdd, overrideSpec?: number) => {
    const specValue = overrideSpec ?? p.primaryValue ?? getDefaultPrimaryValue(category);

    const stub: ComponentResult = {
      id: `stub_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      brand: p.brand || "Unknown",
      model_name: p.model || rawInput.trim() || `${categoryLabel} (manual)`,
      category,
      tier: "community",
      price_aud: null,
      voltage_v: category === "battery" ? (p.specs.voltage as number ?? systemVoltage) : null,
      capacity_ah: category === "battery" ? specValue : null,
      continuous_watts: category === "inverter" || category === "solar_panel" ? specValue : null,
      peak_watts: null,
      max_pv_input_watts: null,
      mppt_charge_current_a: category === "mppt" ? specValue : null,
      output_current_a: category === "dcdc_charger" ? specValue : null,
      chemistry: category === "battery" ? "lifepo4" : null,
      warranty_years: null,
      image_url: null,
      notes: `Quick-added by user. Confidence: ${Math.round(p.confidence * 100)}%`,
      score: p.confidence,
    };

    onAdd(stub);
    setStep("done");
  }, [category, categoryLabel, rawInput, systemVoltage, onAdd]);

  // Handle spec follow-up
  const handleSpecSubmit = () => {
    const num = parseInt(manualSpec, 10);
    if (Number.isNaN(num) || num <= 0) {
      setShake(true);
      setTimeout(() => setShake(false), 400);
      return;
    }
    if (parsed) {
      buildAndSubmit(parsed, num);
    }
  };

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCancel();
        return;
      }
      if (step === "typing" && e.key === "Enter" && parsed && parsed.confidence > 0.3) {
        e.preventDefault();
        handleReviewConfirm();
      }
      if (step === "ask-spec" && e.key === "Enter") {
        e.preventDefault();
        handleSpecSubmit();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [step, parsed, handleReviewConfirm, onCancel]);

  /* ── Render ───────────────────────────────────────────────────────────── */

  if (step === "done") {
    const primaryLabel = parsed?.primaryValue != null
      ? ` — ${parsed.primaryValue}${
          parsed.primaryUnit === "ah" ? "Ah" :
          parsed.primaryUnit === "watts" ? "W" :
          parsed.primaryUnit === "amps" ? "A" : ""
        }`
      : "";

    return (
      <div className="flex flex-col items-center gap-3 py-6 text-center animate-fade-in">
        <div
          className="w-12 h-12 flex items-center justify-center rounded-2xl"
          style={{ background: `${categoryColor}18` }}
        >
          <i className="ri-check-double-line text-xl" style={{ color: categoryColor }} />
        </div>
        <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
          Added!
        </p>
        <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>
          {formatQuickAddLabel(parsed ?? { brand: "", model: rawInput, primaryValue: null, primaryUnit: null, specs: {}, confidence: 0, summary: "" })}
          {primaryLabel}
        </p>
        <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
          You can add full specs and photos later from your rig hub.
        </p>
      </div>
    );
  }

  const inputBorderColor = step === "ask-spec"
    ? "var(--color-surface-border)"
    : parsed && parsed.confidence > 0.5
      ? `${categoryColor}50`
      : "var(--color-surface-border)";

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center gap-2.5">
        <div
          className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0"
          style={{ background: `${categoryColor}15` }}
        >
          <i className={`${categoryIcon} text-sm`} style={{ color: categoryColor }} />
        </div>
        <div>
          <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
            Add your {categoryLabel.toLowerCase()}
          </p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
            Type brand and model — we&apos;ll figure out the rest
          </p>
        </div>
      </div>

      {/* Input field */}
      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          value={rawInput}
          onChange={(e) => handleInputChange(e.target.value)}
          placeholder={`e.g. Victron SmartSolar 100/30 or just "200W Renogy"`}
          className="w-full pl-4 pr-10 py-3 rounded-xl text-sm outline-none transition-all"
          style={{
            background: "var(--color-surface-alt)",
            border: `1.5px solid ${inputBorderColor}`,
            color: "var(--color-ink)",
          }}
          disabled={step === "ask-spec"}
        />
        {rawInput && (
          <button
            onClick={() => { setRawInput(""); setParsed(null); inputRef.current?.focus(); }}
            className="absolute right-3 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center rounded-md cursor-pointer"
            style={{ color: "var(--color-ink-faint)" }}
          >
            <i className="ri-close-line text-sm" />
          </button>
        )}
      </div>

      {/* Live parse preview — the "smart" part */}
      {parsed && parsed.confidence > 0.2 && step === "typing" && (
        <div
          className="rounded-xl border p-3.5 space-y-3 transition-all"
          style={{
            background: `${categoryColor}06`,
            borderColor: `${categoryColor}30`,
          }}
        >
          <div className="flex items-center gap-2">
            <div
              className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0"
              style={{ background: `${categoryColor}15` }}
            >
              <i className="ri-sparkling-line text-xs" style={{ color: categoryColor }} />
            </div>
            <p className="text-xs font-bold" style={{ color: categoryColor }}>
              Did you mean...
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
              style={{ background: `${categoryColor}12` }}
            >
              <i className={`${categoryIcon} text-sm`} style={{ color: categoryColor }} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold truncate" style={{ color: "var(--color-ink)" }}>
                {formatQuickAddLabel(parsed)}
              </p>
              <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                {parsed.brand && (
                  <span
                    className="text-[9px] font-semibold px-1.5 py-0.5 rounded-md"
                    style={{ background: `${categoryColor}12`, color: categoryColor }}
                  >
                    {parsed.brand}
                  </span>
                )}
                {parsed.primaryValue != null && parsed.primaryUnit && (
                  <span
                    className="text-[9px] font-semibold px-1.5 py-0.5 rounded-md"
                    style={{ background: "#6b7c6e12", color: "#6b7c6e" }}
                  >
                    {parsed.primaryValue}
                    {parsed.primaryUnit === "ah" ? "Ah" :
                      parsed.primaryUnit === "watts" ? "W" :
                      parsed.primaryUnit === "amps" ? "A" :
                      parsed.primaryUnit === "va" ? "VA" :
                      parsed.primaryUnit === "volts" ? "V" : ""}
                  </span>
                )}
                <span
                  className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                  style={{
                    background: parsed.confidence > 0.7 ? "#22c55e12" : parsed.confidence > 0.4 ? "#f59e0b12" : "#ef444412",
                    color: parsed.confidence > 0.7 ? "#22c55e" : parsed.confidence > 0.4 ? "#f59e0b" : "#ef4444",
                  }}
                >
                  {parsed.confidence > 0.7 ? "High confidence" : parsed.confidence > 0.4 ? "Medium confidence" : "Low confidence — tap Edit"}
                </span>
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2 pt-1">
            <button
              onClick={handleReviewConfirm}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer transition-all"
              style={{ background: categoryColor }}
            >
              <i className="ri-check-line" />
              Yep, that&apos;s it
            </button>
            <button
              onClick={() => {
                setStep("ask-spec");
                setManualSpec("");
                setTimeout(() => {
                  const el = document.getElementById("spec-followup");
                  if (el) (el as HTMLInputElement).focus();
                }, 100);
              }}
              className="px-3 py-2.5 rounded-xl text-xs font-semibold cursor-pointer transition-all"
              style={{ color: "var(--color-ink-muted)", background: "var(--color-surface-alt)" }}
            >
              Edit details
            </button>
          </div>
        </div>
      )}

      {/* Ask for missing spec */}
      {step === "ask-spec" && (
        <div
          className={`rounded-xl border p-3.5 space-y-3 ${shake ? "animate-shake" : ""}`}
          style={{
            background: `${categoryColor}06`,
            borderColor: `${categoryColor}30`,
          }}
        >
          <div className="flex items-center gap-2">
            <div
              className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0"
              style={{ background: `${categoryColor}15` }}
            >
              <i className="ri-question-line text-xs" style={{ color: categoryColor }} />
            </div>
            <p className="text-xs font-bold" style={{ color: categoryColor }}>
              Quick question
            </p>
          </div>

          <p className="text-sm" style={{ color: "var(--color-ink)" }}>
            {getPrimarySpecPrompt(category)}
          </p>

          <div className="flex items-center gap-2">
            <input
              id="spec-followup"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              value={manualSpec}
              onChange={(e) => setManualSpec(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") handleSpecSubmit(); }}
              placeholder="e.g. 200"
              className="flex-1 rounded-lg px-3 py-2.5 text-sm border outline-none text-center"
              style={{
                background: "var(--color-card)",
                borderColor: "var(--color-border)",
                color: "var(--color-ink)",
              }}
            />
            <button
              onClick={handleSpecSubmit}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer transition-all"
              style={{ background: categoryColor }}
            >
              <i className="ri-check-line mr-1" />
              Done
            </button>
          </div>

          <button
            onClick={() => {
              setStep("typing");
              setParsed(null);
              setManualSpec("");
              setRawInput("");
              setTimeout(() => inputRef.current?.focus(), 100);
            }}
            className="text-[10px] font-semibold cursor-pointer"
            style={{ color: "var(--color-ink-faint)" }}
          >
            ← Go back, retype
          </button>
        </div>
      )}

      {/* Empty-state tips */}
      {!parsed && step === "typing" && rawInput.length < 3 && (
        <div className="space-y-1.5 px-1">
          <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>
            Try typing like this
          </p>
          <div className="flex flex-wrap gap-1.5">
            {category === "battery" && (
              <>
                <TipPill text="Victron 100Ah" />
                <TipPill text="Renogy LiFePO4 200Ah" />
                <TipPill text="12V 100Ah AGM" />
              </>
            )}
            {category === "solar_panel" && (
              <>
                <TipPill text="Renogy 200W" />
                <TipPill text="100W flexible" />
                <TipPill text="Baintech 180W" />
              </>
            )}
            {category === "mppt" && (
              <>
                <TipPill text="Victron 100/30" />
                <TipPill text="SmartSolar 75/15" />
                <TipPill text="40A MPPT" />
              </>
            )}
            {category === "inverter" && (
              <>
                <TipPill text="Victron 3000VA" />
                <TipPill text="2000W pure sine" />
                <TipPill text="MultiPlus 1600" />
              </>
            )}
            {category === "dcdc_charger" && (
              <>
                <TipPill text="Redarc 1225D" />
                <TipPill text="40A DC-DC" />
                <TipPill text="Orion-Tr 12/12-30" />
              </>
            )}
          </div>
        </div>
      )}

      {/* Cancel */}
      <div className="flex items-center justify-between pt-1">
        <button
          onClick={onCancel}
          className="text-[11px] font-semibold cursor-pointer transition-all hover:opacity-70"
          style={{ color: "var(--color-ink-faint)" }}
        >
          <i className="ri-close-line mr-1" />
          Skip this component
        </button>
        <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
          Esc to cancel
        </span>
      </div>
    </div>
  );
}

/* ── Tip pill helper ───────────────────────────────────────────────────── */
function TipPill({ text }: { text: string }) {
  return (
    <span
      className="text-[10px] font-medium px-2 py-1 rounded-md cursor-default"
      style={{
        background: "var(--color-surface-alt)",
        color: "var(--color-ink-muted)",
        border: "1px solid var(--color-surface-border)",
      }}
    >
      {text}
    </span>
  );
}