import { useState } from "react";
import { type ListingCategory, CATEGORY_LABELS } from "@/mocks/marketplace";

interface Props {
  category: ListingCategory;
  listingTitle: string;
  onClose: () => void;
  onProceed: () => void;
}

const CHECKLISTS: Record<string, { icon: string; item: string }[]> = {
  batteries: [
    { icon: "ri-eye-line", item: "Inspect casing for swelling, cracks, or leaks — do not buy a swollen battery" },
    { icon: "ri-flashlight-line", item: "Ask seller to show voltage reading with a multimeter (should be 12.6V+ for 12V LiFePO4)" },
    { icon: "ri-thermometer-line", item: "Check for unusual heat — batteries should be cool to touch at rest" },
    { icon: "ri-information-line", item: "Confirm BMS is functional — ask for a load test if possible" },
    { icon: "ri-file-list-line", item: "Check for original documentation or purchase receipt" },
    { icon: "ri-barcode-line", item: "Note the serial number and verify it matches any documentation" },
  ],
  solar_panels: [
    { icon: "ri-eye-line", item: "Inspect glass for cracks, chips, or delamination (bubbling under the surface)" },
    { icon: "ri-sun-line", item: "Check for hot spots — dark patches on cells indicate damage" },
    { icon: "ri-plug-line", item: "Inspect MC4 connectors for corrosion or damage" },
    { icon: "ri-ruler-line", item: "Verify wattage matches listing — check the label on the back" },
    { icon: "ri-flashlight-line", item: "If possible, test output voltage in sunlight (should be close to Voc rating)" },
  ],
  charge_controllers: [
    { icon: "ri-eye-line", item: "Power on and check all LEDs and display function correctly" },
    { icon: "ri-terminal-line", item: "Check firmware version — ask if it has been updated recently" },
    { icon: "ri-plug-line", item: "Inspect all terminals for corrosion or burn marks" },
    { icon: "ri-bluetooth-line", item: "Test Bluetooth connectivity if applicable" },
    { icon: "ri-file-list-line", item: "Confirm all accessories are included (cables, remote panel, etc.)" },
  ],
  inverters: [
    { icon: "ri-plug-2-line", item: "Power on and verify AC output with a simple load (phone charger, lamp)" },
    { icon: "ri-eye-line", item: "Inspect for burn marks, corrosion, or physical damage" },
    { icon: "ri-thermometer-line", item: "Run for 5 minutes and check for unusual heat or smell" },
    { icon: "ri-volume-up-line", item: "Listen for unusual buzzing or clicking sounds" },
    { icon: "ri-file-list-line", item: "Confirm remote panel and cables are included if listed" },
  ],
  dc_dc_chargers: [
    { icon: "ri-eye-line", item: "Inspect wiring harness for cuts, burns, or corrosion" },
    { icon: "ri-flashlight-line", item: "Power on and verify charge light activates" },
    { icon: "ri-plug-line", item: "Check all connectors and terminals for damage" },
    { icon: "ri-file-list-line", item: "Confirm all mounting hardware and cables are included" },
  ],
  monitoring: [
    { icon: "ri-eye-line", item: "Power on and verify display or app connectivity works" },
    { icon: "ri-bluetooth-line", item: "Test Bluetooth or WiFi pairing" },
    { icon: "ri-plug-line", item: "Inspect shunt and wiring for damage" },
    { icon: "ri-file-list-line", item: "Confirm all cables and mounting hardware are included" },
  ],
  default: [
    { icon: "ri-eye-line", item: "Inspect item matches photos in the listing" },
    { icon: "ri-flashlight-line", item: "Test functionality before handing over payment" },
    { icon: "ri-search-line", item: "Check for hidden damage not visible in photos" },
    { icon: "ri-file-list-line", item: "Confirm all listed accessories are present" },
    { icon: "ri-barcode-line", item: "Note serial number if applicable" },
  ],
};

export default function InspectionChecklistModal({ category, listingTitle, onClose, onProceed }: Props) {
  const checklist = CHECKLISTS[category] ?? CHECKLISTS.default;
  const [checked, setChecked] = useState<Set<number>>(new Set());

  const toggle = (i: number) => {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  };

  const allChecked = checked.size === checklist.length;

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div
        className="relative w-full max-w-md rounded-2xl overflow-hidden max-h-[90vh] flex flex-col"
        style={{ background: "#fff", border: "1px solid #e0dbd0" }}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: "#f0ece4" }}>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)]">
              <i className="ri-shield-check-line text-[var(--color-warning)] text-sm" />
            </div>
            <div>
              <h3 className="text-sm font-black" style={{ color: "var(--color-ink)" }}>
                {CATEGORY_LABELS[category]} Inspection
              </h3>
              <p className="text-[10px] truncate max-w-[200px]" style={{ color: "#9aab9d" }}>{listingTitle}</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer" style={{ background: "#f0ece4", color: "#6b7c6e" }}>
            <i className="ri-close-line" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          <p className="text-xs mb-4" style={{ color: "var(--color-ink-muted)" }}>
            Before you pay, tick off each item. This protects you as a buyer.
          </p>

          <div className="flex flex-col gap-2">
            {checklist.map((item, i) => {
              const isChecked = checked.has(i);
              return (
                <button
                  key={i}
                  onClick={() => toggle(i)}
                  className="flex items-start gap-3 px-3 py-3 rounded-xl border transition-all cursor-pointer text-left"
                  style={{
                    borderColor: isChecked ? "var(--color-success)" : "#e0dbd0",
                    background: isChecked ? "#f0fdf4" : "#fff",
                  }}
                >
                  <div
                    className="w-5 h-5 rounded-md border flex items-center justify-center flex-shrink-0 mt-0.5 transition-all"
                    style={{
                      borderColor: isChecked ? "var(--color-success)" : "#c8c0b0",
                      background: isChecked ? "var(--color-success)" : "#fff",
                    }}
                  >
                    {isChecked && <i className="ri-check-line text-white text-[10px]" />}
                  </div>
                  <div className="flex items-start gap-2 flex-1">
                    <i className={`${item.icon} text-xs flex-shrink-0 mt-0.5`} style={{ color: isChecked ? "#16a34a" : "#a0b0a4" }} />
                    <p className="text-xs leading-relaxed" style={{ color: isChecked ? "#16a34a" : "var(--color-ink)" }}>
                      {item.item}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-4 p-3 rounded-xl bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]">
            <p className="text-[10px] leading-relaxed text-[var(--color-warning)]">
              <strong>Remember:</strong> Never pay before inspecting. Cash on pickup is safest.
              If something doesn&apos;t look right, walk away — no deal is worth the risk.
            </p>
          </div>
        </div>

        <div className="px-5 py-4 border-t" style={{ borderColor: "#f0ece4" }}>
          <div className="flex items-center gap-2 mb-3">
            <div className="flex-1 h-1.5 rounded-full" style={{ background: "#e0dbd0" }}>
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${(checked.size / checklist.length) * 100}%`,
                  background: allChecked ? "var(--color-success)" : "var(--color-learn)",
                }}
              />
            </div>
            <span className="text-[10px] font-bold" style={{ color: allChecked ? "#16a34a" : "#9aab9d" }}>
              {checked.size}/{checklist.length}
            </span>
          </div>
          <button
            onClick={onProceed}
            className="w-full py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: allChecked ? "var(--color-success)" : "var(--color-learn)" }}
          >
            {allChecked ? (
              <><i className="ri-shield-check-line mr-2" />All checked — proceed with confidence</>
            ) : (
              <><i className="ri-arrow-right-line mr-2" />Proceed anyway</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
