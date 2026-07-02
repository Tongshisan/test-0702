import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  loadSampleBuildsAsync, upsertSystemAsync, upsertLocationProfileAsync,
  OffGridSystem, LocationProfile, SYSTEM_TYPE_META, SystemType, VoltageNum, generateId, SampleBuild,
} from "@/lib/systemData";
import { setDemoMode } from "@/components/feature/DemoModeBanner";
import { celebrateBuild } from "@/lib/celebration";
import { safeParseJson } from "@/lib/safeStorage";

// ── Forest & Earth tokens ─────────────────────────────────────────────────────
const T = {
  accent: "var(--color-learn)",
  accentHover: "color-mix(in srgb, var(--color-learn) 80%, black)",
  bg: "#f8f6f1",
  cardBg: "#ffffff",
  border: "#e0dbd0",
  borderLight: "#ede9e0",
  text: "#1c2b1e",
  textMuted: "#6b7c6e",
  textFaint: "#a0b0a4",
};

interface DemoSampleModalProps {
  open: boolean;
  onClose: () => void;
}

// Only 3 active types for demo
const DEMO_TYPES: { id: SystemType; label: string; icon: string; color: string; desc: string }[] = [
  { id: "van", label: "Van / Campervan", icon: "ri-car-line", color: "#f97316", desc: "Weekend trips to full-time van life" },
  { id: "rv", label: "Caravan / RV", icon: "ri-caravan-line", color: "#eab308", desc: "Touring caravan or motorhome setup" },
  { id: "cabin", label: "Off-Grid Cabin", icon: "ri-home-3-line", color: "#22c55e", desc: "Remote cabin or tiny home power" },
  { id: "marine", label: "Boat / Marine", icon: "ri-ship-line", color: "#38bdf8", desc: "Sailing yacht or powerboat system" },
  { id: "ute", label: "4WD / ute", icon: "ri-truck-line", color: "#a78bfa", desc: "Canopy or tray setup for remote touring" },
];

const LOCATION_OPTIONS = [
  { label: "Sydney, NSW", lat: -33.8688, lon: 151.2093, country: "AU", avgSunHours: 5.1 },
  { label: "Melbourne, VIC", lat: -37.8136, lon: 144.9631, country: "AU", avgSunHours: 4.8 },
  { label: "Brisbane, QLD", lat: -27.4698, lon: 153.0251, country: "AU", avgSunHours: 5.5 },
  { label: "Perth, WA", lat: -31.9505, lon: 115.8605, country: "AU", avgSunHours: 6.2 },
  { label: "Adelaide, SA", lat: -34.9285, lon: 138.6007, country: "AU", avgSunHours: 5.8 },
  { label: "Darwin, NT", lat: -12.4634, lon: 130.8456, country: "AU", avgSunHours: 6.8 },
  { label: "Hobart, TAS", lat: -42.8821, lon: 147.3272, country: "AU", avgSunHours: 4.2 },
  { label: "Alice Springs, NT", lat: -23.6980, lon: 133.8807, country: "AU", avgSunHours: 7.2 },
  { label: "Auckland, NZ", lat: -36.8485, lon: 174.7633, country: "NZ", avgSunHours: 4.9 },
  { label: "Travelling / Remote", lat: -25.0, lon: 133.0, country: "AU", avgSunHours: 5.8 },
];

export default function DemoSampleModal({ open, onClose }: DemoSampleModalProps) {
  const navigate = useNavigate();
  const [step, setStep] = useState<"type" | "location" | "loading">("type");
  const [selectedType, setSelectedType] = useState<SystemType | null>(null);
  const [selectedLocation, setSelectedLocation] = useState(LOCATION_OPTIONS[0]);
  const [locationOpen, setLocationOpen] = useState(false);
  const [samples, setSamples] = useState<SampleBuild[]>([]);
  const [loadingMsg, setLoadingMsg] = useState("Loading your sample system...");

  useEffect(() => {
    if (open) {
      setStep("type");
      setSelectedType(null);
      setSelectedLocation(LOCATION_OPTIONS[0]);
      loadSampleBuildsAsync().then(setSamples);
    }
  }, [open]);

  if (!open) return null;

  const handleTypeSelect = (type: SystemType) => {
    setSelectedType(type);
    setStep("location");
  };

  const handleLaunch = async () => {
    if (!selectedType) return;
    setStep("loading");

    const msgs = [
      "Picking your sample build...",
      "Loading real components...",
      "Setting up your location...",
      "Almost ready...",
    ];
    let i = 0;
    const interval = setInterval(() => {
      i++;
      if (i < msgs.length) setLoadingMsg(msgs[i]);
    }, 600);

    try {
      // Find a sample for this type
      const typeSamples = samples.filter((s) => s.systemType === selectedType);
      const sample = typeSamples[0];
      if (!sample) {
        clearInterval(interval);
        onClose();
        return;
      }

      const now = new Date().toISOString();
      const snap = sample.systemSnapshot;
      const systemId = generateId("demo");
      const meta = SYSTEM_TYPE_META[selectedType];

      const system: OffGridSystem = {
        id: systemId,
        name: `${sample.name} (Demo)`,
        type: selectedType,
        color: meta.color,
        voltage: sample.voltageNum as VoltageNum,
        powerMode: snap.powerMode ?? "ac-dc",
        vehicleMake: snap.vehicleMake ?? null,
        vehicleModel: snap.vehicleModel ?? null,
        vehicleYear: snap.vehicleYear ?? null,
        vehicleColor: null,
        alternator: snap.alternator ?? null,
        existingComponents: snap.existingComponents ?? { battery: null, inverter: null, panels: null, mppt: null, dcdc: null },
        locationProfileIds: [],
        activeLocationProfileId: null,
        photoUrl: null,
        sortOrder: 0,
        buildStatus: "built",
        primaryUse: "weekend",
        locationHint: null,
        autonomyDays: 2,
        createdAt: now,
        updatedAt: now,
      };

      // Use localStorage directly for anonymous demo (no Supabase user)
      const existingSystems = (() => {
        try { return safeParseJson(localStorage.getItem("offgrid_systems_v2"), [] as unknown[]); }
        catch { return []; }
      })();
      existingSystems.push(system);
      localStorage.setItem("offgrid_systems_v2", JSON.stringify(existingSystems));
      localStorage.setItem("offgrid_active_system_id", systemId);

      // Location profile
      const profileId = generateId("demo-loc");
      const ls = sample.locationSnapshot;
      const profile: LocationProfile = {
        id: profileId,
        systemId,
        name: `${selectedLocation.label.split(",")[0]} — Demo`,
        locationName: selectedLocation.label,
        lat: selectedLocation.lat,
        lon: selectedLocation.lon,
        country: selectedLocation.country,
        selectedSeasons: ls?.selectedSeasons ?? ["summer", "autumn", "winter", "spring"],
        avgSunHours: selectedLocation.avgSunHours,
        tilt: ls?.tilt ?? 15,
        roofDirection: ls?.roofDirection ?? 0,
        shadeRisk: "medium",
        selectedMount: "roof_fixed",
        selectedCharging: [],
        installationZones: [],
        autonomyDays: ls?.autonomyDays ?? 2,
        createdAt: now,
        updatedAt: now,
      };

      const existingProfiles = (() => {
        try { return safeParseJson(localStorage.getItem("offgrid_location_profiles_v2"), [] as unknown[]); }
        catch { return []; }
      })();
      existingProfiles.push(profile);
      localStorage.setItem("offgrid_location_profiles_v2", JSON.stringify(existingProfiles));

      // Update system with location profile
      system.locationProfileIds = [profileId];
      system.activeLocationProfileId = profileId;
      const updatedSystems = existingSystems.map((s: OffGridSystem) => s.id === systemId ? system : s);
      localStorage.setItem("offgrid_systems_v2", JSON.stringify(updatedSystems));

      // Mark demo mode
      setDemoMode(true);
      celebrateBuild(system.name);

      clearInterval(interval);
      onClose();
      navigate("/rigs");
    } catch {
      clearInterval(interval);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center backdrop-blur-sm px-4"
      style={{ background: "rgba(28,43,30,0.6)" }}
      onClick={(e) => { if (e.target === e.currentTarget && step !== "loading") onClose(); }}
    >
      <div
        className="w-full max-w-lg rounded-2xl overflow-hidden"
        style={{ background: T.cardBg, border: `1px solid ${T.border}` }}
      >
        {/* Header */}
        <div
          className="px-6 pt-6 pb-4 flex items-start justify-between gap-4"
          style={{ borderBottom: `1px solid ${T.border}` }}
        >
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
              style={{ background: `${T.accent}12` }}
            >
              <i className="ri-flask-line text-base" style={{ color: T.accent }} />
            </div>
            <div>
              <h2 className="font-bold text-lg leading-tight" style={{ color: T.text }}>Try a sample system</h2>
              <p className="text-xs mt-0.5" style={{ color: T.textFaint }}>
                {step === "type" && "Pick your setup type — we'll load a real build for you to explore"}
                {step === "location" && "Where are you based? Sets real sun hours for your sample"}
                {step === "loading" && "Setting up your demo..."}
              </p>
            </div>
          </div>
          {step !== "loading" && (
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center rounded-lg transition-colors cursor-pointer flex-shrink-0"
              style={{ color: T.textFaint }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = `${T.accent}08`; (e.currentTarget as HTMLElement).style.color = T.text; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.color = T.textFaint; }}
            >
              <i className="ri-close-line text-base" />
            </button>
          )}
        </div>

        {/* Step: type selection */}
        {step === "type" && (
          <div className="p-5 flex flex-col gap-2.5">
            {DEMO_TYPES.map((type) => (
              <button
                key={type.id}
                onClick={() => handleTypeSelect(type.id)}
                className="flex items-center gap-4 px-4 py-3.5 rounded-xl text-left transition-all cursor-pointer group"
                style={{ border: `1px solid ${T.border}`, background: T.bg }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "#f0ece4"; (e.currentTarget as HTMLElement).style.borderColor = "#c8d8cc"; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = T.bg; (e.currentTarget as HTMLElement).style.borderColor = T.border; }}
              >
                <div
                  className="w-11 h-11 flex items-center justify-center rounded-xl flex-shrink-0"
                  style={{ backgroundColor: `${type.color}12`, border: `1px solid ${type.color}25` }}
                >
                  <i className={`${type.icon} text-lg`} style={{ color: type.color }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold" style={{ color: T.text }}>{type.label}</p>
                  <p className="text-xs mt-0.5" style={{ color: T.textFaint }}>{type.desc}</p>
                </div>
                <i className="ri-arrow-right-line text-sm flex-shrink-0" style={{ color: T.textFaint }} />
              </button>
            ))}

            <div
              className="mt-1 pt-4 text-center"
              style={{ borderTop: `1px solid ${T.border}` }}
            >
              <p className="text-xs" style={{ color: T.textFaint }}>No signup needed — demo clears when you close the browser</p>
            </div>
          </div>
        )}

        {/* Step: location selection */}
        {step === "location" && selectedType && (
          <div className="p-5 flex flex-col gap-4">
            {/* Selected type recap */}
            <div
              className="flex items-center gap-3 px-4 py-3 rounded-xl"
              style={{
                backgroundColor: `${DEMO_TYPES.find((t) => t.id === selectedType)?.color}08`,
                border: `1px solid ${DEMO_TYPES.find((t) => t.id === selectedType)?.color}20`,
              }}
            >
              <i
                className={`${DEMO_TYPES.find((t) => t.id === selectedType)?.icon} text-base`}
                style={{ color: DEMO_TYPES.find((t) => t.id === selectedType)?.color }}
              />
              <span className="text-sm font-semibold" style={{ color: T.text }}>
                {DEMO_TYPES.find((t) => t.id === selectedType)?.label}
              </span>
              <button
                onClick={() => setStep("type")}
                className="ml-auto text-xs transition-colors cursor-pointer whitespace-nowrap"
                style={{ color: T.textFaint }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = T.accent; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = T.textFaint; }}
              >
                Change
              </button>
            </div>

            {/* Location picker */}
            <div className="relative">
              <button
                onClick={() => setLocationOpen((v) => !v)}
                className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl transition-all cursor-pointer text-left"
                style={{ border: `1px solid ${T.border}`, background: T.bg }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "#f0ece4"; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = T.bg; }}
              >
                <div
                  className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
                  style={{ background: `${T.accent}12` }}
                >
                  <i className="ri-map-pin-line text-sm" style={{ color: T.accent }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold" style={{ color: T.text }}>{selectedLocation.label}</p>
                  <p className="text-[10px]" style={{ color: T.textFaint }}>
                    <i className="ri-sun-line text-[10px] mr-1" />
                    {selectedLocation.avgSunHours}h/day average sun hours
                  </p>
                </div>
                <i
                  className={`ri-arrow-down-s-line text-sm transition-transform ${locationOpen ? "rotate-180" : ""}`}
                  style={{ color: T.textFaint }}
                />
              </button>

              {locationOpen && (
                <div
                  className="absolute top-full left-0 right-0 mt-1 rounded-xl overflow-hidden z-20 max-h-52 overflow-y-auto"
                  style={{ background: T.cardBg, border: `1px solid ${T.border}` }}
                >
                  {LOCATION_OPTIONS.map((loc) => (
                    <button
                      key={loc.label}
                      onClick={() => { setSelectedLocation(loc); setLocationOpen(false); }}
                      className="w-full flex items-center justify-between px-4 py-2.5 text-sm transition-colors cursor-pointer text-left"
                      style={{
                        background: selectedLocation.label === loc.label ? `${T.accent}08` : "transparent",
                        color: selectedLocation.label === loc.label ? T.accent : T.textMuted,
                      }}
                      onMouseEnter={(e) => { if (selectedLocation.label !== loc.label) (e.currentTarget as HTMLElement).style.background = T.bg; }}
                      onMouseLeave={(e) => { if (selectedLocation.label !== loc.label) (e.currentTarget as HTMLElement).style.background = "transparent"; }}
                    >
                      <span>{loc.label}</span>
                      <span className="text-[10px] flex-shrink-0 ml-2" style={{ color: T.textFaint }}>
                        <i className="ri-sun-line text-[10px] mr-0.5" />{loc.avgSunHours}h
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <p className="text-xs leading-relaxed" style={{ color: T.textFaint }}>
              This sets real solar data for your location — you&apos;ll see how many hours of sun your system gets and whether your panels are sized right.
            </p>

            <button
              onClick={handleLaunch}
              className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl text-sm font-bold text-white transition-colors cursor-pointer whitespace-nowrap"
              style={{ background: T.accent }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = T.accentHover; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = T.accent; }}
            >
              <i className="ri-play-circle-line text-base" />
              Launch my demo system
            </button>
          </div>
        )}

        {/* Step: loading */}
        {step === "loading" && (
          <div className="p-10 flex flex-col items-center gap-4">
            <div
              className="w-14 h-14 flex items-center justify-center rounded-2xl"
              style={{ background: `${T.accent}12`, border: `1px solid ${T.accent}20` }}
            >
              <i className="ri-loader-4-line text-2xl animate-spin" style={{ color: T.accent }} />
            </div>
            <p className="font-semibold text-sm" style={{ color: T.text }}>{loadingMsg}</p>
            <p className="text-xs text-center max-w-xs" style={{ color: T.textFaint }}>
              Loading real components — Victron, Renogy, REDARC — into your sample build
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
