import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface LegalCase {
  id: string;
  created_by: string;
  created_by_name?: string;
  target_user_id: string | null;
  target_user_name?: string;
  item_type: string;
  item_id: string;
  reason: string;
  status: "open" | "resolved" | "rejected";
  resolved_by: string | null;
  resolved_at: string | null;
  resolution_note: string | null;
  created_at: string;
  category?: string;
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

const CASE_CATEGORIES = [
  { value: "legal_threat", label: "Legal Threat", icon: "ri-scales-3-line", color: "var(--color-danger)" },
  { value: "ip_claim", label: "IP / Copyright Claim", icon: "ri-copyright-line", color: "var(--color-warning)" },
  { value: "complex_dispute", label: "Complex Dispute", icon: "ri-discuss-line", color: "#eab308" },
  { value: "policy_exception", label: "Policy Exception Request", icon: "ri-file-shield-2-line", color: "#8b5cf6" },
  { value: "data_request", label: "Data / Privacy Request", icon: "ri-lock-password-line", color: "#06b6d4" },
  { value: "other", label: "Other", icon: "ri-more-line", color: "#6b7280" },
];

function categoryMeta(cat?: string) {
  return CASE_CATEGORIES.find((c) => c.value === cat) ?? CASE_CATEGORIES[CASE_CATEGORIES.length - 1];
}

function daysSince(iso: string) {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
}

function CaseCard({
  item, onResolve, accent, border, text, textMuted, textFaint, cardBg, sidebarBg,
}: {
  item: LegalCase;
  onResolve: (id: string, status: "resolved" | "rejected", note: string, category: string) => void;
  accent: string; border: string; text: string; textMuted: string; textFaint: string; cardBg: string; sidebarBg: string;
}) {
  const [resolving, setResolving] = useState(false);
  const [note, setNote] = useState("");
  const [editCategory, setEditCategory] = useState(item.category ?? "other");
  const isOpen = item.status === "open";
  const age = daysSince(item.created_at);
  const meta = categoryMeta(item.category);

  return (
    <div
      className="rounded-2xl overflow-hidden"
      style={{
        border: `1px solid ${isOpen ? `${meta.color}35` : border}`,
        background: isOpen ? `${meta.color}04` : cardBg,
      }}
    >
      <div className="p-5">
        {/* Header row */}
        <div className="flex items-start justify-between gap-3 mb-3 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${meta.color}15` }}>
              <i className={`${meta.icon} text-sm`} style={{ color: meta.color }} />
            </div>
            <span className="text-xs font-bold" style={{ color: text }}>{meta.label}</span>
            <span
              className="text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-wide whitespace-nowrap"
              style={{
                background: isOpen ? "#ef444412" : "#22c55e12",
                border: `1px solid ${isOpen ? "#ef444425" : "#22c55e25"}`,
                color: isOpen ? "var(--color-danger)" : "#16a34a",
              }}
            >
              {item.status}
            </span>
            {age >= 3 && isOpen && (
              <span className="text-[9px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap" style={{ background: "#ef444412", color: "var(--color-danger)" }}>
                {age}d old — needs action
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 text-[10px]" style={{ color: textFaint }}>
            <span>Escalated by {item.created_by_name ?? "mod"}</span>
            <span>·</span>
            <span>{age === 0 ? "Today" : `${age}d ago`}</span>
          </div>
        </div>

        {/* Target user */}
        {item.target_user_name && (
          <div className="flex items-center gap-2 mb-3 px-3 py-2 rounded-lg" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
            <i className="ri-user-line text-xs" style={{ color: textMuted }} />
            <span className="text-xs" style={{ color: textMuted }}>Regarding user:</span>
            <span className="text-xs font-bold" style={{ color: text }}>{item.target_user_name}</span>
          </div>
        )}

        {/* Reason */}
        <p className="text-sm leading-relaxed mb-3" style={{ color: textMuted }}>{item.reason}</p>

        {/* Item type badge */}
        <div className="flex items-center gap-2 mb-3">
          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md" style={{ background: `${accent}10`, color: accent, border: `1px solid ${accent}20` }}>
            {item.item_type}
          </span>
        </div>

        {/* Resolution note (if resolved) */}
        {item.resolution_note && (
          <div className="rounded-xl p-3 mb-3" style={{ background: "#22c55e08", border: "1px solid #22c55e20" }}>
            <p className="text-[10px] font-bold text-[var(--color-success)] mb-1">Admin Resolution</p>
            <p className="text-xs" style={{ color: textMuted }}>{item.resolution_note}</p>
          </div>
        )}

        {/* Resolve controls */}
        {isOpen && (
          <div className="pt-3" style={{ borderTop: `1px solid ${border}` }}>
            {resolving ? (
              <div className="flex flex-col gap-3">
                {/* Category selector */}
                <div>
                  <p className="text-[10px] font-bold mb-1.5" style={{ color: textFaint }}>Case Category</p>
                  <div className="flex flex-wrap gap-1.5">
                    {CASE_CATEGORIES.map((cat) => (
                      <button
                        key={cat.value}
                        onClick={() => setEditCategory(cat.value)}
                        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[10px] font-semibold cursor-pointer whitespace-nowrap transition-all"
                        style={editCategory === cat.value
                          ? { background: `${cat.color}15`, border: `1px solid ${cat.color}35`, color: cat.color }
                          : { background: cardBg, border: `1px solid ${border}`, color: textMuted }
                        }
                      >
                        <i className={`${cat.icon} text-[10px]`} />
                        {cat.label}
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value.slice(0, 500))}
                  placeholder="Resolution note — what action was taken? (required for legal cases)"
                  rows={3}
                  className="w-full rounded-xl px-3 py-2.5 text-xs resize-none focus:outline-none"
                  style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }}
                />
                <div className="flex gap-2">
                  <button
                    onClick={() => { setResolving(false); setNote(""); }}
                    className="flex-1 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                    style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => onResolve(item.id, "rejected", note, editCategory)}
                    className="flex-1 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
                    style={{ background: "#f9731612", border: "1px solid #f9731625", color: "#d97706" }}
                  >
                    No Action Needed
                  </button>
                  <button
                    onClick={() => onResolve(item.id, "resolved", note, editCategory)}
                    className="flex-1 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                    style={{ background: "var(--color-success)" }}
                  >
                    Mark Resolved
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setResolving(true)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
                  style={{ background: `${accent}12`, border: `1px solid ${accent}25`, color: accent }}
                >
                  <i className="ri-check-line text-xs" />Take Action
                </button>
                <span className="text-[10px]" style={{ color: textFaint }}>Admin-only — not visible to mods</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function LegalDisputesTab({ accent, border, text, textMuted, textFaint, cardBg, sidebarBg }: Props) {
  const { user } = useAuth();
  const [cases, setCases] = useState<LegalCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"open" | "resolved" | "all">("open");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [showNewCase, setShowNewCase] = useState(false);
  const [newReason, setNewReason] = useState("");
  const [newCategory, setNewCategory] = useState("complex_dispute");
  const [newItemType, setNewItemType] = useState("user_dispute");
  const [submitting, setSubmitting] = useState(false);

  const fetchCases = useCallback(async () => {
    setLoading(true);
    let query = supabase
      .from("mod_escalations")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);

    if (filter !== "all") query = query.eq("status", filter);

    const { data } = await query;
    if (!data) { setCases([]); setLoading(false); return; }

    // Enrich with user names
    const creatorIds = [...new Set(data.map((e) => e.created_by).filter(Boolean))];
    const targetIds = [...new Set(data.map((e) => e.target_user_id).filter(Boolean))];
    const allIds = [...new Set([...creatorIds, ...targetIds])];

    const { data: profiles } = allIds.length > 0
      ? await supabase.from("profiles").select("id, display_name").in("id", allIds)
      : { data: [] };

    const nameMap = new Map<string, string>();
    (profiles ?? []).forEach((p) => nameMap.set(p.id, p.display_name ?? "Unknown"));

    const enriched = data.map((e) => ({
      ...e,
      created_by_name: nameMap.get(e.created_by) ?? "Unknown",
      target_user_name: e.target_user_id ? nameMap.get(e.target_user_id) : undefined,
    })) as LegalCase[];

    setCases(enriched);
    setLoading(false);
  }, [filter]);

  useEffect(() => { fetchCases(); }, [fetchCases]);

  const handleResolve = async (id: string, status: "resolved" | "rejected", note: string, category: string) => {
    if (!user) return;
    await supabase.from("mod_escalations").update({
      status,
      resolved_by: user.id,
      resolved_at: new Date().toISOString(),
      resolution_note: note || null,
    }).eq("id", id);
    await fetchCases();
  };

  const handleCreateCase = async () => {
    if (!user || !newReason.trim()) return;
    setSubmitting(true);
    await supabase.from("mod_escalations").insert({
      created_by: user.id,
      item_type: newItemType,
      item_id: crypto.randomUUID(),
      reason: newReason.trim(),
      status: "open",
      category: newCategory,
    });
    setNewReason("");
    setNewCategory("complex_dispute");
    setShowNewCase(false);
    setSubmitting(false);
    await fetchCases();
  };

  const filtered = categoryFilter === "all" ? cases : cases.filter((c) => c.category === categoryFilter || (!c.category && categoryFilter === "other"));
  const openCount = cases.filter((c) => c.status === "open").length;

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-lg font-extrabold" style={{ color: text }}>Legal &amp; Complex Disputes</h2>
          <p className="text-xs mt-0.5" style={{ color: textMuted }}>
            Admin-only. Legal threats, IP claims, complex disputes, policy exceptions, and data requests.
          </p>
        </div>
        <button
          onClick={() => setShowNewCase(!showNewCase)}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
          style={{ background: `${accent}12`, border: `1px solid ${accent}25`, color: accent }}
        >
          <i className="ri-add-line text-xs" />Log New Case
        </button>
      </div>

      {/* Policy note */}
      <div className="rounded-2xl p-4" style={{ background: "#ef444406", border: "1px solid #ef444420" }}>
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "#ef444415" }}>
            <i className="ri-scales-3-line text-sm text-[var(--color-danger)]" />
          </div>
          <div>
            <p className="text-xs font-bold mb-1" style={{ color: text }}>Admin-Only Scope</p>
            <p className="text-xs leading-relaxed" style={{ color: textMuted }}>
              This tab handles matters that require admin authority: legal threats, IP/copyright claims, complex multi-party disputes, policy exception requests, and GDPR/data requests.
              Mods escalate to this queue — admins make the final call. All actions are logged in the audit trail.
            </p>
          </div>
        </div>
      </div>

      {/* New case form */}
      {showNewCase && (
        <div className="rounded-2xl p-5" style={{ border: `1px solid ${accent}25`, background: `${accent}04` }}>
          <p className="text-sm font-bold mb-4" style={{ color: text }}>Log New Case</p>
          <div className="flex flex-col gap-3">
            <div>
              <p className="text-[10px] font-bold mb-1.5" style={{ color: textFaint }}>Case Category</p>
              <div className="flex flex-wrap gap-1.5">
                {CASE_CATEGORIES.map((cat) => (
                  <button
                    key={cat.value}
                    onClick={() => setNewCategory(cat.value)}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[10px] font-semibold cursor-pointer whitespace-nowrap transition-all"
                    style={newCategory === cat.value
                      ? { background: `${cat.color}15`, border: `1px solid ${cat.color}35`, color: cat.color }
                      : { background: cardBg, border: `1px solid ${border}`, color: textMuted }
                    }
                  >
                    <i className={`${cat.icon} text-[10px]`} />
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-[10px] font-bold mb-1.5" style={{ color: textFaint }}>Item Type</p>
              <select
                value={newItemType}
                onChange={(e) => setNewItemType(e.target.value)}
                className="w-full rounded-xl px-3 py-2 text-xs focus:outline-none"
                style={{ background: cardBg, border: `1px solid ${border}`, color: text }}
              >
                <option value="user_dispute">User Dispute</option>
                <option value="content_dispute">Content Dispute</option>
                <option value="legal_notice">Legal Notice</option>
                <option value="data_request">Data Request</option>
                <option value="policy_exception">Policy Exception</option>
                <option value="other">Other</option>
              </select>
            </div>
            <textarea
              value={newReason}
              onChange={(e) => setNewReason(e.target.value.slice(0, 500))}
              placeholder="Describe the case in detail — include any relevant context, parties involved, and what action may be needed..."
              rows={4}
              className="w-full rounded-xl px-3 py-2.5 text-xs resize-none focus:outline-none"
              style={{ background: cardBg, border: `1px solid ${border}`, color: text }}
            />
            <div className="flex gap-2">
              <button
                onClick={() => setShowNewCase(false)}
                className="flex-1 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}
              >
                Cancel
              </button>
              <button
                onClick={handleCreateCase}
                disabled={!newReason.trim() || submitting}
                className="flex-1 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-50"
                style={{ background: accent }}
              >
                {submitting ? "Logging..." : "Log Case"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Stats strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Open Cases", value: openCount, color: openCount > 0 ? "var(--color-danger)" : "var(--color-success)", icon: "ri-alarm-warning-line" },
          { label: "Total Cases", value: cases.length, color: accent, icon: "ri-file-list-3-line" },
          { label: "Resolved", value: cases.filter((c) => c.status === "resolved").length, color: "var(--color-success)", icon: "ri-checkbox-circle-line" },
          { label: "Avg Age (open)", value: openCount > 0 ? `${Math.round(cases.filter((c) => c.status === "open").reduce((s, c) => s + daysSince(c.created_at), 0) / openCount)}d` : "—", color: accent, icon: "ri-time-line" },
        ].map((s) => (
          <div key={s.label} className="rounded-xl p-4" style={{ background: cardBg, border: `1px solid ${border}` }}>
            <div className="flex items-center gap-2 mb-2">
              <div className="w-6 h-6 flex items-center justify-center rounded-md" style={{ background: `${s.color}12` }}>
                <i className={`${s.icon} text-xs`} style={{ color: s.color }} />
              </div>
            </div>
            <p className="text-xl font-black" style={{ color: s.color }}>{s.value}</p>
            <p className="text-[10px] mt-0.5" style={{ color: textMuted }}>{s.label}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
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
        <div className="flex gap-1.5 flex-wrap">
          <button
            onClick={() => setCategoryFilter("all")}
            className="px-2.5 py-1.5 rounded-lg text-[10px] font-semibold cursor-pointer whitespace-nowrap transition-all"
            style={categoryFilter === "all"
              ? { background: `${accent}15`, border: `1px solid ${accent}30`, color: accent }
              : { background: cardBg, border: `1px solid ${border}`, color: textMuted }
            }
          >
            All Types
          </button>
          {CASE_CATEGORIES.map((cat) => (
            <button
              key={cat.value}
              onClick={() => setCategoryFilter(cat.value)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-semibold cursor-pointer whitespace-nowrap transition-all"
              style={categoryFilter === cat.value
                ? { background: `${cat.color}15`, border: `1px solid ${cat.color}30`, color: cat.color }
                : { background: cardBg, border: `1px solid ${border}`, color: textMuted }
              }
            >
              <i className={`${cat.icon} text-[10px]`} />
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Cases list */}
      {loading ? (
        <div className="flex flex-col gap-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 rounded-2xl animate-pulse" style={{ background: sidebarBg }} />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center py-16 rounded-2xl" style={{ border: `1px solid ${border}`, background: sidebarBg }}>
          <div className="w-14 h-14 flex items-center justify-center rounded-2xl mb-4" style={{ background: `${accent}12`, border: `1px solid ${accent}20` }}>
            <i className="ri-scales-3-line text-2xl" style={{ color: accent }} />
          </div>
          <p className="font-bold text-sm mb-1" style={{ color: text }}>No cases found</p>
          <p className="text-xs" style={{ color: textMuted }}>
            {filter === "open" ? "No open legal or dispute cases. All clear." : "No cases match the current filter."}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((item) => (
            <CaseCard
              key={item.id}
              item={item}
              onResolve={handleResolve}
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
