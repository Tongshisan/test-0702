// ── RigsEmptyState — Compelling empty state that sells the vision ──
// v3 — Sample rigs open a preview modal; template flow copies components only

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { SYSTEM_TYPE_META } from "@/lib/systemData";
import type { ExistingComponents } from "@/lib/systemData";

const SAMPLE_RIGS: SampleRig[] = [
  {
    type: "van",
    name: "Weekend Warrior",
    desc: "200Ah LiFePO4 · 400W solar · 12V",
    image: "https://readdy.ai/api/search-image?query=Cozy%20converted%20camper%20van%20interior%20with%20warm%20wood%20paneling%20and%20soft%20amber%20lighting%2C%20bohemian%20style%20off-grid%20living%20space%2C%20warm%20golden%20tones%2C%20simple%20minimal%20background%2C%20inviting%20atmosphere&width=280&height=180&seq=3001&orientation=landscape",
    health: 92,
    components: {
      battery: { ah: 100, qty: 2, chemistry: "lifepo4", brand: "Battle Born", voltageV: 12 },
      panels: { watts: 200, qty: 2, brand: "Renogy", voc: 22.5, isc: 11.5 },
      mppt: { maxChargeA: 30, brand: "Victron", maxPvV: 100 },
      inverter: { watts: 1200, brand: "Victron", type: "inverter-charger" },
      dcdc: { outputA: 30, brand: "Redarc" },
    },
    voltage: 12,
  },
  {
    type: "cabin",
    name: "Mountain Retreat",
    desc: "400Ah LiFePO4 · 800W solar · 24V",
    image: "https://readdy.ai/api/search-image?query=Rustic%20off-grid%20cabin%20in%20a%20mountain%20forest%20at%20dawn%2C%20warm%20golden%20sunlight%20filtering%20through%20tall%20pine%20trees%2C%20peaceful%20wilderness%20retreat%2C%20earthy%20warm%20color%20palette%20with%20amber%20tones&width=280&height=180&seq=3002&orientation=landscape",
    health: 87,
    components: {
      battery: { ah: 200, qty: 2, chemistry: "lifepo4", brand: "SOK", voltageV: 24 },
      panels: { watts: 200, qty: 4, brand: "Canadian Solar", voc: 37.2, isc: 10.2 },
      mppt: { maxChargeA: 50, brand: "Victron", maxPvV: 150 },
      inverter: { watts: 3000, brand: "Victron", type: "inverter-charger" },
      dcdc: null,
    },
    voltage: 24,
  },
  {
    type: "marine",
    name: "Coastal Cruiser",
    desc: "300Ah LiFePO4 · 600W solar · 12V",
    image: "https://readdy.ai/api/search-image?query=Small%20sailing%20boat%20anchored%20in%20a%20tranquil%20turquoise%20bay%20at%20sunset%2C%20warm%20amber%20and%20gold%20reflections%20on%20calm%20water%2C%20coastal%20off-grid%20adventure%2C%20warm%20earthy%20tones&width=280&height=180&seq=3003&orientation=landscape",
    health: 78,
    components: {
      battery: { ah: 100, qty: 3, chemistry: "lifepo4", brand: "Relion", voltageV: 12 },
      panels: { watts: 175, qty: 4, brand: "SunPower", voc: 24.3, isc: 9.1 },
      mppt: { maxChargeA: 40, brand: "Victron", maxPvV: 100 },
      inverter: { watts: 2000, brand: "Victron", type: "inverter-charger" },
      dcdc: { outputA: 40, brand: "Sterling" },
    },
    voltage: 12,
  },
];

interface SampleRig {
  type: string;
  name: string;
  desc: string;
  image: string;
  health: number;
  components: ExistingComponents;
  voltage: number;
}

const HERO_IMAGE = "https://readdy.ai/api/search-image?query=Warm%20aerial%20view%20of%20a%20camper%20van%20parked%20beside%20a%20lake%20at%20golden%20hour%20sunset%2C%20amber%20and%20gold%20reflections%20on%20calm%20water%2C%20peaceful%20off-grid%20adventure%20lifestyle%2C%20surrounded%20by%20pine%20trees%2C%20warm%20earthy%20color%20palette%20with%20soft%20golden%20light%2C%20cinematic%20wide%20composition&width=800&height=280&seq=3000&orientation=landscape";

interface RigsEmptyStateProps {
  onBuild?: () => void;
  onCreateNew?: () => void;     // guest alias
  onExplore?: () => void;       // guest alias
  onUseTemplate?: (rig: SampleRig) => void;
}

export default function RigsEmptyState({ onBuild, onCreateNew, onExplore, onUseTemplate }: RigsEmptyStateProps) {
  const navigate = useNavigate();
  const [selectedSample, setSelectedSample] = useState<SampleRig | null>(null);
  const [templateName, setTemplateName] = useState("");

  const handlePrimaryBuild = () => (onBuild ?? onCreateNew)?.();

  const openPreview = (rig: SampleRig) => {
    setSelectedSample(rig);
    setTemplateName(`My ${rig.name}`);
  };

  const closePreview = () => {
    setSelectedSample(null);
    setTemplateName("");
  };

  const handleUseTemplate = () => {
    if (!selectedSample || !onUseTemplate) return;
    onUseTemplate(selectedSample);
    closePreview();
  };

  return (
    <div className="max-w-3xl mx-auto py-12 md:py-16 px-6">
      {/* ── Hero Banner ── */}
      <div className="relative rounded-2xl overflow-hidden mb-8">
        <img
          src={HERO_IMAGE}
          alt="Off-grid adventure"
          className="w-full h-48 md:h-64 object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 p-6 md:p-8">
          <div className="flex items-center gap-2 mb-2">
            <span
              className="text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full"
              style={{ background: "var(--color-build)", color: "#fff" }}
            >
              <i className="ri-tools-line mr-1" />
              Rig Hub
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-black text-white mb-2">
            Your Rig Command Center
          </h1>
          <p className="text-sm text-white/80 max-w-md leading-relaxed">
            Build, track, and manage every off-grid rig in one place — components, loads, health scores, and trip planning.
          </p>
        </div>
      </div>

      {/* ── Primary CTA ── */}
      <div className="text-center mb-10">
        <button
          onClick={handlePrimaryBuild}
          className="inline-flex items-center gap-2.5 px-8 py-4 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
          style={{ background: "var(--color-build)" }}
        >
          <div className="w-6 h-6 flex items-center justify-center rounded-md" style={{ background: "rgba(255,255,255,0.2)" }}>
            <i className="ri-add-line text-base" />
          </div>
          Start Your First Rig
        </button>
      </div>

      {/* ── Divider ── */}
      <div className="flex items-center gap-3 mb-8">
        <div className="flex-1 h-px" style={{ background: "var(--color-surface-border)" }} />
        <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>
          Or start from a community rig
        </span>
        <div className="flex-1 h-px" style={{ background: "var(--color-surface-border)" }} />
      </div>

      {/* ── Sample Preview Cards ── */}
      <div className="mb-8">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {SAMPLE_RIGS.map((rig) => {
            const meta = SYSTEM_TYPE_META[rig.type];
            return (
              <div
                key={rig.type}
                className="rounded-2xl border bg-white overflow-hidden cursor-pointer transition-all duration-300 hover:shadow-md"
                style={{ borderColor: "var(--color-surface-border)" }}
                onClick={() => openPreview(rig)}
                onMouseEnter={(e) => {
                  (e.currentTarget as HTMLElement).style.borderColor = "var(--color-build)";
                  (e.currentTarget as HTMLElement).style.transform = "translateY(-2px)";
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLElement).style.borderColor = "var(--color-surface-border)";
                  (e.currentTarget as HTMLElement).style.transform = "translateY(0)";
                }}
              >
                <div className="relative h-28 overflow-hidden">
                  <img src={rig.image} alt={rig.name} className="w-full h-full object-cover" loading="lazy" />
                  <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-white/80" />
                  <div className="absolute top-2 right-2 flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold" style={{ background: "rgba(255,255,255,0.9)", color: "var(--color-success)" }}>
                    <i className="ri-heart-pulse-line" /> {rig.health}%
                  </div>
                </div>
                <div className="px-3 py-3">
                  <div className="flex items-center gap-2 mb-1">
                    <div className="w-6 h-6 flex items-center justify-center rounded-md" style={{ background: `color-mix(in srgb, ${meta.color} 12%, transparent)` }}>
                      <i className={`${meta.icon} text-[10px]`} style={{ color: meta.color }} />
                    </div>
                    <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{rig.name}</span>
                  </div>
                  <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{rig.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
        <div className="text-center mt-4">
          <button
            onClick={() => (onExplore ? onExplore() : navigate("/community-rigs"))}
            className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors hover:opacity-80"
            style={{ color: "var(--color-build)" }}
          >
            Explore more community rigs <i className="ri-arrow-right-line" />
          </button>
        </div>
      </div>

      {/* ── Sample Preview Modal ── */}
      {selectedSample && (
        <div
          className="fixed inset-0 z-[300] flex items-center justify-center p-4"
          style={{ background: "color-mix(in srgb, #000, transparent 40%)", backdropFilter: "blur(8px)" }}
          onClick={(e) => { if (e.target === e.currentTarget) closePreview(); }}
        >
          <div
            className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border"
            style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header image */}
            <div className="relative h-44 overflow-hidden rounded-t-2xl">
              <img src={selectedSample.image} alt={selectedSample.name} className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-4">
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: `color-mix(in srgb, ${SYSTEM_TYPE_META[selectedSample.type].color} 20%, transparent)`, backdropFilter: "blur(4px)" }}>
                    <i className={`${SYSTEM_TYPE_META[selectedSample.type].icon} text-xs`} style={{ color: SYSTEM_TYPE_META[selectedSample.type].color }} />
                  </div>
                  <span className="text-sm font-black text-white">{selectedSample.name}</span>
                </div>
                <p className="text-xs text-white/80">{selectedSample.desc}</p>
              </div>
              <button
                onClick={closePreview}
                className="absolute top-3 right-3 w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer"
                style={{ background: "rgba(0,0,0,0.4)", color: "#fff" }}
              >
                <i className="ri-close-line text-sm" />
              </button>
            </div>

            {/* Component specs */}
            <div className="p-5 space-y-4">
              <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>Component Setup</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {selectedSample.components.battery && (
                  <div className="p-3 rounded-xl border" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
                    <p className="text-[9px] font-black uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>Battery</p>
                    <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>
                      {selectedSample.components.battery.brand} {selectedSample.components.battery.ah * selectedSample.components.battery.qty}Ah {String(selectedSample.components.battery.chemistry).toUpperCase()}
                    </p>
                    <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{selectedSample.components.battery.qty}× {selectedSample.components.battery.ah}Ah</p>
                  </div>
                )}
                {selectedSample.components.panels && (
                  <div className="p-3 rounded-xl border" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
                    <p className="text-[9px] font-black uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>Solar</p>
                    <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>
                      {selectedSample.components.panels.qty}× {selectedSample.components.panels.watts}W {selectedSample.components.panels.brand}
                    </p>
                    <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{(selectedSample.components.panels.qty * selectedSample.components.panels.watts)}W total</p>
                  </div>
                )}
                {selectedSample.components.mppt && (
                  <div className="p-3 rounded-xl border" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
                    <p className="text-[9px] font-black uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>MPPT</p>
                    <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>
                      {selectedSample.components.mppt.brand} {selectedSample.components.mppt.maxChargeA}A
                    </p>
                  </div>
                )}
                {selectedSample.components.inverter && (
                  <div className="p-3 rounded-xl border" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
                    <p className="text-[9px] font-black uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>Inverter</p>
                    <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>
                      {selectedSample.components.inverter.brand} {selectedSample.components.inverter.watts}W
                    </p>
                    <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{selectedSample.components.inverter.type === "inverter-charger" ? "Inverter/Charger" : "Inverter"}</p>
                  </div>
                )}
                {selectedSample.components.dcdc && (
                  <div className="p-3 rounded-xl border" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
                    <p className="text-[9px] font-black uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>DC-DC Charger</p>
                    <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>
                      {selectedSample.components.dcdc.brand} {selectedSample.components.dcdc.outputA}A
                    </p>
                  </div>
                )}
              </div>

              {/* Name input */}
              <div>
                <label className="text-[10px] font-black uppercase tracking-widest mb-1.5 block" style={{ color: "var(--color-ink-faint)" }}>
                  Name your new rig
                </label>
                <input
                  type="text"
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                  maxLength={40}
                  className="w-full px-3 py-2.5 rounded-xl text-sm border outline-none"
                  style={{
                    background: "var(--color-card)",
                    borderColor: "var(--color-surface-border)",
                    color: "var(--color-ink)",
                  }}
                  placeholder="e.g. My Weekend Warrior"
                />
              </div>

              {/* CTAs */}
              <div className="flex flex-col gap-2 pt-2">
                <button
                  onClick={handleUseTemplate}
                  disabled={!templateName.trim()}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all disabled:opacity-50"
                  style={{ background: "var(--color-build)" }}
                >
                  <i className="ri-file-copy-line" />
                  Use This as My Starting Point
                </button>
                <button
                  onClick={() => { closePreview(); navigate("/community-rigs"); }}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold border cursor-pointer whitespace-nowrap transition-all"
                  style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}
                >
                  <i className="ri-community-line" />
                  Browse More Community Rigs
                </button>
                <button
                  onClick={closePreview}
                  className="w-full py-2 text-xs font-medium cursor-pointer whitespace-nowrap"
                  style={{ color: "var(--color-ink-faint)" }}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}