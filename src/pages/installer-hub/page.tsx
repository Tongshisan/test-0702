import { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import PageShell from "@/components/feature/PageShell";
import { ContentHero } from "@/components/feature/HeroShell";
import PageSEO from "@/components/base/PageSEO";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import InstallerCard, { type Installer } from "@/pages/installer-finder/components/InstallerCard";
import SubmitInstallerModal from "@/pages/installer-finder/components/SubmitInstallerModal";
import { useToast } from "@/contexts/ToastContext";
import { useUserTier } from "@/hooks/useUserTier";

// ── Types ─────────────────────────────────────────────────────────────────────

type HubTab = "find" | "tools" | "join" | "integrations";

interface InstallerClient {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  location: string | null;
  system_type: string;
  voltage: number;
  status: "quoting" | "in_progress" | "completed" | "warranty";
  total_quote: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

const STATUS_META = {
  quoting:     { label: "Quoting",     color: "var(--color-warning)", bg: "rgba(249,115,22,0.1)" },
  in_progress: { label: "In Progress", color: "var(--color-success)", bg: "rgba(34,197,94,0.1)" },
  completed:   { label: "Completed",   color: "#6b7c6e", bg: "rgba(107,124,110,0.1)" },
  warranty:    { label: "Warranty",    color: "#8b5cf6", bg: "rgba(139,92,246,0.1)" },
};

const SYSTEM_TYPES = ["van", "cabin", "rv", "marine", "ute", "shed", "other"];

// ── Seed installers ───────────────────────────────────────────────────────────

const SEED_INSTALLERS: Installer[] = [
  { id: "s1", name: "Marcus Thompson", business_name: "SolarPro QLD", location: "Brisbane", state: "QLD", country: "AU", lat: -27.47, lng: 153.02, specialties: ["Van / Caravan", "Victron"], contact_email: null, phone: null, website: null, contact_url: null, verified_count: 14, rating_avg: 4.8, rating_count: 11, is_verified: true, created_at: new Date(Date.now() - 86400000 * 60).toISOString() },
  { id: "s2", name: "Sarah Kowalski", business_name: "Off-Grid Systems VIC", location: "Melbourne", state: "VIC", country: "AU", lat: -37.81, lng: 144.96, specialties: ["Cabin / Off-Grid", "Residential", "Victron"], contact_email: null, phone: null, website: null, contact_url: null, verified_count: 22, rating_avg: 4.9, rating_count: 18, is_verified: true, created_at: new Date(Date.now() - 86400000 * 90).toISOString() },
  { id: "s3", name: "Dave Richardson", business_name: "Caravan Solar NSW", location: "Sydney", state: "NSW", country: "AU", lat: -33.87, lng: 151.21, specialties: ["Van / Caravan", "Marine", "Redarc"], contact_email: null, phone: null, website: null, contact_url: null, verified_count: 8, rating_avg: 4.6, rating_count: 7, is_verified: true, created_at: new Date(Date.now() - 86400000 * 45).toISOString() },
  { id: "s4", name: "Priya Nair", business_name: "WA Solar Installs", location: "Perth", state: "WA", country: "AU", lat: -31.95, lng: 115.86, specialties: ["Residential", "Cabin / Off-Grid", "Commercial"], contact_email: null, phone: null, website: null, contact_url: null, verified_count: 31, rating_avg: 4.7, rating_count: 24, is_verified: true, created_at: new Date(Date.now() - 86400000 * 120).toISOString() },
  { id: "s5", name: "Emma Walsh", business_name: "Outback Solar NT", location: "Darwin", state: "NT", country: "AU", lat: -12.46, lng: 130.84, specialties: ["Cabin / Off-Grid", "Commercial", "Victron"], contact_email: null, phone: null, website: null, contact_url: null, verified_count: 17, rating_avg: 4.9, rating_count: 13, is_verified: true, created_at: new Date(Date.now() - 86400000 * 75).toISOString() },
  { id: "s6", name: "Tom Nguyen", business_name: "Marine Solar SA", location: "Adelaide", state: "SA", country: "AU", lat: -34.93, lng: 138.60, specialties: ["Marine", "Van / Caravan"], contact_email: null, phone: null, website: null, contact_url: null, verified_count: 5, rating_avg: 4.5, rating_count: 4, is_verified: false, created_at: new Date(Date.now() - 86400000 * 20).toISOString() },
];

const AU_STATES = ["All States", "ACT", "NSW", "NT", "QLD", "SA", "TAS", "VIC", "WA"];
const SPECIALTY_FILTERS = ["All", "Van / Caravan", "Marine", "Cabin / Off-Grid", "Residential", "Commercial", "Victron", "Redarc"];

// ── Find Tab ──────────────────────────────────────────────────────────────────

function FindTab() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [installers, setInstallers] = useState<Installer[]>([]);
  const [loading, setLoading] = useState(true);
  const [stateFilter, setStateFilter] = useState("All States");
  const [specialtyFilter, setSpecialtyFilter] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [submitOpen, setSubmitOpen] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);

  useEffect(() => {
    supabase.from("community_installers").select("*").eq("is_active", true).order("verified_count", { ascending: false })
      .then(({ data }) => { setInstallers((data as Installer[]) ?? []); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const display = (installers.length > 0 ? installers : SEED_INSTALLERS).filter((inst) => {
    if (stateFilter !== "All States" && inst.state !== stateFilter) return false;
    if (specialtyFilter !== "All" && !inst.specialties.includes(specialtyFilter)) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return inst.name.toLowerCase().includes(q) || (inst.business_name ?? "").toLowerCase().includes(q) || inst.location.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div>
      {submitSuccess && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-xl mb-4" style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.2)" }}>
          <i className="ri-checkbox-circle-fill text-[var(--color-success)]" />
          <p className="text-sm text-stone-700">Thanks! Your installer recommendation is under review.</p>
        </div>
      )}

      {/* Search + filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <div className="relative flex-1">
          <i className="ri-search-line absolute left-3.5 top-1/2 -translate-y-1/2 text-sm" style={{ color: "#9aab9d" }} />
          <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search by name, location, or specialty..." className="w-full pl-9 pr-4 py-3 rounded-xl text-sm focus:outline-none" style={{ background: "#fff", border: "1px solid #e0dbd0", color: "#1c2b1e" }} />
        </div>
        <select value={stateFilter} onChange={(e) => setStateFilter(e.target.value)} className="px-4 py-3 rounded-xl text-sm focus:outline-none cursor-pointer" style={{ background: "#fff", border: "1px solid #e0dbd0", color: "#1c2b1e" }}>
          {AU_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <button onClick={() => { if (!user) { navigate("/auth?returnTo=/installer-hub"); return; } setSubmitOpen(true); }} className="flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-learn)" }}>
          <i className="ri-add-line" />Recommend
        </button>
      </div>

      <div className="flex flex-wrap gap-2 mb-5">
        {SPECIALTY_FILTERS.map((s) => (
          <button key={s} onClick={() => setSpecialtyFilter(s)} className="text-xs px-3 py-1.5 rounded-full transition-all cursor-pointer whitespace-nowrap" style={specialtyFilter === s ? { background: "color-mix(in srgb, var(--color-learn) 12%, transparent)", color: "var(--color-learn)", border: "1px solid color-mix(in srgb, var(--color-learn) 30%, transparent)", fontWeight: 700 } : { background: "#f0ece4", color: "#6b7c6e", border: "1px solid #e0dbd0" }}>
            {s}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex flex-col gap-4">{[1, 2, 3].map((i) => <div key={i} className="h-36 rounded-2xl animate-pulse" style={{ background: "#e0dbd0" }} />)}</div>
      ) : display.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center rounded-2xl" style={{ border: "2px dashed #e0dbd0" }}>
          <i className="ri-map-pin-user-line text-3xl mb-3" style={{ color: "#c0c8c2" }} />
          <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>No installers found</p>
          <p className="text-xs mb-4" style={{ color: "#9a9a8a" }}>Try adjusting your filters or recommend an installer.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {display.map((inst) => <InstallerCard key={inst.id} installer={inst} />)}
        </div>
      )}

      <SubmitInstallerModal open={submitOpen} onClose={() => setSubmitOpen(false)} onSubmitted={() => { setSubmitSuccess(true); setTimeout(() => setSubmitSuccess(false), 5000); }} />
    </div>
  );
}

// ── Tools Tab (Client CRM) ────────────────────────────────────────────────────

function ClientCard({ client, onEdit, onDelete }: { client: InstallerClient; onEdit: (c: InstallerClient) => void; onDelete: (id: string) => void }) {
  const status = STATUS_META[client.status];
  const [confirmDelete, setConfirmDelete] = useState(false);
  return (
    <div className="rounded-2xl border p-4 flex flex-col gap-3" style={{ background: "#fff", borderColor: "#e8e3da" }}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{client.name}</p>
          {client.location && <p className="text-[10px] mt-0.5" style={{ color: "#9a9a8a" }}><i className="ri-map-pin-line mr-0.5" />{client.location}</p>}
        </div>
        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold flex-shrink-0" style={{ background: status.bg, color: status.color }}>{status.label}</span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {[
          { label: "Type", value: client.system_type },
          { label: "Voltage", value: `${client.voltage}V` },
          { label: "Quote", value: client.total_quote ? `$${client.total_quote.toLocaleString()}` : "—" },
        ].map((s) => (
          <div key={s.label} className="rounded-lg p-2 text-center" style={{ background: "#faf8f4" }}>
            <p className="text-[9px] uppercase tracking-wider" style={{ color: "#a0a89e" }}>{s.label}</p>
            <p className="text-xs font-bold capitalize" style={{ color: "var(--color-ink)" }}>{s.value}</p>
          </div>
        ))}
      </div>
      {client.notes && <p className="text-[11px] leading-relaxed line-clamp-2" style={{ color: "var(--color-ink-muted)" }}>{client.notes}</p>}
      <div className="flex items-center gap-2 pt-2 border-t" style={{ borderColor: "#f0ece4" }}>
        {client.email && <a href={`mailto:${client.email}`} className="flex items-center gap-1 text-[10px] font-semibold" style={{ color: "var(--color-ink-muted)" }}><i className="ri-mail-line text-[10px]" />{client.email}</a>}
        <div className="ml-auto flex items-center gap-1.5">
          <button onClick={() => onEdit(client)} className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap" style={{ background: "#f0ece4", color: "#6b7c6e" }}><i className="ri-edit-line text-[9px]" />Edit</button>
          {!confirmDelete ? (
            <button onClick={() => setConfirmDelete(true)} className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap" style={{ background: "rgba(239,68,68,0.08)", color: "var(--color-danger)" }}><i className="ri-delete-bin-line text-[9px]" />Delete</button>
          ) : (
            <div className="flex items-center gap-1.5">
              <span className="text-[9px] font-bold" style={{ color: "var(--color-danger)" }}>Sure?</span>
              <button onClick={() => { onDelete(client.id); setConfirmDelete(false); }} className="px-2 py-1 rounded-lg text-[9px] font-bold text-white cursor-pointer" style={{ background: "var(--color-danger)" }}>Yes</button>
              <button onClick={() => setConfirmDelete(false)} className="px-2 py-1 rounded-lg text-[9px] cursor-pointer" style={{ background: "#f0ece4", color: "#6b7c6e" }}>No</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ClientModal({ client, onSave, onClose }: { client: InstallerClient | null; onSave: (data: Partial<InstallerClient>) => Promise<void>; onClose: () => void }) {
  const [form, setForm] = useState({ name: client?.name ?? "", email: client?.email ?? "", phone: client?.phone ?? "", location: client?.location ?? "", system_type: client?.system_type ?? "van", voltage: client?.voltage ?? 12, status: (client?.status ?? "quoting") as InstallerClient["status"], total_quote: client?.total_quote?.toString() ?? "", notes: client?.notes ?? "" });
  const [saving, setSaving] = useState(false);
  const handleSave = async () => {
    if (!form.name.trim()) return;
    setSaving(true);
    await onSave({ ...(client?.id ? { id: client.id } : {}), name: form.name.trim(), email: form.email.trim() || null, phone: form.phone.trim() || null, location: form.location.trim() || null, system_type: form.system_type, voltage: form.voltage, status: form.status, total_quote: form.total_quote ? parseFloat(form.total_quote) : null, notes: form.notes.trim() || null });
    setSaving(false);
    onClose();
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "color-mix(in srgb, #0000.5)", backdropFilter: "blur(6px)" }} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="w-full max-w-lg rounded-3xl overflow-hidden" style={{ background: "#fff", maxHeight: "90vh", overflowY: "auto" }}>
        <div className="flex items-center justify-between px-6 py-4 border-b" style={{ borderColor: "#f0ece4" }}>
          <p className="text-base font-black" style={{ color: "var(--color-ink)" }}>{client ? "Edit Client" : "New Client"}</p>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full cursor-pointer" style={{ background: "#f0ece4" }}><i className="ri-close-line text-sm" style={{ color: "var(--color-ink-muted)" }} /></button>
        </div>
        <div className="p-6 flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="block text-[10px] font-bold mb-1" style={{ color: "var(--color-ink-muted)" }}>Client Name *</label>
              <input type="text" value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} className="w-full px-3 py-2.5 rounded-xl text-sm border focus:outline-none" style={{ borderColor: "#e8e3da", background: "#faf8f4" }} placeholder="e.g. John Smith" />
            </div>
            <div>
              <label className="block text-[10px] font-bold mb-1" style={{ color: "var(--color-ink-muted)" }}>Email</label>
              <input type="email" name="email" value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))} className="w-full px-3 py-2.5 rounded-xl text-sm border focus:outline-none" style={{ borderColor: "#e8e3da", background: "#faf8f4" }} placeholder="john@example.com" />
            </div>
            <div>
              <label className="block text-[10px] font-bold mb-1" style={{ color: "var(--color-ink-muted)" }}>Phone</label>
              <input type="tel" value={form.phone} onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))} className="w-full px-3 py-2.5 rounded-xl text-sm border focus:outline-none" style={{ borderColor: "#e8e3da", background: "#faf8f4" }} placeholder="+61 400 000 000" />
            </div>
            <div>
              <label className="block text-[10px] font-bold mb-1" style={{ color: "var(--color-ink-muted)" }}>Location</label>
              <input type="text" value={form.location} onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))} className="w-full px-3 py-2.5 rounded-xl text-sm border focus:outline-none" style={{ borderColor: "#e8e3da", background: "#faf8f4" }} placeholder="Perth, WA" />
            </div>
            <div>
              <label className="block text-[10px] font-bold mb-1" style={{ color: "var(--color-ink-muted)" }}>Quote ($)</label>
              <input type="number" value={form.total_quote} onChange={(e) => setForm((p) => ({ ...p, total_quote: e.target.value }))} className="w-full px-3 py-2.5 rounded-xl text-sm border focus:outline-none" style={{ borderColor: "#e8e3da", background: "#faf8f4" }} placeholder="3500" />
            </div>
            <div>
              <label className="block text-[10px] font-bold mb-1" style={{ color: "var(--color-ink-muted)" }}>System Type</label>
              <select value={form.system_type} onChange={(e) => setForm((p) => ({ ...p, system_type: e.target.value }))} className="w-full px-3 py-2.5 rounded-xl text-sm border focus:outline-none cursor-pointer capitalize" style={{ borderColor: "#e8e3da", background: "#faf8f4" }}>
                {SYSTEM_TYPES.map((t) => <option key={t} value={t} className="capitalize">{t}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold mb-1" style={{ color: "var(--color-ink-muted)" }}>Voltage</label>
              <select value={form.voltage} onChange={(e) => setForm((p) => ({ ...p, voltage: parseInt(e.target.value) }))} className="w-full px-3 py-2.5 rounded-xl text-sm border focus:outline-none cursor-pointer" style={{ borderColor: "#e8e3da", background: "#faf8f4" }}>
                {[12, 24, 48].map((v) => <option key={v} value={v}>{v}V</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold mb-1" style={{ color: "var(--color-ink-muted)" }}>Status</label>
              <select value={form.status} onChange={(e) => setForm((p) => ({ ...p, status: e.target.value as InstallerClient["status"] }))} className="w-full px-3 py-2.5 rounded-xl text-sm border focus:outline-none cursor-pointer" style={{ borderColor: "#e8e3da", background: "#faf8f4" }}>
                {Object.entries(STATUS_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </div>
            <div className="col-span-2">
              <label className="block text-[10px] font-bold mb-1" style={{ color: "var(--color-ink-muted)" }}>Notes</label>
              <textarea value={form.notes} onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))} rows={3} maxLength={500} className="w-full px-3 py-2.5 rounded-xl text-sm border focus:outline-none resize-none" style={{ borderColor: "#e8e3da", background: "#faf8f4" }} placeholder="Build notes, special requirements, warranty info..." />
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <button onClick={onClose} className="flex-1 py-3 rounded-xl text-sm font-semibold cursor-pointer" style={{ background: "#f0ece4", color: "#6b7c6e" }}>Cancel</button>
            <button onClick={handleSave} disabled={!form.name.trim() || saving} className="flex-1 py-3 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-40" style={{ background: "var(--color-learn)" }}>
              {saving ? "Saving..." : client ? "Update Client" : "Add Client"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ToolsTab() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [clients, setClients] = useState<InstallerClient[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editClient, setEditClient] = useState<InstallerClient | null>(null);
  const [filterStatus, setFilterStatus] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  const loadClients = async () => {
    if (!user) { setLoading(false); return; }
    setLoading(true);
    const { data } = await supabase.from("installer_clients").select("*").eq("installer_id", user.id).order("updated_at", { ascending: false });
    setClients((data as InstallerClient[]) ?? []);
    setLoading(false);
  };

  useEffect(() => { loadClients(); }, [user?.id]);

  const handleSave = async (data: Partial<InstallerClient>) => {
    if (!user) return;
    const now = new Date().toISOString();
    if (data.id) {
      await supabase.from("installer_clients").update({ ...data, updated_at: now }).eq("id", data.id).eq("installer_id", user.id);
      showToast("Client updated", "success");
    } else {
      await supabase.from("installer_clients").insert({ ...data, installer_id: user.id, created_at: now, updated_at: now });
      showToast("Client added", "success");
    }
    await loadClients();
  };

  const handleDelete = async (id: string) => {
    await supabase.from("installer_clients").delete().eq("id", id).eq("installer_id", user!.id);
    showToast("Client removed", "success");
    setClients((prev) => prev.filter((c) => c.id !== id));
  };

  return (
    <div>
      {/* Coming Soon Banner */}
      <div className="flex items-start gap-3 px-4 py-3.5 rounded-xl mb-6" style={{ background: "rgba(249,115,22,0.06)", border: "1px solid rgba(249,115,22,0.2)" }}>
        <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(249,115,22,0.12)" }}>
          <i className="ri-time-line text-sm" style={{ color: "var(--color-warning)" }} />
        </div>
        <div>
          <p className="text-sm font-bold" style={{ color: "#1c2b1e" }}>Installer Client Tools — Coming Soon</p>
          <p className="text-xs mt-0.5 leading-relaxed" style={{ color: "#6b7c6e" }}>
            Full client management, quote tracking, and job status tools are in development. You can preview the interface below — data will be saved when this feature launches.
          </p>
        </div>
      </div>

      {!user ? (
        <div className="flex flex-col items-center justify-center py-16 text-center rounded-2xl" style={{ border: "2px dashed #e0dbd0" }}>
          <i className="ri-lock-line text-3xl mb-3" style={{ color: "#c0c8c2" }} />
          <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Sign in to access client tools</p>
          <p className="text-xs mb-4" style={{ color: "#9a9a8a" }}>Manage your installer clients, quotes, and job status.</p>
          <button onClick={() => navigate("/auth?returnTo=/installer-hub?tab=tools")} className="px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-learn)" }}>Sign In</button>
        </div>
      ) : (
        <>
          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
            {[
              { label: "Total Clients", value: clients.length, icon: "ri-user-3-line", color: "var(--color-learn)" },
              { label: "Quoting", value: clients.filter((c) => c.status === "quoting").length, icon: "ri-file-list-3-line", color: "var(--color-warning)" },
              { label: "In Progress", value: clients.filter((c) => c.status === "in_progress").length, icon: "ri-tools-line", color: "var(--color-success)" },
              { label: "Revenue (completed)", value: `$${clients.filter((c) => c.status === "completed").reduce((s, c) => s + (c.total_quote ?? 0), 0).toLocaleString()}`, icon: "ri-money-dollar-circle-line", color: "#8b5cf6" },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl border p-4" style={{ background: "#fff", borderColor: "#e8e3da" }}>
                <div className="w-8 h-8 flex items-center justify-center rounded-xl mb-2" style={{ background: `${s.color}12` }}>
                  <i className={`${s.icon} text-sm`} style={{ color: s.color }} />
                </div>
                <p className="text-xl font-black" style={{ color: "var(--color-ink)" }}>{s.value}</p>
                <p className="text-[10px]" style={{ color: "#9a9a8a" }}>{s.label}</p>
              </div>
            ))}
          </div>

          {/* Filters + add */}
          <div className="flex items-center gap-3 mb-5 flex-wrap">
            <div className="relative flex-1 min-w-48">
              <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-sm" style={{ color: "#a0a89e" }} />
              <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search clients..." className="w-full pl-9 pr-3 py-2.5 rounded-xl text-sm border focus:outline-none" style={{ background: "#fff", borderColor: "#e8e3da", color: "#1c2b1e" }} />
            </div>
            <div className="flex gap-2 flex-wrap">
              {[{ value: "all", label: "All" }, ...Object.entries(STATUS_META).map(([k, v]) => ({ value: k, label: v.label }))].map((s) => (
                <button key={s.value} onClick={() => setFilterStatus(s.value)} className="px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap transition-all" style={filterStatus === s.value ? { background: "var(--color-learn)", color: "#fff", borderColor: "var(--color-learn)" } : { background: "#fff", borderColor: "#e8e3da", color: "#6b7c6e" }}>{s.label}</button>
              ))}
            </div>
            <button onClick={() => { setEditClient(null); setShowModal(true); }} className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-learn)" }}>
              <i className="ri-add-line" />New Client
            </button>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-16"><i className="ri-loader-4-line animate-spin text-2xl" style={{ color: "#a0a89e" }} /></div>
          ) : (() => {
            const filtered = clients.filter((c) => filterStatus === "all" || c.status === filterStatus).filter((c) => c.name.toLowerCase().includes(searchQuery.toLowerCase()) || (c.location ?? "").toLowerCase().includes(searchQuery.toLowerCase()));
            return filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 rounded-2xl border text-center" style={{ background: "#fff", borderColor: "#e8e3da" }}>
                <i className="ri-user-3-line text-3xl mb-3" style={{ color: "#c0c8c2" }} />
                <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>{clients.length === 0 ? "No clients yet" : "No clients match your filters"}</p>
                <p className="text-xs mb-4" style={{ color: "#9a9a8a" }}>{clients.length === 0 ? "Add your first client to get started" : "Try adjusting your search or filters"}</p>
                {clients.length === 0 && <button onClick={() => { setEditClient(null); setShowModal(true); }} className="px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-learn)" }}>Add First Client</button>}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">{filtered.map((c) => <ClientCard key={c.id} client={c} onEdit={(cl) => { setEditClient(cl); setShowModal(true); }} onDelete={handleDelete} />)}</div>
            );
          })()}

          {showModal && <ClientModal client={editClient} onSave={handleSave} onClose={() => { setShowModal(false); setEditClient(null); }} />}
        </>
      )}
    </div>
  );
}

// ── Join Tab ──────────────────────────────────────────────────────────────────

function JoinTab() {
  const navigate = useNavigate();
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState({ name: "", email: "", business: "", location: "", jobs_per_month: "", message: "" });
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.email.trim()) { setError("Name and email are required."); return; }
    setError("");
    setSubmitting(true);
    try {
      const body = new URLSearchParams();
      Object.entries(formData).forEach(([k, v]) => body.append(k, v));
      await fetch("https://readdy.ai/api/form/d7fe3jvimhg6tri2vao0", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: body.toString() });
      setSubmitted(true);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="text-center py-16 rounded-2xl" style={{ background: "rgba(34,197,94,0.05)", border: "1px solid rgba(34,197,94,0.2)" }}>
        <i className="ri-checkbox-circle-fill text-4xl text-[var(--color-success)] mb-4 block" />
        <h3 className="text-xl font-black mb-2" style={{ color: "var(--color-ink)" }}>You&apos;re on the list!</h3>
        <p className="text-sm max-w-sm mx-auto leading-relaxed mb-6" style={{ color: "var(--color-ink-muted)" }}>We&apos;ll be in touch when Installer launches. Early members get a founding rate.</p>
        <button onClick={() => navigate("/")} className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-warning)" }}><i className="ri-home-line" />Back to Home</button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl">
      {/* Coming Soon Banner */}
      <div className="flex items-start gap-3 px-4 py-3.5 rounded-xl mb-6" style={{ background: "rgba(249,115,22,0.06)", border: "1px solid rgba(249,115,22,0.2)" }}>
        <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(249,115,22,0.12)" }}>
          <i className="ri-time-line text-sm" style={{ color: "var(--color-warning)" }} />
        </div>
        <div>
          <p className="text-sm font-bold" style={{ color: "#1c2b1e" }}>Installer Trade Tier — Coming Soon</p>
          <p className="text-xs mt-0.5 leading-relaxed" style={{ color: "#6b7c6e" }}>
            The full installer plan with multi-client management, PDF reports, and verified badges is in development. Join the waitlist below to get early access and a founding rate.
          </p>
        </div>
      </div>

      <div className="mb-8">
        <h2 className="text-xl font-black mb-2" style={{ color: "var(--color-ink)" }}>Join as an Installer</h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>We&apos;re building a trade-tier plan for solar installers, auto electricians, and systems integrators. Join the waitlist and we&apos;ll reach out when spots open — early members get a founding rate.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        {[
          { icon: "ri-team-line", color: "var(--color-warning)", title: "Multi-Client Management", desc: "Manage unlimited client builds from a single dashboard." },
          { icon: "ri-file-list-3-line", color: "var(--color-success)", title: "Client-Ready PDF Reports", desc: "Generate branded spec sheets and wiring diagrams." },
          { icon: "ri-verified-badge-line", color: "#eab308", title: "Verified Installer Badge", desc: "Get listed in our directory with a verified badge." },
        ].map((f) => (
          <div key={f.title} className="rounded-2xl p-4" style={{ background: "#fff", border: "1px solid #e0dbd0" }}>
            <div className="w-9 h-9 flex items-center justify-center rounded-xl mb-3" style={{ background: `${f.color}15` }}><i className={`${f.icon} text-base`} style={{ color: f.color }} /></div>
            <p className="text-xs font-bold mb-1" style={{ color: "var(--color-ink)" }}>{f.title}</p>
            <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{f.desc}</p>
          </div>
        ))}
      </div>

      <form data-readdy-form onSubmit={handleSubmit} className="rounded-2xl p-6 flex flex-col gap-4" style={{ background: "#fff", border: "1px solid #e0dbd0" }}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-[10px] font-black uppercase tracking-widest mb-1.5 block" style={{ color: "#9aab9d" }}>Full Name *</label>
            <input type="text" name="name" required value={formData.name} onChange={(e) => setFormData((f) => ({ ...f, name: e.target.value }))} placeholder="Your name" className="w-full rounded-xl px-4 py-3 text-sm focus:outline-none" style={{ background: "#faf8f4", border: "1px solid #d6cfc4", color: "#1c2b1e" }} />
          </div>
          <div>
            <label className="text-[10px] font-black uppercase tracking-widest mb-1.5 block" style={{ color: "#9aab9d" }}>Email *</label>
            <input type="email" name="email" required value={formData.email} onChange={(e) => setFormData((f) => ({ ...f, email: e.target.value }))} placeholder="you@example.com" className="w-full rounded-xl px-4 py-3 text-sm focus:outline-none" style={{ background: "#faf8f4", border: "1px solid #d6cfc4", color: "#1c2b1e" }} />
          </div>
          <div>
            <label className="text-[10px] font-black uppercase tracking-widest mb-1.5 block" style={{ color: "#9aab9d" }}>Business Name</label>
            <input type="text" name="business" value={formData.business} onChange={(e) => setFormData((f) => ({ ...f, business: e.target.value }))} placeholder="Your business" className="w-full rounded-xl px-4 py-3 text-sm focus:outline-none" style={{ background: "#faf8f4", border: "1px solid #d6cfc4", color: "#1c2b1e" }} />
          </div>
          <div>
            <label className="text-[10px] font-black uppercase tracking-widest mb-1.5 block" style={{ color: "#9aab9d" }}>Location</label>
            <input type="text" name="location" value={formData.location} onChange={(e) => setFormData((f) => ({ ...f, location: e.target.value }))} placeholder="City, State" className="w-full rounded-xl px-4 py-3 text-sm focus:outline-none" style={{ background: "#faf8f4", border: "1px solid #d6cfc4", color: "#1c2b1e" }} />
          </div>
        </div>
        <div>
          <label className="text-[10px] font-black uppercase tracking-widest mb-1.5 block" style={{ color: "#9aab9d" }}>Jobs per month?</label>
          <select name="jobs_per_month" value={formData.jobs_per_month} onChange={(e) => setFormData((f) => ({ ...f, jobs_per_month: e.target.value }))} className="w-full rounded-xl px-4 py-3 text-sm focus:outline-none cursor-pointer" style={{ background: "#faf8f4", border: "1px solid #d6cfc4", color: "#1c2b1e" }}>
            <option value="">Select range</option>
            <option value="1-3">1\u20133 jobs/month</option>
            <option value="4-10">4\u201310 jobs/month</option>
            <option value="11-20">11\u201320 jobs/month</option>
            <option value="20+">20+ jobs/month</option>
          </select>
        </div>
        <div>
          <label className="text-[10px] font-black uppercase tracking-widest mb-1.5 block" style={{ color: "#9aab9d" }}>Anything you&apos;d like us to know?</label>
          <textarea name="message" value={formData.message} onChange={(e) => { if (e.target.value.length <= 500) setFormData((f) => ({ ...f, message: e.target.value })); }} placeholder="What would make this tool invaluable for your work?" rows={3} maxLength={500} className="w-full rounded-xl px-4 py-3 text-sm focus:outline-none resize-none" style={{ background: "#faf8f4", border: "1px solid #d6cfc4", color: "#1c2b1e" }} />
          <p className="text-[10px] text-right mt-1" style={{ color: "#9aab9d" }}>{formData.message.length}/500</p>
        </div>
        {error && <p className="text-xs text-[var(--color-danger)] flex items-center gap-1.5"><i className="ri-error-warning-line" />{error}</p>}
        <button type="submit" disabled={submitting} className="flex items-center justify-center gap-2 text-white font-bold px-6 py-3.5 rounded-xl cursor-pointer disabled:opacity-60 whitespace-nowrap text-sm" style={{ background: "var(--color-warning)" }}>
          {submitting ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Submitting...</> : <><i className="ri-send-plane-line" />Join the Waitlist</>}
        </button>
      </form>
    </div>
  );
}

// ── Integrations Tab ──────────────────────────────────────────────────────────

function IntegrationsTab() {
  const navigate = useNavigate();
  const integrations = [
    { icon: "ri-wifi-line", color: "var(--color-success)", title: "Victron VRM", desc: "Connect your Victron system for live SOC, solar yield, and load data.", status: "available", to: "/monitoring-connect" },
    { icon: "ri-wifi-line", color: "var(--color-warning)", title: "Renogy ONE", desc: "Pull live data from Renogy ONE monitoring hub.", status: "available", to: "/monitoring-connect" },
    { icon: "ri-bar-chart-2-line", color: "#38bdf8", title: "Monitoring Selector", desc: "Not sure which monitoring system to use? We\u2019ll help you choose.", status: "available", to: "/monitoring-selector" },
    { icon: "ri-tools-line", color: "#8b5cf6", title: "Component Wizard", desc: "Size components for client builds with AI-powered recommendations.", status: "available", to: "/components" },
    { icon: "ri-file-pdf-line", color: "var(--color-danger)", title: "PDF Export", desc: "Export client specs, wiring diagrams, and load summaries as PDFs.", status: "coming_soon", to: null },
    { icon: "ri-shopping-cart-line", color: "#eab308", title: "Trade Pricing", desc: "Access trade-tier pricing from our supplier network.", status: "coming_soon", to: null },
  ];

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-xl font-black mb-2" style={{ color: "var(--color-ink)" }}>Integrations</h2>
        <p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>Connect your tools and monitoring systems to the Installer Hub.</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {integrations.map((item) => (
          <div key={item.title} className="rounded-2xl border p-5 flex flex-col gap-3" style={{ background: "#fff", borderColor: "#e8e3da" }}>
            <div className="flex items-start justify-between gap-2">
              <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: `${item.color}12` }}>
                <i className={`${item.icon} text-lg`} style={{ color: item.color }} />
              </div>
              <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full" style={item.status === "available" ? { background: "rgba(34,197,94,0.1)", color: "var(--color-success)" } : { background: "#f0ece4", color: "#9a9a8a" }}>
                {item.status === "available" ? "Available" : "Coming Soon"}
              </span>
            </div>
            <div>
              <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>{item.title}</p>
              <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{item.desc}</p>
            </div>
            {item.to && (
              <button onClick={() => navigate(item.to!)} className="flex items-center gap-1.5 text-xs font-bold cursor-pointer whitespace-nowrap" style={{ color: item.color }}>
                Open <i className="ri-arrow-right-line" />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function InstallerHubPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlTab = searchParams.get("tab") as HubTab | null;
  const [activeTab, setActiveTab] = useState<HubTab>(urlTab ?? "find");
  const { tier } = useUserTier();
  const isInstaller = tier === "installer" || tier === "fleet" || tier === "admin";

  const handleTabChange = (tab: HubTab) => {
    setActiveTab(tab);
    setSearchParams({ tab }, { replace: true });
  };

  const tabs: Array<{ id: HubTab; label: string; icon: string; comingSoon?: boolean }> = [
    { id: "find",         label: "Find an Installer", icon: "ri-map-pin-user-line" },
    { id: "tools",        label: "My Clients",         icon: "ri-briefcase-line",  comingSoon: !isInstaller },
    { id: "join",         label: "Join as Installer",  icon: "ri-user-add-line",   comingSoon: isInstaller },
    { id: "integrations", label: "Integrations",       icon: "ri-plug-line" },
  ];

  return (
    <PageShell
      seoTitle="Installer Hub — Find Installers, Manage Clients & Join the Network | Off-Grid Advisor"
      seoDescription="Find community-verified off-grid solar installers, manage your installer clients and quotes, or join the installer network. All in one place."
      seoKeywords="off-grid solar installer, solar installer near me, installer client management, join installer network"
    >
      <div className="max-w-5xl mx-auto">
        <ContentHero
          breadcrumbs={[{ label: "Home", to: "/" }, { label: "Installer Hub" }]}
          title="Installer Hub"
          subtitle="Find community-verified installers, manage your client jobs, join the installer network, or connect your monitoring tools."
          badge={{ label: "Installer Hub", color: "var(--color-learn)", icon: "ri-briefcase-line" }}
        />

        {/* Tab bar */}
        <div className="flex gap-1 border-b mb-6" style={{ borderColor: "#e0dbd0" }}>
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => handleTabChange(tab.id)}
              className="flex items-center gap-2 px-4 py-3 text-sm font-semibold border-b-2 transition-all cursor-pointer whitespace-nowrap"
              style={activeTab === tab.id
                ? { borderColor: "var(--color-learn)", color: "var(--color-ink)" }
                : { borderColor: "transparent", color: "#a0b0a4" }
              }
            >
              <i className={tab.icon} />{tab.label}
              {tab.comingSoon && (
                <span className="text-[8px] font-black px-1.5 py-0.5 rounded-full whitespace-nowrap" style={{ background: "rgba(249,115,22,0.1)", color: "var(--color-warning)", border: "1px solid rgba(249,115,22,0.2)" }}>
                  Soon
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Tab content */}
        <div className="py-8">
          {activeTab === "find"         && <FindTab />}
          {activeTab === "tools"        && <ToolsTab />}
          {activeTab === "join"         && <JoinTab />}
          {activeTab === "integrations" && <IntegrationsTab />}
        </div>
      </div>
    </PageShell>
  );
}
