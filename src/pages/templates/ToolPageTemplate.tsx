/**
 * ToolPageTemplate — Standard template for calculator / tool pages.
 *
 * Use this as the starting point for:
 *   - Calculators, checkers, sizers (Cable Checker, Panel Checker, Battery Bank, etc.)
 *   - Any page that needs: PageShell + ContentHero + no sidebar + focused CTA
 *
 * Copy this file, rename it, and add your tool interface.
 */

import { useState } from "react";
import PageShell from "@/components/feature/PageShell";
import { ContentHero } from "@/components/feature/HeroShell";

export default function ToolPageTemplate() {
  const [result, setResult] = useState<string | null>(null);

  return (
    <PageShell
      seoTitle="Tool Name — Description | DIY Off-Grid Advisor"
      seoDescription="SEO description for this tool. Explain what it calculates and why it matters."
      canonical="/tool-slug"
      hero={
        <ContentHero
          breadcrumbs={[
            { label: "Home", to: "/" },
            { label: "Tools" },
            { label: "Tool Name" },
          ]}
          title="Tool Name"
          subtitle="One-sentence description of what this tool does and who it's for."
          badge={{ label: "Free Tool", icon: "ri-tools-line", color: "var(--color-build)" }}
        />
      }
      maxWidth="max-w-5xl"
    >
      {/* Tool input area */}
      <div className="bg-white border rounded-2xl p-6 mb-6" style={{ borderColor: "var(--color-surface-border)" }}>
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "var(--color-build-10)", border: "1px solid var(--color-build-20)" }}>
            <i className="ri-tools-line text-lg" style={{ color: "var(--color-build)" }} />
          </div>
          <div>
            <p className="font-bold text-sm" style={{ color: "var(--color-ink)" }}>Enter your values</p>
            <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>Fill in all fields to get your result</p>
          </div>
        </div>

        {/* Input fields go here */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
          <div>
            <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--color-ink-muted)" }}>Input Label 1</label>
            <input
              type="text"
              placeholder="Enter value..."
              className="w-full px-3 py-2.5 rounded-xl text-sm border focus:outline-none"
              style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-muted)", color: "var(--color-ink)" }}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--color-ink-muted)" }}>Input Label 2</label>
            <input
              type="text"
              placeholder="Enter value..."
              className="w-full px-3 py-2.5 rounded-xl text-sm border focus:outline-none"
              style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-muted)", color: "var(--color-ink)" }}
            />
          </div>
        </div>

        <button
          onClick={() => setResult("Example result")}
          className="flex items-center gap-2 px-5 py-3 rounded-xl text-white text-sm font-bold transition-opacity hover:opacity-90 cursor-pointer whitespace-nowrap"
          style={{ background: "var(--color-build)" }}
        >
          <i className="ri-calculator-line" />
          Calculate
        </button>
      </div>

      {/* Result area */}
      {result && (
        <div className="bg-white border rounded-2xl p-6" style={{ borderColor: "var(--color-surface-border)" }}>
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "var(--color-learn-10)", border: "1px solid var(--color-learn-20)" }}>
              <i className="ri-check-line text-lg" style={{ color: "var(--color-learn)" }} />
            </div>
            <div>
              <p className="font-bold text-sm" style={{ color: "var(--color-ink)" }}>Result</p>
              <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>Based on your inputs</p>
            </div>
          </div>
          <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{result}</p>
        </div>
      )}
    </PageShell>
  );
}