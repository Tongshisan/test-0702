import { useState } from "react";
import { Link } from "react-router-dom";
import { useRegion } from "@/hooks/useRegion";

interface RegionAwareLearnBannerProps {
  /** Which content type this page has — affects the message shown */
  contentType: "standards" | "measurements" | "wiring" | "general";
  /** Optional: override the detected region label */
  regionOverride?: string;
}

const REGION_LABELS: Record<string, string> = {
  AU: "Australia / New Zealand",
  US: "United States",
  EU: "Europe (EU)",
  UK: "United Kingdom",
  CA: "Canada",
  ZA: "South Africa",
  GLOBAL: "your region",
};

const REGION_STANDARD_NOTES: Record<string, { standards: string; wiring: string; measurements: string }> = {
  AU: {
    standards: "AS/NZS 5033 (solar), AS/NZS 3001.2 (caravans), AS/NZS 3004.2 (marine)",
    wiring: "V90/TFX flexible DC cable, PV1-F solar cable. Cable sizes in mm². Fuse sizes in amps.",
    measurements: "Metric (mm², metres, °C). Voltage: 230V AC at 50Hz.",
  },
  US: {
    standards: "NEC Article 690 (solar), NFPA 1192 (RVs), ABYC E-11 (marine)",
    wiring: "USE-2 solar cable, THWN-2 for conduit. Cable sizes in AWG. Fuse sizes in amps.",
    measurements: "AWG wire gauge (larger number = thinner wire). Voltage: 120V AC at 60Hz.",
  },
  EU: {
    standards: "IEC 62548 (solar), IEC 60364 (wiring), ISO 10133 (marine)",
    wiring: "PV1-F solar cable, H07RN-F flexible cable. Cable sizes in mm². Fuse sizes in amps.",
    measurements: "Metric (mm², metres, °C). Voltage: 230V AC at 50Hz.",
  },
  UK: {
    standards: "BS 7671 18th Edition (wiring), BS 7671 App 15 (solar), ISO 13297 (marine)",
    wiring: "PV1-F solar cable, flexible DC cable. Cable sizes in mm². Fuse sizes in amps.",
    measurements: "Metric (mm², metres, °C). Voltage: 230V AC at 50Hz.",
  },
  CA: {
    standards: "CEC Part 1 Section 64 (solar), CSA Z240 RV (caravans), TP 1332 (marine)",
    wiring: "USE-2 solar cable. Cable sizes in AWG. Fuse sizes in amps.",
    measurements: "AWG wire gauge. Voltage: 120V AC at 60Hz.",
  },
  ZA: {
    standards: "SANS 10142 (wiring), IEC 62548 (solar)",
    wiring: "PV1-F solar cable, flexible DC cable. Cable sizes in mm². Fuse sizes in amps.",
    measurements: "Metric (mm², metres, °C). Voltage: 230V AC at 50Hz.",
  },
  GLOBAL: {
    standards: "AU/NZ: AS/NZS 5033 · EU/UK: IEC 62548 · USA: NEC 690 · Marine: ABYC E-11",
    wiring: "AU/EU/UK/ZA: mm² cable sizes · USA/CA: AWG cable sizes. See Regulations page for your region.",
    measurements: "AU/EU/UK: 230V AC 50Hz · USA/CA: 120V AC 60Hz. Cable sizes vary by region.",
  },
};

const CONTENT_MESSAGES: Record<string, Record<string, string>> = {
  standards: {
    AU: "Standards shown are AU/NZ (AS/NZS). If you're in the US, EU, or UK, your applicable standards differ — see the Regulations page.",
    US: "Standards shown include NEC (USA). AU/NZ, EU, and UK users should check the Regulations page for their applicable standards.",
    EU: "Standards shown include IEC/EN (EU). AU/NZ and USA users should check the Regulations page for their applicable standards.",
    UK: "Standards shown include BS 7671 (UK). AU/NZ and USA users should check the Regulations page for their applicable standards.",
    GLOBAL: "This content references multiple regional standards. Check the Regulations page to find the standards that apply to your location.",
  },
  measurements: {
    AU: "Cable sizes are in mm² (metric). If you're in the USA or Canada, your cables are sized in AWG — see the conversion note below.",
    US: "Cable sizes in this content are in mm² (metric). In the USA, cables are sized in AWG. See the AWG conversion table in the Regulations page.",
    EU: "Cable sizes are in mm² (metric), consistent with EU/UK/AU standards.",
    UK: "Cable sizes are in mm² (metric), consistent with UK/EU/AU standards.",
    GLOBAL: "Cable sizes shown are in mm² (metric). USA/Canada users: AWG is used locally — see the Regulations page for conversion.",
  },
  wiring: {
    AU: "Wiring standards shown are AU/NZ. Cable types (V90, PV1-F) and fuse types (Class T, ANL) are consistent across regions.",
    US: "Wiring standards shown include AU/NZ references. US equivalents: PV1-F → USE-2, V90 → THWN-2. NEC Article 690 applies.",
    EU: "Wiring standards shown are broadly consistent with IEC/EN requirements. Local variations may apply.",
    GLOBAL: "Wiring standards vary by region. AU/NZ: AS/NZS 5033 · USA: NEC 690 · EU: IEC 62548. See Regulations page.",
  },
  general: {
    AU: "Content is primarily written for AU/NZ members. Some standards, prices, and product availability may differ in your region.",
    US: "Some content references AU/NZ standards and products. US equivalents are noted where relevant.",
    EU: "Some content references AU/NZ standards. EU/UK equivalents are noted where relevant.",
    GLOBAL: "This content covers global off-grid principles. Regional standards, cable sizing conventions, and product availability vary.",
  },
};

export default function RegionAwareLearnBanner({ contentType }: RegionAwareLearnBannerProps) {
  const region = useRegion();
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) return null;

  const regionCode = region.regionCode;
  const regionLabel = REGION_LABELS[regionCode] ?? "your region";
  const notes = REGION_STANDARD_NOTES[regionCode] ?? REGION_STANDARD_NOTES.GLOBAL;
  const message = CONTENT_MESSAGES[contentType]?.[regionCode] ?? CONTENT_MESSAGES[contentType]?.GLOBAL ?? "";

  // Don't show for AU users on AU-centric content (they're the primary audience)
  if (regionCode === "AU" && contentType === "general") return null;

  const isUSAWG = (regionCode === "US" || regionCode === "CA") && (contentType === "measurements" || contentType === "wiring");

  return (
    <div className="my-5 bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] rounded-xl overflow-hidden">
      <div className="px-4 py-3 flex items-start gap-3">
        <div className="w-8 h-8 flex items-center justify-center bg-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] rounded-lg flex-shrink-0 mt-0.5">
          <i className="ri-earth-line text-[var(--color-warning)] text-sm" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <p className="text-xs font-bold text-[var(--color-warning)]">
              Viewing from {regionLabel}
            </p>
            {region.detected && (
              <span className="text-[9px] bg-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] text-[var(--color-warning)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] px-1.5 py-0.5 rounded-full font-semibold">Auto-detected</span>
            )}
          </div>
          <p className="text-xs text-stone-600 leading-relaxed mb-2">{message}</p>
          <div className="flex flex-wrap gap-2 text-[10px] text-stone-500">
            <span className="flex items-center gap-1">
              <i className="ri-shield-check-line text-[var(--color-warning)] text-[10px]" />
              <strong className="text-stone-600">Standards:</strong> {notes.standards}
            </span>
          </div>
          {isUSAWG && (
            <div className="mt-2 bg-white border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] rounded-lg px-3 py-2">
              <p className="text-[10px] font-bold text-[var(--color-warning)] mb-1.5">AWG ↔ mm² Quick Reference</p>
              <div className="grid grid-cols-4 gap-1 text-[10px]">
                {[
                  ["AWG 14", "2.5mm²"], ["AWG 12", "4mm²"], ["AWG 10", "6mm²"], ["AWG 8", "10mm²"],
                  ["AWG 6", "16mm²"], ["AWG 4", "25mm²"], ["AWG 2", "35mm²"], ["AWG 1/0", "50mm²"],
                ].map(([awg, mm]) => (
                  <div key={awg} className="flex items-center gap-1">
                    <span className="text-[var(--color-warning)] font-mono font-bold">{awg}</span>
                    <span className="text-stone-400">≈</span>
                    <span className="text-stone-600 font-mono">{mm}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="mt-2 flex items-center gap-3">
            <Link to="/regulations" className="text-[10px] text-[var(--color-warning)] hover:text-[color-mix(in_srgb,var(--color-warning)_70%,transparent)] font-semibold flex items-center gap-1 cursor-pointer">
              View Regulations for your region <i className="ri-arrow-right-line text-[9px]" />
            </Link>
          </div>
        </div>
        <button
          onClick={() => setDismissed(true)}
          className="w-6 h-6 flex items-center justify-center text-stone-300 hover:text-stone-500 transition-colors cursor-pointer flex-shrink-0"
        >
          <i className="ri-close-line text-sm" />
        </button>
      </div>
    </div>
  );
}
