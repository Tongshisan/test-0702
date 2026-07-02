import { useState } from "react";
import { Link } from "react-router-dom";
import PageShell from "@/components/feature/PageShell";
import { ContentHero } from "@/components/feature/HeroShell";
import PageSEO from "@/components/base/PageSEO";

interface Integration {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  category: "monitoring" | "automation" | "smart_home" | "export";
  status: "available" | "coming_soon" | "beta";
  docsUrl?: string;
  setupSteps?: string[];
}

const INTEGRATIONS: Integration[] = [
  {
    id: "victron_vrm",
    name: "Victron VRM",
    description: "Pull live SOC, solar yield, battery current, and charge state from any Victron system connected to VRM Portal. Supports Cerbo GX, Venus GX, and all Victron inverters.",
    icon: "ri-battery-2-charge-line",
    color: "#005F8F",
    category: "monitoring",
    status: "available",
    docsUrl: "/monitoring-connect",
    setupSteps: ["Create a VRM Personal Access Token in VRM Portal → Preferences → Integrations", "Find your Installation ID in the VRM Portal URL", "Connect at /monitoring-connect"],
  },
  {
    id: "renogy_one",
    name: "Renogy ONE Core",
    description: "Connect your Renogy ONE Core or M1 Hub via the Renogy Developer API. Get live battery SOC, solar power, and charge state.",
    icon: "ri-cpu-line",
    color: "#E8651A",
    category: "monitoring",
    status: "available",
    docsUrl: "/monitoring-connect",
    setupSteps: ["Create API keys at platform.renogy.com → API Key Management", "Copy your Access Key and Secret Key", "Connect at /monitoring-connect"],
  },
  {
    id: "ecoflow",
    name: "EcoFlow",
    description: "Connect EcoFlow Delta or River series power stations with solar panels via the EcoFlow Developer API.",
    icon: "ri-flashlight-line",
    color: "#3D8BE8",
    category: "monitoring",
    status: "available",
    docsUrl: "/monitoring-connect",
  },
  {
    id: "bluetti",
    name: "Bluetti",
    description: "Connect Bluetti AC200/AC300 series power stations via the Bluetti Developer API.",
    icon: "ri-battery-charge-line",
    color: "#1DBF73",
    category: "monitoring",
    status: "available",
    docsUrl: "/monitoring-connect",
  },
  {
    id: "home_assistant",
    name: "Home Assistant",
    description: "Sync your rig data to Home Assistant. Create automations based on SOC, solar yield, and battery state. Perfect for cabin and shed installations.",
    icon: "ri-home-gear-line",
    color: "#18BCF2",
    category: "smart_home",
    status: "coming_soon",
    setupSteps: ["Install the Off-Grid Advisor HACS integration", "Add your API key from your profile settings", "Configure entities and automations in HA"],
  },
  {
    id: "zapier",
    name: "Zapier",
    description: "Connect Off-Grid Advisor to 5,000+ apps. Trigger actions when SOC drops below a threshold, solar yield is low, or a trip is planned.",
    icon: "ri-flashlight-fill",
    color: "#FF4A00",
    category: "automation",
    status: "coming_soon",
    setupSteps: ["Create a Zap with Off-Grid Advisor as the trigger", "Choose your trigger event (SOC alert, trip planned, etc.)", "Connect to any Zapier action (SMS, email, Slack, etc.)"],
  },
  {
    id: "ifttt",
    name: "IFTTT",
    description: "Simple if-this-then-that automations. \"If SOC < 20%, then send me a push notification.\" \"If I arrive at a campsite, log my location.\"",
    icon: "ri-links-line",
    color: "#000000",
    category: "automation",
    status: "coming_soon",
  },
  {
    id: "mqtt",
    name: "MQTT Broker",
    description: "Publish your rig data to any MQTT broker. Subscribe to topics for SOC, solar power, battery voltage, and more. Works with any MQTT-compatible system.",
    icon: "ri-broadcast-line",
    color: "#660066",
    category: "smart_home",
    status: "coming_soon",
  },
  {
    id: "csv_export",
    name: "CSV / Data Export",
    description: "Export your monitoring history, load profiles, and system specs as CSV files for analysis in Excel, Google Sheets, or any data tool.",
    icon: "ri-file-excel-line",
    color: "#22c55e",
    category: "export",
    status: "available",
    docsUrl: "/profile",
  },
  {
    id: "pdf_export",
    name: "PDF Reports",
    description: "Generate professional PDF reports for your system specs, trip itineraries, and commissioning documentation. Perfect for insurance, resale, or client handover.",
    icon: "ri-file-pdf-line",
    color: "#ef4444",
    category: "export",
    status: "available",
    docsUrl: "/trip-export",
  },
];

const CATEGORIES = [
  { id: "all", label: "All Integrations", icon: "ri-apps-2-line" },
  { id: "monitoring", label: "Live Monitoring", icon: "ri-pulse-line" },
  { id: "automation", label: "Automation", icon: "ri-robot-line" },
  { id: "smart_home", label: "Smart Home", icon: "ri-home-gear-line" },
  { id: "export", label: "Export & Reports", icon: "ri-download-line" },
];

const STATUS_META = {
  available: { label: "Available", color: "#22c55e", bg: "rgba(34,197,94,0.1)" },
  beta: { label: "Beta", color: "#f97316", bg: "rgba(249,115,22,0.1)" },
  coming_soon: { label: "Coming Soon", color: "#a0a89e", bg: "rgba(160,168,158,0.1)" },
};

function IntegrationCard({ integration }: { integration: Integration }) {
  const [expanded, setExpanded] = useState(false);
  const status = STATUS_META[integration.status];

  return (
    <div className="rounded-2xl border overflow-hidden transition-all" style={{ background: "#fff", borderColor: "#e8e3da" }}>
      <div className="p-5">
        <div className="flex items-start gap-3 mb-3">
          <div className="w-11 h-11 flex items-center justify-center rounded-2xl flex-shrink-0" style={{ background: `${integration.color}12`, border: `1px solid ${integration.color}25` }}>
            <i className={`${integration.icon} text-xl`} style={{ color: integration.color }} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>{integration.name}</p>
              <span className="px-2 py-0.5 rounded-full text-[9px] font-bold" style={{ background: status.bg, color: status.color }}>
                {status.label}
              </span>
            </div>
            <p className="text-[11px] mt-1 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{integration.description}</p>
          </div>
        </div>

        {integration.setupSteps && expanded && (
          <div className="mt-3 p-3 rounded-xl" style={{ background: "#faf8f4", border: "1px solid #f0ece4" }}>
            <p className="text-[9px] font-black uppercase tracking-widest mb-2" style={{ color: "#a0a89e" }}>Setup Steps</p>
            <div className="flex flex-col gap-1.5">
              {integration.setupSteps.map((step, i) => (
                <div key={i} className="flex items-start gap-2">
                  <span className="w-4 h-4 flex items-center justify-center rounded-full text-[8px] font-black flex-shrink-0 mt-0.5 text-white" style={{ background: integration.color }}>
                    {i + 1}
                  </span>
                  <p className="text-[10px] leading-relaxed" style={{ color: "#5a6b5c" }}>{step}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center gap-2 mt-3">
          {integration.status === "available" && integration.docsUrl && (
            <Link
              to={integration.docsUrl}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all text-white"
              style={{ background: integration.color }}
            >
              <i className="ri-plug-line text-xs" />Connect
            </Link>
          )}
          {integration.status === "coming_soon" && (
            <span className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold" style={{ background: "#f0ece4", color: "#a0a89e" }}>
              <i className="ri-time-line text-xs" />Coming Soon
            </span>
          )}
          {integration.setupSteps && (
            <button
              onClick={() => setExpanded(!expanded)}
              className="flex items-center gap-1 text-xs font-semibold cursor-pointer"
              style={{ color: integration.color }}
            >
              {expanded ? "Hide" : "Setup guide"} <i className={`${expanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-xs`} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function IntegrationsPage() {
  const [activeCategory, setActiveCategory] = useState("all");

  const filtered = INTEGRATIONS.filter((i) => activeCategory === "all" || i.category === activeCategory);

  return (
    <PageShell
      seoTitle="Integrations — Connect Victron, Home Assistant, Zapier & More | Off-Grid Advisor"
      seoDescription="Connect Off-Grid Advisor to Victron VRM, Renogy ONE, Home Assistant, Zapier, IFTTT, and more. Live monitoring, automation, and smart home integrations."
      seoKeywords="off-grid solar integrations, Victron VRM integration, Home Assistant solar, Zapier off-grid"
      canonical="/integrations"
      hero={
        <ContentHero
          breadcrumbs={[{ label: "Home", to: "/" }, { label: "Integrations" }]}
          title="Connect Everything"
          subtitle="Off-Grid Advisor connects to your monitoring hardware, smart home systems, and automation platforms. Your rig data flows where you need it."
          badge={{ label: "Platform Integrations", color: "var(--color-learn)", icon: "ri-links-line" }}
        />
      }
    >
      <div className="max-w-5xl mx-auto py-10">

        {/* Category filter */}
        <div className="flex gap-2 mb-8 overflow-x-auto pb-1 justify-center flex-wrap">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className="flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold border cursor-pointer whitespace-nowrap transition-all"
              style={activeCategory === cat.id
                ? { background: "var(--color-learn)", color: "#fff", borderColor: "var(--color-learn)" }
                : { background: "#fff", borderColor: "#e8e3da", color: "#6b7c6e" }
              }
            >
              <i className={`${cat.icon} text-xs`} />
              {cat.label}
            </button>
          ))}
        </div>

        {/* Integration grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-10">
          {filtered.map((integration) => (
            <IntegrationCard key={integration.id} integration={integration} />
          ))}
        </div>

        {/* API section */}
        <div className="rounded-2xl border p-6" style={{ background: "#fff", borderColor: "#e8e3da" }}>
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 flex items-center justify-center rounded-2xl flex-shrink-0" style={{ background: "rgba(139,92,246,0.1)" }}>
              <i className="ri-code-s-slash-line text-xl" style={{ color: "#8b5cf6" }} />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <p className="text-base font-black" style={{ color: "var(--color-ink)" }}>Public API</p>
                <span className="px-2 py-0.5 rounded-full text-[9px] font-bold" style={{ background: "rgba(160,168,158,0.1)", color: "#a0a89e" }}>Coming Soon</span>
              </div>
              <p className="text-sm leading-relaxed mb-4" style={{ color: "var(--color-ink-muted)" }}>
                A RESTful API for third-party developers to read rig data, write journal entries, query tools, and build on top of the Off-Grid Advisor platform. Webhook support for real-time notifications.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { icon: "ri-database-2-line", label: "Read rig data", desc: "SOC, components, loads, location" },
                  { icon: "ri-book-open-line", label: "Write journal entries", desc: "Log from external devices" },
                  { icon: "ri-notification-3-line", label: "Webhooks", desc: "Real-time SOC and alert events" },
                ].map((item) => (
                  <div key={item.label} className="flex items-start gap-2.5 p-3 rounded-xl" style={{ background: "#faf8f4" }}>
                    <i className={`${item.icon} text-sm flex-shrink-0 mt-0.5`} style={{ color: "#8b5cf6" }} />
                    <div>
                      <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{item.label}</p>
                      <p className="text-[10px]" style={{ color: "#9a9a8a" }}>{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </PageShell>
  );
}
