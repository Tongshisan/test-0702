import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface Escalation {
  id: string;
  created_by: string;
  created_by_name?: string;
  target_user_id: string | null;
  item_type: string;
  item_id: string;
  reason: string;
  status: "open" | "resolved" | "rejected";
  resolved_by: string | null;
  resolved_at: string | null;
  resolution_note: string | null;
  created_at: string;
}

interface Props {
  accent: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  cardBg: string;
  sidebarBg: string;
}

export default function EscalationPanel({ accent, border, text, textMuted, textFaint, cardBg, sidebarBg }: Props) {
  const { user, profile } = useAuth();
  const [escalations, setEscalations] = useState<Escalation[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "open" | "resolved">("open");

  const isAdmin = profile?.role === "admin";

  const fetchEscalations = useCallback(async () => {
    setLoading(true);
    const query = supabase
      .from("mod_escalations")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);

    const { data } = filter === "all" ? await query : await query.eq("status", filter);
    if (!data) { setEscalations([]); setLoading(false); return; }

    const creatorIds = [...new Set(data.map((e) => e.created_by))];
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, display_name")
      .in("id", creatorIds);

    const nameMap = new Map<string, string>();
    (profiles ?? []).forEach((p) => nameMap.set(p.id, p.display_name ?? "Unknown"));

    setEscalations(data.map((e) => ({ ...e, created_by_name: nameMap.get(e.created_by) ?? "Unknown" })) as Escalation[]);
    setLoading(false);
  }, [filter]);

  useEffect(() => { fetchEscalations(); }, [fetchEscalations]);

  const resolve = async (id: string, status: "resolved" | "rejected", note: string) => {
    if (!user) return;
    await supabase.from("mod_escalations").update({
      status,
      resolved_by: user.id,
      resolved_at: new Date().toISOString(),
      resolution_note: note,
    }).eq("id", id);
    await fetchEscalations();
  };

  const openCount = escalations.filter((e) => e.status === "open").length;

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <p className="text-sm font-bold" style={{ color: text }}>Escalation Queue</p>
          <p className="text-xs" style={{ color: textMuted }}>
            {openCount > 0 ? `${openCount} open escalation${openCount !== 1 ? "s" : ""} needing admin review` : "No open escalations"}
          </p>
          <div className="mt-2 flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: `${accent}08`, border: `1px solid ${accent}20` }}>
            <i className="ri-information-line text-xs" style={{ color: accent }} />
            <p className="text-[10px]" style={{ color: textMuted }}>
              Legal threats, IP claims, and complex disputes are handled in <strong>Admin Hub → Legal &amp; Disputes</strong>. Escalate those cases there.
            </p>
          </div>
        </div>
        <div className="flex gap-1.5">
          {(["open", "resolved", "all"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer capitalize whitespace-nowrap"
              style={filter === f
                ? { background: `${accent}15`, border: `1px solid ${accent}30`, color: accent }
                : { background: cardBg, border: `1px solid ${border}`, color: textMuted }
              }
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col gap-2">
          {[1, 2, 3].map((i) => <div key={i} className="h-20 rounded-xl animate-pulse" style={{ background: sidebarBg }} />)}
        </div>
      ) : escalations.length === 0 ? (
        <div className="flex flex-col items-center py-14 rounded-2xl" style={{ border: `1px solid ${border}`, background: sidebarBg }}>
          <div className="w-12 h-12 flex items-center justify-center rounded-xl mb-3" style={{ background: `${accent}12`, border: `1px solid ${accent}20` }}>
            <i className="ri-arrow-up-circle-line text-xl" style={{ color: accent }} />
          </div>
          <p className="font-semibold text-sm" style={{ color: textMuted }}>No escalations</p>
          <p className="text-xs mt-1" style={{ color: textFaint }}>Mods can escalate flags and posts from their respective tabs</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {escalations.map((e) => (
            <EscalationCard
              key={e.id}
              escalation={e}
              isAdmin={isAdmin}
              onResolve={resolve}
              accent={accent}
              border={border}
              text={text}
              textMuted={textMuted}
              textFaint={textFaint}
              cardBg={cardBg}
              sidebarBg={sidebarBg}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function EscalationCard({
  escalation, isAdmin, onResolve, accent, border, text, textMuted, textFaint, cardBg, sidebarBg,
}: {
  escalation: Escalation;
  isAdmin: boolean;
  onResolve: (id: string, status: "resolved" | "rejected", note: string) => void;
  accent: string; border: string; text: string; textMuted: string; textFaint: string; cardBg: string; sidebarBg: string;
}) {
  const [resolving, setResolving] = useState(false);
  const [resolutionNote, setResolutionNote] = useState("");

  const isOpen = escalation.status === "open";
  const daysOld = Math.floor((Date.now() - new Date(escalation.created_at).getTime()) / 86400000);

  return (
    <div
      className="rounded-xl overflow-hidden"
      style={{
        border: `1px solid ${isOpen ? "#ef444430" : border}`,
        background: isOpen ? "#ef444405" : cardBg,
      }}
    >
      <div className="p-4">
        <div className="flex items-start justify-between gap-3 mb-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className="text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-wide whitespace-nowrap"
              style={{
                background: isOpen ? "#ef444412" : "#22c55e12",
                border: `1px solid ${isOpen ? "#ef444425" : "#22c55e25"}`,
                color: isOpen ? "var(--color-danger)" : "#16a34a",
              }}
            >
              {escalation.status}
            </span>
            <span className="text-[10px] font-bold" style={{ color: textMuted }}>{escalation.item_type}</span>
            <span className="text-[9px]" style={{ color: textFaint }}>{daysOld === 0 ? "Today" : `${daysOld}d ago`}</span>
          </div>
          <span className="text-[9px]" style={{ color: textFaint }}>by {escalation.created_by_name}</span>
        </div>

        <p className="text-xs leading-relaxed mb-2" style={{ color: textMuted }}>{escalation.reason}</p>

        {escalation.resolution_note && (
          <div className="rounded-lg p-2.5 mb-2" style={{ background: "#22c55e08", border: "1px solid #22c55e20" }}>
            <p className="text-[10px] font-bold text-[var(--color-success)] mb-0.5">Resolution</p>
            <p className="text-[11px]" style={{ color: textMuted }}>{escalation.resolution_note}</p>
          </div>
        )}

        {isOpen && isAdmin && (
          <div className="flex flex-col gap-2 pt-2" style={{ borderTop: `1px solid ${border}` }}>
            {resolving ? (
              <>
                <textarea
                  value={resolutionNote}
                  onChange={(e) => setResolutionNote(e.target.value.slice(0, 200))}
                  placeholder="Resolution note (optional)..."
                  rows={2}
                  className="w-full rounded-lg px-3 py-2 text-xs resize-none focus:outline-none"
                  style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }}
                />
                <div className="flex gap-2">
                  <button
                    onClick={() => { setResolving(false); setResolutionNote(""); }}
                    className="flex-1 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
                    style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => onResolve(escalation.id, "rejected", resolutionNote)}
                    className="flex-1 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
                    style={{ background: "#f9731612", border: "1px solid #f9731625", color: "#d97706" }}
                  >
                    Send Back
                  </button>
                  <button
                    onClick={() => onResolve(escalation.id, "resolved", resolutionNote)}
                    className="flex-1 py-2 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                    style={{ background: "var(--color-success)" }}
                  >
                    Resolve
                  </button>
                </div>
              </>
            ) : (
              <button
                onClick={() => setResolving(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
                style={{ background: `${accent}12`, border: `1px solid ${accent}25`, color: accent }}
              >
                <i className="ri-check-line text-xs" />Resolve Escalation
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}