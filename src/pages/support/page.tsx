import { useState, useEffect, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useWatt } from "@/contexts/WattContext";
import { useActiveRig } from "@/hooks/useActiveRig";
import { supabase } from "@/lib/supabase";
import PageShell from "@/components/feature/PageShell";
import { ContentHero } from "@/components/feature/HeroShell";
import RigContextBar from "@/components/feature/RigContextBar";
import Footer from "@/pages/home/components/Footer";
import { loadAllSystemsAsync, type OffGridSystem } from "@/lib/systemData";
import { systemTotalBatteryAh, systemTotalSolarW } from "@/lib/componentsBridge";
import type { AtomicInventory } from "@/lib/atomicComponents";

interface SupportTicket {
  id: string;
  category: string;
  category_icon: string;
  category_color: string;
  description: string;
  status: "open" | "in_progress" | "resolved";
  created_at: string;
}

const STATUS_STYLES: Record<string, { label: string; bg: string; color: string }> = {
  open: { label: "Open", bg: "color-mix(in srgb, var(--color-warning) 8%, transparent)", color: "var(--color-warning)" },
  in_progress: { label: "In Progress", bg: "color-mix(in srgb, var(--color-build) 8%, transparent)", color: "var(--color-build)" },
  resolved: { label: "Resolved", bg: "color-mix(in srgb, var(--color-success) 8%, transparent)", color: "var(--color-success)" },
};

// ── Rig-aware prompt generator ───────────────────────────────────────────
function generateRigPrompts(system: OffGridSystem | null): { icon: string; label: string; question: string }[] {
  if (!system) {
    return [
      { icon: "ri-battery-line", label: "Battery draining too fast", question: "My battery is draining faster than expected. What could be causing this?" },
      { icon: "ri-sun-line", label: "Solar not producing enough", question: "My solar panels aren't producing enough power. How do I troubleshoot this?" },
      { icon: "ri-flashlight-line", label: "Inverter issues", question: "My inverter keeps shutting down or beeping. What should I check?" },
      { icon: "ri-error-warning-line", label: "Fault codes", question: "I'm seeing error codes on my charge controller. Help me diagnose this." },
    ];
  }

  const ai = system.atomicInventory as AtomicInventory | null;
  const voltage = system.voltage ?? 12;
  const prompts: { icon: string; label: string; question: string }[] = [];

  // Battery-specific
  const batteries = ai?.batteries?.filter((b) => b.isActive !== false) ?? [];
  if (batteries.length > 0) {
    const chem = (batteries[0].chemistry ?? "lifepo4").toLowerCase();
    if (chem.includes("lifepo4") || chem.includes("lithium")) {
      prompts.push({ icon: "ri-battery-line", label: "LiFePO4 charging issues", question: `My ${system.name ?? "rig"}'s LiFePO4 battery bank isn't charging properly — what should I check with my BMS, charge voltage settings, and temperature?` });
      prompts.push({ icon: "ri-temp-cold-line", label: "Low temp charging lockout", question: `My lithium batteries have stopped charging in cold weather — is this a low-temp charge protection, and how do I work around it safely?` });
    }
    if (chem.includes("agm") || chem.includes("gel") || chem.includes("lead")) {
      prompts.push({ icon: "ri-battery-line", label: "Lead-acid battery health", question: `My ${chem.toUpperCase()} batteries seem degraded — how do I test their actual capacity and when should I replace them?` });
    }
  }

  // Solar/MPPT specific
  const controllers = ai?.chargeControllers?.filter((c) => c.isActive !== false) ?? [];
  const arrays = ai?.solarArrays?.filter((a) => a.isActive !== false) ?? [];
  if (controllers.length > 0 || arrays.length > 0) {
    const ctrlBrand = controllers[0]?.brand ?? "";
    if (ctrlBrand.toLowerCase().includes("victron")) {
      prompts.push({ icon: "ri-sun-line", label: "Victron MPPT troubleshooting", question: `My Victron MPPT on ${system.name ?? "my rig"} is showing unusual behavior — walk me through the diagnostic checks in VictronConnect.` });
    } else if (ctrlBrand.toLowerCase().includes("renogy")) {
      prompts.push({ icon: "ri-sun-line", label: "Renogy controller not charging", question: `My Renogy charge controller isn't charging at full capacity — what settings should I verify on my ${system.name ?? "rig"}?` });
    }
    if (arrays.length > 0) {
      prompts.push({ icon: "ri-sun-line", label: "Low solar output diagnosis", question: `${system.name ?? "My rig"} has ${systemTotalSolarW(system)}W of solar but I'm getting much less than expected — help me diagnose the cause.` });
    }
  }

  // DC-DC / alternator
  const dcdc = ai?.dcdcChargers?.filter((d) => d.isActive !== false) ?? [];
  if (dcdc.length > 0) {
    prompts.push({ icon: "ri-car-line", label: "DC-DC not charging while driving", question: `My DC-DC charger isn't delivering power while driving ${system.name ?? "my rig"} — what should I check with the alternator connection and ignition sense?` });
  }

  // Inverter
  const inverters = ai?.inverters?.filter((i) => i.isActive !== false) ?? [];
  if (inverters.length > 0) {
    prompts.push({ icon: "ri-plug-line", label: "Inverter overload or shutdown", question: `My ${inverters[0].brand ?? ""} inverter in ${system.name ?? "my rig"} keeps shutting down — am I overloading it, or is it a voltage sag issue?` });
  }

  // Generic fallbacks
  if (prompts.length === 0) {
    prompts.push({ icon: "ri-battery-line", label: "Battery not charging", question: `My battery in ${system.name ?? "my rig"} isn't charging — help me troubleshoot the most likely causes.` });
  }
  prompts.push({ icon: "ri-error-warning-line", label: "Fault code lookup", question: `I'm seeing error codes on my equipment in ${system.name ?? "my rig"} — help me decode them and find the fix.` });
  prompts.push({ icon: "ri-tools-line", label: "System health check", question: `Run a full system health check on ${system.name ?? "my rig"} (${voltage}V, ${systemTotalBatteryAh(system)}Ah battery, ${systemTotalSolarW(system)}W solar). What should I be watching for?` });

  return prompts.slice(0, 6);
}

export default function SupportPage() {
  const { user } = useAuth();
  const { openWatt } = useWatt();
  const { activeRig, allRigs } = useActiveRig();
  const [searchParams] = useSearchParams();
  const fromWizard = searchParams.get("fromWizard") === "true";
  const wizardRigId = searchParams.get("rigId");
  const wizardContext = searchParams.get("context");

  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [wizardRig, setWizardRig] = useState<OffGridSystem | null>(null);
  const [formEmail, setFormEmail] = useState("");

  // Load rig from wizard handoff
  useEffect(() => {
    if (!wizardRigId) return;
    loadAllSystemsAsync().then((all) => {
      const found = all.find((s) => s.id === wizardRigId) ?? null;
      setWizardRig(found);
    });
  }, [wizardRigId]);

  // Auto-open Watt with rig context when coming from wizard with troubleshoot intent
  useEffect(() => {
    if (!fromWizard || wizardContext !== "troubleshoot" || !wizardRig) return;
    const timer = setTimeout(() => {
      openWatt({
        question: `I just logged my rig "${wizardRig.name}" (${wizardRig.type}, ${wizardRig.voltage}V). Can you check my setup for any issues and help me troubleshoot?`,
      });
    }, 800);
    return () => clearTimeout(timer);
  }, [fromWizard, wizardContext, wizardRig, openWatt]);

  // Set form email from user
  useEffect(() => {
    if (user?.email) setFormEmail(user.email);
  }, [user?.email]);

  useEffect(() => {
    if (!user) { setLoading(false); return; }
    supabase
      .from("support_tickets")
      .select("id, category, category_icon, category_color, description, status, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(5)
      .then(({ data }) => {
        setTickets((data as SupportTicket[]) ?? []);
        setLoading(false);
      });
  }, [user]);

  const openTickets = tickets.filter((t) => t.status !== "resolved");

  // Generate rig-aware prompts
  const rigPrompts = useMemo(() => generateRigPrompts(activeRig), [activeRig]);

  // Rig-aware channel cards
  const rigAwareChannels = useMemo(() => {
    const rigParam = activeRig?.id ? `?rigId=${activeRig.id}` : "";
    return [
      {
        to: `/diagnose${rigParam}`,
        icon: "ri-stethoscope-line",
        color: "var(--color-danger)",
        title: "Diagnose My System",
        desc: activeRig ? `AI-powered symptom checker — sees your ${activeRig.name} setup` : "AI-powered symptom checker. Find the cause and get fix steps.",
        badge: "AI",
        time: "2 min",
      },
      {
        to: `/fault-codes${rigParam}`,
        icon: "ri-error-warning-line",
        color: "var(--color-warning)",
        title: "Fault Code Lookup",
        desc: activeRig
          ? `Search error codes — ${activeRig.atomicInventory ? "filtered for your rig's brands first" : "from Victron, Renogy, REDARC, and more"}`
          : "Search error codes from Victron, Renogy, REDARC, and more.",
        badge: "Database",
        time: "30 sec",
      },
      {
        to: `/troubleshooting${rigParam}`,
        icon: "ri-tools-line",
        color: "var(--color-success)",
        title: "Troubleshooting Guides",
        desc: activeRig ? `Step-by-step fixes for ${activeRig.type} ${activeRig.voltage}V setups` : "Step-by-step fixes for the most common off-grid problems.",
        badge: "Guides",
        time: "5–15 min",
      },
      {
        to: "/community",
        icon: "ri-question-answer-line",
        color: "var(--color-build)",
        title: "Community Q&A",
        desc: "Ask real members. Get answers from people with the same rig.",
        badge: "Free",
        time: "Varies",
      },
    ];
  }, [activeRig]);

  return (
    <PageShell
      seoTitle="Support — Ask Watt, Diagnose, or Get Help | DIY Off-Grid Advisor"
      seoDescription="Get help with your off-grid system. Ask Watt AI, run the diagnostic wizard, look up fault codes, or ask the community."
      seoKeywords="off-grid support, solar troubleshooting, battery help, van life electrical help"
      canonical="/support-hub"
      hero={
        <ContentHero
          breadcrumbs={[{ label: "Home", to: "/" }, { label: "Support" }]}
          title="How can we help?"
          subtitle="Start with Watt for instant answers. If it's complex, run the diagnostic wizard or ask the community."
          badge={{ label: "24/7 AI Support", color: "var(--color-success)", icon: "ri-robot-line" }}
        />
      }
    >
      <RigContextBar contextLabel="Getting help for" />
      <div className="max-w-4xl mx-auto px-4 py-8 flex flex-col gap-8">

        {/* Wizard handoff banner */}
        {fromWizard && wizardRig && (
          <div
            className="rounded-xl border px-4 py-3.5 flex items-start gap-3"
            style={{
              background: "color-mix(in srgb, var(--color-danger) 5%, var(--color-surface))",
              borderColor: "color-mix(in srgb, var(--color-danger) 15%, transparent)",
            }}
          >
            <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-danger) 7%, transparent)" }}>
              <i className="ri-check-double-line text-sm" style={{ color: "var(--color-danger)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold mb-0.5" style={{ color: "var(--color-ink)" }}>
                Rig context loaded — {wizardRig.name}
              </p>
              <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                Watt now knows your exact setup: {systemTotalBatteryAh(wizardRig)}Ah battery,{" "}
                {systemTotalSolarW(wizardRig) > 0 ? `${systemTotalSolarW(wizardRig)}W solar` : "no solar logged"},{" "}
                {wizardRig.voltage}V system. Ask Watt anything — no re-explaining needed.
              </p>
              <button
                onClick={() => openWatt({
                  question: `I just logged my rig "${wizardRig.name}" (${wizardRig.type}, ${wizardRig.voltage}V, ${systemTotalBatteryAh(wizardRig)}Ah battery, ${systemTotalSolarW(wizardRig)}W solar). Can you check my setup for any issues?`,
                })}
                className="mt-2.5 flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
                style={{ background: "var(--color-danger)" }}
              >
                <i className="ri-robot-line" />
                Ask Watt about my rig
              </button>
            </div>
          </div>
        )}

        {/* ── AI-First: Ask Watt (primary diagnostic entry) ── */}
        <div
          className="rounded-2xl border p-6 md:p-8 flex flex-col gap-4"
          style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}
        >
          <div className="flex flex-col md:flex-row items-center gap-5">
            <div
              className="w-16 h-16 flex items-center justify-center rounded-2xl flex-shrink-0"
              style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", border: "1px solid color-mix(in srgb, var(--color-success) 20%, transparent)" }}
            >
              <i className="ri-robot-line text-2xl" style={{ color: "var(--color-success)" }} />
            </div>
            <div className="flex-1 text-center md:text-left">
              <p className="text-lg font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>
                Ask Watt — Your Rig&apos;s AI Copilot
              </p>
              <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                {activeRig
                  ? `Watt knows your rig (${activeRig.name}, ${systemTotalBatteryAh(activeRig)}Ah, ${systemTotalSolarW(activeRig)}W solar) and thousands of fault codes. Most issues solved in under 30 seconds.`
                  : "Watt knows your rig, thousands of fault codes, and the community knowledge base. Most issues solved in under 30 seconds."}
              </p>
            </div>
            <button
              onClick={() => openWatt({ systemId: activeRig?.id })}
              className="flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap flex-shrink-0"
              style={{ background: "var(--color-success)" }}
            >
              <i className="ri-robot-line" />
              Ask Watt
            </button>
          </div>

          {/* Rig-specific prompt chips */}
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest mb-2.5" style={{ color: "var(--color-ink-faint)" }}>
              {activeRig ? `Common issues for your ${activeRig.name}` : "Common issues"}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {rigPrompts.map((prompt) => (
                <button
                  key={prompt.label}
                  onClick={() => openWatt({ question: prompt.question, systemId: activeRig?.id })}
                  className="flex items-center gap-2 p-2.5 rounded-xl border text-left cursor-pointer transition-all"
                  style={{
                    background: "var(--color-surface)",
                    borderColor: "var(--color-border)",
                  }}
                  onMouseEnter={(e) => {
                    (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, var(--color-success) 5%, var(--color-surface))";
                    (e.currentTarget as HTMLElement).style.borderColor = "color-mix(in srgb, var(--color-success) 25%, var(--color-border))";
                  }}
                  onMouseLeave={(e) => {
                    (e.currentTarget as HTMLElement).style.background = "var(--color-surface)";
                    (e.currentTarget as HTMLElement).style.borderColor = "var(--color-border)";
                  }}
                >
                  <i className={`${prompt.icon} text-xs flex-shrink-0`} style={{ color: "var(--color-success)" }} />
                  <p className="text-[11px] font-semibold leading-snug" style={{ color: "var(--color-ink)" }}>
                    {prompt.label}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* ── Support Channels Grid (rig-aware) ── */}
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>Or choose a channel</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {rigAwareChannels.map((ch) => (
              <Link
                key={ch.to}
                to={ch.to}
                className="flex items-start gap-3 p-4 rounded-xl border transition-all cursor-pointer group"
                style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}
              >
                <div
                  className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
                  style={{ background: `color-mix(in srgb, ${ch.color} 7%, transparent)`, border: `1px solid color-mix(in srgb, ${ch.color} 13%, transparent)` }}
                >
                  <i className={`${ch.icon} text-sm`} style={{ color: ch.color }} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                    <span className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{ch.title}</span>
                    <span className="text-[9px] font-black px-1.5 py-0.5 rounded-md" style={{ background: `color-mix(in srgb, ${ch.color} 7%, transparent)`, color: ch.color }}>{ch.badge}</span>
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{ch.desc}</p>
                  <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>~{ch.time}</p>
                </div>
                <i className="ri-arrow-right-line text-sm flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: "var(--color-ink-faint)" }} />
              </Link>
            ))}
          </div>
        </div>

        {/* ── Create a Ticket (fallback — Watt first) ── */}
        {user && (
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>
              Still need help? Submit a ticket
            </p>
            <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
              <div className="px-5 py-4" style={{ borderBottom: "1px solid var(--color-border)", background: "var(--color-surface)" }}>
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 flex items-center justify-center rounded-xl" style={{ background: "color-mix(in srgb, var(--color-learn) 12%, transparent)" }}>
                    <i className="ri-chat-new-line text-sm" style={{ color: "var(--color-learn)" }} />
                  </div>
                  <div>
                    <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Watt couldn&apos;t solve it?</p>
                    <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Submit a support ticket and a human will follow up. We aim to respond within 24 hours.</p>
                  </div>
                </div>
              </div>
              <div className="p-5">
                <form
                  data-readdy-form
                  method="POST"
                  action="https://readdy.ai/api/form/d8u94ggu8fvptuidpt80"
                  encType="application/x-www-form-urlencoded"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const form = e.currentTarget;
                    const honeypot = (form.querySelector('[name="phone_alt"]') as HTMLInputElement)?.value?.trim();
                    if (honeypot) {
                      (form.querySelector(".ticket-success") as HTMLElement)?.classList.remove("hidden");
                      form.querySelector("fieldset")?.setAttribute("disabled", "true");
                      return;
                    }
                    const formData = new FormData(form);
                    const params = new URLSearchParams();
                    formData.forEach((v, k) => { if (k !== "phone_alt") params.append(k, v as string); });
                    try {
                      await fetch(form.action, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: params.toString() });
                    } catch { /* ignore fetch errors */ }
                    (form.querySelector(".ticket-success") as HTMLElement)?.classList.remove("hidden");
                    form.querySelector("fieldset")?.setAttribute("disabled", "true");
                  }}
                >
                  <div className="ticket-success hidden rounded-xl p-4 mb-4" style={{ background: "color-mix(in srgb, var(--color-success) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-success) 20%, transparent)" }}>
                    <div className="flex items-center gap-2 mb-1">
                      <i className="ri-checkbox-circle-line text-sm" style={{ color: "var(--color-success)" }} />
                      <p className="text-sm font-bold" style={{ color: "var(--color-success)" }}>Ticket submitted</p>
                    </div>
                    <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>We&apos;ll review your ticket and respond via email. You can track all your tickets below.</p>
                  </div>
                  <fieldset className="flex flex-col gap-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="text-[11px] font-bold block mb-1" style={{ color: "var(--color-ink)" }}>Category</label>
                        <select name="category" required className="w-full px-3 py-2.5 rounded-xl text-xs border outline-none cursor-pointer" style={{ background: "var(--color-surface)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}>
                          <option value="">Select category</option>
                          <option value="bug">Bug Report</option>
                          <option value="billing">Billing Question</option>
                          <option value="feature">Feature Request</option>
                          <option value="account">Account Help</option>
                          <option value="data">Data / Export</option>
                          <option value="other">Other</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] font-bold block mb-1" style={{ color: "var(--color-ink)" }}>Priority</label>
                        <select name="priority" required className="w-full px-3 py-2.5 rounded-xl text-xs border outline-none cursor-pointer" style={{ background: "var(--color-surface)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}>
                          <option value="low">Low — whenever</option>
                          <option value="normal">Normal</option>
                          <option value="high">High — as soon as possible</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="text-[11px] font-bold block mb-1" style={{ color: "var(--color-ink)" }}>Subject</label>
                      <input name="subject" type="text" required maxLength={150} placeholder="Brief summary of your issue" className="w-full px-3 py-2.5 rounded-xl text-xs border outline-none" style={{ background: "var(--color-surface)", borderColor: "var(--color-border)", color: "var(--color-ink)" }} />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold block mb-1" style={{ color: "var(--color-ink)" }}>Description</label>
                      <textarea name="description" required maxLength={500} rows={4} placeholder="Describe your issue in detail. Include any relevant rig specs, error messages, or steps to reproduce." className="w-full px-3 py-2.5 rounded-xl text-xs border outline-none resize-none" style={{ background: "var(--color-surface)", borderColor: "var(--color-border)", color: "var(--color-ink)" }} />
                      <p className="text-[9px] mt-1" style={{ color: "var(--color-ink-faint)" }}>Max 500 characters</p>
                    </div>
                    <div>
                      <label className="text-[11px] font-bold block mb-1" style={{ color: "var(--color-ink)" }}>Your email</label>
                      <input name="email" type="email" required value={formEmail} onChange={(e) => setFormEmail(e.target.value)} placeholder="Your email address" className="w-full px-3 py-2.5 rounded-xl text-xs border outline-none" style={{ background: "var(--color-surface)", borderColor: "var(--color-border)", color: "var(--color-ink)" }} />
                    </div>
                    {/* Anti-spam honeypot */}
                    <input type="text" name="phone_alt" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute opacity-0 pointer-events-none" style={{ position: "absolute", left: "-9999px" }} />
                    <button type="submit" className="flex items-center justify-center gap-2 w-full sm:w-auto self-start px-6 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90" style={{ background: "var(--color-learn)" }}>
                      <i className="ri-send-plane-line text-xs" />Submit Ticket
                    </button>
                  </fieldset>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* ── My Tickets (logged-in only) ── */}
        {user && (
          <div>
            <div className="flex items-center justify-between mb-3">
              <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>My open tickets</p>
              {openTickets.length > 0 && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)", color: "var(--color-warning)" }}>
                  {openTickets.length} open
                </span>
              )}
            </div>

            {loading ? (
              <div className="flex items-center justify-center py-8">
                <div className="w-5 h-5 border-2 rounded-full animate-spin" style={{ borderColor: "var(--color-border)", borderTopColor: "var(--color-learn)" }} />
              </div>
            ) : tickets.length === 0 ? (
              <div
                className="rounded-xl border p-6 text-center"
                style={{ background: "var(--color-surface)", borderColor: "var(--color-border)" }}
              >
                <i className="ri-ticket-line text-xl mb-2" style={{ color: "var(--color-ink-faint)" }} />
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>No tickets yet</p>
                <p className="text-xs mt-1" style={{ color: "var(--color-ink-muted)" }}>
                  Complex issues that need tracking will appear here.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {tickets.map((ticket) => {
                  const st = STATUS_STYLES[ticket.status];
                  return (
                    <div
                      key={ticket.id}
                      className="flex items-start gap-3 p-3 rounded-xl border"
                      style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}
                    >
                      <div
                        className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
                        style={{ background: `color-mix(in srgb, ${ticket.category_color} 7%, transparent)` }}
                      >
                        <i className={`${ticket.category_icon} text-xs`} style={{ color: ticket.category_color }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                          <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{ticket.category}</span>
                          <span
                            className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                            style={{ background: st.bg, color: st.color }}
                          >
                            {st.label}
                          </span>
                        </div>
                        <p className="text-[11px] line-clamp-2" style={{ color: "var(--color-ink-muted)" }}>{ticket.description}</p>
                        <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
                          {new Date(ticket.created_at).toLocaleDateString("en-AU", { day: "numeric", month: "short" })}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ── Unauthenticated nudge ── */}
        {!user && (
          <div
            className="rounded-xl border p-5 flex flex-col sm:flex-row items-center gap-4"
            style={{ background: "var(--color-surface)", borderColor: "var(--color-border)" }}
          >
            <div
              className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
              style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)" }}
            >
              <i className="ri-user-add-line text-lg" style={{ color: "var(--color-success)" }} />
            </div>
            <div className="flex-1 text-center sm:text-left">
              <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Sign in for personalised support</p>
              <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
                Watt reads your actual rig and gives advice specific to your components.
              </p>
            </div>
            <Link
              to="/auth"
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap flex-shrink-0"
              style={{ background: "var(--color-success)" }}
            >
              <i className="ri-login-box-line" />
              Sign In Free
            </Link>
          </div>
        )}
      </div>
    </PageShell>
  );
}