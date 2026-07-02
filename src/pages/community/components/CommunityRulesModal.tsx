import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface Props {
  open: boolean;
  onAccepted: () => void;
  onClose: () => void;
}

const RULES = [
  {
    icon: "ri-heart-line",
    color: "#22c55e",
    title: "Be helpful and respectful",
    desc: "Treat every member with respect. Disagreement is fine — personal attacks, insults, or harassment are not.",
  },
  {
    icon: "ri-tools-line",
    color: "#f97316",
    title: "Stay on topic",
    desc: "Keep questions and answers relevant to off-grid solar, electrical systems, and related topics. No spam or self-promotion.",
  },
  {
    icon: "ri-shield-check-line",
    color: "#38bdf8",
    title: "No personal contact info",
    desc: "Don't share phone numbers, email addresses, or external links in posts. Use the platform's messaging features.",
  },
  {
    icon: "ri-information-line",
    color: "#f59e0b",
    title: "Be accurate",
    desc: "Only share advice you're confident in. If you're unsure, say so. Incorrect wiring advice can cause fires or injury.",
  },
  {
    icon: "ri-flag-line",
    color: "#ec4899",
    title: "Report, don't retaliate",
    desc: "If you see a rule violation, use the flag button. Don't engage or escalate — let moderators handle it.",
  },
  {
    icon: "ri-forbid-line",
    color: "#ef4444",
    title: "Zero tolerance",
    desc: "Hate speech, discrimination, explicit content, or threats result in immediate permanent suspension — no warnings.",
  },
];

export default function CommunityRulesModal({ open, onAccepted, onClose }: Props) {
  const { user } = useAuth();
  const [accepting, setAccepting] = useState(false);
  const [scrolledToBottom, setScrolledToBottom] = useState(false);

  if (!open) return null;

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 20) {
      setScrolledToBottom(true);
    }
  };

  const handleAccept = async () => {
    if (!user) return;
    setAccepting(true);
    await supabase.from("profiles").update({ community_rules_accepted: true }).eq("id", user.id);
    setAccepting(false);
    onAccepted();
  };

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="border rounded-2xl w-full max-w-lg flex flex-col overflow-hidden max-h-[90vh]" style={{ background: "#faf8f4", borderColor: "#d6cfc4" }}>
        {/* Header */}
        <div className="px-6 py-5 border-b flex-shrink-0" style={{ borderColor: "#e0dbd0" }}>
          <div className="flex items-center gap-3 mb-1">
            <div className="w-9 h-9 flex items-center justify-center rounded-xl bg-[#f97316]/15 border border-[#f97316]/25 flex-shrink-0">
              <i className="ri-shield-user-line text-[#f97316] text-base" />
            </div>
            <div>
              <p className="text-base font-black text-[#1c2b1e]">Community Guidelines</p>
              <p className="text-[10px] text-[#6b7c6e]">Read and agree before posting</p>
            </div>
          </div>
        </div>

        {/* Rules list — scrollable */}
        <div
          className="overflow-y-auto flex-1 px-6 py-4 flex flex-col gap-3"
          onScroll={handleScroll}
        >
          <p className="text-xs text-[#6b7c6e] leading-relaxed mb-1">
            This community exists to help real people build better off-grid systems. To keep it useful and safe for everyone, we ask all members to follow these guidelines:
          </p>

          {RULES.map((rule) => (
            <div key={rule.title} className="flex items-start gap-3 p-3 rounded-xl border" style={{ background: "#f8f6f1", borderColor: "#e0dbd0" }}>
              <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ backgroundColor: `${rule.color}15` }}>
                <i className={`${rule.icon} text-sm`} style={{ color: rule.color }} />
              </div>
              <div>
                <p className="text-xs font-bold text-[#1c2b1e] mb-0.5">{rule.title}</p>
                <p className="text-[11px] text-[#6b7c6e] leading-relaxed">{rule.desc}</p>
              </div>
            </div>
          ))}

          <div className="mt-2 p-3 bg-[color-mix(in_srgb,var(--color-warning)_8%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] rounded-xl">
            <p className="text-[11px] text-[color-mix(in_srgb,var(--color-warning)_70%,transparent)] leading-relaxed">
              <strong className="text-[var(--color-warning)]">Moderation:</strong> Moderators may remove posts, issue warnings, or mute members who violate these guidelines. Repeated violations result in suspension. Muted members will be notified by email with the reason and duration.
            </p>
          </div>

          {/* Scroll nudge */}
          {!scrolledToBottom && (
            <div className="flex items-center justify-center gap-1.5 py-2 text-[10px] text-[#a0b0a4]">
              <i className="ri-arrow-down-line animate-bounce" />
              Scroll to read all guidelines
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t flex-shrink-0 flex flex-col gap-3" style={{ borderColor: "#e0dbd0" }}>
          <p className="text-[10px] text-[#a0b0a4] text-center leading-relaxed">
            By clicking &quot;I Agree &amp; Continue&quot; you confirm you have read and will follow these community guidelines.
          </p>
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border text-sm text-[#6b7c6e] hover:text-[#1c2b1e] hover:bg-[#f0ece4] transition-colors cursor-pointer whitespace-nowrap"
              style={{ borderColor: "#d6cfc4" }}
            >
              Cancel
            </button>
            <button
              onClick={handleAccept}
              disabled={accepting || !scrolledToBottom}
              className="flex-1 py-2.5 rounded-xl bg-[#f97316] hover:bg-[#ea580c] text-sm text-white font-bold transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
            >
              {accepting ? "Saving..." : "I Agree & Continue"}
            </button>
          </div>
          {!scrolledToBottom && (
            <p className="text-[10px] text-[#a0b0a4] text-center">Scroll to the bottom to enable the agree button</p>
          )}
        </div>
      </div>
    </div>
  );
}
