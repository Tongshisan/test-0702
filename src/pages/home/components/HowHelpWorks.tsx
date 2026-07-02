/**
 * HowHelpWorks — v2: Emotional Support Engine
 *
 * "You'll never be stuck alone."
 * Upgraded from functional 3-card layout to emotional showcase.
 * Leads with the promise, not the feature list.
 */

import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useScrollReveal } from "@/hooks/useScrollReveal";
import { supabase } from "@/lib/supabase";

const STEPS = [
  {
    num: "01",
    label: "Ask Watt",
    sub: "AI that knows your rig",
    time: "30s",
    icon: "ri-robot-2-line",
    color: "var(--color-learn)",
    promise: "Specific answers in 30 seconds — never generic.",
    desc: "Watt knows your exact components, location regulations, and system history. Ask 'why is my battery draining?' and Watt checks your loads, solar input, recent trends — then gives you a specific answer, not a checklist.",
    examples: ["What cable size for my fridge?", "Why is my SOC dropping overnight?", "Is my charge controller sized right?"],
    cta: "Ask Watt now",
    to: "/support-hub",
  },
  {
    num: "02",
    label: "Community",
    sub: "Build-aware knowledge network",
    time: "Hours",
    icon: "ri-group-line",
    color: "var(--color-connect)",
    promise: "No more 'what battery do you have?' back-and-forth.",
    desc: "The community sees your exact rig attached to your question. Answers from members who've been exactly where you are — same gear, same climate, same problems.",
    examples: ["Anyone tried this inverter in a van?", "Best solar angle for Pacific NW?", "What would you do differently?"],
    cta: "Browse community",
    to: "/community-rigs",
  },
  {
    num: "03",
    label: "Expert Layer",
    sub: "Validated answers, under 4 hours",
    time: "&lt;4 hrs",
    icon: "ri-user-star-line",
    color: "#c2410c",
    promise: "Safety-critical questions get expert-validated answers.",
    desc: "Licensed electricians and experienced members review and validate answers. Every expert response is marked, traceable, and guaranteed within 4 hours.",
    examples: ["Is my wiring AS/NZS 3001 compliant?", "Safe to parallel these batteries?", "Grounding requirements for my setup?"],
    cta: "Learn more",
    to: "/support-hub",
  },
];

export default function HowHelpWorks() {
  const [hovered, setHovered] = useState<number | null>(null);
  const [ref, visible] = useScrollReveal<HTMLDivElement>({ threshold: 0.1 });
  const [stats, setStats] = useState({ questionCount: 0, answerCount: 0, kbCount: 0 });

  useEffect(() => {
    Promise.all([
      supabase.from("community_questions").select("id", { count: "exact", head: true }).eq("status", "approved"),
      supabase.from("community_answers").select("id", { count: "exact", head: true }),
      supabase.from("knowledge_base").select("id", { count: "exact", head: true }).eq("is_published", true),
    ]).then(([qRes, aRes, kbRes]) => {
      setStats({
        questionCount: qRes.count ?? 0,
        answerCount: aRes.count ?? 0,
        kbCount: kbRes.count ?? 0,
      });
    }).catch(() => {/* ignore */});
  }, []);

  return (
    <section className="py-16 px-4" style={{ background: "var(--color-card)", borderBottom: "1px solid var(--color-border-light)" }}>
      <div className="max-w-5xl mx-auto" ref={ref}>

        {/* Header */}
        <div className={`mb-10 transition-all duration-700 ${visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"} motion-reduce:transition-none motion-reduce:opacity-100 motion-reduce:translate-y-0`}>
          <div className="flex flex-col lg:flex-row items-start lg:items-end justify-between gap-6">
            <div className="max-w-xl">
              <span
                className="inline-flex items-center gap-2 text-[10px] font-black px-4 py-1.5 rounded-full tracking-widest uppercase mb-4"
                style={{ background: "color-mix(in srgb, var(--color-learn) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 18%, transparent)", color: "var(--color-learn)" }}
              >
                <i className="ri-lifebuoy-line" />
                Support Engine
              </span>
              <h2 className="text-3xl md:text-4xl font-extrabold leading-tight mb-3" style={{ color: "var(--color-ink)" }}>
                You&apos;ll never be
                <br />
                <span style={{ color: "var(--color-learn)" }}>stuck alone.</span>
              </h2>
              <p className="text-base leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                Three layers of help. Watt first — answers in 30 seconds. Community second — build-aware expertise. Expert third — validated safety answers when you need them most.
              </p>
            </div>

            {/* Live stats — right side */}
            <div className="flex flex-col gap-2 flex-shrink-0">
              {[
                { icon: "ri-question-answer-line", color: "var(--color-learn)", value: stats.questionCount > 0 ? `${stats.questionCount.toLocaleString()}` : "1,200+", label: "questions answered" },
                { icon: "ri-book-open-line", color: "var(--color-connect)", value: stats.kbCount > 0 ? `${stats.kbCount}` : "80+", label: "knowledge base articles" },
                { icon: "ri-user-star-line", color: "#c2410c", value: "&lt;4 hrs", label: "expert response time" },
              ].map((s) => (
                <div key={s.label} className="flex items-center gap-3">
                  <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `color-mix(in srgb, ${s.color} 10%, transparent)` }}>
                    <i className={`${s.icon} text-sm`} style={{ color: s.color }} />
                  </div>
                  <div>
                    <span className="text-sm font-black" style={{ color: "var(--color-ink)" }} dangerouslySetInnerHTML={{ __html: s.value }} />
                    {" "}
                    <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>{s.label}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Steps — Watt dominant, others secondary */}
        <div className={`grid grid-cols-1 md:grid-cols-4 gap-4 transition-all duration-700 delay-100 ${visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"} motion-reduce:transition-none motion-reduce:opacity-100 motion-reduce:translate-y-0`}>
          {STEPS.map((step, i) => {
            const isWatt = i === 0;
            const isHovered = hovered === i;
            return (
              <Link
                key={step.num}
                to={step.to}
                className={`relative flex flex-col p-6 rounded-2xl border transition-all cursor-pointer group ${isWatt ? "md:col-span-2" : "md:col-span-1"}`}
                style={{
                  background: isHovered ? `color-mix(in srgb, ${step.color} 4%, var(--color-card))` : isWatt ? `color-mix(in srgb, ${step.color} 3%, var(--color-card))` : "var(--color-surface-muted)",
                  borderColor: isHovered ? `color-mix(in srgb, ${step.color} 40%, transparent)` : isWatt ? `color-mix(in srgb, ${step.color} 22%, transparent)` : "var(--color-border-light)",
                  transform: isHovered ? "translateY(-3px)" : "translateY(0)",
                  transition: "transform 0.2s ease, border-color 0.2s ease, background 0.2s ease",
                  boxShadow: isWatt ? `0 4px 20px ${step.color}08` : "none",
                }}
                onMouseEnter={() => setHovered(i)}
                onMouseLeave={() => setHovered(null)}
              >
                {/* Step number + time */}
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div
                      className={`flex items-center justify-center rounded-xl ${isWatt ? "w-12 h-12" : "w-10 h-10"}`}
                      style={{ background: `color-mix(in srgb, ${step.color} 12%, transparent)` }}
                    >
                      <i className={`${step.icon} ${isWatt ? "text-xl" : "text-base"}`} style={{ color: step.color }} />
                    </div>
                    <span className="text-[10px] font-black" style={{ color: `color-mix(in srgb, ${step.color} 60%, #a0b0a4)` }}>{step.num}</span>
                  </div>
                  <span
                    className="text-[9px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full"
                    style={{ background: `color-mix(in srgb, ${step.color} 10%, transparent)`, color: step.color, border: `1px solid color-mix(in srgb, ${step.color} 20%, transparent)` }}
                    dangerouslySetInnerHTML={{ __html: step.time }}
                  />
                </div>

                {/* Label + promise */}
                <h3 className={`font-extrabold mb-1 ${isWatt ? "text-lg" : "text-base"}`} style={{ color: "var(--color-ink)" }}>{step.label}</h3>
                <p className={`font-semibold mb-3 italic ${isWatt ? "text-sm" : "text-xs"}`} style={{ color: step.color }}>{step.promise}</p>

                {/* Description */}
                <p className={`leading-relaxed mb-4 flex-1 ${isWatt ? "text-sm" : "text-xs"}`} style={{ color: "var(--color-ink-muted)" }}>{step.desc}</p>

                {/* Examples */}
                <div className="space-y-1.5 mb-4">
                  {step.examples.map((ex) => (
                    <div key={ex} className="flex items-start gap-2">
                      <div className="w-3.5 h-3.5 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <i className="ri-double-quotes-l text-[8px]" style={{ color: step.color }} />
                      </div>
                      <span className="text-[10px] leading-snug" style={{ color: "var(--color-ink-muted)" }}>{ex}</span>
                    </div>
                  ))}
                </div>

                {/* CTA */}
                <div
                  className="flex items-center gap-1.5 font-bold mt-auto pt-3"
                  style={{ color: step.color, borderTop: "1px solid var(--color-border-light)" }}
                >
                  <span className={isWatt ? "text-sm" : "text-xs"}>{step.cta}</span>
                  <i className="ri-arrow-right-line text-xs" />
                </div>

                {/* Connector arrow (desktop only, not on last) */}
                {i < STEPS.length - 1 && (
                  <div className="hidden md:flex absolute -right-3 top-1/2 -translate-y-1/2 z-10 w-6 h-6 items-center justify-center rounded-full" style={{ background: "var(--color-card)", border: "1px solid var(--color-border-light)" }}>
                    <i className="ri-arrow-right-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
                  </div>
                )}
              </Link>
            );
          })}
        </div>

        {/* Bottom promise strip */}
        <div
          className={`mt-6 p-5 rounded-2xl flex flex-col md:flex-row items-center gap-4 transition-all duration-700 delay-200 ${visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"} motion-reduce:transition-none motion-reduce:opacity-100 motion-reduce:translate-y-0`}
          style={{ background: "color-mix(in srgb, var(--color-learn) 5%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 15%, transparent)" }}
        >
          <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-learn) 12%, transparent)" }}>
            <i className="ri-shield-check-line text-lg" style={{ color: "var(--color-learn)" }} />
          </div>
          <div className="flex-1 text-center md:text-left">
            <p className="text-sm font-bold mb-0.5" style={{ color: "var(--color-ink)" }}>The promise: you never get a generic answer.</p>
            <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
              Every answer is built around your rig, your location, and your components. Not copy-pasted from a knowledge base.
            </p>
          </div>
          <Link
            to="/support-hub"
            className="flex items-center gap-2 text-sm font-bold px-5 py-2.5 rounded-full cursor-pointer whitespace-nowrap transition-all text-white flex-shrink-0"
            style={{ background: "var(--color-learn)" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.opacity = "0.85"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}
          >
            <i className="ri-robot-2-line" />
            Ask your first question
          </Link>
        </div>
      </div>
    </section>
  );
}