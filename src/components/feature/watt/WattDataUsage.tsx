import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";

interface Props {
  onClose: () => void;
}

export default function WattDataUsage({ onClose }: Props) {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<"what" | "how" | "control">("what");

  return (
    <div
      className="fixed inset-0 z-[500] flex items-center justify-center"
      style={{ background: "color-mix(in srgb, #000 60%, transparent)", backdropFilter: "blur(8px)" }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg mx-4 max-h-[85vh] overflow-y-auto rounded-2xl flex flex-col"
        style={{
          background: "linear-gradient(180deg, #1a1a1e 0%, #121214 100%)",
          border: "1px solid rgba(255,255,255,0.07)",
          boxShadow: "0 32px 100px color-mix(in srgb, #000 70%, transparent)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "var(--color-build-20)" }}>
              <i className="ri-shield-check-line text-xs" style={{ color: "var(--color-build)" }} />
            </div>
            <h3 className="text-sm font-bold text-white/90">How Watt uses your data</h3>
          </div>
          <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "rgba(255,255,255,0.3)" }}>
            <i className="ri-close-line text-sm" />
          </button>
        </div>

        {/* Tab bar */}
        <div className="flex items-center gap-1 px-4 pt-3 pb-1">
          {([
            { id: "what" as const, label: "What we store", icon: "ri-database-2-line" },
            { id: "how" as const, label: "How it's used", icon: "ri-settings-4-line" },
            { id: "control" as const, label: "Your control", icon: "ri-lock-line" },
          ]).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-bold cursor-pointer whitespace-nowrap transition-all"
              style={{
                background: activeTab === tab.id ? "rgba(255,255,255,0.06)" : "transparent",
                color: activeTab === tab.id ? "var(--color-build)" : "rgba(255,255,255,0.35)",
                border: `1px solid ${activeTab === tab.id ? "rgba(255,255,255,0.1)" : "rgba(255,255,255,0.03)"}`,
              }}
            >
              <i className={`${tab.icon} text-[10px]`} />
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="px-5 py-4">
          {activeTab === "what" && (
            <div className="flex flex-col gap-4">
              <p className="text-[13px] leading-relaxed" style={{ color: "rgba(255,255,255,0.45)" }}>
                Watt stores the minimum data needed to give you useful, personalized advice. Here's exactly what we keep:
              </p>

              <div className="flex flex-col gap-3">
                {[
                  {
                    icon: "ri-chat-3-line",
                    title: "Conversations",
                    desc: "Your questions and Watt's answers are stored for 30 days so you can review them. After 30 days, they're automatically deleted.",
                    optional: true,
                  },
                  {
                    icon: "ri-brain-line",
                    title: "Memory",
                    desc: "Things you explicitly tell Watt to remember (e.g., 'I have a 200Ah battery'). You can clear this anytime from the Memory panel.",
                    optional: true,
                  },
                  {
                    icon: "ri-tools-line",
                    title: "Rig data",
                    desc: "Your saved system (voltage, components, loads) is read from your profile. Watt never stores a copy — it reads it in real-time.",
                    optional: false,
                  },
                  {
                    icon: "ri-bar-chart-line",
                    title: "Usage analytics",
                    desc: "We track which topics you ask about to improve Watt's answers. This is aggregated and never tied to your name.",
                    optional: true,
                  },
                ].map((item) => (
                  <div key={item.title} className="flex items-start gap-3 px-3 py-3 rounded-xl" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.05)" }}>
                    <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: "var(--color-build-20)" }}>
                      <i className={`${item.icon} text-xs`} style={{ color: "var(--color-build)" }} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-bold text-white/70">{item.title}</p>
                        {item.optional && <span className="text-[9px] px-1.5 py-0.5 rounded" style={{ background: "rgba(255,255,255,0.04)", color: "rgba(255,255,255,0.25)" }}>Optional</span>}
                      </div>
                      <p className="text-[11px] leading-relaxed mt-0.5" style={{ color: "rgba(255,255,255,0.35)" }}>{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === "how" && (
            <div className="flex flex-col gap-4">
              <p className="text-[13px] leading-relaxed" style={{ color: "rgba(255,255,255,0.45)" }}>
                Here's how your data is used to give you better advice:
              </p>

              <div className="flex flex-col gap-3">
                {[
                  { icon: "ri-user-line", title: "Personalization", desc: "Watt uses your rig name, components, and skill level to tailor answers. A beginner with a small van gets very different advice than an expert with a bus." },
                  { icon: "ri-map-pin-line", title: "Context awareness", desc: "Watt knows what page you're on. Ask 'is this right?' on the cable checker and Watt checks your cable size. Ask on the trip planner and it checks your route." },
                  { icon: "ri-refresh-line", title: "Learning from mistakes", desc: "If you mark an answer as 'not helpful,' Watt notes which topic you were asking about so future answers can be better." },
                  { icon: "ri-shield-check-line", title: "Safety first", desc: "Electrical advice is cross-checked against our rules engine. Watt will flag anything that looks unsafe, even if the AI model suggested it." },
                ].map((item) => (
                  <div key={item.title} className="flex items-start gap-3 px-3 py-3 rounded-xl" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.05)" }}>
                    <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: "var(--color-build-20)" }}>
                      <i className={`${item.icon} text-xs`} style={{ color: "var(--color-build)" }} />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-white/70">{item.title}</p>
                      <p className="text-[11px] leading-relaxed mt-0.5" style={{ color: "rgba(255,255,255,0.35)" }}>{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === "control" && (
            <div className="flex flex-col gap-4">
              <p className="text-[13px] leading-relaxed" style={{ color: "rgba(255,255,255,0.45)" }}>
                You have full control over what Watt remembers. Here's what you can do:
              </p>

              <div className="flex flex-col gap-3">
                {[
                  {
                    icon: "ri-delete-bin-line",
                    title: "Forget a single conversation",
                    desc: "Click the trash icon on any Watt response to delete just that conversation. It vanishes immediately.",
                    action: "Available now",
                  },
                  {
                    icon: "ri-brain-line",
                    title: "Clear all memory",
                    desc: "Open the Memory panel (brain icon in the menu) and click 'Clear all memory' to wipe everything Watt remembers about you.",
                    action: "Available now",
                  },
                  {
                    icon: "ri-download-line",
                    title: "Export your data",
                    desc: "Download all your conversations as a text file from the menu. GDPR-compliant — your data, your control.",
                    action: user ? "Available now" : "Log in to export",
                  },
                  {
                    icon: "ri-forbid-line",
                    title: "Opt out of memory",
                    desc: "Coming soon: a toggle to disable memory entirely. Watt will still answer questions but won't remember anything between sessions.",
                    action: "Coming soon",
                  },
                ].map((item) => (
                  <div key={item.title} className="flex items-start gap-3 px-3 py-3 rounded-xl" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.05)" }}>
                    <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: "var(--color-build-20)" }}>
                      <i className={`${item.icon} text-xs`} style={{ color: "var(--color-build)" }} />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-bold text-white/70">{item.title}</p>
                        <span className="text-[9px] px-1.5 py-0.5 rounded whitespace-nowrap" style={{ background: item.action === "Coming soon" ? "rgba(200,134,10,0.08)" : "rgba(34,197,94,0.08)", color: item.action === "Coming soon" ? "#c8860a" : "var(--color-success)" }}>{item.action}</span>
                      </div>
                      <p className="text-[11px] leading-relaxed mt-0.5" style={{ color: "rgba(255,255,255,0.35)" }}>{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-xl p-3 flex items-start gap-2.5" style={{ background: "rgba(34,197,94,0.04)", border: "1px solid rgba(34,197,94,0.1)" }}>
                <i className="ri-shield-check-line text-xs mt-0.5" style={{ color: "var(--color-success)" }} />
                <div>
                  <p className="text-[11px] font-bold" style={{ color: "var(--color-success)" }}>We never sell your data</p>
                  <p className="text-[11px] mt-0.5" style={{ color: "rgba(255,255,255,0.35)" }}>Your conversations are not used to train AI models. We don't share data with third parties. Full privacy policy at /privacy.</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 flex justify-end" style={{ borderTop: "1px solid rgba(255,255,255,0.05)" }}>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: "var(--color-build)" }}
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}