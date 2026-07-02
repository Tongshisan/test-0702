/**
 * WattConversationHistoryPanel — Rig-scoped Watt thread history on Overview
 *
 * Fetches latest watt_threads scoped to the current rig and shows:
 * - Thread titles with message count
 * - Last message preview
 * - Quick jump to full Watt
 */

import { useWattThreads } from "@/hooks/useWattThreads";
import { useWatt } from "@/contexts/WattContext";
import { useState } from "react";

const P = {
  bg: "var(--color-card)",
  border: "var(--color-surface-border)",
  ink: "var(--color-ink)",
  inkMuted: "var(--color-ink-muted)",
  inkFaint: "var(--color-ink-faint)",
  a: "#b45309",
  aSoft: "rgba(180,83,9,0.06)",
  aText: "#92400e",
};

interface Props {
  systemId: string;
}

export default function WattConversationHistoryPanel({ systemId }: Props) {
  const { threads, loading } = useWattThreads(systemId, 5);
  const { openWatt } = useWatt();
  const [expanded, setExpanded] = useState(false);

  const visible = expanded ? threads : threads.slice(0, 3);

  return (
    <div className="rounded-2xl border p-4" style={{ background: P.bg, borderColor: P.border }}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${P.a}15` }}>
            <i className="ri-robot-line text-xs" style={{ color: P.aText }} />
          </div>
          <div>
            <p className="text-xs font-extrabold" style={{ color: P.ink }}>Watt Conversations</p>
            <p className="text-[9px]" style={{ color: P.inkFaint }}>{threads.length} threads about this rig</p>
          </div>
        </div>
        <button
          onClick={() => openWatt({ prefill: ``, page: "rig-hub" })}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap"
          style={{ background: `${P.a}12`, color: P.aText, border: `1px solid ${P.a}30` }}
        >
          <i className="ri-chat-new-line text-[9px]" />New chat
        </button>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-3">
          <i className="ri-loader-4-line animate-spin text-sm" style={{ color: P.inkFaint }} />
        </div>
      )}

      {!loading && threads.length === 0 && (
        <div className="flex flex-col items-center justify-center py-4 text-center">
          <i className="ri-robot-line text-lg mb-1.5" style={{ color: P.inkFaint }} />
          <p className="text-[11px] font-semibold mb-0.5" style={{ color: P.ink }}>No conversations yet</p>
          <p className="text-[10px] mb-2" style={{ color: P.inkMuted }}>Ask Watt about this rig — every question is saved.</p>
          <button
            onClick={() => openWatt({ prefill: `Tell me about my rig — what should I know?`, page: "rig-hub" })}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-[10px] font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: P.a }}
          >
            <i className="ri-chat-3-line text-[9px]" />Ask Watt
          </button>
        </div>
      )}

      <div className="flex flex-col gap-2">
        {visible.map((t) => (
          <button
            key={t.id}
            onClick={() => openWatt({ prefill: ``, page: "rig-hub" })}
            className="flex items-start gap-2.5 p-2.5 rounded-xl border text-left cursor-pointer transition-all w-full"
            style={{ background: t.isPinned ? `${P.a}06` : "var(--color-surface)", borderColor: t.isPinned ? `${P.a}25` : P.border }}
          >
            <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0 mt-0.5" style={{ background: `${P.a}12` }}>
              <i className="ri-chat-3-line text-[10px]" style={{ color: P.aText }} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <p className="text-[11px] font-bold truncate" style={{ color: P.ink }}>{t.title}</p>
                {t.isPinned && <i className="ri-pushpin-2-fill text-[8px]" style={{ color: P.aText }} />}
              </div>
              {t.lastMessagePreview && (
                <p className="text-[10px] mt-0.5 truncate" style={{ color: P.inkMuted }}>{t.lastMessagePreview}</p>
              )}
              <p className="text-[9px] mt-0.5" style={{ color: P.inkFaint }}>{t.messageCount} messages · {new Date(t.updatedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</p>
            </div>
            <i className="ri-arrow-right-line text-xs flex-shrink-0 mt-1" style={{ color: P.inkFaint }} />
          </button>
        ))}
      </div>

      {threads.length > 3 && !expanded && (
        <button
          onClick={() => setExpanded(true)}
          className="w-full text-center py-2 text-[10px] font-bold cursor-pointer"
          style={{ color: P.aText }}
        >
          Show {threads.length - 3} more threads
        </button>
      )}
    </div>
  );
}