import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface ContentLink {
  id: string;
  spec_review_id: string;
  content_type: string;
  content_id: string;
  content_title: string | null;
  link_type: string;
  created_at: string;
}

interface Props {
  specReviewId?: string;
  accent: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  cardBg: string;
  sidebarBg: string;
}

const TYPE_ICONS: Record<string, string> = {
  article: "ri-article-line",
  product: "ri-shopping-bag-line",
  calculator: "ri-calculator-line",
  guide: "ri-book-open-line",
  video: "ri-video-line",
};

export default function SpecContentLinks({ specReviewId, accent, border, text, textMuted, textFaint, cardBg, sidebarBg }: Props) {
  const { user, profile } = useAuth();
  const [links, setLinks] = useState<ContentLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const isAdmin = profile?.role === "admin";
  const isSR = (profile?.roles ?? []).includes("spec_reviewer") || isAdmin;

  const [form, setForm] = useState({ content_type: "article", content_id: "", content_title: "", link_type: "references" });

  const fetchLinks = useCallback(async () => {
    setLoading(true);
    let query = supabase.from("spec_content_links").select("*").order("created_at", { ascending: false });
    if (specReviewId) query = query.eq("spec_review_id", specReviewId);
    const { data } = await query.limit(50);
    if (data) setLinks(data as ContentLink[]);
    setLoading(false);
  }, [specReviewId]);

  useEffect(() => { fetchLinks(); }, [fetchLinks]);

  const handleAdd = async () => {
    if (!user || !form.content_id.trim() || !specReviewId) return;
    const { error } = await supabase.from("spec_content_links").insert({
      spec_review_id: specReviewId,
      content_type: form.content_type,
      content_id: form.content_id.trim(),
      content_title: form.content_title.trim() || null,
      link_type: form.link_type,
      created_by: user.id,
    });
    if (error) { setToast("Failed to add link"); setTimeout(() => setToast(null), 3000); return; }
    setShowAdd(false);
    setForm({ content_type: "article", content_id: "", content_title: "", link_type: "references" });
    fetchLinks();
    setToast("Link added!");
    setTimeout(() => setToast(null), 3000);
  };

  const handleDelete = async (id: string) => {
    if (!isAdmin) return;
    await supabase.from("spec_content_links").delete().eq("id", id);
    setLinks((prev) => prev.filter((l) => l.id !== id));
  };

  const grouped = links.reduce<Record<string, ContentLink[]>>((acc, l) => {
    if (!acc[l.content_type]) acc[l.content_type] = [];
    acc[l.content_type].push(l);
    return acc;
  }, {});

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: textFaint }}>Linked Content</p>
        {isSR && specReviewId && (
          <button onClick={() => setShowAdd(true)} className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap" style={{ background: `${accent}10`, border: `1px solid ${accent}25`, color: accent }}>
            <i className="ri-add-line text-[10px]" />Link
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-4">
          <div className="w-4 h-4 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
        </div>
      ) : links.length === 0 ? (
        <p className="text-[11px] text-center py-2" style={{ color: textFaint }}>No linked content yet</p>
      ) : (
        <div className="flex flex-col gap-2">
          {Object.entries(grouped).map(([type, items]) => (
            <div key={type}>
              <div className="flex items-center gap-1.5 mb-1">
                <i className={`${TYPE_ICONS[type] ?? "ri-link"} text-[10px]`} style={{ color: accent }} />
                <span className="text-[10px] font-bold capitalize" style={{ color: textMuted }}>{type}s</span>
              </div>
              <div className="flex flex-col gap-1">
                {items.map((l) => (
                  <div key={l.id} className="flex items-center gap-2 px-2 py-1.5 rounded-lg" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded flex-shrink-0" style={{ background: `${accent}10`, color: accent }}>{l.link_type}</span>
                    <p className="text-[11px] flex-1 truncate" style={{ color: text }}>{l.content_title ?? l.content_id}</p>
                    {isAdmin && (
                      <button onClick={() => handleDelete(l.id)} className="w-5 h-5 flex items-center justify-center rounded cursor-pointer flex-shrink-0" style={{ color: textFaint }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "#ef4444"; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; }}>
                        <i className="ri-close-line text-[10px]" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add link modal */}
      {showAdd && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center p-4" style={{ background: "color-mix(in srgb, #0000.5)" }}>
          <div className="w-full max-w-sm rounded-2xl overflow-hidden" style={{ background: "#fff" }}>
            <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: `1px solid ${border}` }}>
              <h2 className="text-sm font-black" style={{ color: text }}>Link Content</h2>
              <button onClick={() => setShowAdd(false)} className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: textMuted }}>
                <i className="ri-close-line" />
              </button>
            </div>
            <div className="p-5 flex flex-col gap-3">
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: textFaint }}>Content Type</label>
                <select value={form.content_type} onChange={(e) => setForm((f) => ({ ...f, content_type: e.target.value }))} className="w-full rounded-xl px-3 py-2 text-xs focus:outline-none" style={{ border: `1px solid ${border}`, color: text, background: "#f8f6f1" }}>
                  <option value="article">Article</option>
                  <option value="product">Product</option>
                  <option value="calculator">Calculator</option>
                  <option value="guide">Guide</option>
                  <option value="video">Video</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: textFaint }}>Content ID / URL</label>
                <input value={form.content_id} onChange={(e) => setForm((f) => ({ ...f, content_id: e.target.value }))} placeholder="e.g. article-slug or product-id" className="w-full rounded-xl px-3 py-2 text-xs focus:outline-none" style={{ border: `1px solid ${border}`, color: text, background: "#f8f6f1" }} />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: textFaint }}>Title (optional)</label>
                <input value={form.content_title} onChange={(e) => setForm((f) => ({ ...f, content_title: e.target.value }))} placeholder="Display title..." className="w-full rounded-xl px-3 py-2 text-xs focus:outline-none" style={{ border: `1px solid ${border}`, color: text, background: "#f8f6f1" }} />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: textFaint }}>Link Type</label>
                <select value={form.link_type} onChange={(e) => setForm((f) => ({ ...f, link_type: e.target.value }))} className="w-full rounded-xl px-3 py-2 text-xs focus:outline-none" style={{ border: `1px solid ${border}`, color: text, background: "#f8f6f1" }}>
                  <option value="references">References</option>
                  <option value="uses">Uses</option>
                  <option value="related">Related</option>
                  <option value="source">Source</option>
                </select>
              </div>
            </div>
            <div className="px-5 py-4 flex items-center gap-3" style={{ borderTop: `1px solid ${border}` }}>
              <button onClick={() => setShowAdd(false)} className="flex-1 py-3 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap" style={{ border: `1px solid ${border}`, color: textMuted }}>Cancel</button>
              <button onClick={handleAdd} disabled={!form.content_id.trim()} className="flex-1 py-3 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-40 whitespace-nowrap" style={{ background: accent }}>Add Link</button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 text-xs font-bold px-4 py-2.5 rounded-xl border bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] text-[var(--color-success)]">
          <i className="ri-check-line" />{toast}
        </div>
      )}
    </div>
  );
}