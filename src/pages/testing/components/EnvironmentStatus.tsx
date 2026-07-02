import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface EnvStatus {
  id: string;
  name: string;
  current_version: string | null;
  deploy_branch: string | null;
  last_deployed_at: string | null;
  status: string;
  notes: string | null;
  updated_at: string;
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

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; icon: string }> = {
  healthy: { label: "Healthy", color: "var(--color-success)", bg: "color-mix(in srgb, var(--color-success) 10%, transparent)", icon: "ri-check-line" },
  degraded: { label: "Degraded", color: "var(--color-caution)", bg: "color-mix(in srgb, var(--color-caution) 10%, transparent)", icon: "ri-alert-line" },
  down: { label: "Down", color: "var(--color-danger)", bg: "color-mix(in srgb, var(--color-danger) 10%, transparent)", icon: "ri-close-circle-line" },
  maintenance: { label: "Maintenance", color: "#a78bfa", bg: "rgba(167,139,250,0.1)", icon: "ri-tools-line" },
};

export default function EnvironmentStatus({ accent, border, text, textMuted, textFaint, cardBg, sidebarBg }: Props) {
  const { profile } = useAuth();
  const [envs, setEnvs] = useState<EnvStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const isAdmin = profile?.role === "admin";

  const [editForm, setEditForm] = useState({ version: "", branch: "", status: "healthy", notes: "" });

  const fetchEnvs = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase.from("environment_status").select("*").order("name", { ascending: true });
    if (data) setEnvs(data as EnvStatus[]);
    setLoading(false);
  }, []);

  useEffect(() => { fetchEnvs(); }, [fetchEnvs]);

  const handleUpdate = async (id: string) => {
    if (!isAdmin) return;
    const { error } = await supabase.from("environment_status").update({
      current_version: editForm.version.trim() || null,
      deploy_branch: editForm.branch.trim() || null,
      status: editForm.status,
      notes: editForm.notes.trim() || null,
      updated_at: new Date().toISOString(),
    }).eq("id", id);
    if (error) { setToast("Failed to update"); setTimeout(() => setToast(null), 3000); return; }
    setEditing(null);
    fetchEnvs();
    setToast("Environment updated");
    setTimeout(() => setToast(null), 3000);
  };

  const startEdit = (env: EnvStatus) => {
    setEditForm({
      version: env.current_version ?? "",
      branch: env.deploy_branch ?? "",
      status: env.status,
      notes: env.notes ?? "",
    });
    setEditing(env.id);
  };

  const timeSince = (iso: string | null) => {
    if (!iso) return "Never";
    const diff = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    return `${days}d ago`;
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-lg font-extrabold" style={{ color: text }}>Environment Status</h2>
          <p className="text-xs mt-0.5" style={{ color: textMuted }}>Track deployment status across all environments</p>
        </div>
        <button onClick={fetchEnvs} disabled={loading} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap disabled:opacity-50" style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}>
          <i className={`ri-refresh-line text-xs ${loading ? "animate-spin" : ""}`} />Refresh
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="w-5 h-5 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {envs.map((env) => {
            const cfg = STATUS_CONFIG[env.status] ?? STATUS_CONFIG.healthy;
            const isEditing = editing === env.id;
            return (
              <div key={env.id} className="rounded-xl p-4 flex flex-col gap-3" style={{ background: cardBg, border: `1px solid ${border}` }}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: cfg.bg, border: `1px solid ${cfg.color}30` }}>
                      <i className={`${cfg.icon} text-sm`} style={{ color: cfg.color }} />
                    </div>
                    <div>
                      <p className="text-sm font-bold" style={{ color: text }}>{env.name}</p>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: cfg.bg, color: cfg.color }}>{cfg.label}</span>
                    </div>
                  </div>
                  {isAdmin && !isEditing && (
                    <button onClick={() => startEdit(env)} className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: textFaint }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = accent; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; }}>
                      <i className="ri-pencil-line text-xs" />
                    </button>
                  )}
                </div>

                {isEditing ? (
                  <div className="flex flex-col gap-2">
                    <input value={editForm.version} onChange={(e) => setEditForm((f) => ({ ...f, version: e.target.value }))} placeholder="Version" className="w-full rounded-lg px-2 py-1.5 text-xs focus:outline-none" style={{ border: `1px solid ${border}`, color: text, background: "#f8f6f1" }} />
                    <input value={editForm.branch} onChange={(e) => setEditForm((f) => ({ ...f, branch: e.target.value }))} placeholder="Branch" className="w-full rounded-lg px-2 py-1.5 text-xs focus:outline-none" style={{ border: `1px solid ${border}`, color: text, background: "#f8f6f1" }} />
                    <select value={editForm.status} onChange={(e) => setEditForm((f) => ({ ...f, status: e.target.value }))} className="w-full rounded-lg px-2 py-1.5 text-xs focus:outline-none" style={{ border: `1px solid ${border}`, color: text, background: "#f8f6f1" }}>
                      <option value="healthy">Healthy</option>
                      <option value="degraded">Degraded</option>
                      <option value="down">Down</option>
                      <option value="maintenance">Maintenance</option>
                    </select>
                    <textarea value={editForm.notes} onChange={(e) => setEditForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Notes..." rows={2} maxLength={200} className="w-full rounded-lg px-2 py-1.5 text-xs resize-none focus:outline-none" style={{ border: `1px solid ${border}`, color: text, background: "#f8f6f1" }} />
                    <div className="flex items-center gap-2">
                      <button onClick={() => handleUpdate(env.id)} className="flex-1 py-1.5 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: accent }}>Save</button>
                      <button onClick={() => setEditing(null)} className="flex-1 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap" style={{ border: `1px solid ${border}`, color: textMuted }}>Cancel</button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-col gap-1">
                      {env.current_version && (
                        <div className="flex items-center justify-between">
                          <span className="text-[10px]" style={{ color: textFaint }}>Version</span>
                          <span className="text-xs font-mono font-semibold" style={{ color: textMuted }}>{env.current_version}</span>
                        </div>
                      )}
                      {env.deploy_branch && (
                        <div className="flex items-center justify-between">
                          <span className="text-[10px]" style={{ color: textFaint }}>Branch</span>
                          <span className="text-xs font-mono font-semibold" style={{ color: textMuted }}>{env.deploy_branch}</span>
                        </div>
                      )}
                      <div className="flex items-center justify-between">
                        <span className="text-[10px]" style={{ color: textFaint }}>Last deployed</span>
                        <span className="text-xs" style={{ color: textMuted }}>{timeSince(env.last_deployed_at)}</span>
                      </div>
                    </div>
                    {env.notes && (
                      <p className="text-[10px] leading-relaxed rounded-lg p-2" style={{ color: textMuted, background: sidebarBg }}>{env.notes}</p>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 text-xs font-bold px-4 py-2.5 rounded-xl border bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)] border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] text-[var(--color-success)]">
          <i className="ri-check-line" />{toast}
        </div>
      )}
    </div>
  );
}