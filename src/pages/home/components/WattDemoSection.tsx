/**
 * WattDemoSection — "See Watt in action"
 *
 * Three simulated chat conversations that prove Watt's value
 * before the user even interacts. Each shows a real question
 * and Watt's detailed, context-aware answer.
 *
 * Design: dark card with chat bubbles, like looking over
 * someone's shoulder at a real conversation.
 */

import { useState } from "react";
import { useScrollReveal } from "@/hooks/useScrollReveal";
import { useWatt } from "@/contexts/WattContext";

// ── Demo conversation data ──────────────────────────────────────────────────
interface DemoMessage {
  role: "user" | "watt";
  text: string;
  highlight?: boolean;
}

interface DemoConversation {
  id: string;
  category: string;
  categoryColor: string;
  messages: DemoMessage[];
}

const DEMOS: DemoConversation[] = [
  {
    id: "battery",
    category: "System Sizing",
    categoryColor: "var(--color-success)",
    messages: [
      { role: "user", text: "What size battery do I need for my van?" },
      { role: "watt", text: "I need to know your loads first. What are you running?" },
      { role: "user", text: "Fridge, lights, laptop, water pump — typical van stuff." },
      { role: "watt", text: "Got it. Based on those 4 loads at ~6h/day each, your daily draw is about 1,250Wh." },
      { role: "watt", text: "For 2 days autonomy at 12V with 90% depth of discharge, you need a 230Ah LiFePO₄ battery. I'd recommend the Renogy 200Ah or sizing up to 280Ah for winter margin.", highlight: true },
    ],
  },
  {
    id: "drain",
    category: "Troubleshooting",
    categoryColor: "var(--color-warning)",
    messages: [
      { role: "user", text: "Why is my battery draining so fast?" },
      { role: "watt", text: "Let me check your system data. I see your 200Ah LiFePO₄ dropped from 95% to 62% overnight." },
      { role: "watt", text: "Your fridge is pulling 4.8A continuously — that's 115Ah in 24h. But your solar only put back 80Ah yesterday because of cloud cover." },
      { role: "watt", text: "The gap is 35Ah/day. At this rate you'll hit 20% SOC in 3 days. Options: reduce fridge temp by 2°C (saves ~8Ah), add a 100W panel, or check if your MPPT is limiting charge.", highlight: true },
    ],
  },
  {
    id: "cable",
    category: "Safety Check",
    categoryColor: "var(--color-danger)",
    messages: [
      { role: "user", text: "Is 6mm² cable safe for my 2000W inverter?" },
      { role: "watt", text: "At 12V, 2000W draws 167A. 6mm² cable is rated for about 80A continuous — you're more than double that." },
      { role: "watt", text: "For a 3m run at 167A with 2% voltage drop, you need 50mm² minimum. 35mm² would work for runs under 1.5m." },
      { role: "watt", text: "Also critical: fuse within 150mm of the battery positive. A 200A breaker or 200A ANL fuse. Without it, a short will melt that cable in seconds.", highlight: true },
    ],
  },
];

// ── Render helpers ─────────────────────────────────────────────────────────
function WattAvatar() {
  return (
    <div
      className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0"
      style={{ background: "linear-gradient(135deg, var(--color-warning) 0%, var(--color-primary) 100%)" }}
    >
      <i className="ri-robot-2-line text-[10px] text-white" />
    </div>
  );
}

function UserAvatar() {
  return (
    <div
      className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0"
      style={{ background: "rgba(255,255,255,0.1)" }}
    >
      <i className="ri-user-line text-[10px] text-white/50" />
    </div>
  );
}

// ── Single conversation card ─────────────────────────────────────────────────
function DemoCard({
  demo,
  isActive,
  onClick,
}: {
  demo: DemoConversation;
  isActive: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="text-left w-full rounded-2xl border overflow-hidden transition-all cursor-pointer"
      style={{
        background: isActive ? "color-mix(in srgb, var(--color-primary) 12%, rgba(0,0,0,0.85))" : "color-mix(in srgb, var(--color-primary) 6%, rgba(0,0,0,0.7))",
        borderColor: isActive ? `${demo.categoryColor}40` : "rgba(255,255,255,0.06)",
        backdropFilter: "blur(16px)",
      }}
      onMouseEnter={(e) => {
        if (!isActive) {
          (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, var(--color-primary) 10%, rgba(0,0,0,0.8))";
          (e.currentTarget as HTMLElement).style.borderColor = "rgba(255,255,255,0.1)";
        }
      }}
      onMouseLeave={(e) => {
        if (!isActive) {
          (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, var(--color-primary) 6%, rgba(0,0,0,0.7))";
          (e.currentTarget as HTMLElement).style.borderColor = "rgba(255,255,255,0.06)";
        }
      }}
    >
      {/* Category badge */}
      <div className="px-4 pt-4 pb-2">
        <span
          className="text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full"
          style={{
            background: `${demo.categoryColor}15`,
            color: demo.categoryColor,
            border: `1px solid ${demo.categoryColor}25`,
          }}
        >
          {demo.category}
        </span>
      </div>

      {/* Messages */}
      <div className="px-4 pb-4 flex flex-col gap-2.5">
        {demo.messages.slice(0, 4).map((msg, i) => (
          <div key={i} className={`flex gap-2 ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
            {msg.role === "watt" && <WattAvatar />}
            <div
              className="px-3 py-2 rounded-xl text-xs leading-relaxed max-w-[85%]"
              style={{
                background:
                  msg.role === "watt"
                    ? msg.highlight
                      ? `${demo.categoryColor}12`
                      : "rgba(255,255,255,0.06)"
                    : "rgba(255,255,255,0.08)",
                color: msg.role === "watt" ? "rgba(255,255,255,0.8)" : "rgba(255,255,255,0.55)",
                border:
                  msg.role === "watt" && msg.highlight
                    ? `1px solid ${demo.categoryColor}30`
                    : "none",
                borderRadius:
                  msg.role === "watt" ? "4px 14px 14px 14px" : "14px 4px 14px 14px",
              }}
            >
              {msg.text}
            </div>
            {msg.role === "user" && <UserAvatar />}
          </div>
        ))}
      </div>
    </button>
  );
}

// ── Main component ──────────────────────────────────────────────────────────
export default function WattDemoSection() {
  const [activeIdx, setActiveIdx] = useState(0);
  const { openWatt } = useWatt();
  const [ref, visible] = useScrollReveal<HTMLDivElement>({ threshold: 0.15 });

  const activeDemo = DEMOS[activeIdx];

  return (
    <section className="py-16 px-4 md:px-6" style={{ background: "var(--color-surface-dark, #0f1a12)" }}>
      <div className="max-w-5xl mx-auto" ref={ref}>
        {/* Header */}
        <div
          className={`text-center mb-10 transition-all duration-700 ${
            visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
          }`}
        >
          <div
            className="inline-flex items-center gap-2 text-[10px] font-black px-4 py-1.5 rounded-full tracking-widest uppercase mb-4"
            style={{
              background: "color-mix(in srgb, var(--color-warning) 10%, transparent)",
              border: "1px solid color-mix(in srgb, var(--color-warning) 20%, transparent)",
              color: "var(--color-warning)",
            }}
          >
            <i className="ri-sparkling-line" />
            See it in action
          </div>
          <h2 className="text-2xl md:text-3xl font-extrabold text-white leading-tight mb-3">
            Real questions.{" "}
            <span style={{ color: "var(--color-warning)" }}>Real answers.</span>
          </h2>
          <p className="text-sm max-w-md mx-auto leading-relaxed" style={{ color: "rgba(255,255,255,0.45)" }}>
            Watt doesn't give generic advice. Every answer is built around your actual setup, location, and components.
          </p>
        </div>

        {/* Demo selector + active demo */}
        <div
          className={`grid grid-cols-1 md:grid-cols-3 gap-4 mb-8 transition-all duration-700 delay-100 ${
            visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
          }`}
        >
          {DEMOS.map((demo, i) => (
            <DemoCard key={demo.id} demo={demo} isActive={i === activeIdx} onClick={() => setActiveIdx(i)} />
          ))}
        </div>

        {/* Expanded active conversation */}
        <div
          className={`max-w-2xl mx-auto transition-all duration-500 delay-200 ${
            visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
          }`}
        >
          <div
            className="rounded-2xl border p-5 md:p-6"
            style={{
              background: "color-mix(in srgb, var(--color-primary) 10%, rgba(0,0,0,0.75))",
              borderColor: `${activeDemo.categoryColor}20`,
              backdropFilter: "blur(16px)",
            }}
          >
            {/* Full conversation */}
            <div className="flex flex-col gap-3 mb-5">
              {activeDemo.messages.map((msg, i) => (
                <div key={i} className={`flex gap-2 ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                  {msg.role === "watt" && <WattAvatar />}
                  <div
                    className="px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed max-w-[88%]"
                    style={{
                      background:
                        msg.role === "watt"
                          ? msg.highlight
                            ? `${activeDemo.categoryColor}10`
                            : "rgba(255,255,255,0.05)"
                          : "rgba(255,255,255,0.06)",
                      color: msg.role === "watt" ? "rgba(255,255,255,0.85)" : "rgba(255,255,255,0.5)",
                      border:
                        msg.role === "watt" && msg.highlight
                          ? `1px solid ${activeDemo.categoryColor}25`
                          : "none",
                      borderRadius:
                        msg.role === "watt" ? "4px 16px 16px 16px" : "16px 4px 16px 16px",
                    }}
                  >
                    {msg.text}
                  </div>
                  {msg.role === "user" && <UserAvatar />}
                </div>
              ))}
            </div>

            {/* Try it CTA */}
            <div className="flex items-center justify-between pt-4" style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>
              <p className="text-xs" style={{ color: "rgba(255,255,255,0.3)" }}>
                <i className="ri-time-line text-[10px] mr-1" />
                Average response: 30 seconds
              </p>
              <button
                onClick={() => openWatt({ question: activeDemo.messages[0].text })}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all"
                style={{ background: "var(--color-warning)" }}
                onMouseEnter={(e) => {
                  (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, var(--color-warning) 80%, #000)";
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLElement).style.background = "var(--color-warning)";
                }}
              >
                <i className="ri-robot-2-line" />
                Try this question
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}