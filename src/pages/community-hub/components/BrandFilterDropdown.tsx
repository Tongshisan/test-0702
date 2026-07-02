import { useState, useRef, useEffect, useCallback } from "react";
import { useBrandPreferences, type BrandPreference } from "@/hooks/useBrandPreferences";

interface BrandFilterDropdownProps {
  selectedBrands: string[];
  onBrandsChange: (brands: string[]) => void;
  position?: "inline" | "above";
  label?: string;
}

const ALL_BRANDS = [
  "Victron Energy", "Renogy", "Redarc", "Battle Born", "Enerdrive",
  "Epoch Batteries", "Ampere Time", "Jinko Solar", "LONGi Solar", "Epever",
  "Morningstar", "Sterling Power", "Growatt", "Xantrex", "REC Group",
  "SunPower", "Sunman", "Trojan", "Aims Power", "Kisae", "CTEK",
  "Projecta", "Kings", "iTechworld", "VoltX",
];

export default function BrandFilterDropdown({
  selectedBrands,
  onBrandsChange,
  position = "inline",
  label = "Filter by brand",
}: BrandFilterDropdownProps) {
  const { preferences, setBrandPreference, removeBrandPreference, preferredBrands, allBrands, loading } = useBrandPreferences();
  const [open, setOpen] = useState(false);
  const [draftBrands, setDraftBrands] = useState<string[]>(selectedBrands);
  const [showProfileNotice, setShowProfileNotice] = useState(false);
  const [savingToProfile, setSavingToProfile] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDraftBrands(selectedBrands);
  }, [selectedBrands]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setDraftBrands(selectedBrands);
      }
    };
    if (open) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open, selectedBrands]);

  const toggleDraftBrand = (brand: string) => {
    setDraftBrands((prev) =>
      prev.includes(brand) ? prev.filter((b) => b !== brand) : [...prev, brand]
    );
  };

  const handleCancel = () => {
    setDraftBrands(selectedBrands);
    setOpen(false);
  };

  const handleConfirm = useCallback(async () => {
    onBrandsChange(draftBrands);

    // Save to user profile
    setSavingToProfile(true);
    try {
      // For each selected brand, set as "following" if not already in preferences
      for (const brand of draftBrands) {
        if (!allBrands.includes(brand)) {
          await setBrandPreference(brand, "following", "manual");
        }
      }
      // Remove brands that were deselected (but only "following" type from manual source)
      for (const brand of selectedBrands) {
        if (!draftBrands.includes(brand)) {
          const pref = preferences.find((p: BrandPreference) => p.brand === brand);
          if (pref && pref.type === "following" && pref.source === "manual") {
            await removeBrandPreference(brand);
          }
        }
      }
      setShowProfileNotice(true);
      setTimeout(() => setShowProfileNotice(false), 4000);
    } catch {
      // Silently fail
    } finally {
      setSavingToProfile(false);
    }

    setOpen(false);
  }, [draftBrands, onBrandsChange, allBrands, selectedBrands, preferences, setBrandPreference, removeBrandPreference]);

  const count = selectedBrands.length;
  const hasChanges = JSON.stringify([...draftBrands].sort()) !== JSON.stringify([...selectedBrands].sort());

  return (
    <div ref={containerRef} className="relative">
      {/* Trigger button */}
      <button
        onClick={() => {
          setOpen((v) => !v);
          if (!open) setDraftBrands(selectedBrands);
        }}
        className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap border"
        style={{
          background: open ? "var(--color-surface-subtle)" : "var(--color-card)",
          borderColor: count > 0 ? "var(--color-build)" : "var(--color-surface-border)",
          color: count > 0 ? "var(--color-build)" : "var(--color-ink-muted)",
        }}
      >
        <i className="ri-filter-3-line text-xs" />
        {label}
        {count > 0 && (
          <span
            className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
            style={{ background: "var(--color-build)", color: "#fff" }}
          >
            {count}
          </span>
        )}
        <i className={`${open ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-[10px]`} />
      </button>

      {/* Dropdown */}
      {open && (
        <div
          className={`absolute z-[150] w-72 rounded-2xl border overflow-hidden shadow-lg ${
            position === "above" ? "bottom-full mb-2" : "top-full mt-2"
          }`}
          style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
        >
          {/* Header */}
          <div
            className="px-4 py-3 flex items-center justify-between"
            style={{ borderBottom: "1px solid var(--color-surface-border)", background: "var(--color-surface-subtle)" }}
          >
            <div className="flex items-center gap-2">
              <i className="ri-building-line text-xs" style={{ color: "var(--color-ink-muted)" }} />
              <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Filter by Brand</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setDraftBrands([])}
                className="text-[10px] font-semibold px-2 py-1 rounded-lg cursor-pointer whitespace-nowrap"
                style={{ color: "var(--color-ink-faint)", background: "var(--color-surface-muted)" }}
              >
                Clear
              </button>
              <button
                onClick={() => setDraftBrands(ALL_BRANDS)}
                className="text-[10px] font-semibold px-2 py-1 rounded-lg cursor-pointer whitespace-nowrap"
                style={{ color: "var(--color-build)", background: "color-mix(in srgb, var(--color-build) 8%, transparent)" }}
              >
                All
              </button>
            </div>
          </div>

          {/* Brand list */}
          <div className="max-h-64 overflow-y-auto p-2">
            {/* Your brands section */}
            {preferredBrands.length > 0 && (
              <>
                <p className="text-[9px] font-black uppercase tracking-widest px-2 py-1.5" style={{ color: "var(--color-ink-faint)" }}>
                  Your Brands
                </p>
                {preferredBrands.map((brand) => (
                  <label
                    key={`yours-${brand}`}
                    className="flex items-center gap-2.5 px-2 py-2 rounded-lg cursor-pointer transition-colors"
                    style={{ background: draftBrands.includes(brand) ? "color-mix(in srgb, var(--color-build) 6%, transparent)" : "transparent" }}
                  >
                    <input
                      type="checkbox"
                      checked={draftBrands.includes(brand)}
                      onChange={() => toggleDraftBrand(brand)}
                      className="w-4 h-4 rounded accent-[var(--color-build)] cursor-pointer"
                    />
                    <span className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{brand}</span>
                    <span className="text-[9px] ml-auto" style={{ color: "var(--color-build)" }}>yours</span>
                  </label>
                ))}
              </>
            )}

            <p className="text-[9px] font-black uppercase tracking-widest px-2 py-1.5" style={{ color: "var(--color-ink-faint)" }}>
              All Brands
            </p>
            {ALL_BRANDS.filter((b) => !preferredBrands.includes(b)).map((brand) => (
              <label
                key={brand}
                className="flex items-center gap-2.5 px-2 py-2 rounded-lg cursor-pointer transition-colors"
                style={{ background: draftBrands.includes(brand) ? "color-mix(in srgb, var(--color-build) 6%, transparent)" : "transparent" }}
              >
                <input
                  type="checkbox"
                  checked={draftBrands.includes(brand)}
                  onChange={() => toggleDraftBrand(brand)}
                  className="w-4 h-4 rounded accent-[var(--color-build)] cursor-pointer"
                />
                <span className="text-xs" style={{ color: "var(--color-ink)" }}>{brand}</span>
              </label>
            ))}
          </div>

          {/* Profile sync notice */}
          {showProfileNotice && (
            <div
              className="mx-4 mb-1 px-3 py-2 rounded-xl flex items-start gap-2"
              style={{ background: "color-mix(in srgb, var(--color-success) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-success) 15%, transparent)" }}
            >
              <i className="ri-checkbox-circle-line text-xs mt-0.5 flex-shrink-0" style={{ color: "var(--color-success)" }} />
              <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                Filters saved to your profile. These brand preferences will personalise your experience across the entire site — community feed, marketplace, and component search.
              </p>
            </div>
          )}

          {/* Footer with info */}
          {!showProfileNotice && (
            <div
              className="mx-4 mb-1 px-3 py-2 rounded-xl flex items-start gap-2"
              style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)" }}
            >
              <i className="ri-information-line text-[10px] mt-0.5 flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
              <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>
                Brand preferences are saved to your profile and used to personalise content across the site.
              </p>
            </div>
          )}

          {/* Actions */}
          <div
            className="px-4 py-3 flex items-center gap-2"
            style={{ borderTop: "1px solid var(--color-surface-border)", background: "var(--color-surface-subtle)" }}
          >
            <button
              onClick={handleCancel}
              className="flex-1 py-2.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap"
              style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)", background: "var(--color-card)" }}
            >
              Cancel
            </button>
            <button
              onClick={handleConfirm}
              disabled={!hasChanges || savingToProfile}
              className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white transition-all cursor-pointer whitespace-nowrap disabled:opacity-40"
              style={{ background: "var(--color-build)" }}
            >
              {savingToProfile ? (
                <span className="flex items-center justify-center gap-1">
                  <i className="ri-loader-4-line animate-spin text-[10px]" /> Saving...
                </span>
              ) : (
                `Apply (${draftBrands.length})`
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}