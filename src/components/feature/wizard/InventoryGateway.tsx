import { useState, useCallback } from "react";
import { SYSTEM_TYPE_META } from "@/lib/systemData";
import { useBrandPreferences } from "@/hooks/useBrandPreferences";

export type InventoryMode = "choose" | "recommend" | "manual";

const COMMON_BRANDS = [
  "Victron",
  "Enerdrive",
  "Redarc",
  "Renogy",
  "KickAss",
  "HardKorr",
  "BMPRO",
  "Invicta",
  "Ampere Time",
  "EcoFlow",
  "Bluetti",
  "Jackery",
];

interface InventoryGatewayProps {
  systemType: string;
  mode: InventoryMode;
  preferredBrands: string[];
  onSetMode: (mode: InventoryMode) => void;
  onToggleBrand: (brand: string) => void;
  onClearBrands: () => void;
  onContinue: () => void;
}

export default function InventoryGateway({
  systemType,
  mode,
  preferredBrands,
  onSetMode,
  onToggleBrand,
  onClearBrands,
  onContinue,
}: InventoryGatewayProps) {
  const meta = SYSTEM_TYPE_META[systemType] ?? SYSTEM_TYPE_META["van"];
  const rigLabel = meta?.label.split(" / ")[0] ?? "Rig";
  const [showAllBrands, setShowAllBrands] = useState(false);
  const { setWizardBrands } = useBrandPreferences();

  const handleContinue = useCallback(async () => {
    // Persist selected brands to profile
    if (preferredBrands.length > 0) {
      await setWizardBrands(preferredBrands);
    }
    onContinue();
  }, [preferredBrands, setWizardBrands, onContinue]);

  if (mode === "recommend") {
    return (
      <div className="space-y-4">
        {/* Gateway header */}
        <div className="rounded-2xl border p-4 mb-2" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-learn) 12%, var(--color-surface))" }}>
              <i className="ri-magic-line text-lg" style={{ color: "var(--color-learn)" }} />
            </div>
            <div>
              <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Starting from scratch</p>
              <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>
                Based on everything you&apos;ve told us, here&apos;s what you need.
              </p>
            </div>
          </div>
        </div>

        <button
          onClick={() => onSetMode("choose")}
          className="flex items-center gap-1.5 text-xs font-semibold transition-all cursor-pointer hover:opacity-70 whitespace-nowrap"
          style={{ color: "var(--color-ink-muted)" }}
        >
          <i className="ri-arrow-left-line" /> Change my situation
        </button>
      </div>
    );
  }

  if (mode === "manual") {
    return (
      <div className="space-y-4">
        {/* Gateway header */}
        <div className="rounded-2xl border p-4 mb-2" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-build) 12%, var(--color-surface))" }}>
              <i className="ri-tools-line text-lg" style={{ color: "var(--color-build)" }} />
            </div>
            <div className="flex-1">
              <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>I already have gear</p>
              <p className="text-[11px] mb-3" style={{ color: "var(--color-ink-muted)" }}>
                Tell us which brands you own and we&apos;ll filter the database to show those first. You can still add anything else.
              </p>

              {/* Brand chips */}
              <p className="text-[9px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>
                Select your brands
              </p>
              <div className="flex flex-wrap gap-2 mb-2">
                {(showAllBrands ? COMMON_BRANDS : COMMON_BRANDS.slice(0, 8)).map((brand) => {
                  const active = preferredBrands.includes(brand);
                  return (
                    <button
                      key={brand}
                      onClick={() => onToggleBrand(brand)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold border cursor-pointer transition-all whitespace-nowrap"
                      style={{
                        background: active ? "var(--color-build)" : "var(--color-surface-alt)",
                        borderColor: active ? "var(--color-build)" : "var(--color-surface-border)",
                        color: active ? "white" : "var(--color-ink-muted)",
                      }}
                    >
                      {active && <i className="ri-check-line text-[10px]" />}
                      {brand}
                    </button>
                  );
                })}
              </div>
              {!showAllBrands && COMMON_BRANDS.length > 8 && (
                <button
                  onClick={() => setShowAllBrands(true)}
                  className="text-[11px] font-semibold cursor-pointer"
                  style={{ color: "var(--color-build)" }}
                >
                  Show more brands <i className="ri-arrow-down-s-line" />
                </button>
              )}
              {preferredBrands.length > 0 && (
                <button
                  onClick={onClearBrands}
                  className="ml-3 text-[11px] font-semibold cursor-pointer"
                  style={{ color: "var(--color-ink-faint)" }}
                >
                  Clear all
                </button>
              )}

              {/* Brand persistence note */}
              {preferredBrands.length > 0 && (
                <div className="mt-3 flex items-center gap-1.5 text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                  <i className="ri-save-line text-[9px]" />
                  <span>
                    These brands will be saved to your profile and used to filter community content, learn articles, and product searches across the app.
                    You can change them anytime in your profile settings.
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => onSetMode("choose")}
            className="flex items-center gap-1.5 text-xs font-semibold transition-all cursor-pointer hover:opacity-70 whitespace-nowrap"
            style={{ color: "var(--color-ink-muted)" }}
          >
            <i className="ri-arrow-left-line" /> Back
          </button>
          <button
            onClick={handleContinue}
            className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
            style={{ background: "var(--color-build)" }}
          >
            {preferredBrands.length > 0
              ? <>Search {preferredBrands.length} brand{preferredBrands.length !== 1 ? "s" : ""} <i className="ri-arrow-right-line" /></>
              : <>Search all brands <i className="ri-arrow-right-line" /></>
            }
          </button>
        </div>
      </div>
    );
  }

  // mode === "choose"
  return (
    <div className="space-y-4">
      <div className="mb-1">
        <h2 className="text-xl md:text-2xl font-black mb-1.5" style={{ color: "var(--color-ink)" }}>
          What gear situation are you in?
        </h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
          We handle this totally differently depending on whether you&apos;re starting fresh or already own components.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* From scratch card */}
        <button
          onClick={() => onSetMode("recommend")}
          className="flex flex-col items-start gap-3 p-5 rounded-2xl border-2 cursor-pointer transition-all text-left hover:opacity-90"
          style={{
            background: "var(--color-card)",
            borderColor: "color-mix(in srgb, var(--color-learn) 25%, var(--color-border))",
          }}
        >
          <div className="w-12 h-12 flex items-center justify-center rounded-xl" style={{ background: "color-mix(in srgb, var(--color-learn) 12%, var(--color-surface))" }}>
            <i className="ri-magic-line text-xl" style={{ color: "var(--color-learn)" }} />
          </div>
          <div>
            <p className="text-base font-bold mb-1" style={{ color: "var(--color-ink)" }}>Starting from scratch</p>
            <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              I don&apos;t have anything yet. Tell me what size battery, solar, inverter and charger I need for my {rigLabel.toLowerCase()}.
            </p>
          </div>
          <div className="mt-auto w-full flex items-center gap-2 text-[11px] font-semibold" style={{ color: "var(--color-learn)" }}>
            <span>Get my shopping list</span>
            <i className="ri-arrow-right-line ml-auto" />
          </div>
        </button>

        {/* Have gear card — goes STRAIGHT to search, no brand selection needed */}
        <button
          onClick={() => onSetMode("manual")}
          className="flex flex-col items-start gap-3 p-5 rounded-2xl border-2 cursor-pointer transition-all text-left hover:opacity-90"
          style={{
            background: "var(--color-card)",
            borderColor: "color-mix(in srgb, var(--color-build) 25%, var(--color-border))",
          }}
        >
          <div className="w-12 h-12 flex items-center justify-center rounded-xl" style={{ background: "color-mix(in srgb, var(--color-build) 12%, var(--color-surface))" }}>
            <i className="ri-tools-line text-xl" style={{ color: "var(--color-build)" }} />
          </div>
          <div>
            <p className="text-base font-bold mb-1" style={{ color: "var(--color-ink)" }}>I already have gear</p>
            <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              I own some or all components already. Select your brands (optional) then search directly — no recommendations needed.
            </p>
          </div>
          <div className="mt-auto w-full flex items-center gap-2 text-[11px] font-semibold" style={{ color: "var(--color-build)" }}>
            <span>Search my gear</span>
            <i className="ri-arrow-right-line ml-auto" />
          </div>
        </button>
      </div>
    </div>
  );
}