import { useState } from "react";
import { supabase } from "@/lib/supabase";
import type { InstallMethod, InsulationType } from "@/pages/cable-checker/cableData";

interface SystemHint {
  name: string;
  voltage: 12 | 24;
  isLithium: boolean;
  componentLabel?: string;
  componentAmps?: number;
}

interface CableClaudeIntakeProps {
  systemHint: SystemHint | null;
  onFilled: (params: {
    amps: number;
    cableLength: number;
    lengthUnit: "m" | "ft";
    lengthMode: "one-way" | "round-trip";
    installMethod: InstallMethod;
    insulationType: InsulationType;
    systemVoltage: 12 | 24;
    isLithium: boolean;
    explanation: string;
  }) => void;
}

interface IntakeAnswer {
  question: string;
  answer: string;
}

const QUICK_QUESTIONS = [
  {
    id: "what",
    question: "What are you sizing cable for?",
    options: [
      { label: "Inverter", icon: "ri-flashlight-line", value: "inverter" },
      { label: "MPPT / Solar charger", icon: "ri-sun-line", value: "mppt" },
      { label: "DC-DC charger", icon: "ri-battery-charge-line", value: "dcdc" },
      { label: "Fridge / 12V appliance", icon: "ri-temp-cold-line", value: "fridge" },
      { label: "Winch / high-draw", icon: "ri-settings-3-line", value: "winch" },
      { label: "Something else", icon: "ri-more-line", value: "other" },
    ],
  },
  {
    id: "where",
    question: "Where will the cable run?",
    options: [
      { label: "Bundled with other cables", icon: "ri-stack-line", value: "bundled", hint: "Most common in vans/RVs" },
      { label: "Open air, not bundled", icon: "ri-cloud-windy-line", value: "free-air", hint: "Hanging freely, good airflow" },
      { label: "Through conduit or trunking", icon: "ri-git-branch-line", value: "conduit", hint: "PVC conduit, cable duct" },
      { label: "Near the engine / hot area", icon: "ri-temp-hot-line", value: "engine-bay", hint: "Alternator cables, near exhaust" },
      { label: "Behind insulation panels", icon: "ri-home-4-line", value: "insulation", hint: "Inside walls, spray foam" },
    ],
  },
];

export default function CableClaudeIntake({ systemHint, onFilled }: CableClaudeIntakeProps) {
  const [step, setStep] = useState<"intro" | "q1" | "q2" | "details" | "loading" | "done">("intro");
  const [answers, setAnswers] = useState<IntakeAnswer[]>([]);
  const [selectedWhat, setSelectedWhat] = useState<string | null>(null);
  const [selectedWhere, setSelectedWhere] = useState<string | null>(null);
  const [manualAmps, setManualAmps] = useState("");
  const [manualLength, setManualLength] = useState("");
  const [useSystemComponent, setUseSystemComponent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const useSystemAmps = systemHint?.componentAmps && useSystemComponent;
  const effectiveAmps = useSystemAmps ? systemHint!.componentAmps! : parseFloat(manualAmps);

  async function handleSubmit() {
    const amps = effectiveAmps;
    const length = parseFloat(manualLength);
    if (!amps || amps <= 0 || !length || length <= 0) {
      setError("Please enter both amps and cable length.");
      return;
    }
    setError(null);
    setStep("loading");

    // Map answers to technical settings
    const installMap: Record<string, InstallMethod> = {
      "bundled": "bundled",
      "free-air": "free-air",
      "conduit": "conduit",
      "engine-bay": "engine-bay",
      "insulation": "insulation",
    };
    const installMethod: InstallMethod = installMap[selectedWhere ?? "bundled"] ?? "bundled";
    const insulationType: InsulationType = selectedWhere === "engine-bay" ? "xlpe" : "xlpe";
    const systemVoltage = systemHint?.voltage ?? 12;
    const isLithium = systemHint?.isLithium ?? true;

    // Build context for Watt
    const whatLabel = QUICK_QUESTIONS[0].options.find((o) => o.value === selectedWhat)?.label ?? selectedWhat ?? "unknown";
    const whereLabel = QUICK_QUESTIONS[1].options.find((o) => o.value === selectedWhere)?.label ?? selectedWhere ?? "unknown";
    const systemContext = systemHint
      ? `The user has a saved system called "${systemHint.name}" (${systemHint.voltage}V, ${systemHint.isLithium ? "LiFePO4" : "AGM/lead-acid"}).`
      : "The user has not linked a saved system.";

    const prompt = `You are a friendly off-grid electrical advisor. A user has just answered a few quick questions to size a DC cable. Give them a brief, warm, plain-English explanation of what settings you've chosen for them and why.

User's answers:
- What they're sizing for: ${whatLabel}
- Where the cable will run: ${whereLabel}
- Current (amps): ${amps}A
- Cable length: ${length}m one-way (${(length * 2).toFixed(1)}m round trip)
- System voltage: ${systemVoltage}V
- Battery chemistry: ${isLithium ? "LiFePO4 (lithium)" : "AGM/lead-acid"}
${systemContext}

Settings chosen based on their answers:
- Installation method: ${installMethod} (${installMethod === "bundled" ? "×0.70 derating — cables bundled together lose 30% capacity" : installMethod === "free-air" ? "×1.0 — no derating, full rated capacity" : installMethod === "conduit" ? "×0.80 derating — conduit reduces heat dissipation" : installMethod === "engine-bay" ? "×0.60 derating — high ambient temperature" : "×0.50 derating — worst case, buried in insulation"})
- Insulation type: XLPE/TFX (90°C rated — recommended for most van/RV builds)

In 2–3 short sentences, explain:
1. What you've set up for them and why (mention the derating if it's not free-air)
2. One thing to watch out for for their specific situation

Keep it conversational, under 80 words. No bullet points.`;

    try {
      const { data } = await supabase.functions.invoke("ask-my-system", {
        body: { message: prompt, systemContext: null, conversationHistory: [] },
      });
      const explanation = data?.reply ?? "Settings configured based on your answers. The calculator below shows your recommended cable and fuse.";

      onFilled({
        amps,
        cableLength: length,
        lengthUnit: "m",
        lengthMode: "one-way",
        installMethod,
        insulationType,
        systemVoltage,
        isLithium,
        explanation,
      });
      setStep("done");
    } catch {
      onFilled({
        amps,
        cableLength: length,
        lengthUnit: "m",
        lengthMode: "one-way",
        installMethod,
        insulationType,
        systemVoltage,
        isLithium,
        explanation: "Settings configured based on your answers.",
      });
      setStep("done");
    }
  }

  if (step === "done") return null;

  return (
    <div className="border rounded-2xl overflow-hidden mb-5" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
      {/* Header */}
      <div className="px-5 py-4 border-b border-stone-100 flex items-center gap-3">
        <div className="w-9 h-9 flex items-center justify-center rounded-xl bg-[var(--color-warning)]/10 flex-shrink-0">
          <i className="ri-sparkling-line text-[var(--color-warning)] text-base" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Quick Cable Check</p>
          <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>Answer 2 questions — Watt will set everything up for you</p>
        </div>
        <span className="text-[9px] bg-[var(--color-warning)]/10 text-[var(--color-warning)] border border-[var(--color-warning)]/20 px-2.5 py-1 rounded-full font-bold whitespace-nowrap">Watt-assisted</span>
      </div>

      <div className="px-5 py-5">

        {/* System hint banner */}
        {systemHint && step !== "loading" && (
          <div className="mb-4 flex items-center gap-3 bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] rounded-xl px-3.5 py-3">
            <div className="w-7 h-7 flex items-center justify-center rounded-lg bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] flex-shrink-0">
              <i className="ri-database-2-line text-[var(--color-success)] text-sm" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[10px] font-bold text-[var(--color-success)]">Using your system: {systemHint.name}</p>
              <p className="text-[10px] text-[var(--color-success)]/70 mt-0.5">
                {systemHint.voltage}V · {systemHint.isLithium ? "LiFePO4" : "AGM/lead-acid"}
                {systemHint.componentLabel && ` · ${systemHint.componentLabel}`}
              </p>
            </div>
          </div>
        )}

        {/* Step: intro */}
        {step === "intro" && (
          <div className="text-center py-2">
            <p className="text-sm text-[var(--color-ink-secondary)] leading-relaxed mb-5">
              Not sure what settings to use? Answer 2 quick questions and we'll configure the calculator for your situation — then show you the result.
            </p>
            <button
              onClick={() => setStep("q1")}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[var(--color-warning)] text-white text-sm font-bold hover:bg-[var(--color-warning)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <i className="ri-sparkling-line" />
              Let's go
            </button>
          </div>
        )}

        {/* Step: Q1 — what */}
        {step === "q1" && (
          <div>
            <p className="text-sm font-bold mb-3" style={{ color: "var(--color-ink)" }}>{QUICK_QUESTIONS[0].question}</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-4">
              {QUICK_QUESTIONS[0].options.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => { setSelectedWhat(opt.value); setStep("q2"); setAnswers([{ question: QUICK_QUESTIONS[0].question, answer: opt.label }]); }}
                  className={`flex flex-col items-center gap-2 p-3.5 rounded-xl border transition-all cursor-pointer text-center ${
                    selectedWhat === opt.value
                      ? "bg-[var(--color-warning)]/8 border-[var(--color-warning)]/30"
                      : "bg-[var(--color-surface)] border-[var(--color-surface-border)] hover:border-stone-300 hover:bg-[var(--color-surface)]"
                  }`}
                >
                  <div className="w-8 h-8 flex items-center justify-center rounded-lg border" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
                    <i className={`${opt.icon} text-[var(--color-warning)] text-sm`} />
                  </div>
                  <span className="text-[10px] font-semibold leading-tight" style={{ color: "var(--color-ink-muted)" }}>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Step: Q2 — where */}
        {step === "q2" && (
          <div>
            <button
              onClick={() => setStep("q1")}
              className="flex items-center gap-1.5 text-[10px] text-[var(--color-ink-muted)] hover:text-[var(--color-ink-secondary)] mb-3 cursor-pointer transition-colors"
            >
              <i className="ri-arrow-left-line text-xs" />
              Back
            </button>
            <p className="text-sm font-bold mb-3" style={{ color: "var(--color-ink)" }}>{QUICK_QUESTIONS[1].question}</p>
            <div className="space-y-2 mb-4">
              {QUICK_QUESTIONS[1].options.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => { setSelectedWhere(opt.value); setStep("details"); setAnswers((prev) => [...prev.filter((a) => a.question !== QUICK_QUESTIONS[1].question), { question: QUICK_QUESTIONS[1].question, answer: opt.label }]); }}
                  className={`w-full flex items-center gap-3 p-3 rounded-xl border transition-all cursor-pointer text-left ${
                    selectedWhere === opt.value
                      ? "bg-[var(--color-warning)]/8 border-[var(--color-warning)]/30"
                      : "bg-[var(--color-surface)] border-[var(--color-surface-border)] hover:border-stone-300"
                  }`}
                >
                  <div className="w-8 h-8 flex items-center justify-center rounded-lg bg-[var(--color-card)] border border-[var(--color-surface-border)] flex-shrink-0">
                    <i className={`${opt.icon} text-[var(--color-warning)] text-sm`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-[var(--color-ink-primary)]">{opt.label}</p>
                    {"hint" in opt && <p className="text-[9px] text-[var(--color-ink-muted)] mt-0.5">{opt.hint}</p>}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Step: details — amps + length */}
        {step === "details" && (
          <div>
            <button
              onClick={() => setStep("q2")}
              className="flex items-center gap-1.5 text-[10px] text-[var(--color-ink-muted)] hover:text-[var(--color-ink-secondary)] mb-3 cursor-pointer transition-colors"
            >
              <i className="ri-arrow-left-line text-xs" />
              Back
            </button>

            {/* Answers summary */}
            <div className="flex items-center gap-2 flex-wrap mb-4">
              {answers.map((a) => (
                <span key={a.question} className="text-[10px] bg-[var(--color-surface)] text-[var(--color-ink-secondary)] border border-[var(--color-surface-border)] px-2.5 py-1 rounded-full font-semibold">
                  {a.answer}
                </span>
              ))}
            </div>

            <p className="text-sm font-bold text-stone-800 mb-3">Last two numbers — then we're done</p>

            {/* System component shortcut */}
            {systemHint?.componentAmps && (
              <div className="mb-3 bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] rounded-xl p-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-bold text-[var(--color-success)]">Use {systemHint.componentLabel ?? "your component"}</p>
                    <p className="text-[10px] text-[var(--color-success)]/70">{systemHint.componentAmps}A at {systemHint.voltage}V</p>
                  </div>
                  <button
                    onClick={() => setUseSystemComponent((v) => !v)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer whitespace-nowrap border ${
                      useSystemComponent
                        ? "bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)]0 text-white border-[var(--color-success)]"
                        : "bg-[var(--color-card)] text-[var(--color-success)] border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] hover:bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)]"
                    }`}
                  >
                    {useSystemComponent ? <><i className="ri-check-line" /> Using this</> : "Use this"}
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 mb-4">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest mb-1.5" style={{ color: "var(--color-ink-faint)" }}>
                  DC current (amps)
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    placeholder="e.g. 83"
                    value={useSystemAmps ? String(systemHint!.componentAmps) : manualAmps}
                    onChange={(e) => { setManualAmps(e.target.value); setUseSystemComponent(false); }}
                    disabled={!!useSystemAmps}
                    className="w-full border rounded-xl px-3 py-2.5 text-xs focus:outline-none disabled:opacity-60 text-sm"
                    style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-subtle)", color: "var(--color-ink)" }}
                  />
                  <span className="text-xs font-bold flex-shrink-0" style={{ color: "var(--color-ink-muted)" }}>A</span>
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest mb-1.5" style={{ color: "var(--color-ink-faint)" }}>
                  One-way distance
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    placeholder="e.g. 3"
                    value={manualLength}
                    onChange={(e) => setManualLength(e.target.value)}
                    className="w-full border rounded-xl px-3 py-2.5 text-xs focus:outline-none text-sm"
                    style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-subtle)", color: "var(--color-ink)" }}
                  />
                  <span className="text-xs font-bold flex-shrink-0" style={{ color: "var(--color-ink-muted)" }}>m</span>
                </div>
                {manualLength && parseFloat(manualLength) > 0 && (
                  <p className="text-[9px] mt-1" style={{ color: "var(--color-ink-faint)" }}>{parseFloat(manualLength)}m × 2 = {(parseFloat(manualLength) * 2).toFixed(1)}m round trip</p>
                )}
              </div>
            </div>

            {error && (
              <p className="text-[10px] text-[var(--color-danger)] mb-3 flex items-center gap-1.5">
                <i className="ri-error-warning-line" />
                {error}
              </p>
            )}

            <button
              onClick={handleSubmit}
              disabled={(!effectiveAmps || effectiveAmps <= 0) || !manualLength || parseFloat(manualLength) <= 0}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-[var(--color-warning)] text-white text-sm font-bold hover:bg-[var(--color-warning)] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <i className="ri-sparkling-line" />
              Get my recommendation
            </button>
          </div>
        )}

        {/* Step: loading */}
        {step === "loading" && (
          <div className="flex flex-col items-center justify-center py-8 gap-3">
            <div className="w-10 h-10 flex items-center justify-center rounded-xl bg-[var(--color-warning)]/10">
              <i className="ri-loader-4-line text-[var(--color-warning)] text-xl animate-spin" />
            </div>
            <p className="text-xs text-[var(--color-ink-secondary)]">Watt is configuring your settings...</p>
          </div>
        )}
      </div>
    </div>
  );
}
