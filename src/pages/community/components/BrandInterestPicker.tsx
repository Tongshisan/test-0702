import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import SubmitRequestModal from "@/components/feature/SubmitRequestModal";

export interface BrandInterest {
  brand: string;
  type: "owns" | "considering" | "following";
  source?: "system" | "manual";
}

const ALL_BRANDS: { name: string; icon: string; tier: string }[] = [];

const TIER_COLOR: Record<string, string> = {
  premium: "#f97316",
  mid: "#22c55e",
  budget: "#38bdf8",
};

const TYPE_CONFIG = {
  owns: { label: "I own this", icon: "ri-checkbox-circle-fill", color: "#22c55e" },
  considering: { label: "Considering", icon: "ri-time-line", color: "#f97316" },
  following: { label: "Following", icon: "ri-eye-line", color: "#38bdf8" },
};

interface Props {
  open: boolean;
  onClose: () => void;
  inferredBrands: BrandInterest[];
}

export default function BrandInterestPicker({ open, onClose, inferredBrands }: Props) {
  const { user } = useAuth();
  const [interests, setInterests] = useState<BrandInterest[]>([]);
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [requestOpen, setRequestOpen] = useState(false);
  const [activeType, setActiveType] = useState<BrandInterest["type"]>("owns");
  const [liveBrands, setLiveBrands] = useState<{ name: string; icon: string; tier: string }[]>([]);

  // Fetch canonical brands from DB
  useEffect(() => {
    supabase.from("brands").select("name, tier").eq("is_active", true).order("name")
      .then(({ data }) => {
        if (data) {
          setLiveBrands(data.map((b: { name: string; tier: string }) => ({
            name: b.name,
            tier: b.tier,
            icon: b.tier === "premium" ? "ri-flashlight-line" : b.tier === "budget" ? "ri-price-tag-3-line" : "ri-building-line",
          })));
        }
      });
  }, []);

  // Pre-seed from inferred brands on open
  useEffect(() => {
    if (open && inferredBrands.length > 0) {
      setInterests(inferredBrands);
    }
  }, [open, inferredBrands]);

  if (!open) return null;

  const brandsToShow = liveBrands.length > 0 ? liveBrands : ALL_BRANDS;
  const filteredBrands = brandsToShow.filter((b) =>
    b.name.toLowerCase().includes(search.toLowerCase())
  );

  const getInterest = (brand: string): BrandInterest | undefined =>
    interests.find((i) => i.brand === brand);

  const toggleBrand = (brand: string) => {
    const existing = getInterest(brand);
    if (existing) {
      if (existing.type === activeType) {
        // Remove it
        setInterests((prev) => prev.filter((i) => i.brand !== brand));
      } else {
        // Change type
        setInterests((prev) =>
          prev.map((i) => i.brand === brand ? { ...i, type: activeType } : i)
        );
      }
    } else {
      setInterests((prev) => [...prev, { brand, type: activeType, source: "manual" }]);
    }
  };

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    await supabase
      .from("profiles")
      .update({ brand_interests: interests })
      .eq("id", user.id);
    setSaving(false);
    onClose();
  };

  const handleSkip = async () => {
    // Save inferred brands silently (even if empty) so we don't show this again
    if (user) {
      await supabase
        .from("profiles")
        .update({ brand_interests: inferredBrands.length > 0 ? inferredBrands : [] })
        .eq("id", user.id);
    }
    onClose();
  };

  const inferredNames = inferredBrands.map((b) => b.brand);

  return (
    <>
      <div
        className="fixed inset-0 z-[250] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
        onClick={(e) => { if (e.target === e.currentTarget) handleSkip(); }}
      >
        <div className="border rounded-2xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden" style={{ background: "#faf8f4", borderColor: "#d6cfc4" }}>

          {/* Header */}
          <div className="px-6 pt-6 pb-4 border-b flex-shrink-0" style={{ borderColor: "#e0dbd0" }}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-7 h-7 flex items-center justify-center rounded-lg bg-[#f97316]/15 border border-[#f97316]/25">
                    <i className="ri-building-line text-[#f97316] text-sm" />
                  </div>
                  <h2 className="text-base font-bold text-[#1c2b1e]">Personalise Your Feed</h2>
                </div>
                <p className="text-xs text-[#6b7c6e] leading-relaxed">
                  Tell us which brands you work with — we&apos;ll filter community posts to what&apos;s relevant to you. You can always change this later.
                </p>
              </div>
              <button
                onClick={handleSkip}
                className="w-7 h-7 flex items-center justify-center rounded-lg text-[#a0b0a4] hover:text-[#1c2b1e] hover:bg-[#f0ece4] transition-colors cursor-pointer flex-shrink-0"
              >
                <i className="ri-close-line text-sm" />
              </button>
            </div>

            {/* Inferred notice */}
            {inferredNames.length > 0 && (
              <div className="mt-3 flex items-start gap-2 px-3 py-2.5 bg-[color-mix(in_srgb,var(--color-success)_8%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] rounded-xl">
                <div className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <i className="ri-magic-line text-[var(--color-success)] text-xs" />
                </div>
                <p className="text-[11px] text-[color-mix(in_srgb,var(--color-success)_70%,transparent)] leading-relaxed">
                  <strong className="text-[var(--color-success)]">Auto-detected from your system:</strong>{" "}
                  {inferredNames.join(", ")} — pre-selected below. Add more or remove any.
                </p>
              </div>
            )}

            {/* Type selector */}
            <div className="mt-3 flex gap-1 p-1 rounded-xl border" style={{ background: "#f0ece4", borderColor: "#e0dbd0" }}>
              {(Object.entries(TYPE_CONFIG) as [BrandInterest["type"], typeof TYPE_CONFIG[keyof typeof TYPE_CONFIG]][]).map(([type, cfg]) => (
                <button
                  key={type}
                  onClick={() => setActiveType(type)}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                    activeType === type
                      ? "bg-white text-[#1c2b1e]"
                      : "text-[#a0b0a4] hover:text-[#6b7c6e]"
                  }`}
                  style={activeType === type ? { border: "1px solid #e0dbd0" } : {}}
                >
                  <i className={`${cfg.icon} text-xs`} style={{ color: activeType === type ? cfg.color : undefined }} />
                  {cfg.label}
                </button>
              ))}
            </div>
            <p className="text-[10px] text-[#a0b0a4] mt-1.5 px-1">
              Select a mode above, then click brands to tag them. Click again to remove.
            </p>
          </div>

          {/* Search */}
          <div className="px-4 py-3 border-b flex-shrink-0" style={{ borderColor: "#e8e2d8" }}>
            <div className="relative">
              <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-[#a0b0a4] text-sm" />
              <input
                type="text"
                placeholder="Search brands..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full border rounded-xl pl-9 pr-4 py-2 text-sm text-[#1c2b1e] placeholder-[#a0b0a4] focus:outline-none focus:border-[#f97316]/40"
                style={{ background: "#ffffff", borderColor: "#d6cfc4" }}
              />
            </div>
          </div>

          {/* Brand grid */}
          <div className="flex-1 overflow-y-auto p-4">
            <div className="grid grid-cols-3 gap-2">
              {filteredBrands.map((brand) => {
                const interest = getInterest(brand.name);
                const isSelected = !!interest;
                const isInferred = inferredNames.includes(brand.name);
                const typeCfg = interest ? TYPE_CONFIG[interest.type] : null;
                const tierColor = TIER_COLOR[brand.tier];

                return (
                  <button
                    key={brand.name}
                    onClick={() => toggleBrand(brand.name)}
                    className={`relative flex flex-col gap-2 p-3 rounded-xl border text-left transition-all cursor-pointer`}
                    style={isSelected
                      ? { background: "#f0ece4", borderColor: "#c8c0b4" }
                      : { background: "#f8f6f1", borderColor: "#e0dbd0" }}
                    onMouseEnter={(e) => { if (!isSelected) { (e.currentTarget as HTMLElement).style.background = "#f0ece4"; (e.currentTarget as HTMLElement).style.borderColor = "#d6cfc4"; } }}
                    onMouseLeave={(e) => { if (!isSelected) { (e.currentTarget as HTMLElement).style.background = "#f8f6f1"; (e.currentTarget as HTMLElement).style.borderColor = "#e0dbd0"; } }}
                  >
                    {/* Selected indicator */}
                    {isSelected && typeCfg && (
                      <div
                        className="absolute top-2 right-2 w-4 h-4 flex items-center justify-center rounded-full"
                        style={{ background: `${typeCfg.color}25`, border: `1px solid ${typeCfg.color}50` }}
                      >
                        <i className={`${typeCfg.icon} text-[8px]`} style={{ color: typeCfg.color }} />
                      </div>
                    )}

                    {/* Inferred badge */}
                    {isInferred && (
                      <div className="absolute top-2 left-2 w-3 h-3 flex items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--color-success)_30%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_50%,transparent)]">
                        <i className="ri-magic-line text-[var(--color-success)] text-[7px]" />
                      </div>
                    )}

                    <div className="flex items-center gap-1.5 mt-1">
                      <div
                        className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0"
                        style={{ background: `${tierColor}15` }}
                      >
                        <i className={`${brand.icon} text-xs`} style={{ color: tierColor }} />
                      </div>
                      <span
                        className="text-[8px] font-bold px-1 py-0.5 rounded border"
                        style={{ background: `${tierColor}12`, color: tierColor, borderColor: `${tierColor}30` }}
                      >
                        {brand.tier}
                      </span>
                    </div>

                    <p className={`text-[11px] font-bold leading-tight pr-4 ${isSelected ? "text-[#1c2b1e]" : "text-[#3d5a40]"}`}>
                      {brand.name}
                    </p>

                    {isSelected && typeCfg && (
                      <p className="text-[9px] font-semibold" style={{ color: typeCfg.color }}>
                        {typeCfg.label}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Request missing brand */}
            <button
              onClick={() => setRequestOpen(true)}
              className="mt-4 w-full flex items-center justify-center gap-2 py-2.5 border border-dashed rounded-xl text-xs text-[#a0b0a4] hover:text-[#6b7c6e] hover:border-[#c8c0b4] transition-colors cursor-pointer"
              style={{ borderColor: "#d6cfc4" }}
            >
              <i className="ri-add-circle-line" />
              Can&apos;t find your brand? Request it be added
            </button>
          </div>

          {/* Selected summary + actions */}
          <div className="px-4 py-4 border-t flex-shrink-0" style={{ borderColor: "#e0dbd0" }}>
            {interests.length > 0 && (
              <div className="mb-3 flex flex-wrap gap-1.5">
                {interests.map((i) => {
                  const cfg = TYPE_CONFIG[i.type];
                  return (
                    <span
                      key={i.brand}
                      className="flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border"
                      style={{ background: `${cfg.color}12`, color: cfg.color, borderColor: `${cfg.color}30` }}
                    >
                      <i className={`${cfg.icon} text-[9px]`} />
                      {i.brand}
                      <button
                        onClick={(e) => { e.stopPropagation(); setInterests((prev) => prev.filter((x) => x.brand !== i.brand)); }}
                        className="ml-0.5 cursor-pointer hover:opacity-70"
                      >
                        <i className="ri-close-line text-[9px]" />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                onClick={handleSkip}
                className="flex-1 py-2.5 rounded-xl border text-[#6b7c6e] hover:text-[#1c2b1e] hover:bg-[#f0ece4] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
                style={{ borderColor: "#d6cfc4" }}
              >
                {inferredBrands.length > 0 ? "Use auto-detected only" : "Skip for now"}
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#f97316] hover:bg-[#ea580c] text-white font-bold text-sm transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {saving
                  ? <><div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />Saving...</>
                  : <><i className="ri-check-line" />Save Preferences</>
                }
              </button>
            </div>
          </div>
        </div>
      </div>

      <SubmitRequestModal isOpen={requestOpen} onClose={() => setRequestOpen(false)} defaultType="brand" />
    </>
  );
}
