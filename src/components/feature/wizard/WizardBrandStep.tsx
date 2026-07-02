/**
 * WizardBrandStep — pick manufacturer for prebuilt rigs.
 */

import { getModelsByBrand, BRANDS_BY_TYPE, getBrandsForTypeAndRegion } from "@/lib/manufacturerModels";
import type { RegionPreset } from "@/lib/wizardShared";

interface WizardBrandStepProps {
  selectedType: string | null;
  selectedRegion: RegionPreset | null;
  homeCountry: string;
  meta: { label: string } | null;
  onBack: () => void;
  onSelectBrand: (brand: string) => void;
  onSkipToLoads: () => void;
}

export default function WizardBrandStep({
  selectedType,
  selectedRegion,
  homeCountry,
  meta,
  onBack,
  onSelectBrand,
  onSkipToLoads,
}: WizardBrandStepProps) {
  const detectedCountry = selectedRegion?.country ?? homeCountry ?? "AU";
  const availableBrands = selectedType
    ? (getBrandsForTypeAndRegion(selectedType, detectedCountry).length > 0
        ? getBrandsForTypeAndRegion(selectedType, detectedCountry)
        : (BRANDS_BY_TYPE[selectedType] ?? []))
    : [];
  const brands = [...new Set(availableBrands)];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between mb-6">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer hover:opacity-70 whitespace-nowrap"
          style={{ color: "var(--color-ink-muted)" }}
        >
          <i className="ri-arrow-left-line" /> Back
        </button>
      </div>
      <div className="mb-5">
        <h2 className="text-xl md:text-2xl font-black mb-1.5" style={{ color: "var(--color-ink)" }}>
          Pick your manufacturer
        </h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
          We&apos;ll match it to known factory specs for {meta?.label.split(" / ")[0] ?? "your rig"}.
        </p>
      </div>
      {brands.length === 0 ? (
        <div
          className="rounded-xl border p-4 text-center"
          style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}
        >
          <p className="text-sm font-semibold" style={{ color: "var(--color-ink)" }}>
            No brands available for this rig type yet
          </p>
          <button
            onClick={onSkipToLoads}
            className="mt-3 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer"
            style={{ background: "var(--color-learn)" }}
          >
            Build from scratch instead
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {brands.map((brand) => {
            const modelCount = getModelsByBrand(brand).length;
            const initials = brand.slice(0, 2).toUpperCase();
            const brandHue = brand.split("").reduce((s, c) => s + c.charCodeAt(0), 0) % 360;
            const brandColor = `hsl(${brandHue} 55% 35%)`;
            const brandBg = `hsl(${brandHue} 40% 95%)`;
            return (
              <button
                key={brand}
                onClick={() => onSelectBrand(brand)}
                className="group flex flex-col items-center gap-3 px-3 py-5 rounded-xl border transition-all cursor-pointer text-center hover:-translate-y-0.5 hover:shadow-sm"
                style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}
              >
                <div
                  className="w-12 h-12 flex items-center justify-center rounded-xl text-sm font-black shadow-sm"
                  style={{ background: brandBg, color: brandColor, border: `1.5px solid ${brandColor}30` }}
                >
                  {initials}
                </div>
                <div>
                  <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
                    {brand}
                  </p>
                  <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                    {modelCount} model{modelCount !== 1 ? "s" : ""}
                  </p>
                </div>
                <div
                  className="w-6 h-6 flex items-center justify-center rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                  style={{ background: brandBg }}
                >
                  <i className="ri-arrow-right-line text-xs" style={{ color: brandColor }} />
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}