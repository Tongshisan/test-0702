/**
 * WattRigGreeting — Contextual greeting after wizard completion
 *
 * Sprint 5: Watt now knows the rig. First interaction uses rig data.
 */

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";

interface Props {
  systemName: string | null;
  systemType: string | null;
  location: string | null;
  onDismiss: () => void;
}

export default function WattRigGreeting({ systemName, systemType, location, onDismiss }: Props) {
  const [visible, setVisible] = useState(true);
  const { profile } = useAuth();

  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), 8000);
    return () => clearTimeout(timer);
  }, []);

  if (!visible) return null;

  const knowledgeLevel = profile?.knowledge_level ?? "beginner";
  const greetings: Record<string, string> = {
    beginner: `Watt now knows about your ${systemType || "rig"}${location ? ` in ${location}` : ""}. Ask me anything — I'll explain things in plain language.`,
    intermediate: `Your ${systemName || "rig"} is loaded. Watt can now give you contextual advice based on your ${systemType || "setup"} specs.`,
    advanced: `Watt's tracking your ${systemName || "rig"}. Ask technical questions — I know your voltage, type, and location.`,
  };

  return (
    <div
      className="rounded-xl border overflow-hidden mb-4"
      style={{ background: "color-mix(in srgb, var(--color-learn) 4%)", borderColor: "color-mix(in srgb, var(--color-learn) 15%)" }}
    >
      <div className="p-3 flex items-start gap-3">
        <div className="w-9 h-9 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-learn) 10%)" }}>
          <i className="ri-robot-2-line text-sm" style={{ color: "var(--color-learn)" }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold mb-0.5" style={{ color: "#1c2b1e" }}>Watt is ready</p>
          <p className="text-[11px] leading-snug" style={{ color: "#6b7c6e" }}>
            {greetings[knowledgeLevel as keyof typeof greetings] ?? greetings.beginner}
          </p>
        </div>
        <button onClick={() => { setVisible(false); onDismiss(); }} className="w-6 h-6 flex items-center justify-center rounded cursor-pointer flex-shrink-0" style={{ color: "#a0b0a4" }}>
          <i className="ri-close-line text-xs" />
        </button>
      </div>
    </div>
  );
}