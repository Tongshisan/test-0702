import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface PinIntel {
  id?: string;
  best_spot: string;
  mobile_coverage: string;
  water_source: string;
  warnings: string;
  facilities: string;
  access_type: string;
  max_rig_length: string;
}

const COVERAGE_OPTIONS = ["Full 4G/5G", "Patchy 4G", "3G only", "Emergency only", "No signal"];
const ACCESS_OPTIONS = ["2WD OK", "High clearance 4WD", "4WD required", "AWD recommended", "Sealed road only"];
const FACILITY_OPTIONS = ["Toilets", "Showers", "Dump point", "Potable water", "Powered sites", "BBQ areas", "Playground"];

interface Props {
  pinId: string;
  isOwner: boolean;
}

export default function PinIntelPanel({ pinId, isOwner }: Props) {
  const { user } = useAuth();
  const [intel, setIntel] = useState<PinIntel | null>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<PinIntel>({ best_spot: "", mobile_coverage: "", water_source: "", warnings: "", facilities: "", access_type: "", max_rig_length: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    supabase.from("pin_intel").select("*").eq("pin_id", pinId).maybeSingle().then(({ data }) => {
      if (data) {
        setIntel(data as PinIntel);
        setForm({ ...data, max_rig_length: data.max_rig_length?.toString() ?? "" });
      }
    });
  }, [pinId]);

  async function handleSave() {
    if (!user) return;
    setSaving(true);
    const payload = {
      pin_id: pinId,
      user_id: user.id,
      best_spot: form.best_spot || null,
      mobile_coverage: form.mobile_coverage || null,
      water_source: form.water_source || null,
      warnings: form.warnings || null,
      facilities: form.facilities || null,
      access_type: form.access_type || null,
      max_rig_length: form.max_rig_length ? parseInt(form.max_rig_length) : null,
    };
    if (intel?.id) {
      await supabase.from("pin_intel").update(payload).eq("id", intel.id);
    } else {
      await supabase.from("pin_intel").insert(payload);
    }
    const { data } = await supabase.from("pin_intel").select("*").eq("pin_id", pinId).maybeSingle();
    if (data) setIntel(data as PinIntel);
    setSaving(false);
    setEditing(false);
  }

  const hasIntel = intel && Object.values(intel).some((v) => v && v !== intel.id);

  if (!hasIntel && !isOwner) return null;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>
          Campsite Intel
        </p>
        {isOwner && (
          <button
            onClick={() => setEditing(!editing)}
            className="text-[10px] font-semibold cursor-pointer"
            style={{ color: "var(--color-connect)" }}
          >
            {editing ? "Cancel" : intel ? "Edit" : "Add Intel"}
          </button>
        )}
      </div>

      {editing ? (
        <div className="flex flex-col gap-3 p-3 rounded-xl" style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}>
          <div>
            <label className="text-[9px] font-black uppercase tracking-widest mb-1 block" style={{ color: "var(--color-ink-faint)" }}>Best Spot to Park</label>
            <input type="text" value={form.best_spot} onChange={(e) => setForm({ ...form, best_spot: e.target.value })} placeholder="e.g. North end near the creek" className="w-full px-2.5 py-2 rounded-lg text-xs focus:outline-none" style={{ background: "var(--color-card)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[9px] font-black uppercase tracking-widest mb-1 block" style={{ color: "var(--color-ink-faint)" }}>Mobile Coverage</label>
              <select value={form.mobile_coverage} onChange={(e) => setForm({ ...form, mobile_coverage: e.target.value })} className="w-full px-2.5 py-2 rounded-lg text-xs cursor-pointer" style={{ background: "var(--color-card)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }}>
                <option value="">Select...</option>
                {COVERAGE_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
            <div>
              <label className="text-[9px] font-black uppercase tracking-widest mb-1 block" style={{ color: "var(--color-ink-faint)" }}>Access</label>
              <select value={form.access_type} onChange={(e) => setForm({ ...form, access_type: e.target.value })} className="w-full px-2.5 py-2 rounded-lg text-xs cursor-pointer" style={{ background: "var(--color-card)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }}>
                <option value="">Select...</option>
                {ACCESS_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[9px] font-black uppercase tracking-widest mb-1 block" style={{ color: "var(--color-ink-faint)" }}>Water Source</label>
              <input type="text" value={form.water_source} onChange={(e) => setForm({ ...form, water_source: e.target.value })} placeholder="e.g. Tank 2km away" className="w-full px-2.5 py-2 rounded-lg text-xs focus:outline-none" style={{ background: "var(--color-card)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }} />
            </div>
            <div>
              <label className="text-[9px] font-black uppercase tracking-widest mb-1 block" style={{ color: "var(--color-ink-faint)" }}>Max Rig Length (m)</label>
              <input type="number" value={form.max_rig_length} onChange={(e) => setForm({ ...form, max_rig_length: e.target.value })} placeholder="e.g. 8" className="w-full px-2.5 py-2 rounded-lg text-xs focus:outline-none" style={{ background: "var(--color-card)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }} />
            </div>
          </div>
          <div>
            <label className="text-[9px] font-black uppercase tracking-widest mb-1 block" style={{ color: "var(--color-ink-faint)" }}>Facilities</label>
            <div className="flex flex-wrap gap-1.5">
              {FACILITY_OPTIONS.map((f) => {
                const active = form.facilities.includes(f);
                return (
                  <button key={f} onClick={() => setForm({ ...form, facilities: active ? form.facilities.replace(f, "").replace(/,\s*,/g, ",").replace(/^,|,$/g, "").trim() : [form.facilities, f].filter(Boolean).join(", ") })} className="px-2 py-1 rounded-full text-[9px] font-semibold cursor-pointer whitespace-nowrap transition-all" style={active ? { background: "var(--color-connect-10)", color: "var(--color-connect)", border: "1px solid var(--color-connect-20)" } : { background: "#f0ece4", color: "#6b7c6e", border: "1px solid transparent" }}>
                    {f}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <label className="text-[9px] font-black uppercase tracking-widest mb-1 block" style={{ color: "var(--color-ink-faint)" }}>Warnings / Watch Out For</label>
            <input type="text" value={form.warnings} onChange={(e) => setForm({ ...form, warnings: e.target.value })} placeholder="e.g. Sandflies at dusk, no fires Nov-Mar" className="w-full px-2.5 py-2 rounded-lg text-xs focus:outline-none" style={{ background: "var(--color-card)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }} />
          </div>
          <button onClick={handleSave} disabled={saving} className="py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: saving ? "var(--color-ink-faint)" : "var(--color-connect)" }}>
            {saving ? "Saving..." : "Save Intel"}
          </button>
        </div>
      ) : intel && hasIntel ? (
        <div className="grid grid-cols-2 gap-2">
          {intel.mobile_coverage && (
            <div className="flex items-start gap-2 p-2.5 rounded-xl" style={{ background: "var(--color-surface)" }}>
              <div className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5"><i className="ri-signal-wifi-line text-xs" style={{ color: "var(--color-connect)" }} /></div>
              <div><p className="text-[9px] font-black uppercase tracking-wide mb-0.5" style={{ color: "var(--color-ink-faint)" }}>Coverage</p><p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{intel.mobile_coverage}</p></div>
            </div>
          )}
          {intel.access_type && (
            <div className="flex items-start gap-2 p-2.5 rounded-xl" style={{ background: "var(--color-surface)" }}>
              <div className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5"><i className="ri-car-line text-xs" style={{ color: "var(--color-connect)" }} /></div>
              <div><p className="text-[9px] font-black uppercase tracking-wide mb-0.5" style={{ color: "var(--color-ink-faint)" }}>Access</p><p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{intel.access_type}</p></div>
            </div>
          )}
          {intel.water_source && (
            <div className="flex items-start gap-2 p-2.5 rounded-xl" style={{ background: "var(--color-surface)" }}>
              <div className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5"><i className="ri-drop-line text-xs" style={{ color: "#3b82f6" }} /></div>
              <div><p className="text-[9px] font-black uppercase tracking-wide mb-0.5" style={{ color: "var(--color-ink-faint)" }}>Water</p><p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{intel.water_source}</p></div>
            </div>
          )}
          {(intel as any).max_rig_length && (
            <div className="flex items-start gap-2 p-2.5 rounded-xl" style={{ background: "var(--color-surface)" }}>
              <div className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5"><i className="ri-ruler-line text-xs" style={{ color: "var(--color-connect)" }} /></div>
              <div><p className="text-[9px] font-black uppercase tracking-wide mb-0.5" style={{ color: "var(--color-ink-faint)" }}>Max Rig</p><p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{(intel as any).max_rig_length}m</p></div>
            </div>
          )}
          {intel.best_spot && (
            <div className="col-span-2 flex items-start gap-2 p-2.5 rounded-xl" style={{ background: "var(--color-surface)" }}>
              <div className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5"><i className="ri-map-pin-2-line text-xs" style={{ color: "var(--color-warning)" }} /></div>
              <div><p className="text-[9px] font-black uppercase tracking-wide mb-0.5" style={{ color: "var(--color-ink-faint)" }}>Best Spot</p><p className="text-xs" style={{ color: "var(--color-ink)" }}>{intel.best_spot}</p></div>
            </div>
          )}
          {intel.warnings && (
            <div className="col-span-2 flex items-start gap-2 p-2.5 rounded-xl" style={{ background: "color-mix(in srgb, var(--color-danger) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
              <div className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5"><i className="ri-alert-line text-xs" style={{ color: "var(--color-danger)" }} /></div>
              <div><p className="text-[9px] font-black uppercase tracking-wide mb-0.5" style={{ color: "var(--color-danger)" }}>Watch Out</p><p className="text-xs" style={{ color: "var(--color-danger)" }}>{intel.warnings}</p></div>
            </div>
          )}
          {intel.facilities && (
            <div className="col-span-2">
              <p className="text-[9px] font-black uppercase tracking-wide mb-1.5" style={{ color: "var(--color-ink-faint)" }}>Facilities</p>
              <div className="flex flex-wrap gap-1">
                {intel.facilities.split(",").map((f) => f.trim()).filter(Boolean).map((f) => (
                  <span key={f} className="px-2 py-0.5 rounded-full text-[9px] font-semibold" style={{ background: "var(--color-connect-10)", color: "var(--color-connect)" }}>{f}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}