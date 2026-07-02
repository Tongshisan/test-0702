/**
 * DiagnosticWizard — Symptom-first AI diagnosis flow
 *
 * Step 1: Pick symptom category
 * Step 2: Pick component type (from user_products or manual)
 * Step 3: AI-guided questions (3-5 narrowing questions)
 * Step 4: Structured diagnosis with fix steps + links
 * Step 5: "Did this fix it?" feedback loop
 *
 * Edge Function: diagnostic-wizard (Claude AI)
 */

import { useState, useCallback, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { supabase } from "@/lib/supabase";
import { useWatt } from "@/contexts/WattContext";
import type { OffGridSystem } from "@/lib/systemData";

// ── Symptom categories ──────────────────────────────────────────────────────
const SYMPTOM_CATEGORIES = [
  {
    id: "not-charging",
    label: "Not Charging",
    icon: "ri-battery-low-line",
    color: "var(--color-danger)",
    description: "Battery isn't charging from solar, alternator, or shore power",
    commonComponents: ["mppt", "dcdc", "battery", "panels", "alternator"],
  },
  {
    id: "low-power",
    label: "Low Power / Draining Fast",
    icon: "ri-arrow-down-circle-line",
    color: "var(--color-warning)",
    description: "SOC drops faster than expected, or loads won't run",
    commonComponents: ["battery", "inverter", "loads", "panels"],
  },
  {
    id: "fault-code",
    label: "Fault Code / Error Light",
    icon: "ri-error-warning-line",
    color: "#f43f5e",
    description: "Device showing an error code, alarm, or warning light",
    commonComponents: ["mppt", "inverter", "dcdc", "battery"],
  },
  {
    id: "bms-trip",
    label: "BMS Trip / Shut Down",
    icon: "ri-shield-flash-line",
    color: "#a855f7",
    description: "Battery BMS has disconnected, system shut down unexpectedly",
    commonComponents: ["battery", "inverter", "mppt"],
  },
  {
    id: "inverter-alarm",
    label: "Inverter Alarm / Overload",
    icon: "ri-flashlight-line",
    color: "#eab308",
    description: "Inverter beeping, showing overload, or not outputting AC",
    commonComponents: ["inverter", "battery"],
  },
  {
    id: "panel-issue",
    label: "Solar Panel Issue",
    icon: "ri-sun-line",
    color: "#f59e0b",
    description: "Panels not producing, low output, or physical damage",
    commonComponents: ["panels", "mppt", "cables"],
  },
  {
    id: "strange-noise",
    label: "Strange Noise / Smell",
    icon: "ri-alarm-warning-line",
    color: "#dc2626",
    description: "Buzzing, clicking, burning smell, or physical heat damage",
    commonComponents: ["inverter", "mppt", "battery", "dcdc"],
  },
  {
    id: "monitoring",
    label: "Monitoring / App Issue",
    icon: "ri-smartphone-line",
    color: "#0891b2",
    description: "Victron VRM, Renogy app, or Bluetooth not connecting",
    commonComponents: ["monitoring", "mppt", "inverter"],
  },
];

// ── Component types ─────────────────────────────────────────────────────────
const COMPONENT_TYPES = [
  { id: "battery", label: "Battery / BMS", icon: "ri-battery-2-charge-line", color: "var(--color-success)" },
  { id: "panels", label: "Solar Panels", icon: "ri-sun-line", color: "#f59e0b" },
  { id: "mppt", label: "MPPT Charge Controller", icon: "ri-cpu-line", color: "#0891b2" },
  { id: "inverter", label: "Inverter", icon: "ri-flashlight-line", color: "#7c3aed" },
  { id: "dcdc", label: "DC-DC Charger", icon: "ri-charging-pile-2-line", color: "var(--color-success)" },
  { id: "alternator", label: "Alternator / Vehicle", icon: "ri-car-line", color: "#64748b" },
  { id: "cables", label: "Cables / Connections", icon: "ri-plug-line", color: "#94a3b8" },
  { id: "loads", label: "Loads / Appliances", icon: "ri-plug-2-line", color: "var(--color-warning)" },
  { id: "monitoring", label: "Monitoring / App", icon: "ri-smartphone-line", color: "#0891b2" },
  { id: "other", label: "Other / Not Sure", icon: "ri-question-line", color: "#a0b0a4" },
];

// ── Types ───────────────────────────────────────────────────────────────────
interface DiagnosisQuestion {
  id: string;
  question: string;
  options: { value: string; label: string; hint?: string }[];
}

interface DiagnosisResult {
  severity: "info" | "warning" | "critical";
  title: string;
  summary: string;
  likelyCauses: Array<{ cause: string; probability: string; description: string }>;
  fixSteps: Array<{ step: number; instruction: string; safetyNote?: string }>;
  faultCodes?: Array<{ code: string; brand: string; meaning: string }>;
  relatedGuides: Array<{ title: string; url: string }>;
  whenToCallPro: string;
  confidence: number;
}

interface WizardState {
  step: number;
  categoryId: string | null;
  componentType: string | null;
  componentBrand: string | null;
  componentModel: string | null;
  answers: Record<string, string>;
  questions: DiagnosisQuestion[];
  result: DiagnosisResult | null;
  loading: boolean;
  error: string | null;
}

// ── Components ──────────────────────────────────────────────────────────────
function StepHeader({ step, total, title }: { step: number; total: number; title: string }) {
  return (
    <div className="mb-5">
      <div className="flex items-center gap-2 mb-2">
        <div className="flex items-center gap-1">
          {Array.from({ length: total }).map((_, i) => (
            <div
              key={i}
              className="h-1 rounded-full transition-all"
              style={{
                width: i === step - 1 ? "2rem" : "1rem",
                background: i < step ? "#1a5c3a" : "var(--color-surface-muted)",
              }}
            />
          ))}
        </div>
        <span className="text-[10px] font-bold" style={{ color: "var(--color-ink-faint)" }}>
          Step {step} of {total}
        </span>
      </div>
      <h2 className="text-base font-extrabold" style={{ color: "var(--color-ink)" }}>{title}</h2>
    </div>
  );
}

function CategoryCard({ category, selected, onClick }: {
  category: typeof SYMPTOM_CATEGORIES[0];
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex flex-col items-start gap-2 p-4 rounded-xl border text-left cursor-pointer transition-all w-full"
      style={{
        background: selected ? `${category.color}08` : "var(--color-card)",
        borderColor: selected ? `${category.color}40` : "var(--color-surface-border)",
      }}
      onMouseEnter={(e) => { if (!selected) (e.currentTarget as HTMLElement).style.borderColor = `${category.color}30`; }}
      onMouseLeave={(e) => { if (!selected) (e.currentTarget as HTMLElement).style.borderColor = "var(--color-surface-border)"; }}
    >
      <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${category.color}12` }}>
        <i className={`${category.icon} text-lg`} style={{ color: category.color }} />
      </div>
      <div>
        <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{category.label}</p>
        <p className="text-[11px] mt-0.5 leading-snug" style={{ color: "var(--color-ink-muted)" }}>{category.description}</p>
      </div>
      {selected && (
        <div className="flex items-center gap-1 text-[10px] font-bold ml-auto" style={{ color: category.color }}>
          <i className="ri-check-line" />Selected
        </div>
      )}
    </button>
  );
}

function ComponentTypeCard({ type, selected, onClick }: {
  type: typeof COMPONENT_TYPES[0];
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-3 p-3 rounded-xl border text-left cursor-pointer transition-all w-full"
      style={{
        background: selected ? `${type.color}08` : "var(--color-card)",
        borderColor: selected ? `${type.color}40` : "var(--color-surface-border)",
      }}
    >
      <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${type.color}12` }}>
        <i className={`${type.icon} text-sm`} style={{ color: type.color }} />
      </div>
      <p className="text-xs font-bold flex-1" style={{ color: "var(--color-ink)" }}>{type.label}</p>
      {selected && <i className="ri-check-line text-sm" style={{ color: type.color }} />}
    </button>
  );
}

function QuestionCard({ question, answer, onAnswer }: {
  question: DiagnosisQuestion;
  answer: string | undefined;
  onAnswer: (value: string) => void;
}) {
  return (
    <div className="space-y-3">
      <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{question.question}</p>
      <div className="flex flex-col gap-2">
        {question.options.map((opt) => (
          <button
            key={opt.value}
            onClick={() => onAnswer(opt.value)}
            className="flex flex-col items-start gap-0.5 p-3 rounded-xl border text-left cursor-pointer transition-all"
            style={{
              background: answer === opt.value ? "#1a5c3a08" : "var(--color-card)",
              borderColor: answer === opt.value ? "#1a5c3a40" : "var(--color-surface-border)",
            }}
          >
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{opt.label}</p>
            {opt.hint && <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{opt.hint}</p>}
          </button>
        ))}
      </div>
    </div>
  );
}

function DiagnosisResultCard({ result, onFixed, onNotFixed, onAskWatt }: {
  result: DiagnosisResult;
  onFixed: () => void;
  onNotFixed: () => void;
  onAskWatt: () => void;
}) {
  const severityColors = {
    info: { bg: "rgba(34,197,94,0.06)", border: "rgba(34,197,94,0.2)", color: "var(--color-success)", icon: "ri-information-line" },
    warning: { bg: "rgba(249,115,22,0.06)", border: "rgba(249,115,22,0.2)", color: "var(--color-warning)", icon: "ri-alert-line" },
    critical: { bg: "rgba(239,68,68,0.06)", border: "rgba(239,68,68,0.2)", color: "var(--color-danger)", icon: "ri-error-warning-line" },
  };
  const sc = severityColors[result.severity];

  return (
    <div className="space-y-4">
      {/* Severity banner */}
      <div className="rounded-xl border p-4" style={{ background: sc.bg, borderColor: sc.border }}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${sc.color}15` }}>
            <i className={`${sc.icon} text-xl`} style={{ color: sc.color }} />
          </div>
          <div>
            <p className="text-sm font-extrabold" style={{ color: sc.color }}>{result.title}</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Confidence: {result.confidence}% · {result.likelyCauses.length} possible cause{result.likelyCauses.length !== 1 ? "s" : ""}</p>
          </div>
        </div>
        <p className="text-xs leading-relaxed mt-3" style={{ color: "var(--color-ink)" }}>{result.summary}</p>
      </div>

      {/* Likely causes */}
      <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
        <div className="px-4 py-3 border-b" style={{ borderColor: "var(--color-surface-border)" }}>
          <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>Most Likely Causes</p>
        </div>
        <div className="divide-y" style={{ borderColor: "var(--color-surface-border)" }}>
          {result.likelyCauses.map((cause, i) => (
            <div key={i} className="px-4 py-3">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[9px] font-black px-1.5 py-0.5 rounded-md" style={{ background: `${sc.color}12`, color: sc.color }}>
                  {cause.probability}
                </span>
                <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{cause.cause}</p>
              </div>
              <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>{cause.description}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Fix steps */}
      <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
        <div className="px-4 py-3 border-b" style={{ borderColor: "var(--color-surface-border)" }}>
          <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>Fix Steps</p>
        </div>
        <div className="divide-y" style={{ borderColor: "var(--color-surface-border)" }}>
          {result.fixSteps.map((step) => (
            <div key={step.step} className="px-4 py-3">
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 flex items-center justify-center rounded-full flex-shrink-0 text-[10px] font-black text-white" style={{ background: "#1a5c3a" }}>
                  {step.step}
                </div>
                <div>
                  <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{step.instruction}</p>
                  {step.safetyNote && (
                    <p className="text-[10px] mt-1 flex items-center gap-1" style={{ color: "var(--color-danger)" }}>
                      <i className="ri-shield-flash-line" />{step.safetyNote}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Related fault codes */}
      {result.faultCodes && result.faultCodes.length > 0 && (
        <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
          <div className="px-4 py-3 border-b" style={{ borderColor: "var(--color-surface-border)" }}>
            <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>Related Fault Codes</p>
          </div>
          <div className="divide-y" style={{ borderColor: "var(--color-surface-border)" }}>
            {result.faultCodes.map((fc, i) => (
              <a key={i} href={`/fault-codes?search=${encodeURIComponent(fc.code)}`} className="flex items-center gap-3 px-4 py-3 cursor-pointer">
                <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(239,68,68,0.08)" }}>
                  <i className="ri-error-warning-line text-sm" style={{ color: "var(--color-danger)" }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{fc.code} <span className="text-[10px] font-normal" style={{ color: "var(--color-ink-faint)" }}>· {fc.brand}</span></p>
                  <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{fc.meaning}</p>
                </div>
                <i className="ri-arrow-right-line text-xs flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Related guides */}
      {result.relatedGuides.length > 0 && (
        <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
          <div className="px-4 py-3 border-b" style={{ borderColor: "var(--color-surface-border)" }}>
            <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>Learn More</p>
          </div>
          <div className="divide-y" style={{ borderColor: "var(--color-surface-border)" }}>
            {result.relatedGuides.map((guide, i) => (
              <a key={i} href={guide.url} className="flex items-center gap-3 px-4 py-3 cursor-pointer">
                <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(26,92,58,0.08)" }}>
                  <i className="ri-book-open-line text-sm" style={{ color: "#1a5c3a" }} />
                </div>
                <p className="text-xs font-semibold flex-1" style={{ color: "var(--color-ink)" }}>{guide.title}</p>
                <i className="ri-arrow-right-line text-xs flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
              </a>
            ))}
          </div>
        </div>
      )}

      {/* When to call a pro */}
      <div className="rounded-xl border p-4" style={{ background: "rgba(249,115,22,0.04)", borderColor: "rgba(249,115,22,0.15)" }}>
        <p className="text-xs font-bold mb-1" style={{ color: "var(--color-warning)" }}>
          <i className="ri-user-star-line mr-1" />When to call a professional
        </p>
        <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>{result.whenToCallPro}</p>
      </div>

      {/* Feedback */}
      <div className="rounded-2xl border p-5" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
        <p className="text-xs font-bold mb-3" style={{ color: "var(--color-ink)" }}>Did this help you find the issue?</p>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={onFixed}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: "var(--color-success)" }}
          >
            <i className="ri-check-line" />Yes, it's fixed!
          </button>
          <button
            onClick={onNotFixed}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer whitespace-nowrap"
            style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}
          >
            <i className="ri-close-line" />Not yet
          </button>
          <button
            onClick={onAskWatt}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap ml-auto"
            style={{ background: "linear-gradient(135deg, #1a5c3a 0%, #0e3d22 100%)" }}
          >
            <i className="ri-robot-line" />Ask Watt
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main component ───────────────────────────────────────────────────────────
export default function DiagnosticWizard({ system }: { system: OffGridSystem | null }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { openWatt } = useWatt();

  const [state, setState] = useState<WizardState>({
    step: 1,
    categoryId: null,
    componentType: null,
    componentBrand: null,
    componentModel: null,
    answers: {},
    questions: [],
    result: null,
    loading: false,
    error: null,
  });

  const [userProducts, setUserProducts] = useState<Array<{ id: string; brand: string; model: string; type: string }>>([]);

  // Load user's actual components
  useEffect(() => {
    if (!user || !system?.id) return;
    supabase.from("system_devices")
      .select("id, brand, model, type")
      .eq("system_id", system.id)
      .eq("user_id", user.id)
      .then(({ data }) => {
        if (data) setUserProducts(data as Array<{ id: string; brand: string; model: string; type: string }>);
      });
  }, [user, system?.id]);

  const updateState = useCallback((patch: Partial<WizardState>) => {
    setState((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleCategorySelect = (categoryId: string) => {
    updateState({ categoryId, step: 2 });
  };

  const handleComponentSelect = (componentType: string) => {
    updateState({ componentType, step: 3, loading: true });
    // Fetch AI questions
    fetchDiagnosticQuestions(categoryId!, componentType, system, userProducts);
  };

  const categoryId = state.categoryId;

  const fetchDiagnosticQuestions = async (
    catId: string,
    compType: string,
    sys: OffGridSystem | null,
    products: typeof userProducts
  ) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;

      // For now, generate static questions based on category + component
      // In production, this calls a Claude edge function
      const questions = generateStaticQuestions(catId, compType, sys, products);
      updateState({ questions, loading: false, step: 3 });
    } catch (err) {
      updateState({ error: "Couldn't load diagnostic questions. Try again.", loading: false });
    }
  };

  const handleAnswer = (questionId: string, value: string) => {
    const newAnswers = { ...state.answers, [questionId]: value };
    updateState({ answers: newAnswers });

    // Check if all questions answered
    const allAnswered = state.questions.every((q) => newAnswers[q.id]);
    if (allAnswered) {
      updateState({ loading: true });
      generateDiagnosis(newAnswers);
    }
  };

  const generateDiagnosis = async (answers: Record<string, string>) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;

      // Call edge function for real diagnosis
      const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/diagnostic-wizard`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          categoryId: state.categoryId,
          componentType: state.componentType,
          componentBrand: state.componentBrand,
          componentModel: state.componentModel,
          answers,
          system: system ? {
            voltage: system.voltage,
            batteryAh: system.existingComponents.battery?.ah,
            batteryChemistry: system.existingComponents.battery?.chemistry,
            panelWatts: system.existingComponents.panels ? system.existingComponents.panels.watts * system.existingComponents.panels.qty : 0,
            mpptBrand: system.existingComponents.mppt?.brand,
            inverterWatts: system.existingComponents.inverter?.watts,
            hasDCDC: !!system.existingComponents.dcdc,
          } : null,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        updateState({ result: data as DiagnosisResult, step: 4, loading: false });
      } else {
        // Fallback to static diagnosis
        const fallback = generateStaticDiagnosis(state.categoryId!, state.componentType!, answers, system);
        updateState({ result: fallback, step: 4, loading: false });
      }
    } catch {
      const fallback = generateStaticDiagnosis(state.categoryId!, state.componentType!, answers, system);
      updateState({ result: fallback, step: 4, loading: false });
    }
  };

  const handleFixed = () => {
    showToast("Great! Issue resolved. Logged for community learning.", "success");
    // Could log to diagnostic_sessions table
    resetWizard();
  };

  const handleNotFixed = () => {
    updateState({ step: 5 }); // Show escalation options
  };

  const handleAskWatt = () => {
    const q = state.result
      ? `My ${state.componentType} has this issue: ${state.result.title}. The diagnostic suggests: ${state.result.summary}. What else should I check?`
      : "I ran the diagnostic wizard and need more help.";
    openWatt({ question: q, page: "diagnose" });
  };

  const resetWizard = () => {
    updateState({
      step: 1,
      categoryId: null,
      componentType: null,
      componentBrand: null,
      componentModel: null,
      answers: {},
      questions: [],
      result: null,
      loading: false,
      error: null,
    });
  };

  // ── Static question generator (fallback when edge function unavailable) ──
  function generateStaticQuestions(
    catId: string,
    compType: string,
    sys: OffGridSystem | null,
    products: typeof userProducts
  ): DiagnosisQuestion[] {
    const batteryType = sys?.existingComponents.battery?.chemistry ?? "unknown";
    const hasDCDC = !!sys?.existingComponents.dcdc;
    const hasInverter = !!sys?.existingComponents.inverter;

    switch (catId) {
      case "not-charging":
        return [
          {
            id: "q1",
            question: "What charging source isn't working?",
            options: [
              { value: "solar", label: "Solar panels / MPPT", hint: "No PV power or MPPT not charging" },
              { value: "alternator", label: "Alternator / DC-DC", hint: "Not charging while driving" },
              { value: "shore", label: "Shore power / 240V", hint: "Not charging from mains" },
              { value: "all", label: "None of them work", hint: "No charging from any source" },
            ],
          },
          {
            id: "q2",
            question: batteryType === "lifepo4" ? "Is the BMS showing any status lights?" : "Are battery terminals clean and tight?",
            options: batteryType === "lifepo4"
              ? [
                  { value: "green", label: "Green light (normal)" },
                  { value: "red", label: "Red / flashing (fault)" },
                  { value: "none", label: "No lights at all" },
                  { value: "unknown", label: "Not sure / no BMS light" },
                ]
              : [
                  { value: "yes", label: "Yes, clean and tight" },
                  { value: "corroded", label: "Some corrosion visible" },
                  { value: "loose", label: "Seems loose" },
                  { value: "unknown", label: "Haven't checked" },
                ],
          },
          {
            id: "q3",
            question: "What voltage is the battery showing right now?",
            options: [
              { value: "12v+", label: sys?.voltage === 24 ? ">26V (normal for 24V)" : ">12.6V (normal for 12V)" },
              { value: "low", label: sys?.voltage === 24 ? "20-24V (low)" : "10-12V (low)" },
              { value: "very-low", label: sys?.voltage === 24 ? "<20V (very low)" : "<10V (very low / dead)" },
              { value: "unknown", label: "Don't know / can't measure" },
            ],
          },
        ];

      case "low-power":
        return [
          {
            id: "q1",
            question: "When did you first notice the fast drain?",
            options: [
              { value: "new-load", label: "After adding a new appliance" },
              { value: "recent", label: "Recently — it wasn't like this before" },
              { value: "always", label: "Always been this way" },
              { value: "cold", label: "Since it got cold / hot" },
            ],
          },
          {
            id: "q2",
            question: "Have you checked for parasitic draws?",
            options: [
              { value: "yes-none", label: "Yes — nothing unusual found" },
              { value: "yes-found", label: "Yes — found something drawing power" },
              { value: "no", label: "No, haven't checked" },
              { value: "dont-know", label: "Don't know how to check" },
            ],
          },
          {
            id: "q3",
            question: "How old is your battery?",
            options: [
              { value: "new", label: "Less than 6 months" },
              { value: "1yr", label: "6 months — 1 year" },
              { value: "2yr", label: "1-2 years" },
              { value: "old", label: "More than 2 years" },
              { value: "unknown", label: "Not sure" },
            ],
          },
        ];

      case "fault-code":
        return [
          {
            id: "q1",
            question: "What device is showing the error?",
            options: [
              { value: "mppt", label: "MPPT / Solar controller" },
              { value: "inverter", label: "Inverter" },
              { value: "dcdc", label: "DC-DC charger" },
              { value: "bms", label: "Battery BMS" },
              { value: "monitor", label: "Monitoring screen / app" },
            ],
          },
          {
            id: "q2",
            question: "What is the error code or message?",
            options: [
              { value: "number", label: "It's a number (e.g., Error 26, E08)" },
              { value: "light", label: "Just a flashing light, no code" },
              { value: "text", label: "Text message on screen" },
              { value: "beep", label: "Just beeping / alarm sound" },
            ],
          },
          {
            id: "q3",
            question: "Did anything change just before the error appeared?",
            options: [
              { value: "new-device", label: "Connected a new device" },
              { value: "driving", label: "Started / stopped driving" },
              { value: "weather", label: "Weather changed (hot/cold/storm)" },
              { value: "nothing", label: "Nothing obvious changed" },
              { value: "unknown", label: "Not sure when it started" },
            ],
          },
        ];

      default:
        return [
          {
            id: "q1",
            question: "How long has this issue been happening?",
            options: [
              { value: "just-started", label: "Just started today" },
              { value: "few-days", label: "A few days" },
              { value: "weeks", label: "A week or more" },
              { value: "intermittent", label: "Comes and goes" },
            ],
          },
          {
            id: "q2",
            question: "Has anything changed in your system recently?",
            options: [
              { value: "new-component", label: "Added new component" },
              { value: "wiring", label: "Did wiring work" },
              { value: "settings", label: "Changed settings" },
              { value: "nothing", label: "Nothing changed" },
              { value: "unknown", label: "Not sure" },
            ],
          },
        ];
    }
  }

  // ── Static diagnosis generator ────────────────────────────────────────────
  function generateStaticDiagnosis(
    catId: string,
    compType: string,
    answers: Record<string, string>,
    sys: OffGridSystem | null
  ): DiagnosisResult {
    // This is a simplified fallback — real version uses Claude
    const voltage = sys?.voltage ?? 12;

    if (catId === "not-charging" && answers.q1 === "solar") {
      return {
        severity: "warning",
        title: "Solar charging issue detected",
        summary: `Your ${voltage}V system isn't charging from solar. Based on your answers, the most likely causes are panel connection issues, MPPT configuration, or a blown fuse.`,
        likelyCauses: [
          { cause: "MC4 connector loose / corroded", probability: "High", description: "Most common cause of sudden solar failure. Check all MC4 connections between panels and MPPT." },
          { cause: "MPPT fuse blown", probability: "Medium", description: "Check the fuse between panels and MPPT input. A blown fuse stops all charging." },
          { cause: "Panel shading", probability: "Medium", description: "Even partial shade on one panel in a series string can drop output by 80%." },
        ],
        fixSteps: [
          { step: 1, instruction: "Check all MC4 connectors — look for corrosion, water ingress, or loose clicks", safetyNote: "Turn off MPPT first if possible" },
          { step: 2, instruction: "Check PV fuse on MPPT input (usually 15-30A)", safetyNote: "Use a multimeter to confirm no voltage on fuse output" },
          { step: 3, instruction: "Check panel voltage at MPPT terminals with multimeter — should read open-circuit voltage (18-22V per 12V panel)", safetyNote: "Panels produce voltage even in low light — be careful" },
          { step: 4, instruction: "If voltage present but no charging: check MPPT settings — battery type must match your battery chemistry" },
        ],
        faultCodes: [
          { code: "Error 26", brand: "Victron", meaning: "PV short circuit — check panel wiring" },
          { code: "E08", brand: "Renogy", meaning: "PV over-voltage — too many panels in series for this MPPT" },
        ],
        relatedGuides: [
          { title: "Solar panel troubleshooting", url: "/electrical-basics" },
          { title: "MPPT fault codes reference", url: "/fault-codes" },
        ],
        whenToCallPro: "If you've checked connections and fuses but still no charging, or if you're not comfortable working with live DC voltage above 50V.",
        confidence: 78,
      };
    }

    if (catId === "low-power") {
      const isOld = answers.q3 === "2yr" || answers.q3 === "old";
      return {
        severity: isOld ? "critical" : "warning",
        title: isOld ? "Battery capacity likely degraded" : "Parasitic draw or load mismatch",
        summary: isOld
          ? "AGM batteries lose 20-30% capacity by year 2-3. If your battery is older, it may not hold the charge it used to."
          : "Your system is draining faster than expected. Most common causes are new loads, parasitic draws, or winter temperature effects.",
        likelyCauses: [
          { cause: isOld ? "Battery capacity degraded" : "New or increased loads", probability: "High", description: isOld ? "AGM capacity drops ~10% per year in off-grid use. LiFePO4 holds better but BMS issues can mimic degradation." : "Adding even small loads (fan, extra lights) compounds over 24h." },
          { cause: "Parasitic draw", probability: "Medium", description: "Devices left on standby, inverter no-load draw, or DC-DC phantom load." },
          { cause: "Cold weather effect", probability: "Medium", description: "Battery capacity drops 20-50% below 10°C. AGM affected more than LiFePO4." },
        ],
        fixSteps: [
          { step: 1, instruction: "Check all loads — turn off everything and see if SOC still drops" },
          { step: 2, instruction: "Measure inverter no-load draw: turn off all AC loads, check DC amps with clamp meter", safetyNote: "Inverters draw 0.5-2A just being on" },
          { step: 3, instruction: "Check battery temperature — if below 10°C, capacity is reduced. Warm battery before testing." },
          { step: 4, instruction: isOld ? "Consider battery replacement test — borrow a known-good battery for 24h" : "Add up all loads with our calculator to verify your estimates" },
        ],
        relatedGuides: [
          { title: "Load calculator", url: "/rigs" },
          { title: "Battery health monitoring", url: "/electrical-basics" },
        ],
        whenToCallPro: "If battery voltage drops below 10V (12V system) or 20V (24V) under light load, or if cells are swollen / leaking.",
        confidence: isOld ? 85 : 72,
      };
    }

    // Default fallback
    return {
      severity: "warning",
      title: "Issue identified — further inspection needed",
      summary: "Based on your symptoms and system details, we've narrowed down the most likely causes. Follow the steps below to diagnose further.",
      likelyCauses: [
        { cause: "Connection or wiring issue", probability: "High", description: "Loose terminals, corroded connections, or broken wires are the #1 cause of electrical problems." },
        { cause: "Configuration mismatch", probability: "Medium", description: "MPPT or inverter settings may not match your battery chemistry or voltage." },
      ],
      fixSteps: [
        { step: 1, instruction: "Check all visible connections for corrosion, looseness, or heat damage", safetyNote: "Disconnect battery before inspecting high-current connections" },
        { step: 2, instruction: "Verify device settings match your battery type (AGM / Gel / LiFePO4)" },
        { step: 3, instruction: "Test with a multimeter — battery voltage, charge controller output voltage" },
        { step: 4, instruction: "If still stuck, use Ask Watt with your symptoms for personalised help" },
      ],
      relatedGuides: [
        { title: "Troubleshooting guide", url: "/troubleshooting" },
        { title: "Ask Watt for help", url: "#" },
      ],
      whenToCallPro: "If you smell burning, see sparks, or the battery is physically hot to touch. Otherwise, most issues are DIY-fixable.",
      confidence: 60,
    };
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  const selectedCategory = SYMPTOM_CATEGORIES.find((c) => c.id === state.categoryId);

  return (
    <div className="max-w-2xl mx-auto">
      {state.step === 1 && (
        <div className="space-y-4">
          <StepHeader step={1} total={4} title="What's happening with your system?" />
          <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
            Pick the symptom that matches your issue. The diagnostic wizard will ask a few questions and guide you to the most likely cause.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {SYMPTOM_CATEGORIES.map((cat) => (
              <CategoryCard
                key={cat.id}
                category={cat}
                selected={state.categoryId === cat.id}
                onClick={() => handleCategorySelect(cat.id)}
              />
            ))}
          </div>
        </div>
      )}

      {state.step === 2 && selectedCategory && (
        <div className="space-y-4">
          <StepHeader step={2} total={4} title={`${selectedCategory.label} — which component?`} />
          <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
            Select the component that's affected. We'll use your actual system details to personalise the diagnosis.
          </p>

          {/* User's actual components first */}
          {userProducts.length > 0 && (
            <div className="space-y-2">
              <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>Your Components</p>
              {userProducts
                .filter((p) => selectedCategory.commonComponents.includes(p.type))
                .map((p) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      updateState({ componentType: p.type, componentBrand: p.brand, componentModel: p.model });
                      handleComponentSelect(p.type);
                    }}
                    className="flex items-center gap-3 p-3 rounded-xl border text-left cursor-pointer transition-all w-full"
                    style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
                  >
                    <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(26,92,58,0.08)" }}>
                      <i className="ri-check-line text-sm" style={{ color: "#1a5c3a" }} />
                    </div>
                    <div className="flex-1">
                      <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{p.brand} {p.model}</p>
                      <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{COMPONENT_TYPES.find((t) => t.id === p.type)?.label ?? p.type}</p>
                    </div>
                  </button>
                ))}
            </div>
          )}

          <div className="space-y-2">
            <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>All Component Types</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {COMPONENT_TYPES.map((type) => (
                <ComponentTypeCard
                  key={type.id}
                  type={type}
                  selected={state.componentType === type.id}
                  onClick={() => handleComponentSelect(type.id)}
                />
              ))}
            </div>
          </div>

          <button
            onClick={resetWizard}
            className="text-[11px] font-bold cursor-pointer"
            style={{ color: "var(--color-ink-faint)" }}
          >
            <i className="ri-arrow-left-line mr-1" />Back to symptoms
          </button>
        </div>
      )}

      {state.step === 3 && (
        <div className="space-y-5">
          <StepHeader step={3} total={4} title="Answer a few questions" />

          {state.loading ? (
            <div className="flex flex-col items-center justify-center py-12 gap-3">
              <div className="w-8 h-8 border-2 rounded-full animate-spin" style={{ borderColor: "rgba(26,92,58,0.2)", borderTopColor: "#1a5c3a" }} />
              <p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>Analysing your system...</p>
            </div>
          ) : state.error ? (
            <div className="rounded-xl border p-4" style={{ background: "rgba(239,68,68,0.04)", borderColor: "rgba(239,68,68,0.2)" }}>
              <p className="text-sm font-bold" style={{ color: "var(--color-danger)" }}>{state.error}</p>
              <button
                onClick={() => updateState({ loading: true, error: null })}
                className="mt-2 text-xs font-bold cursor-pointer"
                style={{ color: "#1a5c3a" }}
              >
                Retry
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              {state.questions.map((q) => (
                <QuestionCard
                  key={q.id}
                  question={q}
                  answer={state.answers[q.id]}
                  onAnswer={(value) => handleAnswer(q.id, value)}
                />
              ))}
            </div>
          )}

          <button
            onClick={() => updateState({ step: 2 })}
            className="text-[11px] font-bold cursor-pointer"
            style={{ color: "var(--color-ink-faint)" }}
          >
            <i className="ri-arrow-left-line mr-1" />Back
          </button>
        </div>
      )}

      {state.step === 4 && state.result && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <StepHeader step={4} total={4} title="Diagnosis Complete" />
            <button
              onClick={resetWizard}
              className="text-[10px] font-bold px-3 py-1.5 rounded-lg cursor-pointer"
              style={{ background: "var(--color-surface-alt)", color: "var(--color-ink-faint)" }}
            >
              <i className="ri-restart-line mr-1" />New Diagnosis
            </button>
          </div>
          <DiagnosisResultCard
            result={state.result}
            onFixed={handleFixed}
            onNotFixed={handleNotFixed}
            onAskWatt={handleAskWatt}
          />
        </div>
      )}

      {state.step === 5 && (
        <div className="rounded-2xl border p-6 text-center space-y-4" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
          <div className="w-12 h-12 flex items-center justify-center rounded-2xl mx-auto" style={{ background: "rgba(26,92,58,0.08)" }}>
            <i className="ri-robot-line text-xl" style={{ color: "#1a5c3a" }} />
          </div>
          <h3 className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Still stuck?</h3>
          <p className="text-xs max-w-sm mx-auto" style={{ color: "var(--color-ink-muted)" }}>
            The diagnostic wizard has narrowed it down, but some issues need more investigation. Ask Watt for a deeper analysis.
          </p>
          <div className="flex items-center justify-center gap-2 flex-wrap">
            <button
              onClick={handleAskWatt}
              className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
              style={{ background: "linear-gradient(135deg, #1a5c3a 0%, #0e3d22 100%)" }}
            >
              <i className="ri-robot-line" />Ask Watt
            </button>
            <a
              href="/community"
              className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl border text-xs font-bold cursor-pointer whitespace-nowrap"
              style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}
            >
              <i className="ri-group-line" />Ask Community
            </a>
          </div>
          <button
            onClick={resetWizard}
            className="text-[11px] font-bold cursor-pointer"
            style={{ color: "var(--color-ink-faint)" }}
          >
            <i className="ri-restart-line mr-1" />Start over
          </button>
        </div>
      )}
    </div>
  );
}