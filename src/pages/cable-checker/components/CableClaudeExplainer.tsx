import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { INSTALL_METHODS, INSULATION_TYPES, type InstallMethod, type InsulationType } from "@/pages/cable-checker/cableData";

interface CableClaudeExplainerProps {
  amps: number;
  roundTripMeters: number;
  systemVoltage: 12 | 24;
  installMethod: InstallMethod;
  insulationType: InsulationType;
  cableLabel: string;
  voltDropPct: number;
  fuseSize: number;
  fuseType: string;
  deratedAmps: number;
}

export default function CableClaudeExplainer({
  amps,
  roundTripMeters,
  systemVoltage,
  installMethod,
  insulationType,
  cableLabel,
  voltDropPct,
  fuseSize,
  fuseType,
  deratedAmps,
}: CableClaudeExplainerProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const installLabel = INSTALL_METHODS.find((m) => m.id === installMethod)?.label ?? installMethod;
  const insulationLabel = INSULATION_TYPES.find((i) => i.id === insulationType)?.label ?? insulationType;

  async function askWatt() {
    setLoading(true);
    setResponse(null);
    try {
      const prompt = `You are an expert off-grid electrical advisor. A user has just run a DC cable sizing calculation with these results:

- Load: ${amps}A DC at ${systemVoltage}V (${Math.round(amps * systemVoltage)}W)
- Cable run: ${roundTripMeters.toFixed(1)}m round trip
- Installation method: ${installLabel} (derating applied)
- Insulation type: ${insulationLabel}
- Recommended cable: ${cableLabel} (derated capacity: ${deratedAmps}A)
- Voltage drop: ${voltDropPct.toFixed(1)}%
- Recommended fuse: ${fuseSize}A ${fuseType}

In 3–4 short paragraphs, explain:
1. Why this specific cable size was recommended (mention the derating if applicable)
2. What the voltage drop means in practice for their device
3. One practical tip for their installation based on the install method
4. Any watch-outs specific to their setup

Keep it conversational, practical, and under 200 words. No bullet points — flowing paragraphs only.`;

      const { data, error } = await supabase.functions.invoke("ask-my-system", {
        body: { message: prompt, systemContext: null, conversationHistory: [] },
      });

      if (error) throw error;
      setResponse(data?.reply ?? "Sorry, I couldn't generate an explanation right now. The calculation results above are correct — this is just the plain-English explanation.");
    } catch {
      setResponse("Sorry, I couldn't connect to the AI explainer right now. The calculation results above are correct — this is just the plain-English explanation.");
    } finally {
      setLoading(false);
    }
  }

  function handleToggle() {
    setOpen((v) => !v);
    if (!open && !response) askWatt();
  }

  function handleCopy() {
    if (response) {
      navigator.clipboard.writeText(response);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <div className="border rounded-2xl overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
      <button
        onClick={handleToggle}
        className="w-full flex items-center gap-3 px-4 py-3.5 hover:bg-[var(--color-surface-subtle)] transition-colors cursor-pointer text-left"
      >
        <div className="w-8 h-8 flex items-center justify-center rounded-xl bg-[var(--color-warning)]/10 flex-shrink-0">
          <i className="ri-sparkling-line text-[var(--color-warning)] text-sm" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Explain this result in plain English</p>
          <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>Watt explains why this cable was chosen and what to watch out for</p>
        </div>
        {open ? <i className="ri-arrow-up-s-line flex-shrink-0 text-sm" style={{ color: "var(--color-ink-faint)" }} /> : <i className="ri-arrow-down-s-line flex-shrink-0 text-sm" style={{ color: "var(--color-ink-faint)" }} />}
      </button>

      {open && (
        <div className="border-t px-4 py-4" style={{ borderColor: "var(--color-surface-border)" }}>
          {loading ? (
            <div className="flex items-center gap-3 py-2">
              <i className="ri-loader-4-line text-[var(--color-warning)] text-base animate-spin" />
              <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>Watt is thinking...</span>
            </div>
          ) : response ? (
            <div>
              <p className="text-xs leading-relaxed whitespace-pre-wrap" style={{ color: "var(--color-ink-muted)" }}>{response}</p>
              <div className="flex items-center gap-3 mt-3">
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-1.5 text-[10px] font-semibold text-[var(--color-ink-muted)] hover:text-[var(--color-ink-secondary)] transition-colors cursor-pointer"
                >
                  <i className={`${copied ? "ri-check-line text-[var(--color-success)]" : "ri-file-copy-line"} text-xs`} />
                  {copied ? "Copied" : "Copy"}
                </button>
                <button
                  onClick={askWatt}
                  className="flex items-center gap-1.5 text-[10px] font-semibold text-[var(--color-ink-muted)] hover:text-[var(--color-ink-secondary)] transition-colors cursor-pointer"
                >
                  <i className="ri-refresh-line text-xs" />
                  Regenerate
                </button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
