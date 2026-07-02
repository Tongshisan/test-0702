import { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { ENTRY_TYPES, JOURNAL_TEMPLATES, type EquipmentSnapshotItem, type JournalTemplate } from "@/lib/journalHelpers";
import type { OffGridSystem } from "@/lib/systemData";
import { useEscClose } from "@/hooks/useEscClose";
import { loadInbox, saveInbox, type CaptureItem } from "@/components/feature/GTDCaptureInbox";

/** Extract GTD-style action lines from journal body text */
function extractActionLines(body: string): string[] {
  return body
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.startsWith("\u2192") || l.startsWith("[ ]") || l.startsWith("- [ ]"))
    .map((l) => l.replace(/^(\u2192|\[\s?\]|-\s\[\s?\])\s*/, "").trim())
    .filter((l) => l.length > 3);
}

interface AiTags {
  tags: string[];
  mood: string | null;
  componentTag: string | null;
  insight: string | null;
}

async function fetchAiTags(title: string, body: string, entryType: string, token: string | null): Promise<AiTags | null> {
  try {
    const res = await fetch(
      `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/tag-journal-entry`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ title, body, entryType }),
      }
    );
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

interface Props {
  open: boolean;
  onClose: () => void;
  onSubmitted: () => void;
  systems: OffGridSystem[];
  activeSystemId: string | null;
  tripId?: string | null;
  prefillComponentTag?: string | null;
  equipmentSnapshot?: EquipmentSnapshotItem[] | null;
}

export default function AddJournalEntryModal({ open, onClose, onSubmitted, systems, activeSystemId, tripId, prefillComponentTag, equipmentSnapshot }: Props) {
  const { user } = useAuth();
  const [form, setForm] = useState({ system_id: activeSystemId ?? "", title: "", body: "", entry_type: "note", component_tag: "", cost_aud: "", entry_date: new Date().toISOString().split("T")[0] });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiTags, setAiTags] = useState<AiTags | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const aiTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync system_id when the active system changes
  useEffect(() => {
    setForm((f) => ({ ...f, system_id: activeSystemId ?? "" }));
  }, [activeSystemId]);

  // ── Prefill component_tag when provided ──
  useEffect(() => {
    if (prefillComponentTag) {
      setForm((f) => ({ ...f, component_tag: prefillComponentTag, entry_type: "install" }));
    }
  }, [prefillComponentTag]);

  // Debounced AI tag suggestion when title/body changes
  useEffect(() => {
    if (!form.title.trim() && !form.body.trim()) { setAiTags(null); return; }
    if (aiTimer.current) clearTimeout(aiTimer.current);
    aiTimer.current = setTimeout(async () => {
      setAiLoading(true);
      const { data: { session } } = await supabase.auth.getSession();
      const result = await fetchAiTags(form.title, form.body, form.entry_type, session?.access_token ?? null);
      setAiTags(result);
      setAiLoading(false);
    }, 1500);
    return () => { if (aiTimer.current) clearTimeout(aiTimer.current); };
  }, [form.title, form.body, form.entry_type]);

  useEscClose(onClose, {
    enabled: open,
    confirmIfDirty: true,
    isDirty: form.title.trim().length > 0 || form.body.trim().length > 0,
    confirmMessage: "You have an unsaved journal entry. Are you sure you want to close?",
  });

  if (!open) return null;
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const applyTemplate = (tpl: JournalTemplate) => {
    setForm((f) => ({
      ...f,
      title: tpl.title,
      body: tpl.body,
      entry_type: tpl.entry_type,
    }));
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setPhotoUploading(true);
    const { data: { session } } = await supabase.auth.getSession();
    const userId = session?.user?.id;
    const sysId = form.system_id || "default";
    const ts = Date.now();
    const newUrls: string[] = [];
    let failedCount = 0;
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const ext = file.name.split(".").pop() ?? "jpg";
      const path = `${userId ?? "anon"}/${sysId}/journal_${ts}_${i}.${ext}`;
      try {
        const { error: uploadErr } = await supabase.storage.from("build_photos").upload(path, file, { upsert: true, contentType: file.type });
        if (uploadErr) { failedCount++; continue; }
        const { data: urlData } = supabase.storage.from("build_photos").getPublicUrl(path);
        if (urlData?.publicUrl) newUrls.push(urlData.publicUrl);
      } catch { failedCount++; }
    }
    setPhotoUrls((prev) => [...prev, ...newUrls]);
    if (failedCount > 0 && newUrls.length === 0) {
      setPhotoError(`${failedCount} photo${failedCount > 1 ? "s" : ""} failed to upload. Check your connection and try again.`);
    } else if (failedCount > 0) {
      setPhotoError(`${failedCount} of ${files.length} photos failed.`);
    } else {
      setPhotoError(null);
    }
    setPhotoUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removePhoto = (idx: number) => {
    setPhotoUrls((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async () => {
    if (!form.title.trim()) { setError("Title is required."); return; }
    if (!user) return;
    setSubmitting(true); setError(null);
    const sys = systems.find((s) => s.id === form.system_id);
    const { error: err } = await supabase.from("build_journal_entries").insert({
      user_id: user.id,
      system_id: form.system_id || "default",
      system_name: sys?.name ?? null,
      title: form.title.trim(),
      body: form.body.trim() || null,
      entry_type: form.entry_type,
      component_tag: form.component_tag.trim() || null,
      cost_aud: form.cost_aud ? parseFloat(form.cost_aud) : null,
      entry_date: form.entry_date,
      trip_id: tripId ?? null,
      equipment_snapshot: equipmentSnapshot ?? null,
      photo_urls: photoUrls.length > 0 ? photoUrls : null,
    });
    setSubmitting(false);
    if (err) { setError("Failed to save. Please try again."); return; }
    // Auto-capture action lines from journal body
    const actionLines = extractActionLines(form.body);
    if (actionLines.length > 0) {
      const inbox = loadInbox();
      const newItems: CaptureItem[] = actionLines.map((line) => ({
        id: `cap_journal_${Date.now()}_${Math.random().toString(36).slice(2)}`,
        text: line,
        type: "task" as const,
        created_at: new Date().toISOString(),
        processed: false,
      }));
      saveInbox([...newItems, ...inbox]);
      window.dispatchEvent(new StorageEvent("storage", { key: "offgrid_gtd_inbox" }));
    }

    setForm({ system_id: activeSystemId ?? "", title: "", body: "", entry_type: "note", component_tag: "", cost_aud: "", entry_date: new Date().toISOString().split("T")[0] });
    setPhotoUrls([]);
    onSubmitted(); onClose();
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bg-[var(--color-surface)] border border-[var(--color-surface-border)] rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--color-surface-border)]">
          <h2 className="text-[var(--color-ink)] font-bold text-lg">Add Journal Entry</h2>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-[var(--color-surface-muted)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] transition-colors cursor-pointer"><i className="ri-close-line" /></button>
        </div>
        <div className="p-6 flex flex-col gap-4">
          {!user && (
            <div className="rounded-xl border p-4 flex items-start gap-3"
              style={{ background: "color-mix(in srgb, var(--color-learn) 6%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-learn) 18%, var(--color-border))" }}>
              <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-learn) 12%, var(--color-surface))" }}>
                <i className="ri-book-open-line text-sm" style={{ color: "var(--color-learn)" }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold mb-0.5" style={{ color: "var(--color-ink)" }}>Sign up to keep a build journal</p>
                <p className="text-[11px] leading-relaxed mb-2" style={{ color: "var(--color-ink-muted)" }}>
                  Track your build progress, costs, and lessons learned. Free accounts get full wiring diagrams and compatibility checks too.
                </p>
                <div className="flex items-center gap-2 flex-wrap">
                  <a href="/auth" className="px-3 py-1.5 rounded-lg text-[11px] font-bold text-white transition-all hover:opacity-90 whitespace-nowrap"
                    style={{ background: "var(--color-learn)" }}>
                    Create free account
                  </a>
                  <button onClick={onClose} className="px-3 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                    style={{ color: "var(--color-ink-muted)", background: "var(--color-surface-alt)", border: "1px solid var(--color-surface-border)" }}>
                    Maybe later
                  </button>
                </div>
              </div>
            </div>
          )}
          {systems.length > 1 && (
            <div>
              <label className="text-xs font-bold text-[var(--color-ink-muted)] uppercase tracking-wider mb-1.5 block">System</label>
              <select value={form.system_id} onChange={(e) => set("system_id", e.target.value)} className="w-full bg-[var(--color-card)] border border-[var(--color-surface-border)] rounded-xl px-4 py-2.5 text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-learn)]/40 cursor-pointer">
                {systems.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
          )}
          <div>
            <label className="text-xs font-bold text-[var(--color-ink-muted)] uppercase tracking-wider mb-1.5 block">Entry Type</label>
            <div className="grid grid-cols-3 gap-2">
              {ENTRY_TYPES.map((t) => (
                <button key={t.value} onClick={() => set("entry_type", t.value)} className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${form.entry_type === t.value ? "border-opacity-40" : "border-[var(--color-surface-border)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)]"}`} style={form.entry_type === t.value ? { backgroundColor: `${t.color}15`, borderColor: `${t.color}40`, color: t.color } : {}}>
                  <i className={`${t.icon} text-xs`} />{t.label}
                </button>
              ))}
            </div>
          </div>
          {/* Templates */}
          <div>
            <label className="text-xs font-bold text-[var(--color-ink-muted)] uppercase tracking-wider mb-1.5 block">Quick Template</label>
            <div className="flex flex-wrap gap-1.5">
              {JOURNAL_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.key}
                  type="button"
                  onClick={() => applyTemplate(tpl)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[10px] font-semibold cursor-pointer transition-all whitespace-nowrap"
                  style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)", background: "var(--color-surface-alt)" }}
                  onMouseEnter={(e) => { e.currentTarget.style.borderColor = "var(--color-learn)"; e.currentTarget.style.color = "var(--color-learn)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.borderColor = "var(--color-border)"; e.currentTarget.style.color = "var(--color-ink-muted)"; }}
                >
                  <i className={`${tpl.icon} text-[10px]`} />{tpl.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-xs font-bold text-[var(--color-ink-muted)] uppercase tracking-wider mb-1.5 block">Title *</label>
            <input type="text" value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="e.g. Installed 200Ah LiFePO4 battery" className="w-full bg-[var(--color-card)] border border-[var(--color-surface-border)] rounded-xl px-4 py-2.5 text-sm text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-learn)]/40" />
          </div>
          <div>
            <label className="text-xs font-bold text-[var(--color-ink-muted)] uppercase tracking-wider mb-1.5 block">Notes</label>
            <textarea value={form.body} onChange={(e) => set("body", e.target.value.slice(0, 500))} placeholder="What happened? Any observations or lessons learned?" rows={4} className="w-full bg-[var(--color-card)] border border-[var(--color-surface-border)] rounded-xl px-4 py-2.5 text-sm text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-learn)]/40 resize-none" />
            <div className="flex items-center justify-between mt-1">
              <p className="text-[10px] text-[var(--color-ink-faint)]">
                <i className="ri-inbox-archive-line mr-0.5" />Lines starting with <code className="bg-[var(--color-surface-muted)] px-1 rounded text-[9px]">→</code> or <code className="bg-[var(--color-surface-muted)] px-1 rounded text-[9px]">[ ]</code> auto-capture to inbox
              </p>
              <p className="text-[10px] text-[var(--color-ink-faint)]">{form.body.length}/500</p>
            </div>
          </div>

          {/* Photos */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-[var(--color-ink-muted)] uppercase tracking-wider">Photos</label>
              <span className="text-[9px] text-[var(--color-ink-faint)]">{photoUrls.length} attached</span>
            </div>
            {photoUrls.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-2">
                {photoUrls.map((url, i) => (
                  <div key={i} className="relative group w-16 h-16 rounded-lg overflow-hidden border border-[var(--color-border)]">
                    <img src={url} alt={`Journal photo ${i + 1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => removePhoto(i)}
                      className="absolute top-0.5 right-0.5 w-5 h-5 flex items-center justify-center rounded-full bg-black/60 text-white cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <i className="ri-close-line text-[10px]" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handlePhotoSelect}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={photoUploading}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg border text-[11px] font-semibold cursor-pointer transition-all whitespace-nowrap disabled:opacity-50"
              style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)", background: "var(--color-surface-alt)" }}
            >
              {photoUploading ? (
                <><div className="w-3 h-3 border border-brand/30 border-t-brand rounded-full animate-spin" />Uploading...</>
              ) : (
                <><i className="ri-image-add-line text-xs" />Add Photos</>
              )}
            </button>
            {photoError && (
              <p className="text-[10px] mt-1.5" style={{ color: "var(--color-danger)" }}>
                <i className="ri-error-warning-line mr-0.5" />{photoError}
              </p>
            )}
          </div>

          {/* AI tag suggestions */}
          {(aiLoading || aiTags) && (
            <div className="rounded-xl border p-3" style={{ borderColor: "var(--color-border)", background: "var(--color-surface-alt)" }}>
              <div className="flex items-center gap-2 mb-2">
                <i className="ri-sparkling-line text-xs" style={{ color: "var(--color-learn)" }} />
                <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-muted)" }}>AI Suggestions</p>
                {aiLoading && <div className="w-3 h-3 border border-brand/30 border-t-brand rounded-full animate-spin ml-auto" />}
              </div>
              {aiTags && (
                <div className="flex flex-col gap-2">
                  {aiTags.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {aiTags.tags.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => set("component_tag", form.component_tag ? `${form.component_tag}, ${tag}` : tag)}
                          className="text-[10px] font-semibold px-2 py-1 rounded-lg border cursor-pointer transition-all"
                          style={{ borderColor: "color-mix(in srgb, var(--color-learn) 0.25)", color: "var(--color-learn)", background: "color-mix(in srgb, var(--color-learn) 0.06)" }}
                          onMouseEnter={(e) => { e.currentTarget.style.background = "color-mix(in srgb, var(--color-learn) 0.12)"; }}
                          onMouseLeave={(e) => { e.currentTarget.style.background = "color-mix(in srgb, var(--color-learn) 0.06)"; }}
                        >
                          + {tag}
                        </button>
                      ))}
                    </div>
                  )}
                  {aiTags.mood && !form.entry_type.includes(aiTags.mood) && (
                    <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                      Detected mood: <strong style={{ color: "var(--color-ink-muted)" }}>{aiTags.mood}</strong>
                    </p>
                  )}
                  {aiTags.insight && (
                    <p className="text-[10px] italic leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>{aiTags.insight}</p>
                  )}
                </div>
              )}
            </div>
          )}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold text-[var(--color-ink-muted)] uppercase tracking-wider mb-1.5 block">Component Tag</label>
              <input type="text" value={form.component_tag} onChange={(e) => set("component_tag", e.target.value)} placeholder="e.g. Battery, MPPT" className="w-full bg-[var(--color-card)] border border-[var(--color-surface-border)] rounded-xl px-4 py-2.5 text-sm text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-learn)]/40" />
            </div>
            <div>
              <label className="text-xs font-bold text-[var(--color-ink-muted)] uppercase tracking-wider mb-1.5 block">Cost (AUD)</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-ink-faint)] text-sm">$</span>
                <input type="number" value={form.cost_aud} onChange={(e) => set("cost_aud", e.target.value)} placeholder="0.00" min="0" className="w-full bg-[var(--color-card)] border border-[var(--color-surface-border)] rounded-xl pl-7 pr-4 py-2.5 text-sm text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-learn)]/40" />
              </div>
            </div>
          </div>
          <div>
            <label className="text-xs font-bold text-[var(--color-ink-muted)] uppercase tracking-wider mb-1.5 block">Date</label>
            <input type="date" value={form.entry_date} onChange={(e) => set("entry_date", e.target.value)} className="w-full bg-[var(--color-card)] border border-[var(--color-surface-border)] rounded-xl px-4 py-2.5 text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-learn)]/40" />
          </div>
          {error && <div className="flex items-center gap-2 px-3 py-2 bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] rounded-xl text-xs text-[var(--color-danger)]"><i className="ri-error-warning-line" />{error}</div>}
          <div className="flex gap-3 pt-2">
            <button onClick={onClose} className="flex-1 px-4 py-3 rounded-xl border border-[var(--color-surface-border)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)] transition-colors cursor-pointer text-sm font-semibold whitespace-nowrap">Cancel</button>
            <button onClick={handleSubmit} disabled={submitting} className="flex-1 px-4 py-3 rounded-xl text-white font-bold transition-colors cursor-pointer text-sm disabled:opacity-50 whitespace-nowrap flex items-center justify-center gap-2" style={{ background: "var(--color-build)" }}>
              {submitting ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Saving...</> : "Save Entry"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}