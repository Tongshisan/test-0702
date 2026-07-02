import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import SubmitRequestModal from "@/components/feature/SubmitRequestModal";
import type { BrandInterest } from "@/pages/community/components/BrandInterestPicker";

const ALL_BRANDS = [
  { name: "Victron Energy", icon: "ri-flashlight-line", tier: "premium" },
  { name: "Renogy", icon: "ri-sun-line", tier: "mid" },
  { name: "Redarc", icon: "ri-car-line", tier: "premium" },
  { name: "Battle Born", icon: "ri-battery-2-charge-line", tier: "premium" },
  { name: "Enerdrive", icon: "ri-car-line", tier: "mid" },
  { name: "Epoch Batteries", icon: "ri-battery-2-charge-line", tier: "mid" },
  { name: "Ampere Time", icon: "ri-battery-2-charge-line", tier: "budget" },
  { name: "Jinko Solar", icon: "ri-sun-line", tier: "mid" },
  { name: "LONGi Solar", icon: "ri-sun-line", tier: "mid" },
  { name: "Epever", icon: "ri-cpu-line", tier: "budget" },
  { name: "Morningstar", icon: "ri-cpu-line", tier: "premium" },
  { name: "Sterling Power", icon: "ri-car-line", tier: "mid" },
  { name: "Growatt", icon: "ri-plug-2-line", tier: "mid" },
  { name: "Xantrex", icon: "ri-plug-2-line", tier: "mid" },
  { name: "REC Group", icon: "ri-sun-line", tier: "premium" },
  { name: "SunPower", icon: "ri-sun-line", tier: "premium" },
  { name: "Sunman", icon: "ri-sun-line", tier: "mid" },
  { name: "Trojan", icon: "ri-battery-2-charge-line", tier: "mid" },
  { name: "Aims Power", icon: "ri-plug-2-line", tier: "budget" },
];

const TIER_COLOR: Record<string, string> = {
  premium: "#e8a020",
  mid: "var(--color-learn)",
  budget: "#38bdf8",
};

const TIER_BG: Record<string, string> = {
  premium: "rgba(232,160,32,0.1)",
  mid: "color-mix(in srgb, var(--color-learn) 0.1)",
  budget: "rgba(56,189,248,0.1)",
};

const TYPE_CONFIG = {
  owns: { label: "Owns", icon: "ri-checkbox-circle-fill", color: "var(--color-learn)", bg: "color-mix(in srgb, var(--color-learn) 0.08)", border: "color-mix(in srgb, var(--color-learn) 0.2)" },
  considering: { label: "Considering", icon: "ri-time-line", color: "#e8a020", bg: "rgba(232,160,32,0.08)", border: "rgba(232,160,32,0.2)" },
  following: { label: "Following", icon: "ri-eye-line", color: "#38bdf8", bg: "rgba(56,189,248,0.08)", border: "rgba(56,189,248,0.2)" },
};

interface Props {
  userId: string;
}

export default function BrandInterestWidget({ userId }: Props) {
  const [interests, setInterests] = useState<BrandInterest[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<BrandInterest[]>([]);
  const [saving, setSaving] = useState(false);
  const [activeType, setActiveType] = useState<BrandInterest["type"]>("owns");
  const [search, setSearch] = useState("");
  const [requestOpen, setRequestOpen] = useState(false);

  useEffect(() => {
    supabase
      .from("profiles")
      .select("brand_interests")
      .eq("id", userId)
      .maybeSingle()
      .then(({ data }) => {
        const raw = (data as { brand_interests?: BrandInterest[] } | null)?.brand_interests ?? [];
        setInterests(Array.isArray(raw) ? raw : []);
        setLoading(false);
      });
  }, [userId]);

  const startEdit = () => {
    setDraft([...interests]);
    setEditing(true);
  };

  const cancelEdit = () => {
    setDraft([]);
    setEditing(false);
    setSearch("");
  };

  const handleSave = async () => {
    setSaving(true);
    await supabase.from("profiles").update({ brand_interests: draft }).eq("id", userId);
    setInterests(draft);
    setSaving(false);
    setEditing(false);
    setSearch("");
  };

  const getInterest = (brand: string): BrandInterest | undefined =>
    draft.find((i) => i.brand === brand);

  const toggleBrand = (brand: string) => {
    const existing = getInterest(brand);
    if (existing) {
      if (existing.type === activeType) {
        setDraft((prev) => prev.filter((i) => i.brand !== brand));
      } else {
        setDraft((prev) => prev.map((i) => i.brand === brand ? { ...i, type: activeType } : i));
      }
    } else {
      setDraft((prev) => [...prev, { brand, type: activeType, source: "manual" }]);
    }
  };

  const filteredBrands = ALL_BRANDS.filter((b) =>
    b.name.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center py-6">
        <div className="w-4 h-4 border-2 border-[#e8a020]/30 border-t-[#e8a020] rounded-full animate-spin" />
      </div>
    );
  }

  // ── Read-only view ──────────────────────────────────────────────────────────
  if (!editing) {
    return (
      <div className="flex flex-col gap-3">
        {interests.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-6 gap-2 text-center rounded-xl border border-dashed border-[var(--color-surface-border)] bg-[var(--color-surface)]">
            <div className="w-10 h-10 flex items-center justify-center rounded-xl bg-[var(--color-surface-muted)]">
              <i className="ri-building-line text-lg text-[var(--color-ink-faint)]" />
            </div>
            <p className="text-xs font-semibold" style={{ color: "#9aab9d" }}>No brand preferences set</p>
            <p className="text-[10px]" style={{ color: "#b5c4b8" }}>Your community feed shows all posts</p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {(["owns", "considering", "following"] as const).map((type) => {
              const group = interests.filter((i) => i.type === type);
              if (group.length === 0) return null;
              const cfg = TYPE_CONFIG[type];
              return (
                <div key={type}>
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <i className={`${cfg.icon} text-[10px]`} style={{ color: cfg.color }} />
                    <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: cfg.color }}>{cfg.label}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {group.map((i) => (
                      <span
                        key={i.brand}
                        className="text-[11px] font-semibold px-2.5 py-1 rounded-full border"
                        style={{ background: cfg.bg, color: cfg.color, borderColor: cfg.border }}
                      >
                        {i.source === "system" && <i className="ri-magic-line text-[8px] mr-0.5 opacity-60" />}
                        {i.brand}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <button
          onClick={startEdit}
          className="flex items-center justify-center gap-1.5 w-full py-2.5 rounded-xl border border-[var(--color-surface-border)] bg-[var(--color-surface)] hover:bg-[var(--color-surface-muted)] hover:border-[var(--color-surface-border)] transition-all cursor-pointer text-xs font-semibold whitespace-nowrap"
          style={{ color: "#6b7c6e" }}
        >
          <i className="ri-pencil-line text-xs" />
          {interests.length === 0 ? "Set brand preferences" : "Edit preferences"}
        </button>
      </div>
    );
  }

  // ── Edit mode ───────────────────────────────────────────────────────────────
  return (
    <>
      <div className="flex flex-col gap-3">
        {/* Type selector */}
        <div className="flex gap-1 p-1 bg-[var(--color-surface-muted)] border border-[var(--color-surface-border)] rounded-xl">
          {(Object.entries(TYPE_CONFIG) as [BrandInterest["type"], typeof TYPE_CONFIG[keyof typeof TYPE_CONFIG]][]).map(([type, cfg]) => (
            <button
              key={type}
              onClick={() => setActiveType(type)}
              className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer whitespace-nowrap"
              style={activeType === type
                ? { background: "white", color: cfg.color, border: `1px solid ${cfg.border}` }
                : { color: "#9aab9d" }}
            >
              <i className={`${cfg.icon} text-[10px]`} />
              {cfg.label}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative">
          <i className="ri-search-line absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--color-ink-faint)] text-xs" />
          <input
            type="text"
            placeholder="Search brands..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[var(--color-surface)] border border-[var(--color-surface-border)] rounded-lg pl-7 pr-3 py-1.5 text-xs text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:outline-none focus:border-[#e8a020]/40"
          />
        </div>

        {/* Brand grid */}
        <div className="grid grid-cols-2 gap-1.5 max-h-48 overflow-y-auto">
          {filteredBrands.map((brand) => {
            const interest = getInterest(brand.name);
            const isSelected = !!interest;
            const typeCfg = interest ? TYPE_CONFIG[interest.type] : null;
            const tierColor = TIER_COLOR[brand.tier];
            const tierBg = TIER_BG[brand.tier];

            return (
              <button
                key={brand.name}
                onClick={() => toggleBrand(brand.name)}
                className="relative flex items-center gap-2 p-2 rounded-lg border text-left transition-all cursor-pointer"
                style={isSelected
                  ? { borderColor: typeCfg?.border ?? "#e0dbd0", background: typeCfg?.bg ?? "#f8f6f1" }
                  : { borderColor: "#e0dbd0", background: "#f8f6f1" }}
              >
                <div className="w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: tierBg }}>
                  <i className={`${brand.icon} text-[9px]`} style={{ color: tierColor }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[10px] font-bold truncate" style={{ color: isSelected ? "#1c2b1e" : "#6b7c6e" }}>{brand.name}</p>
                  {isSelected && typeCfg && (
                    <p className="text-[8px] font-semibold" style={{ color: typeCfg.color }}>{typeCfg.label}</p>
                  )}
                </div>
                {isSelected && typeCfg && (
                  <i className={`${typeCfg.icon} text-[10px] flex-shrink-0`} style={{ color: typeCfg.color }} />
                )}
              </button>
            );
          })}
        </div>

        {/* Request missing brand */}
        <button
          onClick={() => setRequestOpen(true)}
          className="flex items-center justify-center gap-1.5 py-2 border border-dashed border-[var(--color-surface-border)] rounded-lg text-[10px] text-[var(--color-ink-faint)] hover:text-[var(--color-ink-muted)] hover:border-[var(--color-ink-faint)] transition-colors cursor-pointer"
        >
          <i className="ri-add-circle-line text-[10px]" />
          Request a missing brand
        </button>

        {/* Selected summary */}
        {draft.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {draft.map((i) => {
              const cfg = TYPE_CONFIG[i.type];
              return (
                <span
                  key={i.brand}
                  className="flex items-center gap-1 text-[9px] font-semibold px-1.5 py-0.5 rounded-full border cursor-pointer hover:opacity-70"
                  style={{ background: cfg.bg, color: cfg.color, borderColor: cfg.border }}
                  onClick={() => setDraft((prev) => prev.filter((x) => x.brand !== i.brand))}
                >
                  {i.brand}
                  <i className="ri-close-line text-[8px]" />
                </span>
              );
            })}
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-2">
          <button
            onClick={cancelEdit}
            className="flex-1 py-2 rounded-lg border border-[var(--color-surface-border)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-white font-bold text-xs transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            style={{ background: "var(--color-learn)" }}
          >
            {saving ? <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <i className="ri-check-line text-xs" />}
            Save
          </button>
        </div>
      </div>

      <SubmitRequestModal isOpen={requestOpen} onClose={() => setRequestOpen(false)} defaultType="brand" />
    </>
  );
}
