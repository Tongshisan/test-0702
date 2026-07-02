/**
 * VerificationQueue — Admin/community reviewer queue for installer submissions.
 * Shows pending installers with verification criteria checklist.
 */

import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";

interface PendingInstaller {
  id: string;
  name: string;
  business_name: string | null;
  location: string;
  state: string | null;
  country: string;
  specialties: string[];
  contact_email: string | null;
  phone: string | null;
  website: string | null;
  submitted_by: string | null;
  verified_count: number;
  rating_avg: number;
  rating_count: number;
  created_at: string;
  is_active: boolean;
}

const CRITERIA = [
  { id: "has_contact", label: "Has valid contact info (email or phone)" },
  { id: "has_website", label: "Has website or social presence" },
  { id: "has_location", label: "Specific location provided (not just state)" },
  { id: "has_specialty", label: "Lists at least one specialty" },
  { id: "has_reviews", label: "Has community reviews or verifications" },
];

export default function VerificationQueue() {
  const [pending, setPending] = useState<PendingInstaller[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<PendingInstaller | null>(null);
  const [criteriaMet, setCriteriaMet] = useState<Record<string, boolean>>();
  const [note, setNote] = useState("");
  const [processing, setProcessing] = useState(false);
  const [stats, setStats] = useState({ total: 0, verified: 0, pending: 0, rejected: 0 });

  const loadPending = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("community_installers")
      .select("*")
      .eq("is_verified", false)
      .eq("is_active", true)
      .order("created_at", { ascending: false });

    if (!error && data) {
      setPending(data as PendingInstaller[]);
    }

    // Load stats
    const { count: total } = await supabase.from("community_installers").select("*", { count: "exact", head: true });
    const { count: verified } = await supabase.from("community_installers").select("*", { count: "exact", head: true }).eq("is_verified", true);
    const { count: rejected } = await supabase.from("community_installers").select("*", { count: "exact", head: true }).eq("is_active", false);
    setStats({
      total: total ?? 0,
      verified: verified ?? 0,
      pending: data?.length ?? 0,
      rejected: rejected ?? 0,
    });

    setLoading(false);
  }, []);

  useEffect(() => { loadPending(); }, [loadPending]);

  const handleVerify = async (installerId: string) => {
    setProcessing(true);
    await supabase
      .from("community_installers")
      .update({ is_verified: true, verified_at: new Date().toISOString(), verified_by_note: note || null })
      .eq("id", installerId);
    setSelected(null);
    setCriteriaMet({});
    setNote("");
    await loadPending();
    setProcessing(false);
  };

  const handleReject = async (installerId: string) => {
    setProcessing(true);
    await supabase
      .from("community_installers")
      .update({ is_active: false, rejected_at: new Date().toISOString(), rejected_reason: note || null })
      .eq("id", installerId);
    setSelected(null);
    setCriteriaMet({});
    setNote("");
    await loadPending();
    setProcessing(false);
  };

  const criteriaScore = Object.values(criteriaMet).filter(Boolean).length;
  const criteriaTotal = CRITERIA.length;

  return (
    <div className="flex flex-col gap-5">
      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Total", value: stats.total, color: "#7a8a7c" },
          { label: "Verified", value: stats.verified, color: "var(--color-success)" },
          { label: "Pending", value: stats.pending, color: "var(--color-warning)" },
          { label: "Rejected", value: stats.rejected, color: "#f43f5e" },
        ].map((s) => (
          <div key={s.label} className="flex flex-col gap-1 p-4 rounded-2xl border" style={{ background: "#fff", borderColor: "#e8e3da" }}>
            <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "#a0b0a4" }}>{s.label}</span>
            <span className="text-2xl font-black" style={{ color: s.color }}>{s.value}</span>
          </div>
        ))}
      </div>

      {/* Queue */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "#fff", border: "1px solid #e0dbd0" }}>
        <div className="px-5 py-4 border-b flex items-center gap-2.5" style={{ borderColor: "#f0ece4", background: "#faf8f4" }}>
          <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "rgba(249,115,22,0.1)", border: "1px solid rgba(249,115,22,0.2)" }}>
            <i className="ri-shield-check-line text-sm" style={{ color: "var(--color-warning)" }} />
          </div>
          <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Pending Verification ({pending.length})</p>
        </div>

        <div className="p-5 flex flex-col gap-3">
          {loading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-20 rounded-xl animate-pulse" style={{ background: "#f0ece4" }} />
            ))
          ) : pending.length === 0 ? (
            <div className="text-center py-10">
              <div className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-3" style={{ background: "#dcfce7" }}>
                <i className="ri-check-double-line text-2xl" style={{ color: "var(--color-success)" }} />
              </div>
              <p className="text-sm font-bold" style={{ color: "var(--color-success)" }}>Queue is clear</p>
              <p className="text-xs mt-1" style={{ color: "#9a9a8a" }}>All installer submissions have been reviewed.</p>
            </div>
          ) : (
            pending.map((installer) => (
              <div
                key={installer.id}
                onClick={() => { setSelected(installer); setCriteriaMet({}); setNote(""); }}
                className="flex items-start gap-4 p-4 rounded-xl border cursor-pointer transition-all"
                style={selected?.id === installer.id
                  ? { background: "rgba(249,115,22,0.04)", borderColor: "rgba(249,115,22,0.3)" }
                  : { background: "#faf8f4", borderColor: "#e8e3da" }
                }
              >
                <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0 font-black text-lg text-white" style={{ background: "var(--color-learn)" }}>
                  {installer.name[0].toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{installer.name}</p>
                    {installer.business_name && (
                      <span className="text-[10px]" style={{ color: "#9a9a8a" }}>· {installer.business_name}</span>
                    )}
                  </div>
                  <p className="text-xs mt-0.5" style={{ color: "#9a9a8a" }}>
                    {installer.location}, {installer.state ?? installer.country}
                  </p>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {installer.specialties.slice(0, 4).map((s) => (
                      <span key={s} className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "#f0ece4", color: "#6b7c6e" }}>
                        {s}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center gap-3 mt-2 text-[10px]" style={{ color: "#9a9a8a" }}>
                    {installer.contact_email && <span><i className="ri-mail-line mr-0.5" />Email</span>}
                    {installer.phone && <span><i className="ri-phone-line mr-0.5" />Phone</span>}
                    {installer.website && <span><i className="ri-global-line mr-0.5" />Website</span>}
                  </div>
                </div>
                <span className="text-[10px] font-bold px-2 py-1 rounded-full flex-shrink-0" style={{ background: "#fef3c7", color: "#92400e" }}>
                  Pending
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Detail panel for selected installer */}
      {selected && (
        <div className="rounded-2xl overflow-hidden" style={{ background: "#fff", border: "1px solid #e0dbd0" }}>
          <div className="px-5 py-4 border-b flex items-center justify-between" style={{ borderColor: "#f0ece4", background: "#faf8f4" }}>
            <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Review: {selected.name}</p>
            <button onClick={() => setSelected(null)} className="w-7 h-7 flex items-center justify-center rounded-full cursor-pointer" style={{ color: "#7a8a7c" }}>
              <i className="ri-close-line text-sm" />
            </button>
          </div>
          <div className="p-5 flex flex-col gap-4">
            {/* Verification criteria */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Verification Criteria</p>
                <span className="text-xs font-bold" style={{ color: criteriaScore >= 4 ? "var(--color-success)" : criteriaScore >= 2 ? "var(--color-warning)" : "#f43f5e" }}>
                  {criteriaScore}/{criteriaTotal} met
                </span>
              </div>
              <div className="flex flex-col gap-2">
                {CRITERIA.map((c) => {
                  let autoChecked = false;
                  if (c.id === "has_contact") autoChecked = !!(selected.contact_email || selected.phone);
                  if (c.id === "has_website") autoChecked = !!selected.website;
                  if (c.id === "has_location") autoChecked = selected.location.length > 3 && selected.location !== selected.state;
                  if (c.id === "has_specialty") autoChecked = selected.specialties.length > 0;
                  if (c.id === "has_reviews") autoChecked = selected.rating_count > 0 || selected.verified_count > 0;

                  const isChecked = criteriaMet[c.id] ?? autoChecked;

                  return (
                    <button
                      key={c.id}
                      onClick={() => setCriteriaMet((prev) => ({ ...prev, [c.id]: !isChecked }))}
                      className="flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all text-left"
                      style={isChecked
                        ? { background: "rgba(34,197,94,0.06)", borderColor: "rgba(34,197,94,0.2)" }
                        : { background: "#faf8f4", borderColor: "#e8e3da" }
                      }
                    >
                      <div
                        className="w-5 h-5 flex items-center justify-center rounded flex-shrink-0 mt-0.5"
                        style={isChecked
                          ? { background: "var(--color-success)", border: "1px solid #22c55e" }
                          : { background: "#fff", border: "1px solid #d0c8c0" }
                        }
                      >
                        {isChecked && <i className="ri-check-line text-[10px] text-white" />}
                      </div>
                      <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>{c.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Notes */}
            <div>
              <label className="text-[10px] font-black uppercase tracking-widest mb-2 block" style={{ color: "var(--color-ink-faint)" }}>Review Note</label>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Add a note about this installer..."
                rows={3}
                maxLength={500}
                className="w-full px-4 py-3 rounded-xl text-sm border outline-none resize-none"
                style={{ background: "#faf8f4", borderColor: "#d6cfc4", color: "#1c2b1e" }}
              />
              <p className="text-[10px] mt-1 text-right" style={{ color: "#9a9a8a" }}>{note.length}/500</p>
            </div>

            {/* Actions */}
            <div className="flex gap-3">
              <button
                onClick={() => handleReject(selected.id)}
                disabled={processing}
                className="flex-1 py-3 rounded-xl text-sm font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap"
                style={{ background: "#fee2e2", color: "#f43f5e", border: "1px solid #fecaca" }}
              >
                {processing ? "Processing..." : "Reject"}
              </button>
              <button
                onClick={() => handleVerify(selected.id)}
                disabled={processing || criteriaScore < 3}
                className="flex-1 py-3 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-50 whitespace-nowrap"
                style={{ background: "var(--color-success)" }}
              >
                {processing ? "Processing..." : "Verify Installer"}
              </button>
            </div>

            {criteriaScore < 3 && (
              <p className="text-[10px] text-center" style={{ color: "var(--color-warning)" }}>
                At least 3 criteria must be met to verify. Review the checklist above.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}