import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface SourceEntry {
  id: string;
  brand: string;
  label: string;
  url: string;
  added_by: string;
  added_by_name?: string;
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

export default function SourceLibrary({ accent, border, text, textMuted, textFaint, cardBg, sidebarBg }: Props) {
  const { user } = useAuth();
  const [sources, setSources] = useState<SourceEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [newBrand, setNewBrand] = useState("");
  const [newLabel, setNewLabel] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");

  const fetchSources = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("fc_source_library")
      .select("*")
      .order("brand")
      .order("label")
      .limit(100);

    if (!data) { setSources([]); setLoading(false); return; }

    const adderIds = [...new Set(data.map((s) => s.added_by).filter(Boolean))];
    const { data: profiles } = adderIds.length > 0
      ? await supabase.from("profiles").select("id, display_name").in("id", adderIds)
      : { data: [] };

    const nameMap = new Map<string, string>();
    (profiles ?? []).forEach((p) => nameMap.set(p.id, p.display_name ?? "Unknown"));

    setSources(data.map((s) => ({ ...s, added_by_name: nameMap.get(s.added_by) ?? "Unknown" })) as SourceEntry[]);
    setLoading(false);
  }, []);

  useEffect(() => { fetchSources(); }, [fetchSources]);

  const addSource = async () => {
    if (!newBrand.trim() || !newLabel.trim() || !newUrl.trim() || !user) return;
    setSaving(true);
    await supabase.from("fc_source_library").insert({
      brand: newBrand.trim(),
      label: newLabel.trim(),
      url: newUrl.trim(),
      added_by: user.id,
    });
    setNewBrand("");
    setNewLabel("");
    setNewUrl("");
    setAdding(false);
    await fetchSources();
    setSaving(false);
  };

  const removeSource = async (id: string) => {
    if (!confirm("Remove this source?")) return;
    await supabase.from("fc_source_library").delete().eq("id", id);
    await fetchSources();
  };

  const filtered = sources.filter((s) =>
    !search.trim() ||
    s.brand.toLowerCase().includes(search.toLowerCase()) ||
    s.label.toLowerCase().includes(search.toLowerCase())
  );

  // Group by brand
  const byBrand = new Map<string, SourceEntry[]>();
  filtered.forEach((s) => {
    if (!byBrand.has(s.brand)) byBrand.set(s.brand, []);
    byBrand.get(s.brand)!.push(s);
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <p className="text-sm font-bold" style={{ color: text }}>Trusted Source Library</p>
          <p className="text-xs" style={{ color: textMuted }}>Bookmarked manufacturer URLs for quick reference</p>
        </div>
        <button
          onClick={() => setAdding((v) => !v)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
          style={{ background: `${accent}12`, border: `1px solid ${accent}25`, color: accent }}
        >
          <i className={`${adding ? "ri-close-line" : "ri-add-line"} text-xs`} />
          {adding ? "Cancel" : "Add Source"}
        </button>
      </div>

      {adding && (
        <div className="rounded-xl p-3 flex flex-col gap-2" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
          <div className="flex gap-2">
            <input
              value={newBrand}
              onChange={(e) => setNewBrand(e.target.value)}
              placeholder="Brand (e.g. Renogy)"
              className="flex-1 rounded-lg px-3 py-1.5 text-xs focus:outline-none"
              style={{ background: cardBg, border: `1px solid ${border}`, color: text }}
            />
            <input
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="Label (e.g. 200Ah Spec Sheet)"
              className="flex-1 rounded-lg px-3 py-1.5 text-xs focus:outline-none"
              style={{ background: cardBg, border: `1px solid ${border}`, color: text }}
            />
          </div>
          <input
            value={newUrl}
            onChange={(e) => setNewUrl(e.target.value)}
            placeholder="https://..."
            className="w-full rounded-lg px-3 py-1.5 text-xs focus:outline-none"
            style={{ background: cardBg, border: `1px solid ${border}`, color: text }}
          />
          <button
            onClick={addSource}
            disabled={!newBrand.trim() || !newLabel.trim() || !newUrl.trim() || saving}
            className="flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer disabled:opacity-40 whitespace-nowrap"
            style={{ background: accent, color: "white" }}
          >
            {saving ? <i className="ri-loader-4-line animate-spin text-xs" /> : <i className="ri-save-line text-xs" />}
            Save Source
          </button>
        </div>
      )}

      <div className="relative">
        <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-xs" style={{ color: textFaint }} />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by brand or label..."
          className="w-full pl-8 pr-8 py-2 rounded-xl text-xs focus:outline-none"
          style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }}
        />
        {search && (
          <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer" style={{ color: textFaint }}>
            <i className="ri-close-line text-xs" />
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex flex-col gap-2">
          {[1, 2, 3].map((i) => <div key={i} className="h-12 rounded-xl animate-pulse" style={{ background: sidebarBg }} />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center py-10 rounded-2xl" style={{ border: `1px solid ${border}`, background: sidebarBg }}>
          <i className="ri-links-line text-2xl mb-2" style={{ color: textFaint }} />
          <p className="text-sm font-semibold" style={{ color: textMuted }}>{search ? "No sources match" : "No sources yet"}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3 max-h-[400px] overflow-y-auto">
          {Array.from(byBrand.entries()).map(([brand, items]) => (
            <div key={brand}>
              <p className="text-[10px] font-black uppercase tracking-widest mb-1.5 px-1" style={{ color: textFaint }}>{brand}</p>
              <div className="flex flex-col gap-1">
                {items.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg"
                    style={{ background: cardBg, border: `1px solid ${border}` }}
                  >
                    <div className="w-6 h-6 flex items-center justify-center rounded flex-shrink-0" style={{ background: `${accent}12` }}>
                      <i className="ri-link-m text-xs" style={{ color: accent }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold truncate" style={{ color: text }}>{s.label}</p>
                      <p className="text-[9px] truncate" style={{ color: textFaint }}>{s.url}</p>
                    </div>
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-6 h-6 flex items-center justify-center rounded cursor-pointer flex-shrink-0"
                      style={{ color: accent }}
                    >
                      <i className="ri-external-link-line text-xs" />
                    </a>
                    <button
                      onClick={() => removeSource(s.id)}
                      className="w-6 h-6 flex items-center justify-center rounded cursor-pointer flex-shrink-0"
                      style={{ color: textFaint }}
                    >
                      <i className="ri-delete-bin-line text-xs" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}