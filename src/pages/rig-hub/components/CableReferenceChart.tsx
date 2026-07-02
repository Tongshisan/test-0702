import { useState } from "react";
import { getRegionManifest } from "@/pages/cable-checker/regions";
import type { ManufacturerCableSize, ManufacturerFuseData } from "@/pages/cable-checker/regions/types";

interface CableReferenceChartProps {
  regionCode: string;
}

export default function CableReferenceChart({ regionCode }: CableReferenceChartProps) {
  const [openSection, setOpenSection] = useState<"cable" | "fuse" | null>(null);

  const manifest = getRegionManifest(regionCode);

  return (
    <div className="space-y-2">
      {/* ── Cable Ampacity Quick Reference ── */}
      <div className="rounded-xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <button
            onClick={() => setOpenSection(openSection === "cable" ? null : "cable")}
            className="flex items-center gap-2.5 cursor-pointer hover:opacity-80 transition-opacity text-left flex-1 min-w-0"
          >
            <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(200,134,10,0.12)" }}>
              <i className="ri-git-branch-line text-xs" style={{ color: "#c8860a" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[10px] font-bold" style={{ color: "var(--color-ink)" }}>
                Cable Ampacity Quick Reference
              </p>
              <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                {manifest.cableSource.manufacturer} — {manifest.cableSource.standard}
              </p>
            </div>
            <i
              className={`${openSection === "cable" ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-sm flex-shrink-0`}
              style={{ color: "var(--color-ink-faint)" }}
            />
          </button>
          <a
            href="/cable-checker/reference"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[9px] px-2 py-1 rounded-lg font-bold border cursor-pointer whitespace-nowrap transition-all hover:opacity-80 flex-shrink-0"
            style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <i className="ri-printer-line text-[9px] mr-1" />
            Printable Reference
          </a>
        </div>

        {openSection === "cable" && (
          <div className="border-t" style={{ borderColor: "var(--color-surface-border)" }}>
            {/* Source badge */}
            <div className="px-4 pt-3 pb-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[9px] px-2 py-0.5 rounded-full font-bold" style={{ background: "rgba(34,197,94,0.08)", color: "#16a34a", border: "1px solid rgba(34,197,94,0.2)" }}>
                  {manifest.sizingSystem}
                </span>
                <span className="text-[9px] px-2 py-0.5 rounded-full font-bold" style={{ background: "var(--color-surface)", color: "var(--color-ink-muted)", border: "1px solid var(--color-surface-border)" }}>
                  {manifest.displayName}
                </span>
                <a
                  href={manifest.cableSource.specUrl}
                  target="_blank"
                  rel="nofollow noopener noreferrer"
                  className="text-[9px] underline cursor-pointer hover:opacity-80 transition-opacity ml-auto"
                  style={{ color: "var(--color-ink-faint)" }}
                >
                  Source <i className="ri-external-link-line text-[8px]" />
                </a>
              </div>
              <p className="text-[9px] mt-1.5 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                Ampacity values at 30°C ambient. Apply installation derating factors below for real-world conditions.
              </p>
            </div>

            {/* Cable table */}
            <div className="overflow-x-auto px-4 pb-3">
              <table className="w-full text-[10px] min-w-[480px]">
                <thead>
                  <tr className="border-b" style={{ borderColor: "var(--color-surface-border)" }}>
                    <th className="text-left py-2 pr-2 font-bold" style={{ color: "var(--color-ink-faint)" }}>Size</th>
                    <th className="text-left py-2 pr-2 font-bold" style={{ color: "var(--color-ink-faint)" }}>mm²</th>
                    <th className="text-left py-2 pr-2 font-bold" style={{ color: "var(--color-ink-faint)" }}>Free Air</th>
                    <th className="text-left py-2 pr-2 font-bold" style={{ color: "var(--color-ink-faint)" }}>Bundled<sup> 0.70×</sup></th>
                    <th className="text-left py-2 pr-2 font-bold" style={{ color: "var(--color-ink-faint)" }}>Conduit<sup> 0.80×</sup></th>
                    <th className="text-left py-2 font-bold" style={{ color: "var(--color-ink-faint)" }}>Engine<sup> 0.60×</sup></th>
                  </tr>
                </thead>
                <tbody>
                  {manifest.cables.map((c: ManufacturerCableSize) => {
                    const bundled = Math.floor(c.ampsFreeAir * 0.70);
                    const conduit = Math.floor(c.ampsFreeAir * 0.80);
                    const engine = c.ampsEngineBay ?? Math.floor(c.ampsFreeAir * 0.60);

                    return (
                      <tr
                        key={c.nativeSize}
                        className="border-b"
                        style={{ borderColor: "rgba(0,0,0,0.04)" }}
                      >
                        <td className="py-1.5 pr-2 font-bold whitespace-nowrap" style={{ color: "var(--color-ink)" }}>
                          {c.nativeSize}
                        </td>
                        <td className="py-1.5 pr-2 whitespace-nowrap" style={{ color: "var(--color-ink-muted)" }}>
                          {c.mm2Approx}
                        </td>
                        <td className="py-1.5 pr-2 font-semibold whitespace-nowrap" style={{ color: "#16a34a" }}>
                          {c.ampsFreeAir}A
                        </td>
                        <td className="py-1.5 pr-2 font-semibold whitespace-nowrap" style={{ color: bundled >= 100 ? "#16a34a" : bundled >= 50 ? "#ca8a04" : "var(--color-ink-muted)" }}>
                          {bundled}A
                        </td>
                        <td className="py-1.5 pr-2 font-semibold whitespace-nowrap" style={{ color: "var(--color-ink-muted)" }}>
                          {conduit}A
                        </td>
                        <td className="py-1.5 font-semibold whitespace-nowrap" style={{ color: engine >= 100 ? "#ca8a04" : "var(--color-danger)" }}>
                          {engine}A
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Derating factors legend */}
            <div className="px-4 pb-3">
              <p className="text-[9px] font-bold mb-1.5" style={{ color: "var(--color-ink-faint)" }}>
                Installation Derating Factors ({manifest.standards[0]})
              </p>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {manifest.installMethods.map((m) => (
                  <div key={m.id} className="flex items-center gap-1.5">
                    <i className={`${m.icon} text-[10px]`} style={{ color: "var(--color-ink-faint)" }} />
                    <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                      {m.shortLabel}: <strong style={{ color: "var(--color-ink)" }}>×{m.deratingFactor}</strong>
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Temperature derating */}
            <div className="px-4 pb-3">
              <p className="text-[9px] font-bold mb-1.5" style={{ color: "var(--color-ink-faint)" }}>
                Temperature Derating ({manifest.tempDerating.source.standard})
              </p>
              <div className="flex flex-wrap gap-x-3 gap-y-1">
                {manifest.tempDerating.entries.map((e) => (
                  <span key={e.ambientC} className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                    {e.ambientC}°C: <strong style={{ color: e.factor >= 1 ? "#16a34a" : e.factor >= 0.7 ? "#ca8a04" : "var(--color-danger)" }}>×{e.factor.toFixed(2)}</strong>
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── Fuse Type Quick Reference ── */}
      <div className="rounded-xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <button
            onClick={() => setOpenSection(openSection === "fuse" ? null : "fuse")}
            className="flex items-center gap-2.5 cursor-pointer hover:opacity-80 transition-opacity text-left flex-1 min-w-0"
          >
            <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(234,179,8,0.12)" }}>
              <i className="ri-shield-check-line text-xs" style={{ color: "#eab308" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[10px] font-bold" style={{ color: "var(--color-ink)" }}>
                Fuse Type Quick Reference
              </p>
              <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                {manifest.fuseDefaultSource.manufacturer} — {manifest.displayName}
              </p>
            </div>
              <i
                className={`${openSection === "fuse" ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-sm flex-shrink-0`}
                style={{ color: "var(--color-ink-faint)" }}
              />
          </button>
          <a
            href="/cable-checker/reference"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[9px] px-2 py-1 rounded-lg font-bold border cursor-pointer whitespace-nowrap transition-all hover:opacity-80 flex-shrink-0"
            style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <i className="ri-printer-line text-[9px] mr-1" />
            Printable Reference
          </a>
        </div>

        {openSection === "fuse" && (
          <div className="border-t" style={{ borderColor: "var(--color-surface-border)" }}>
            <div className="px-4 pt-3 pb-2">
              <p className="text-[9px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                Fuse types available in {manifest.displayName}. Sourced from {manifest.fuseDefaultSource.manufacturer} and other manufacturers.
              </p>
            </div>

            <div className="px-4 pb-3 space-y-2">
              {manifest.fuseTypes.map((ft: ManufacturerFuseData) => (
                <div
                  key={ft.type}
                  className="rounded-lg p-3 border"
                  style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}
                >
                  <div className="flex items-start justify-between gap-3 mb-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-bold" style={{ color: "var(--color-ink)" }}>
                        {ft.type}
                      </span>
                      <span className="text-[9px] px-1.5 py-0.5 rounded-full font-bold" style={{ background: "var(--color-surface)", color: "var(--color-ink-muted)", border: "1px solid var(--color-surface-border)" }}>
                        {ft.ampRange}
                      </span>
                    </div>
                    <span className="text-[9px] whitespace-nowrap" style={{ color: "var(--color-ink-faint)" }}>
                      {ft.interruptRatingDC}
                    </span>
                  </div>
                  <p className="text-[9px] leading-relaxed mb-1.5" style={{ color: "var(--color-ink-muted)" }}>
                    <strong style={{ color: "var(--color-ink)" }}>When:</strong> {ft.whenToUse}
                  </p>
                  <div className="flex items-center gap-2 flex-wrap mb-1.5">
                    {ft.pros.slice(0, 2).map((pro) => (
                      <span key={pro} className="text-[8px] px-1.5 py-0.5 rounded-full flex items-center gap-1" style={{ background: "rgba(34,197,94,0.06)", color: "#16a34a", border: "1px solid rgba(34,197,94,0.15)" }}>
                        <i className="ri-check-line text-[8px]" /> {pro}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="text-[8px]" style={{ color: "var(--color-ink-faint)" }}>
                      {ft.manufacturerModel}
                    </span>
                    {ft.source?.specUrl && (
                      <a
                        href={ft.source.specUrl}
                        target="_blank"
                        rel="nofollow noopener noreferrer"
                        className="text-[8px] underline cursor-pointer hover:opacity-80 transition-opacity"
                        style={{ color: "var(--color-ink-faint)" }}
                      >
                        Spec sheet <i className="ri-external-link-line text-[7px]" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Standard fuse sizes */}
            <div className="px-4 pb-3">
              <p className="text-[9px] font-bold mb-1.5" style={{ color: "var(--color-ink-faint)" }}>
                Standard Fuse Sizes Available
              </p>
              <div className="flex flex-wrap gap-1">
                {manifest.fuseSizes.map((size) => (
                  <span
                    key={size}
                    className="text-[9px] px-2 py-0.5 rounded-full font-mono font-bold"
                    style={{ background: "var(--color-surface)", color: "var(--color-ink-muted)", border: "1px solid var(--color-surface-border)" }}
                  >
                    {size}A
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}