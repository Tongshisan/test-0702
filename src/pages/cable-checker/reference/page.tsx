import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useRegion } from "@/hooks/useRegion";
import { getRegionManifest } from "@/pages/cable-checker/regions";
import type { ManufacturerCableSize, ManufacturerFuseData, RegionInstallMethod } from "@/pages/cable-checker/regions/types";

export default function CableReferencePage() {
  const navigate = useNavigate();
  const region = useRegion();
  const regionCode = region.regionCode !== "GLOBAL" ? region.regionCode : "AU";
  const manifest = getRegionManifest(regionCode);

  const [printTriggered, setPrintTriggered] = useState(false);

  const handlePrint = () => {
    setPrintTriggered(true);
    setTimeout(() => window.print(), 100);
  };

  const today = new Date().toISOString().split("T")[0];

  return (
    <>
      {/* ── Print-only cover sheet ── */}
      <div className="hidden print:block print:mb-8 print:page-break-after-always">
        <div className="text-center py-16">
          <h1 className="text-3xl font-black mb-3" style={{ color: "#1c1917" }}>
            Cable &amp; Fuse Reference — {manifest.displayName}
          </h1>
          <p className="text-lg mb-2" style={{ color: "#57534e" }}>
            Manufacturer-backed cable ampacity and fuse data for off-grid DC installations
          </p>
          <p className="text-sm mb-6" style={{ color: "#8c8580" }}>
            Printed {today} · Region: {manifest.displayName} · Sizing: {manifest.sizingSystem}
          </p>
          <div className="w-24 h-px mx-auto mb-6" style={{ background: "#d6d3d1" }} />
          <div className="max-w-xl mx-auto text-left text-sm" style={{ color: "#57534e" }}>
            <p className="mb-3 font-bold">Data Sources:</p>
            <ul className="space-y-1.5 list-disc pl-5">
              <li>Cable ampacity: {manifest.cableSource.manufacturer} — {manifest.cableSource.standard}</li>
              <li>Fuse data: {manifest.fuseDefaultSource.manufacturer} — {manifest.fuseDefaultSource.standard}</li>
              {manifest.standards.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
            <p className="mt-4 text-xs italic" style={{ color: "#8c8580" }}>
              This reference is provided as a guide based on published manufacturer data sheets and international
              standards. Always verify ratings against current manufacturer specifications. Installation must be
              carried out by a qualified professional.
            </p>
          </div>
        </div>
      </div>

      {/* ── Page shell ── */}
      <div className="min-h-screen print:min-h-0" style={{ background: "var(--color-surface)" }}>
        {/* Non-print header */}
        <div className="print:hidden sticky top-0 z-30 border-b" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
          <div className="max-w-6xl mx-auto px-4 md:px-6 flex items-center justify-between h-14">
            <div className="flex items-center gap-3">
              <button
                onClick={() => navigate(-1)}
                className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer transition-colors hover:bg-[var(--color-surface)]"
                style={{ color: "var(--color-ink-muted)" }}
              >
                <i className="ri-arrow-left-line" />
              </button>
              <div>
                <h1 className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>
                  Cable &amp; Fuse Reference
                </h1>
                <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                  {manifest.displayName} · {manifest.sizingSystem} · {manifest.cableSource.manufacturer}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] px-2.5 py-1 rounded-full font-bold" style={{ background: "rgba(34,197,94,0.08)", color: "#16a34a", border: "1px solid rgba(34,197,94,0.2)" }}>
                {regionCode}
              </span>
              <button
                onClick={handlePrint}
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-white text-xs font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
                style={{ background: "var(--color-primary)" }}
              >
                <i className="ri-printer-line" />
                Print Reference
              </button>
            </div>
          </div>
        </div>

        <div className="max-w-6xl mx-auto px-4 md:px-6 py-6 md:py-8 print:py-2 print:px-2 space-y-8 print:space-y-4">

          {/* ── SECTION 1: Cable Ampacity Table ── */}
          <section className="print:page-break-inside-avoid">
            <div className="print:hidden mb-4">
              <h2 className="text-base font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>
                Cable Ampacity — {manifest.displayName}
              </h2>
              <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
                Published ampacity at 30°C ambient in free air. Apply installation and temperature derating for real-world conditions.
              </p>
            </div>

            {/* Print header */}
            <div className="hidden print:block mb-3">
              <h2 className="text-lg font-black" style={{ color: "#1c1917" }}>
                Cable Ampacity — {manifest.displayName} ({manifest.sizingSystem})
              </h2>
              <p className="text-xs" style={{ color: "#57534e" }}>
                Source: {manifest.cableSource.manufacturer} · {manifest.cableSource.standard}
                {" · "}<a href={manifest.cableSource.specUrl} className="underline" style={{ color: "#1d4ed8" }}>{manifest.cableSource.specUrl}</a>
                {" · "}Data accessed: {manifest.cableSource.dateAccessed}
              </p>
            </div>

            <div className="rounded-xl border overflow-hidden print:border-black print:rounded-none" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
              <div className="overflow-x-auto">
                <table className="w-full text-xs min-w-[600px]">
                  <thead>
                    <tr className="border-b print:border-black" style={{ borderColor: "var(--color-surface-border)" }}>
                      <th className="text-left px-4 py-2.5 font-bold print:text-black" style={{ color: "var(--color-ink-faint)" }}>
                        Size ({manifest.sizingSystem})
                      </th>
                      <th className="text-left px-4 py-2.5 font-bold print:text-black" style={{ color: "var(--color-ink-faint)" }}>
                        mm² approx
                      </th>
                      <th className="text-left px-4 py-2.5 font-bold print:text-black" style={{ color: "var(--color-ink-faint)" }}>
                        Conductor
                      </th>
                      <th className="text-left px-4 py-2.5 font-bold print:text-black" style={{ color: "var(--color-ink-faint)" }}>
                        Insulation
                      </th>
                      <th className="text-right px-4 py-2.5 font-bold print:text-black" style={{ color: "#16a34a" }}>
                        Free Air (30°C)
                      </th>
                      <th className="text-right px-4 py-2.5 font-bold print:text-black" style={{ color: "var(--color-ink-faint)" }}>
                        Bundled ×0.70
                      </th>
                      <th className="text-right px-4 py-2.5 font-bold print:text-black" style={{ color: "var(--color-ink-faint)" }}>
                        Conduit ×0.80
                      </th>
                      <th className="text-right px-4 py-2.5 font-bold print:text-black" style={{ color: "var(--color-ink-faint)" }}>
                        Engine Bay ×0.60
                      </th>
                      <th className="text-right px-4 py-2.5 font-bold print:text-black" style={{ color: "var(--color-ink-faint)" }}>
                        Ω/m (75°C)
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {manifest.cables.map((c: ManufacturerCableSize, i: number) => {
                      const bundled = Math.floor(c.ampsFreeAir * 0.70);
                      const conduit = Math.floor(c.ampsFreeAir * 0.80);
                      const engine = c.ampsEngineBay ?? Math.floor(c.ampsFreeAir * 0.60);
                      const isAlt = i % 2 === 0;
                      return (
                        <tr
                          key={c.nativeSize}
                          className="border-b print:border-gray-300"
                          style={{ borderColor: "var(--color-surface-border)", background: isAlt ? "transparent" : "rgba(0,0,0,0.02)" }}
                        >
                          <td className="px-4 py-2 font-bold whitespace-nowrap print:text-black" style={{ color: "var(--color-ink)" }}>
                            {c.nativeSize}
                          </td>
                          <td className="px-4 py-2 whitespace-nowrap print:text-black" style={{ color: "var(--color-ink-muted)" }}>
                            {c.mm2Approx}
                          </td>
                          <td className="px-4 py-2 whitespace-nowrap print:text-black" style={{ color: "var(--color-ink-muted)", fontSize: "10px" }}>
                            {c.conductorMaterial}
                          </td>
                          <td className="px-4 py-2 whitespace-nowrap print:text-black" style={{ color: "var(--color-ink-muted)", fontSize: "10px" }}>
                            {c.insulationType}
                          </td>
                          <td className="px-4 py-2 text-right font-semibold whitespace-nowrap print:text-black" style={{ color: "#16a34a" }}>
                            {c.ampsFreeAir}A
                          </td>
                          <td className="px-4 py-2 text-right whitespace-nowrap print:text-black" style={{ color: bundled >= 100 ? "#16a34a" : bundled >= 50 ? "#a16207" : "var(--color-ink-muted)" }}>
                            {bundled}A
                          </td>
                          <td className="px-4 py-2 text-right whitespace-nowrap print:text-black" style={{ color: "var(--color-ink-muted)" }}>
                            {conduit}A
                          </td>
                          <td className="px-4 py-2 text-right whitespace-nowrap print:text-black" style={{ color: engine >= 100 ? "#a16207" : "var(--color-danger)" }}>
                            {engine}A
                          </td>
                          <td className="px-4 py-2 text-right font-mono whitespace-nowrap print:text-black" style={{ color: "var(--color-ink-muted)", fontSize: "10px" }}>
                            {c.resistanceOhmPerM}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Source row — non-print */}
              <div className="print:hidden px-4 py-2.5 border-t flex items-center gap-3 flex-wrap" style={{ borderColor: "var(--color-surface-border)" }}>
                <span className="text-[10px] font-bold" style={{ color: "var(--color-ink-faint)" }}>Source:</span>
                <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                  {manifest.cableSource.manufacturer} — {manifest.cableSource.productLine}
                </span>
                <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                  {manifest.cableSource.standard}
                </span>
                <a
                  href={manifest.cableSource.specUrl}
                  target="_blank"
                  rel="nofollow noopener noreferrer"
                  className="text-[10px] underline ml-auto"
                  style={{ color: "var(--color-ink-faint)" }}
                >
                  {manifest.cableSource.specUrl} <i className="ri-external-link-line text-[9px]" />
                </a>
              </div>
            </div>
          </section>

          {/* ── SECTION 2: Installation Derating ── */}
          <section className="print:page-break-inside-avoid">
            <h2 className="text-sm font-extrabold mb-3 print:text-black print:text-base" style={{ color: "var(--color-ink)" }}>
              Installation Method Derating Factors
            </h2>
            <p className="text-[10px] mb-3 print:text-xs print:text-black" style={{ color: "var(--color-ink-muted)" }}>
              Source: {manifest.standards[0]}. Multiply the free-air ampacity by the derating factor for your installation condition.
            </p>
            <div className="rounded-xl border overflow-hidden print:border-black print:rounded-none" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
              <div className="overflow-x-auto">
                <table className="w-full text-xs min-w-[500px]">
                  <thead>
                    <tr className="border-b print:border-black" style={{ borderColor: "var(--color-surface-border)" }}>
                      <th className="text-left px-4 py-2.5 font-bold print:text-black" style={{ color: "var(--color-ink-faint)" }}>Method</th>
                      <th className="text-center px-4 py-2.5 font-bold print:text-black" style={{ color: "var(--color-ink-faint)" }}>Factor</th>
                      <th className="text-left px-4 py-2.5 font-bold print:text-black" style={{ color: "var(--color-ink-faint)" }}>Description</th>
                      <th className="text-left px-4 py-2.5 font-bold print:text-black" style={{ color: "var(--color-ink-faint)" }}>Standard Reference</th>
                    </tr>
                  </thead>
                  <tbody>
                    {manifest.installMethods.map((m: RegionInstallMethod, i: number) => (
                      <tr
                        key={m.id}
                        className="border-b print:border-gray-300"
                        style={{ borderColor: "var(--color-surface-border)", background: i % 2 === 0 ? "transparent" : "rgba(0,0,0,0.02)" }}
                      >
                        <td className="px-4 py-2 font-bold whitespace-nowrap print:text-black" style={{ color: "var(--color-ink)" }}>{m.shortLabel}</td>
                        <td className={`px-4 py-2 text-center font-bold whitespace-nowrap print:text-black ${m.deratingFactor >= 0.8 ? "text-[#16a34a]" : m.deratingFactor >= 0.6 ? "text-[#a16207]" : "text-[#dc2626]"}`}>
                          ×{m.deratingFactor}
                        </td>
                        <td className="px-4 py-2 print:text-black" style={{ color: "var(--color-ink-muted)", fontSize: "10px" }}>{m.description}</td>
                        <td className="px-4 py-2 print:text-black" style={{ color: "var(--color-ink-faint)", fontSize: "9px" }}>{m.standardRef}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* ── SECTION 3: Temperature Derating ── */}
          <section className="print:page-break-inside-avoid">
            <h2 className="text-sm font-extrabold mb-3 print:text-black print:text-base" style={{ color: "var(--color-ink)" }}>
              Temperature Derating
            </h2>
            <p className="text-[10px] mb-3 print:text-xs print:text-black" style={{ color: "var(--color-ink-muted)" }}>
              Source: {manifest.tempDerating.source.manufacturer} — {manifest.tempDerating.source.standard}
              {" · "}<a href={manifest.tempDerating.source.specUrl} target="_blank" rel="nofollow noopener noreferrer" className="underline print:text-blue-700" style={{ color: "var(--color-ink-faint)" }}>{manifest.tempDerating.source.specUrl}</a>
            </p>
            <div className="rounded-xl border overflow-hidden print:border-black print:rounded-none" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
              <div className="overflow-x-auto">
                <table className="w-full text-xs min-w-[300px]">
                  <thead>
                    <tr className="border-b print:border-black" style={{ borderColor: "var(--color-surface-border)" }}>
                      <th className="text-left px-4 py-2.5 font-bold print:text-black" style={{ color: "var(--color-ink-faint)" }}>Ambient Temp (°C)</th>
                      <th className="text-right px-4 py-2.5 font-bold print:text-black" style={{ color: "var(--color-ink-faint)" }}>Correction Factor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {manifest.tempDerating.entries.map((e, i) => (
                      <tr
                        key={e.ambientC}
                        className="border-b print:border-gray-300"
                        style={{ borderColor: "var(--color-surface-border)", background: i % 2 === 0 ? "transparent" : "rgba(0,0,0,0.02)" }}
                      >
                        <td className="px-4 py-2 font-bold print:text-black" style={{ color: "var(--color-ink)" }}>{e.ambientC}°C</td>
                        <td className={`px-4 py-2 text-right font-bold print:text-black ${e.factor >= 0.9 ? "text-[#16a34a]" : e.factor >= 0.7 ? "text-[#a16207]" : "text-[#dc2626]"}`}>
                          ×{e.factor.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {manifest.tempDerating.note && (
                <div className="px-4 py-2.5 border-t print:border-black" style={{ borderColor: "var(--color-surface-border)" }}>
                  <p className="text-[10px] print:text-[9px] print:text-black" style={{ color: "var(--color-ink-muted)" }}>{manifest.tempDerating.note}</p>
                </div>
              )}
            </div>
          </section>

          {/* ── SECTION 4: Fuse Types ── */}
          <section className="print:page-break-before-always">
            <div className="print:hidden mb-4">
              <h2 className="text-base font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>
                Fuse Types — {manifest.displayName}
              </h2>
              <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
                Manufacturer-backed fuse data with interrupt ratings and application guidance.
              </p>
            </div>

            {/* Print header */}
            <div className="hidden print:block mb-3">
              <h2 className="text-lg font-black" style={{ color: "#1c1917" }}>
                Fuse Types — {manifest.displayName}
              </h2>
              <p className="text-xs" style={{ color: "#57534e" }}>
                Source: {manifest.fuseDefaultSource.manufacturer} · {manifest.fuseDefaultSource.standard}
                {" · "}<a href={manifest.fuseDefaultSource.specUrl} className="underline" style={{ color: "#1d4ed8" }}>{manifest.fuseDefaultSource.specUrl}</a>
              </p>
            </div>

            <div className="space-y-3 print:space-y-1.5">
              {manifest.fuseTypes.map((ft: ManufacturerFuseData) => (
                <div
                  key={ft.type}
                  className="rounded-xl border p-4 print:border-black print:rounded-none print:p-3 print:page-break-inside-avoid"
                  style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
                >
                  <div className="flex items-start justify-between gap-3 flex-wrap mb-2">
                    <div>
                      <h3 className="text-sm font-bold print:text-black" style={{ color: "var(--color-ink)" }}>
                        {ft.type}
                      </h3>
                      <p className="text-[10px] print:text-[9px] print:text-black" style={{ color: "var(--color-ink-muted)" }}>
                        {ft.manufacturerModel}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] px-2 py-0.5 rounded-full font-bold border print:border-black print:text-black" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
                        {ft.ampRange}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full font-bold print:text-black" style={{ background: "rgba(234,179,8,0.08)", color: "#a16207", border: "1px solid rgba(234,179,8,0.2)" }}>
                        {ft.voltageRating}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full font-bold print:text-black" style={{ background: "rgba(239,68,68,0.08)", color: "#dc2626", border: "1px solid rgba(239,68,68,0.2)" }}>
                        Interrupt: {ft.interruptRatingDC}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 print:gap-1.5 mb-2">
                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-widest mb-0.5 print:text-black" style={{ color: "var(--color-ink-faint)" }}>
                        When to use
                      </p>
                      <p className="text-[10px] leading-relaxed print:text-[9px] print:text-black" style={{ color: "var(--color-ink-muted)" }}>
                        {ft.whenToUse}
                      </p>
                    </div>
                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-widest mb-0.5 print:text-black" style={{ color: "var(--color-ink-faint)" }}>
                        Caution
                      </p>
                      <p className="text-[10px] leading-relaxed print:text-[9px] print:text-black" style={{ color: "#dc2626" }}>
                        {ft.caution}
                      </p>
                    </div>
                  </div>

                  {/* Pros */}
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {ft.pros.map((pro) => (
                      <span key={pro} className="text-[9px] px-2 py-0.5 rounded-full border print:border-black print:text-black" style={{ background: "rgba(34,197,94,0.06)", color: "#16a34a", borderColor: "rgba(34,197,94,0.15)" }}>
                        ✓ {pro}
                      </span>
                    ))}
                  </div>

                  {/* Source */}
                  <div className="flex items-center gap-3 flex-wrap text-[9px] print:text-[8px]">
                    <span className="print:text-black" style={{ color: "var(--color-ink-faint)" }}>
                      Standard: {ft.source.standard}
                    </span>
                    {ft.source.specUrl && (
                      <a
                        href={ft.source.specUrl}
                        target="_blank"
                        rel="nofollow noopener noreferrer"
                        className="underline print:text-blue-700"
                        style={{ color: "var(--color-ink-faint)" }}
                      >
                        {ft.source.specUrl} <i className="ri-external-link-line print:hidden" />
                      </a>
                    )}
                    <span className="print:text-black" style={{ color: "var(--color-ink-faint)" }}>
                      Data accessed: {ft.source.dateAccessed}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* ── SECTION 5: Standard Fuse Sizes ── */}
          <section className="print:page-break-inside-avoid">
            <h2 className="text-sm font-extrabold mb-3 print:text-black print:text-base" style={{ color: "var(--color-ink)" }}>
              Standard Fuse Sizes Available — {manifest.displayName}
            </h2>
            <div className="rounded-xl border p-4 print:border-black print:rounded-none" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
              <div className="flex flex-wrap gap-1.5">
                {manifest.fuseSizes.map((size) => (
                  <span
                    key={size}
                    className="text-[10px] px-2.5 py-1 rounded-full font-mono font-bold border print:border-black print:text-black"
                    style={{ background: "var(--color-surface)", color: "var(--color-ink)", borderColor: "var(--color-surface-border)" }}
                  >
                    {size}A
                  </span>
                ))}
              </div>
            </div>
          </section>

          {/* ── SECTION 6: Regulatory Standards ── */}
          <section className="print:page-break-inside-avoid">
            <h2 className="text-sm font-extrabold mb-3 print:text-black print:text-base" style={{ color: "var(--color-ink)" }}>
              Applicable Standards — {manifest.displayName}
            </h2>
            <div className="rounded-xl border p-4 print:border-black print:rounded-none" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
              <ul className="space-y-2">
                {manifest.standards.map((s) => (
                  <li key={s} className="flex items-start gap-2">
                    <i className="ri-checkbox-circle-line text-xs mt-0.5 flex-shrink-0 print:text-black" style={{ color: "#16a34a" }} />
                    <span className="text-xs print:text-black" style={{ color: "var(--color-ink)" }}>{s}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* ── SECTION 7: Data Sources (full audit trail) ── */}
          <section className="print:page-break-inside-avoid">
            <h2 className="text-sm font-extrabold mb-3 print:text-black print:text-base" style={{ color: "var(--color-ink)" }}>
              Data Sources &amp; Audit Trail
            </h2>
            <div className="rounded-xl border p-4 print:border-black print:rounded-none space-y-3 print:space-y-2" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
              <div>
                <h3 className="text-xs font-bold mb-1 print:text-black" style={{ color: "var(--color-ink)" }}>Cable Ampacity Data</h3>
                <div className="text-[10px] space-y-0.5 print:text-[9px] print:text-black" style={{ color: "var(--color-ink-muted)" }}>
                  <p><strong style={{ color: "var(--color-ink)" }}>Manufacturer:</strong> {manifest.cableSource.manufacturer}</p>
                  <p><strong style={{ color: "var(--color-ink)" }}>Product Line:</strong> {manifest.cableSource.productLine}</p>
                  <p><strong style={{ color: "var(--color-ink)" }}>Standard:</strong> {manifest.cableSource.standard}</p>
                  <p><strong style={{ color: "var(--color-ink)" }}>Spec URL:</strong> <a href={manifest.cableSource.specUrl} target="_blank" rel="nofollow noopener noreferrer" className="underline print:text-blue-700" style={{ color: "#1d4ed8" }}>{manifest.cableSource.specUrl}</a></p>
                  <p><strong style={{ color: "var(--color-ink)" }}>Date Accessed:</strong> {manifest.cableSource.dateAccessed}</p>
                </div>
              </div>

              <div className="print:hidden w-full h-px" style={{ background: "var(--color-surface-border)" }} />

              <div>
                <h3 className="text-xs font-bold mb-1 print:text-black" style={{ color: "var(--color-ink)" }}>Fuse Data</h3>
                <div className="text-[10px] space-y-0.5 print:text-[9px] print:text-black" style={{ color: "var(--color-ink-muted)" }}>
                  <p><strong style={{ color: "var(--color-ink)" }}>Default Source:</strong> {manifest.fuseDefaultSource.manufacturer} — {manifest.fuseDefaultSource.productLine}</p>
                  <p><strong style={{ color: "var(--color-ink)" }}>Standard:</strong> {manifest.fuseDefaultSource.standard}</p>
                  <p><strong style={{ color: "var(--color-ink)" }}>Spec URL:</strong> <a href={manifest.fuseDefaultSource.specUrl} target="_blank" rel="nofollow noopener noreferrer" className="underline print:text-blue-700" style={{ color: "#1d4ed8" }}>{manifest.fuseDefaultSource.specUrl}</a></p>
                  <p><strong style={{ color: "var(--color-ink)" }}>Date Accessed:</strong> {manifest.fuseDefaultSource.dateAccessed}</p>
                </div>
                <div className="mt-2 space-y-1.5">
                  <p className="text-[9px] font-bold print:text-black" style={{ color: "var(--color-ink-faint)" }}>Individual fuse type sources:</p>
                  {manifest.fuseTypes.map((ft) => (
                    <div key={ft.type} className="text-[9px] flex items-center gap-2 flex-wrap print:text-[8px]">
                      <span className="font-bold print:text-black" style={{ color: "var(--color-ink)" }}>{ft.type}:</span>
                      <span className="print:text-black" style={{ color: "var(--color-ink-muted)" }}>
                        {ft.source.manufacturer} — {ft.source.productLine} — {ft.source.standard}
                        {ft.source.specUrl && (
                          <> — <a href={ft.source.specUrl} target="_blank" rel="nofollow noopener noreferrer" className="underline print:text-blue-700" style={{ color: "#1d4ed8" }}>{ft.source.specUrl}</a></>
                        )}
                        {" — "}Accessed: {ft.source.dateAccessed}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* ── Footer / Disclaimer ── */}
          <section className="print:page-break-inside-avoid">
            <div className="rounded-xl border p-4 print:border-black print:rounded-none" style={{ background: "rgba(239,68,68,0.04)", borderColor: "rgba(239,68,68,0.12)" }}>
              <div className="flex items-start gap-2 mb-2">
                <i className="ri-shield-check-line text-xs mt-0.5 flex-shrink-0 print:text-black" style={{ color: "#dc2626" }} />
                <div>
                  <p className="text-[10px] font-bold mb-0.5 print:text-black" style={{ color: "#dc2626" }}>
                    Important Disclaimer
                  </p>
                  <p className="text-[10px] leading-relaxed print:text-[9px] print:text-black" style={{ color: "var(--color-ink-muted)" }}>
                    This reference document is provided as a guide based on published manufacturer data sheets and
                    international standards. Cable ampacity values are correct at the time of data collection
                    ({manifest.cableSource.dateAccessed}) but manufacturers may update their specifications.
                    Always verify ratings against the current version of the manufacturer&apos;s published data sheet.
                  </p>
                  <p className="text-[10px] leading-relaxed mt-1.5 print:text-[9px] print:text-black" style={{ color: "var(--color-ink-muted)" }}>
                    These results are NOT a substitute for advice from a qualified auto-electrician, marine electrician,
                    or licensed electrical contractor. All high-current DC wiring must be checked by a qualified
                    professional before use. DIY Off-Grid Advisor accepts no liability for installations made based
                    on these reference tables.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-4 text-center print:mt-3">
              <p className="text-[10px] print:text-[9px] print:text-black" style={{ color: "var(--color-ink-faint)" }}>
                Printed {today} · {manifest.displayName} · Sizing: {manifest.sizingSystem}
                {" · "}Generated by DIY Off-Grid Advisor Cable &amp; Fuse Reference
              </p>
            </div>
          </section>

        </div>
      </div>
    </>
  );
}