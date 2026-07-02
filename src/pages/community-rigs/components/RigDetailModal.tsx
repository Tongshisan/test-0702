/**
 * RigDetailModal — Full detail view for a community rig
 * Shows photo gallery, full specs, similar builds, and use-as-template CTA
 */

import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { SYSTEM_TYPE_META, type SystemType, type OffGridSystem, type LocationProfile, generateId, EMPTY_COMPONENTS } from "@/lib/systemData";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { useIsMobile } from "@/hooks/useMediaQuery";
import GuestPrompt from "@/components/feature/GuestPrompt";
import UserMiniProfile from "@/pages/community/components/UserMiniProfile";
import HardwareCompatNotes from "@/pages/community-rigs/components/HardwareCompatNotes";

interface CommunityBuild {
  id: string;
  user_id?: string | null;
  display_name: string;
  is_anonymous: boolean;
  system_snapshot: OffGridSystem;
  location_snapshot: LocationProfile | null;
  total_cost_aud: number | null;
  tags: string[];
  system_type: SystemType;
  voltage: number;
  upvotes: number;
  view_count: number;
  published_at: string;
  is_verified?: boolean;
  verified_at?: string | null;
  photo_urls?: string[];
  builder_quote?: string | null;
}

interface Props {
  build: CommunityBuild;
  isPreview: boolean;
  onClose: () => void;
  onUseTemplate: (snapshot: OffGridSystem, name: string) => void;
}

const TYPE_IMAGES: Record<string, string[]> = {
  van: [
    "https://readdy.ai/api/search-image?query=campervan%20solar%20panels%20mountain%20golden%20hour%20dramatic%20sky%20wide%20open%20road%20adventure%20photography%20cinematic%20warm%20tones%20beautiful%20natural%20landscape&width=800&height=500&seq=rig-detail-van-1&orientation=landscape",
    "https://readdy.ai/api/search-image?query=van%20interior%20solar%20battery%20setup%20lithium%20battery%20bank%20wiring%20organized%20clean%20build%20warm%20workshop%20light&width=800&height=500&seq=rig-detail-van-2&orientation=landscape",
    "https://readdy.ai/api/search-image?query=solar%20panels%20on%20van%20roof%20close%20up%20mounting%20brackets%20blue%20sky%20warm%20afternoon%20light&width=800&height=500&seq=rig-detail-van-3&orientation=landscape",
  ],
  cabin: [
    "https://readdy.ai/api/search-image?query=off-grid%20cabin%20solar%20panels%20mountain%20forest%20golden%20hour%20dramatic%20sky%20photography%20cinematic%20warm%20tones%20beautiful%20natural%20landscape&width=800&height=500&seq=rig-detail-cabin-1&orientation=landscape",
    "https://readdy.ai/api/search-image?query=off-grid%20cabin%20interior%20battery%20bank%20solar%20charge%20controller%20mounted%20wall%20organized%20wiring&width=800&height=500&seq=rig-detail-cabin-2&orientation=landscape",
    "https://readdy.ai/api/search-image?query=solar%20panels%20on%20cabin%20roof%20metal%20roof%20countryside%20golden%20afternoon%20light&width=800&height=500&seq=rig-detail-cabin-3&orientation=landscape",
  ],
  rv: [
    "https://readdy.ai/api/search-image?query=motorhome%20RV%20solar%20panels%20lakeside%20mountains%20golden%20hour%20dramatic%20sky%20campsite%20photography%20cinematic%20warm%20tones&width=800&height=500&seq=rig-detail-rv-1&orientation=landscape",
    "https://readdy.ai/api/search-image?query=RV%20motorhome%20interior%20battery%20compartment%20solar%20system%20organized%20clean%20installation&width=800&height=500&seq=rig-detail-rv-2&orientation=landscape",
  ],
  marine: [
    "https://readdy.ai/api/search-image?query=sailing%20yacht%20solar%20panels%20turquoise%20bay%20tropical%20golden%20hour%20dramatic%20sky%20photography%20cinematic%20warm%20tones%20beautiful%20coastal%20seascape&width=800&height=500&seq=rig-detail-marine-1&orientation=landscape",
    "https://readdy.ai/api/search-image?query=boat%20interior%20battery%20bank%20solar%20system%20marine%20grade%20wiring%20organized%20clean%20installation&width=800&height=500&seq=rig-detail-marine-2&orientation=landscape",
  ],
  truck: [
    "https://readdy.ai/api/search-image?query=4wd%20ute%20solar%20panels%20outback%20red%20dirt%20road%20vast%20sky%20golden%20hour%20adventure%20photography%20cinematic%20warm%20tones%20beautiful%20natural%20landscape&width=800&height=500&seq=rig-detail-ute-1&orientation=landscape",
    "https://readdy.ai/api/search-image?query=4wd%20canopy%20interior%20solar%20battery%20setup%20organized%20wiring%20dual%20battery%20system&width=800&height=500&seq=rig-detail-ute-2&orientation=landscape",
  ],
  shed: [
    "https://readdy.ai/api/search-image?query=rural%20property%20shed%20solar%20panels%20golden%20hour%20dramatic%20sky%20countryside%20photography%20cinematic%20warm%20tones%20beautiful%20natural%20landscape&width=800&height=500&seq=rig-detail-shed-1&orientation=landscape",
    "https://readdy.ai/api/search-image?query=shed%20workshop%20solar%20battery%20bank%20wall%20mounted%20organized%20wiring%20rural%20property&width=800&height=500&seq=rig-detail-shed-2&orientation=landscape",
  ],
};

// Sample builder quotes — clearly marked as demo content.
const SAMPLE_BUILDER_QUOTES: Record<string, string> = {
  au_van_01: "Went with 400W because I work from the van full-time. The extra headroom means I never stress about cloudy days.",
  eu_van_01: "Stealth was the priority. Flush panels, no roof racks, everything hidden. The 525W is more than enough for my loads.",
  uk_narrowboat_01: "Canal life is slow and power-hungry. 200Ah gets me through 2 days of cloud without starting the engine.",
  us_cabin_01: "Montana winters are brutal. I oversized everything — 800W and 300Ah means I can run the heater through a snow week.",
  au_shed_01: "Workshop runs tools, compressor, lights. 24V was the right call for the longer cable runs in the shed.",
};

function SpecRow({ icon, color, label }: { icon: string; color: string; label: string }) {
  return (
    <div className="flex items-start gap-2">
      <div className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
        <i className={`${icon} text-[11px]`} style={{ color }} />
      </div>
      <span className="text-[11px] leading-tight" style={{ color: "#5a6b5c" }}>{label}</span>
    </div>
  );
}

export default function RigDetailModal({ build, isPreview, onClose, onUseTemplate }: Props) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const isMobile = useIsMobile();
  const meta = SYSTEM_TYPE_META[build.system_type] ?? SYSTEM_TYPE_META.van;
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [showGuestSave, setShowGuestSave] = useState(false);
  const [localCloneCount, setLocalCloneCount] = useState(0);

  // Load local clone count (real user-generated data)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(`cr_clones_${build.id}`);
      if (raw) setLocalCloneCount(parseInt(raw, 10) || 0);
    } catch { /* ignore */ }
  }, [build.id]);

  const handleSaveToMyRigs = async () => {
    if (!user) {
      setShowGuestSave(true);
      return;
    }
    setSaving(true);
    try {
      const newId = generateId("build");
      const builderName = build.is_anonymous ? "Community" : build.display_name;
      const { error } = await supabase.from("saved_systems").insert({
        id: newId,
        user_id: user.id,
        name: `${build.system_snapshot?.name ?? "Build"} (inspired by ${builderName})`,
        system_type: build.system_type,
        system_label: build.system_snapshot?.name ?? "Build",
        system_color: meta.color,
        voltage: String(build.voltage),
        voltage_num: build.voltage,
        existing_components: build.system_snapshot?.existingComponents ?? EMPTY_COMPONENTS,
        build_mode: "assessment",
        inspired_by_rig_id: build.id,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
      if (error) throw error;
      setSaved(true);
      showToast(`${build.system_snapshot?.name ?? "Build"} added to your fleet — go customise it!`, "success");
      setTimeout(() => { onClose(); navigate(`/rigs/${newId}`); }, 1200);
    } catch {
      showToast("Couldn't save rig", "error");
    } finally {
      setSaving(false);
    }
  };

  const ec = build.system_snapshot?.existingComponents ?? {};
  const loc = build.location_snapshot;
  const [activePhoto, setActivePhoto] = useState(0);
  const [similarBuilds, setSimilarBuilds] = useState<CommunityBuild[]>([]);

  const photos = (build.photo_urls && build.photo_urls.length > 0)
    ? build.photo_urls
    : (TYPE_IMAGES[build.system_type] ?? TYPE_IMAGES.van);

  useEffect(() => {
    supabase
      .from("community_rigs")
      .select("id, display_name, is_anonymous, system_snapshot, location_snapshot, total_cost_aud, tags, system_type, voltage, upvotes, view_count, published_at, is_verified")
      .eq("system_type", build.system_type)
      .neq("id", build.id)
      .order("upvotes", { ascending: false })
      .limit(3)
      .then(({ data }) => {
        if (data) setSimilarBuilds(data as CommunityBuild[]);
      });
  }, [build.id, build.system_type]);

  const timeAgo = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const days = Math.floor(diff / 86400000);
    if (days === 0) return "Today";
    if (days === 1) return "Yesterday";
    if (days < 7) return `${days}d ago`;
    if (days < 30) return `${Math.floor(days / 7)}w ago`;
    return `${Math.floor(days / 30)}mo ago`;
  };

  // Compute builder quote — use real if available, else sample (clearly marked)
  const rawQuote = build.builder_quote ?? SAMPLE_BUILDER_QUOTES[build.id.replace(/-/g, "_")] ?? null;
  const builderQuote = rawQuote && isPreview
    ? `Sample builder note: "${rawQuote}"`
    : rawQuote;

  return (
    <div
      className="fixed inset-0 z-[300]"
      style={{ background: "color-mix(in srgb, #000 50%, transparent)", backdropFilter: "blur(8px)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      {/* Side drawer on desktop, bottom sheet on mobile */}
      <div
        className={`fixed z-[301] flex flex-col overflow-hidden transition-transform duration-300 ease-out ${
          isMobile
            ? "bottom-0 left-0 right-0 max-h-[92vh] rounded-t-2xl"
            : "top-0 right-0 h-full w-full max-w-3xl"
        }`}
        style={{ background: "#fff", border: `1px solid #e0dbd0`, borderWidth: isMobile ? "1px 0 0 0" : "0 0 0 1px" }}
        onClick={(e) => e.stopPropagation()}
      >
        {isMobile && (
          <div className="flex justify-center pt-3 pb-1 cursor-grab active:cursor-grabbing flex-shrink-0">
            <div className="w-10 h-1 rounded-full" style={{ background: "#e0dbd0" }} />
          </div>
        )}
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b sticky top-0 z-10" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 flex items-center justify-center rounded-xl" style={{ background: `${meta.color}15` }}>
              <i className={`${meta.icon} text-sm`} style={{ color: meta.color }} />
            </div>
            <div>
              <p className="text-sm font-bold" style={{ color: "#1c2b1e" }}>
                {build.system_snapshot?.nickname ?? build.system_snapshot?.name ?? "Community Build"}
              </p>
              <p className="text-[10px]" style={{ color: "#a0a89e" }}>
                {meta.label} · {build.voltage}V · {timeAgo(build.published_at)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isPreview && (
              <span className="text-[9px] font-black px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                Sample Data
              </span>
            )}
            {build.is_verified && (
              <span className="flex items-center gap-1 text-[9px] font-black px-2 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)] text-[var(--color-success)] border border-[color-mix(in_srgb,var(--color-success)_25%,transparent)]">
                <i className="ri-shield-check-fill text-[9px]" />
                {isPreview ? "Sample Verified" : "Verified"}
              </span>
            )}
            <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "#a0a89e" }}>
              <i className="ri-close-line text-sm" />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-5">
          {/* Photo gallery */}
          <div>
            <div className="relative h-56 rounded-xl overflow-hidden mb-2">
              <img
                src={photos[activePhoto]}
                alt={`Build photo ${activePhoto + 1}`}
                className="w-full h-full object-cover object-top transition-opacity duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
              {photos.length > 1 && (
                <>
                  <button
                    onClick={() => setActivePhoto((p) => (p - 1 + photos.length) % photos.length)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-full bg-black/50 text-white cursor-pointer"
                  >
                    <i className="ri-arrow-left-s-line text-sm" />
                  </button>
                  <button
                    onClick={() => setActivePhoto((p) => (p + 1) % photos.length)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-full bg-black/50 text-white cursor-pointer"
                  >
                    <i className="ri-arrow-right-s-line text-sm" />
                  </button>
                </>
              )}
              {build.total_cost_aud && (
                <div className="absolute bottom-3 left-3">
                  <span className="text-sm font-black text-[color-mix(in_srgb,var(--color-success)_70%,transparent)] bg-black/70 backdrop-blur-sm border border-[color-mix(in_srgb,var(--color-success)_25%,transparent)] px-2.5 py-1 rounded-full">
                    ~${build.total_cost_aud.toLocaleString()} AUD
                    {isPreview && <span className="text-[9px] opacity-60 ml-1">sample cost</span>}
                  </span>
                </div>
              )}
            </div>
            {photos.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {photos.map((photo, i) => (
                  <button
                    key={i}
                    onClick={() => setActivePhoto(i)}
                    className="w-16 h-12 rounded-lg overflow-hidden flex-shrink-0 border-2 cursor-pointer transition-all"
                    style={{ borderColor: activePhoto === i ? meta.color : "transparent" }}
                  >
                    <img src={photo} alt={`Thumbnail ${i + 1}`} className="w-full h-full object-cover" loading="lazy" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Builder info */}
          <div className="flex items-center gap-3 p-3 rounded-xl" style={{ background: "#faf8f4" }}>
            <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold text-white" style={{ background: meta.color }}>
              {build.is_anonymous ? "?" : build.display_name.slice(0, 2).toUpperCase()}
            </div>
            <div className="flex-1">
              {build.is_anonymous ? (
                <p className="text-xs font-semibold" style={{ color: "#1c2b1e" }}>
                  Anonymous Builder
                  {isPreview && <span className="ml-1 text-[9px] px-1 py-0.5 rounded bg-amber-100 text-amber-800">Sample</span>}
                </p>
              ) : (
                <UserMiniProfile displayName={build.display_name} userId={build.user_id ?? null}>
                  <p className="text-xs font-semibold cursor-pointer" style={{ color: "#1c2b1e" }}>
                    {build.display_name}
                    {isPreview && <span className="ml-1 text-[9px] px-1 py-0.5 rounded bg-amber-100 text-amber-800">Sample</span>}
                  </p>
                </UserMiniProfile>
              )}
              {loc?.locationName && (
                <p className="text-[10px] flex items-center gap-1" style={{ color: "#7a8a7c" }}>
                  <i className="ri-map-pin-line text-[9px]" />{loc.locationName}
                </p>
              )}
            </div>
            <div className="flex items-center gap-3 text-xs" style={{ color: "#a0a89e" }}>
              <span className="flex items-center gap-1">
                <i className="ri-arrow-up-line text-[10px]" />{build.upvotes}
                {isPreview && <span className="text-[9px] opacity-50 ml-0.5">demo</span>}
              </span>
              <span className="flex items-center gap-1">
                <i className="ri-eye-line text-[10px]" />{build.view_count.toLocaleString()}
                {isPreview && <span className="text-[9px] opacity-50 ml-0.5">demo</span>}
              </span>
            </div>
          </div>

          {/* Builder quote */}
          {builderQuote && (
            <div className="p-3 rounded-xl border" style={{ background: "#faf8f4", borderColor: "#e8e3da" }}>
              <div className="flex items-start gap-2">
                <i className="ri-double-quotes-l text-sm flex-shrink-0" style={{ color: "#d97706" }} />
                <div>
                  <p className="text-xs italic leading-relaxed" style={{ color: "#5a6b5c" }}>
                    {builderQuote}
                  </p>
                  {isPreview && (
                    <p className="text-[10px] mt-1 font-bold" style={{ color: "#d97706" }}>
                      Sample builder note — for preview purposes only
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Hardware compatibility notes */}
          <HardwareCompatNotes
            batteryBrand={ec.battery?.brand ?? null}
            panelBrand={ec.panels?.brand ?? null}
            mpptBrand={ec.mppt?.brand ?? null}
            inverterBrand={ec.inverter?.brand ?? null}
          />

          {/* Full specs */}
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "#a0a89e" }}>Component Specs</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {ec.battery && (
                <div className="p-3 rounded-xl border" style={{ background: "#faf8f4", borderColor: "#e8e3da" }}>
                  <p className="text-[9px] font-black uppercase tracking-wider mb-1" style={{ color: "#a0a89e" }}>Battery</p>
                  <SpecRow icon="ri-battery-2-charge-line" color="#f97316" label={`${ec.battery.brand ?? ""} ${ec.battery.ah * ec.battery.qty}Ah ${String(ec.battery.chemistry ?? "").toUpperCase()} (${ec.battery.qty}× ${ec.battery.ah}Ah)`} />
                  {ec.battery.voltageV && <SpecRow icon="ri-flashlight-line" color="#f97316" label={`${ec.battery.voltageV}V nominal`} />}
                </div>
              )}
              {ec.panels && (
                <div className="p-3 rounded-xl border" style={{ background: "#faf8f4", borderColor: "#e8e3da" }}>
                  <p className="text-[9px] font-black uppercase tracking-wider mb-1" style={{ color: "#a0a89e" }}>Solar</p>
                  <SpecRow icon="ri-sun-line" color="#d97706" label={`${ec.panels.qty}× ${ec.panels.watts}W${ec.panels.brand ? ` ${ec.panels.brand}` : ""} = ${ec.panels.qty * ec.panels.watts}W total`} />
                  {ec.panels.voc && <SpecRow icon="ri-flashlight-line" color="#d97706" label={`Voc: ${ec.panels.voc}V · Isc: ${ec.panels.isc}A`} />}
                </div>
              )}
              {ec.mppt && (
                <div className="p-3 rounded-xl border" style={{ background: "#faf8f4", borderColor: "#e8e3da" }}>
                  <p className="text-[9px] font-black uppercase tracking-wider mb-1" style={{ color: "#a0a89e" }}>MPPT</p>
                  <SpecRow icon="ri-cpu-line" color="#0891b2" label={`${ec.mppt.brand ?? ""} ${ec.mppt.maxChargeA}A MPPT`} />
                  {ec.mppt.maxPvV && <SpecRow icon="ri-flashlight-line" color="#0891b2" label={`Max PV: ${ec.mppt.maxPvV}V`} />}
                </div>
              )}
              {ec.inverter && (
                <div className="p-3 rounded-xl border" style={{ background: "#faf8f4", borderColor: "#e8e3da" }}>
                  <p className="text-[9px] font-black uppercase tracking-wider mb-1" style={{ color: "#a0a89e" }}>Inverter</p>
                  <SpecRow icon="ri-flashlight-line" color="#7c3aed" label={`${ec.inverter.brand ?? ""} ${ec.inverter.watts}W ${ec.inverter.type ?? ""}`} />
                </div>
              )}
              {ec.dcdc && (
                <div className="p-3 rounded-xl border" style={{ background: "#faf8f4", borderColor: "#e8e3da" }}>
                  <p className="text-[9px] font-black uppercase tracking-wider mb-1" style={{ color: "#a0a89e" }}>DC-DC Charger</p>
                  <SpecRow icon="ri-charging-pile-2-line" color="var(--color-success)" label={`${ec.dcdc.brand ?? ""} ${ec.dcdc.outputA}A DC-DC`} />
                </div>
              )}
            </div>
          </div>

          {/* Stats */}
          {(ec.panels || ec.battery || loc) && (
            <div className="grid grid-cols-3 gap-2">
              {[
                { value: ec.panels ? `${ec.panels.qty * ec.panels.watts}W` : "—", label: "Solar" },
                { value: ec.battery ? `${ec.battery.ah * ec.battery.qty}Ah` : "—", label: "Battery" },
                { value: loc?.avgSunHours ? `${loc.avgSunHours}h/day` : "—", label: "Sun avg" },
              ].map((s) => (
                <div key={s.label} className="rounded-xl p-3 text-center" style={{ background: "#f0ece4" }}>
                  <p className="text-sm font-black" style={{ color: "#1c2b1e" }}>{s.value}</p>
                  <p className="text-[9px]" style={{ color: "#7a8a7c" }}>{s.label}</p>
                </div>
              ))}
            </div>
          )}

          {/* Tags */}
          {build.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {build.tags.map((tag) => (
                <span key={tag} className="text-[9px] font-semibold px-2 py-0.5 rounded-full border" style={{ background: "#f0ece4", borderColor: "#d0c9bc", color: "#7a8a7c" }}>#{tag}</span>
              ))}
            </div>
          )}

          {/* Similar builds */}
          {similarBuilds.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-3">
                <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "#a0a89e" }}>
                  Similar {meta.label} Builds
                </p>
                {isPreview && (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                    Sample
                  </span>
                )}
              </div>
              <div className="space-y-2">
                {similarBuilds.map((similar) => {
                  const simMeta = SYSTEM_TYPE_META[similar.system_type] ?? SYSTEM_TYPE_META.van;
                  const simEc = similar.system_snapshot?.existingComponents ?? {};
                  return (
                    <div key={similar.id} className="flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all" style={{ background: "#faf8f4", borderColor: "#e8e3da" }}>
                      <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${simMeta.color}15` }}>
                        <i className={`${simMeta.icon} text-sm`} style={{ color: simMeta.color }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold truncate" style={{ color: "#1c2b1e" }}>
                          {similar.system_snapshot?.nickname ?? similar.system_snapshot?.name ?? "Build"}
                          {isPreview && <span className="ml-1 text-[9px] px-1 py-0.5 rounded bg-amber-100 text-amber-800">Sample</span>}
                        </p>
                        <p className="text-[10px]" style={{ color: "#7a8a7c" }}>
                          {simEc.battery ? `${simEc.battery.ah * simEc.battery.qty}Ah` : "—"} · {simEc.panels ? `${simEc.panels.qty * simEc.panels.watts}W` : "—"} · {similar.voltage}V
                        </p>
                      </div>
                      <div className="flex items-center gap-1 text-[10px]" style={{ color: "#a0a89e" }}>
                        <i className="ri-arrow-up-line text-[9px]" />{similar.upvotes}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Clone count + CTA */}
          <div className="flex flex-col gap-2 pt-2">
            {/* Clone count indicator */}
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px]" style={{ color: "#a0a89e" }}>
                <i className="ri-file-copy-line text-[10px] mr-1" />
                {isPreview
                  ? `No clone data yet${localCloneCount > 0 ? ` — you cloned this ${localCloneCount} time${localCloneCount !== 1 ? "s" : ""}` : ""}. Be the first to share!`
                  : `${localCloneCount} builder${localCloneCount !== 1 ? "s" : ""} started from this rig`}
              </span>
            </div>

            {/* Guest save prompt */}
            {showGuestSave && (
              <GuestPrompt
                action="save this rig to your fleet"
                benefit="Create a free account to save community rigs as templates and start building your own."
                context="card"
                icon="ri-stack-line"
                color={meta.color}
                onDismiss={() => setShowGuestSave(false)}
              />
            )}
            {/* Save to My Rigs — primary action */}
            <button
              onClick={handleSaveToMyRigs}
              disabled={saving || saved}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all disabled:opacity-70"
              style={{ background: saved ? "var(--color-success)" : meta.color }}
            >
              {saving ? (
                <><i className="ri-loader-4-line animate-spin" />Saving...</>
              ) : saved ? (
                <><i className="ri-check-line" />Saved to your fleet!</>
              ) : (
                <><i className="ri-stack-line" />Save to My Rigs{!user && " — sign in first"}</>
              )}
            </button>
            <div className="flex gap-2">
              <button
                onClick={() => onUseTemplate(build.system_snapshot, build.system_snapshot?.name ?? "Build")}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold border cursor-pointer whitespace-nowrap"
                style={{ borderColor: meta.color, color: meta.color, background: `color-mix(in srgb, ${meta.color} 6%, white)` }}
              >
                <i className="ri-file-copy-line" />Use as Template
              </button>
              <button
                onClick={() => { onClose(); navigate("/rigs"); }}
                className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border cursor-pointer whitespace-nowrap"
                style={{ borderColor: "#e0dbd0", color: "#6b7c6e", background: "#fff" }}
              >
                <i className="ri-add-line" />Start Fresh
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}