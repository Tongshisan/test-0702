import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

export type ReactionType = "helpful" | "insightful" | "funny" | "thanks";

export interface Reactions {
  helpful?: number;
  insightful?: number;
  funny?: number;
  thanks?: number;
}

const REACTION_CONFIG: { type: ReactionType; icon: string; label: string; color: string }[] = [
  { type: "helpful", icon: "ri-thumb-up-line", label: "Helpful", color: "#22c55e" },
  { type: "insightful", icon: "ri-lightbulb-line", label: "Insightful", color: "#f59e0b" },
  { type: "funny", icon: "ri-emotion-laugh-line", label: "Funny", color: "#f97316" },
  { type: "thanks", icon: "ri-heart-line", label: "Thanks", color: "#ec4899" },
];

interface Props {
  targetId: string;
  targetType: "question" | "answer";
  reactions: Reactions;
  onReacted?: (updated: Reactions) => void;
  compact?: boolean;
}

export default function ReactionBar({ targetId, targetType, reactions, onReacted, compact = false }: Props) {
  const { user } = useAuth();
  const [localReactions, setLocalReactions] = useState<Reactions>(reactions);
  const [myReaction, setMyReaction] = useState<ReactionType | null>(null);
  const [showPicker, setShowPicker] = useState(false);

  const totalReactions = Object.values(localReactions).reduce((sum, v) => sum + (v ?? 0), 0);

  const handleReact = async (type: ReactionType) => {
    if (!user || targetId.startsWith("seed-") || targetId.startsWith("ans-")) return;

    const prev = myReaction;
    const updated = { ...localReactions };

    // Remove previous reaction
    if (prev && prev !== type) {
      updated[prev] = Math.max(0, (updated[prev] ?? 0) - 1);
    }

    // Toggle current
    if (prev === type) {
      updated[type] = Math.max(0, (updated[type] ?? 0) - 1);
      setMyReaction(null);
    } else {
      updated[type] = (updated[type] ?? 0) + 1;
      setMyReaction(type);
    }

    setLocalReactions(updated);
    setShowPicker(false);

    const table = targetType === "question" ? "community_questions" : "community_answers";
    await supabase.from(table).update({ reactions: updated }).eq("id", targetId);
    onReacted?.(updated);
  };

  const topReactions = REACTION_CONFIG.filter((r) => (localReactions[r.type] ?? 0) > 0);

  if (compact) {
    return (
      <div className="relative flex items-center gap-1">
        {topReactions.map((r) => (
          <button
            key={r.type}
            onClick={() => handleReact(r.type)}
            className={`flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full border transition-all cursor-pointer whitespace-nowrap`}
            style={myReaction === r.type
              ? { borderColor: `${r.color}40`, background: `${r.color}12`, color: r.color }
              : { borderColor: "#d6cfc4", background: "#f8f6f1", color: "#6b7c6e" }}
          >
            <i className={`${r.icon} text-[10px]`} />
            <span>{localReactions[r.type]}</span>
          </button>
        ))}

        {user && (
          <div className="relative">
            <button
              onClick={() => setShowPicker((v) => !v)}
              className="flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full border transition-all cursor-pointer whitespace-nowrap"
              style={{ borderColor: "#d6cfc4", background: "#f8f6f1", color: "#a0b0a4" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "#6b7c6e"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "#a0b0a4"; }}
            >
              <i className="ri-add-line text-[10px]" />
              <i className="ri-emotion-line text-[10px]" />
            </button>
            {showPicker && (
              <div className="absolute bottom-full left-0 mb-1 flex gap-1 border rounded-xl p-1.5 z-50" style={{ background: "#ffffff", borderColor: "#d6cfc4", boxShadow: "0 4px 16px color-mix(in srgb, #0000.1)" }}>
                {REACTION_CONFIG.map((r) => (
                  <button
                    key={r.type}
                    onClick={() => handleReact(r.type)}
                    title={r.label}
                    className={`w-8 h-8 flex items-center justify-center rounded-lg transition-all cursor-pointer`}
                    style={myReaction === r.type ? { background: `${r.color}15` } : { background: "transparent" }}
                    onMouseEnter={(e) => { if (myReaction !== r.type) (e.currentTarget as HTMLElement).style.background = "#f0ece4"; }}
                    onMouseLeave={(e) => { if (myReaction !== r.type) (e.currentTarget as HTMLElement).style.background = "transparent"; }}
                  >
                    <i className={`${r.icon} text-base`} style={{ color: r.color }} />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="relative flex items-center gap-1.5 flex-wrap">
      {REACTION_CONFIG.map((r) => {
        const count = localReactions[r.type] ?? 0;
        const isActive = myReaction === r.type;
        return (
          <button
            key={r.type}
            onClick={() => handleReact(r.type)}
            disabled={!user}
            className={`flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border transition-all cursor-pointer whitespace-nowrap disabled:cursor-not-allowed`}
            style={isActive
              ? { borderColor: `${r.color}40`, background: `${r.color}12`, color: r.color }
              : count > 0
              ? { borderColor: "#d6cfc4", background: "#f8f6f1", color: "#6b7c6e" }
              : { borderColor: "#e0dbd0", background: "transparent", color: "#a0b0a4" }}
            onMouseEnter={(e) => { if (!isActive && user) { (e.currentTarget as HTMLElement).style.background = "#f0ece4"; (e.currentTarget as HTMLElement).style.borderColor = "#c8c0b4"; } }}
            onMouseLeave={(e) => { if (!isActive) { (e.currentTarget as HTMLElement).style.background = count > 0 ? "#f8f6f1" : "transparent"; (e.currentTarget as HTMLElement).style.borderColor = count > 0 ? "#d6cfc4" : "#e0dbd0"; } }}
          >
            <i className={`${r.icon} text-xs`} />
            <span className="text-[10px] font-semibold">{r.label}</span>
            {count > 0 && <span className="text-[10px] font-black">{count}</span>}
          </button>
        );
      })}
      {totalReactions === 0 && !user && (
        <span className="text-[10px] text-[#a0b0a4]">Sign in to react</span>
      )}
    </div>
  );
}
