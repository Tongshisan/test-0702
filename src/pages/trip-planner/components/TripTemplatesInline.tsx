import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { normaliseJsonbArray } from "@/lib/normaliseSupabase";

interface TemplateStop {
  location_name: string;
  lat: number;
  lng: number;
  nights: number;
  notes?: string;
}

interface TripTemplate {
  id: string;
  name: string;
  description: string | null;
  country: string | null;
  region: string | null;
  stops: TemplateStop[];
  tags: string[];
  is_featured: boolean;
}

const COUNTRY_FLAGS: Record<string, string> = {
  AU: "🇦🇺", NZ: "🇳🇿", US: "🇺🇸", CA: "🇨🇦", ZA: "🇿🇦", GB: "🇬🇧",
};

const TAG_COLORS: Record<string, string> = {
  beach: "#38bdf8", coastal: "#0ea5e9", iconic: "var(--color-warning)", beginner: "var(--color-success)",
  outback: "var(--color-warning)", "4wd": "var(--color-danger)", remote: "#7c3aed", "solar-rich": "var(--color-warning)",
  scenic: "var(--color-success)", mountains: "#64748b", international: "#6366f1", summer: "var(--color-warning)",
};

interface TripTemplatesInlineProps {
  onUseTemplate?: (templateId: string) => void;
}

export default function TripTemplatesInline({ onUseTemplate }: TripTemplatesInlineProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [templates, setTemplates] = useState<TripTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [using, setUsing] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    supabase.from("trip_templates").select("*").eq("is_featured", true).order("created_at")
      .then(({ data }) => {
        if (data) setTemplates(
          (data as Record<string, unknown>[]).map((t) => ({
            ...t,
            // Normalise JSONB arrays safely
            stops: normaliseJsonbArray<TemplateStop>(t.stops),
            tags: normaliseJsonbArray<string>(t.tags),
          })) as TripTemplate[]
        );
        setLoading(false);
      });
  }, []);

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 2500); };

  const handleUseTemplate = async (template: TripTemplate) => {
    if (!user) { navigate("/auth"); return; }
    setUsing(template.id);
    try {
      const { data: trip, error } = await supabase.from("trips").insert({
        user_id: user.id,
        name: template.name,
        status: "planned",
      }).select().maybeSingle();

      if (error || !trip) throw new Error("Failed to create trip");

      const stops = template.stops.map((s, i) => ({
        trip_id: trip.id,
        location_name: s.location_name,
        lat: s.lat,
        lng: s.lng,
        nights: s.nights,
        notes: s.notes ?? null,
        order_index: i,
      }));

      await supabase.from("trip_stops").insert(stops);
      showToast(`Trip created from template!`);
      onUseTemplate?.(template.id);
      setTimeout(() => navigate("/trip-planner"), 800);
    } catch {
      showToast("Something went wrong. Try again.");
    }
    setUsing(null);
  };

  const totalNights = (stops: TemplateStop[]) => stops.reduce((a, s) => a + s.nights, 0);

  return (
    <div className="flex flex-col gap-5">
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-2xl text-sm font-bold text-white" style={{ background: "#1c2b1e" }}>
          {toast}
        </div>
      )}

      <div className="flex items-center gap-2 mb-2">
        <div className="w-8 h-8 flex items-center justify-center rounded-xl" style={{ background: "rgba(249,115,22,0.12)" }}>
          <i className="ri-file-copy-line text-sm" style={{ color: "var(--color-warning)" }} />
        </div>
        <div>
          <h2 className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Start with a Proven Route</h2>
          <p className="text-[11px]" style={{ color: "#9a9a8a" }}>Curated multi-stop itineraries built for off-grid travellers</p>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-64 rounded-2xl animate-pulse" style={{ background: "#e8e3da" }} />
          ))}
        </div>
      ) : templates.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center rounded-2xl" style={{ border: "2px dashed #e0dbd0" }}>
          <i className="ri-file-copy-line text-3xl mb-3" style={{ color: "#c0c8c2" }} />
          <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>No templates yet</p>
          <p className="text-xs" style={{ color: "#9a9a8a" }}>Templates are being curated — check back soon.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {templates.map((t) => {
            const nights = totalNights(t.stops);
            const flag = t.country ? COUNTRY_FLAGS[t.country] ?? "🌍" : "🌍";
            return (
              <div key={t.id} className="rounded-2xl border overflow-hidden flex flex-col" style={{ background: "#fff", borderColor: "#e8e3da" }}>
                <div className="p-5 flex flex-col gap-3 flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className="text-lg">{flag}</span>
                        <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "#a0b0a4" }}>{t.region ?? t.country}</span>
                      </div>
                      <h3 className="text-sm font-black leading-tight" style={{ color: "var(--color-ink)" }}>{t.name}</h3>
                      {t.description && (
                        <p className="text-xs mt-1.5 leading-relaxed" style={{ color: "#7a8a7c" }}>{t.description}</p>
                      )}
                    </div>
                    {t.is_featured && (
                      <div className="flex items-center gap-1 px-2 py-1 rounded-full flex-shrink-0" style={{ background: "rgba(249,115,22,0.10)", border: "1px solid rgba(249,115,22,0.25)" }}>
                        <i className="ri-star-fill text-[9px]" style={{ color: "var(--color-warning)" }} />
                        <span className="text-[9px] font-bold" style={{ color: "var(--color-warning)" }}>Featured</span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-1.5">
                      <i className="ri-map-pin-line text-[11px]" style={{ color: "#a0b0a4" }} />
                      <span className="text-[11px] font-semibold" style={{ color: "var(--color-ink)" }}>{t.stops.length} stops</span>
                    </div>
                    <div className="w-px h-3" style={{ background: "#e8e3da" }} />
                    <div className="flex items-center gap-1.5">
                      <i className="ri-moon-line text-[11px]" style={{ color: "#a0b0a4" }} />
                      <span className="text-[11px] font-semibold" style={{ color: "var(--color-ink)" }}>{nights} nights</span>
                    </div>
                  </div>

                  {t.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {t.tags.map((tag) => (
                        <span key={tag} className="text-[10px] font-semibold px-2 py-0.5 rounded-full" style={{ background: `${TAG_COLORS[tag] ?? "#94a3b8"}15`, color: TAG_COLORS[tag] ?? "#7a8a7c", border: `1px solid ${TAG_COLORS[tag] ?? "#94a3b8"}30` }}>
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-col gap-1.5 mt-1">
                    {t.stops.slice(0, 4).map((s, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <div className="w-4 h-4 flex items-center justify-center rounded-full text-[8px] font-black text-white flex-shrink-0" style={{ background: "var(--color-warning)" }}>
                          {i + 1}
                        </div>
                        <span className="text-[11px] font-semibold truncate" style={{ color: "var(--color-ink)" }}>{s.location_name.split(",")[0]}</span>
                        <span className="text-[10px] flex-shrink-0" style={{ color: "#a0b0a4" }}>{s.nights}n</span>
                        {s.notes && (
                          <span className="text-[10px] truncate flex-1" style={{ color: "#b0c0b4" }}>— {s.notes}</span>
                        )}
                      </div>
                    ))}
                    {t.stops.length > 4 && (
                      <p className="text-[10px] ml-6" style={{ color: "#a0b0a4" }}>+{t.stops.length - 4} more stops</p>
                    )}
                  </div>
                </div>

                <div className="px-5 pb-5">
                  <button
                    onClick={() => handleUseTemplate(t)}
                    disabled={using === t.id}
                    className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-60 transition-all"
                    style={{ background: "var(--color-warning)" }}
                  >
                    {using === t.id ? (
                      <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Creating trip...</>
                    ) : (
                      <><i className="ri-route-line" />Use This Template</>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}