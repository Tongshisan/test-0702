import { useState, useEffect, useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import PageShell from "@/components/feature/PageShell";
import PageContextBar from "@/components/feature/PageContextBar";
import PageSEO from "@/components/base/PageSEO";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { useCommunityRigsMode } from "@/hooks/useCommunityRigsMode";
import { useSavedBuilds } from "@/hooks/useSavedBuilds";
import { useRecentlyViewed } from "@/hooks/useRecentlyViewed";
import {
  SYSTEM_TYPE_META,
  type SystemType,
  type OffGridSystem,
  type LocationProfile,
  type ExistingComponents,
  createRigFromTemplateAsync,
  normalizeSystem,
  loadAllSystemsAsync,
} from "@/lib/systemData";
import RigDetailModal from "@/pages/community-rigs/components/RigDetailModal";
import SimplifiedRigCard from "@/pages/community-rigs/components/SimplifiedRigCard";
import FeaturedHeroCard from "@/pages/community-rigs/components/FeaturedHeroCard";
import CommunityRigsSidebar from "@/pages/community-rigs/components/CommunityRigsSidebar";
import DemoModeBanner from "@/pages/community-rigs/components/DemoModeBanner";
import CompareDrawer from "@/pages/community-rigs/components/CompareDrawer";
import RecentlyViewedStrip from "@/pages/community-rigs/components/RecentlyViewedStrip";
import SkeletonCard from "@/pages/community-rigs/components/SkeletonCard";
import { safeParseJson } from "@/lib/safeStorage";

/* ── Types ─────────────────────────────────────────────────────────────── */

interface CommunityBuild {
  id: string;
  user_id?: string | null;
  display_name: string;
  is_anonymous: boolean;
  system_snapshot: OffGridSystem;
  location_snapshot: LocationProfile | null;
  total_cost_aud: number | null;
  tags: string[];
  system_type: SystemType;
  voltage: number;
  upvotes: number;
  view_count: number;
  published_at: string;
  is_verified?: boolean;
  photo_urls?: string[];
  cost_display?: string;
  imageUrl?: string;
}

/* ── Static showcase builds (sample data) ──────────────────────────────── */

const SHOWCASE_BUILDS = [
  {
    id: "au-van-01",
    region: "AU", regionFlag: "🇦🇺",
    builderName: "Matt K.", buildName: "Troopy Overland Rig",
    systemType: "truck", systemTypeLabel: "4WD / Troopy", systemTypeIcon: "ri-truck-line", systemTypeColor: "var(--color-build)",
    voltage: 12, location: "Perth, WA", avgSunHours: 6.2, autonomyDays: 3,
    totalCost: "$3,850 AUD",
    imageUrl: "https://readdy.ai/api/search-image?query=Iconic%20Toyota%20Land%20Cruiser%20Troopy%20overland%20expedition%20ute%20parked%20at%20the%20edge%20of%20a%20dramatic%20red%20earth%20gorge%20in%20the%20Australian%20outback%2C%20heavy%20roof%20rack%20loaded%20with%20dual%20solar%20panels%20recovery%20tracks%20and%20jerrycans%2C%20warm%20late%20afternoon%20golden%20light%20casting%20long%20shadows%20across%20ochre%20red%20rock%20and%20spinifex%20grass%2C%20vast%20amber%20sky%20with%20scattered%20orange%20clouds%2C%20red%20dust%20trail%20disappearing%20into%20distance%2C%20cinematic%20adventure%20photography%2C%20photorealistic%2C%20no%20people%2C%20no%20text&width=600&height=380&seq=showcase-troopy-v3-au&orientation=landscape",
    specs: { battery: "2× Battle Born 100Ah LiFePO4", solar: "2× 200W Enerdrive (400W)", mppt: "Victron SmartSolar 100/30", inverter: "Victron Phoenix 12/1200" },
    totalWatts: 400, totalAh: 200, autonomy: "3 days",
    tags: ["overland", "lifepo4", "victron"], upvotes: 142, views: 2840,
  },
  {
    id: "eu-van-01",
    region: "EU", regionFlag: "🇩🇪",
    builderName: "Lukas B.", buildName: "Sprinter Stealth Build",
    systemType: "van", systemTypeLabel: "Van / Campervan", systemTypeIcon: "ri-car-line", systemTypeColor: "var(--color-build)",
    voltage: 12, location: "Munich, Bavaria", avgSunHours: 4.1, autonomyDays: 2,
    totalCost: "€2,950 EUR",
    imageUrl: "https://readdy.ai/api/search-image?query=Anthracite%20grey%20Mercedes%20Sprinter%20high-roof%20campervan%20with%20three%20flush-mounted%20solar%20panels%20on%20the%20roof%20parked%20on%20a%20narrow%20forest%20lane%20deep%20in%20the%20Bavarian%20Alps%2C%20towering%20dark%20fir%20trees%20on%20both%20sides%20forming%20a%20dramatic%20green%20cathedral%20tunnel%2C%20damp%20moss-covered%20rocks%20and%20fern-lined%20verge%2C%20misty%20alpine%20peaks%20barely%20visible%20above%20the%20canopy%2C%20moody%20green%20forest%20atmosphere%20with%20dappled%20light%2C%20cinematic%20photography%2C%20photorealistic%2C%20no%20people%2C%20no%20text&width=600&height=380&seq=showcase-sprinter-v3-eu&orientation=landscape",
    specs: { battery: "Victron LiFePO4 200Ah Smart", solar: "3× 175W Victron (525W)", mppt: "Victron SmartSolar 75/15", inverter: "Victron MultiPlus-II 12/800" },
    totalWatts: 525, totalAh: 200, autonomy: "2 days",
    tags: ["stealth", "victron", "sprinter"], upvotes: 118, views: 2210,
  },
  {
    id: "uk-narrowboat-01",
    region: "UK", regionFlag: "🇬🇧",
    builderName: "Sarah T.", buildName: "Canal Narrowboat Liveaboard",
    systemType: "marine", systemTypeLabel: "Narrowboat", systemTypeIcon: "ri-ship-line", systemTypeColor: "var(--color-connect)",
    voltage: 12, location: "Oxford Canal, England", avgSunHours: 3.2, autonomyDays: 2,
    totalCost: "£2,200 GBP",
    imageUrl: "https://readdy.ai/api/search-image?query=Beautiful%20heritage%20hand-painted%20British%20narrowboat%20with%20intricate%20traditional%20floral%20folk%20art%20panels%20moored%20along%20a%20quiet%20English%20canal%20towpath%2C%20four%20solar%20panels%20mounted%20neatly%20across%20the%20cabin%20roof%2C%20ancient%20weeping%20willows%20dragging%20branches%20in%20the%20glass-still%20water%2C%20golden%20late%20summer%20afternoon%20light%20filtering%20through%20the%20canopy%20creating%20perfect%20mirror%20reflections%2C%20rich%20warm%20greens%20and%20earthy%20tones%2C%20cinematic%20photography%2C%20photorealistic%2C%20no%20people%2C%20no%20text&width=600&height=380&seq=showcase-narrowboat-v3-uk&orientation=landscape",
    specs: { battery: "2× Renogy 100Ah LiFePO4", solar: "2× 175W Renogy (350W)", mppt: "Renogy Wanderer Li 30A", inverter: "Renogy 1000W Pure Sine" },
    totalWatts: 350, totalAh: 200, autonomy: "2 days",
    tags: ["narrowboat", "liveaboard", "renogy"], upvotes: 97, views: 1890,
  },
  {
    id: "us-cabin-01",
    region: "US", regionFlag: "🇺🇸",
    builderName: "Jake R.", buildName: "Montana Off-Grid Cabin",
    systemType: "cabin", systemTypeLabel: "Off-Grid Cabin", systemTypeIcon: "ri-home-3-line", systemTypeColor: "var(--color-learn)",
    voltage: 12, location: "Bozeman, Montana", avgSunHours: 5.4, autonomyDays: 4,
    totalCost: "$4,200 USD",
    imageUrl: "https://readdy.ai/api/search-image?query=Hand-built%20Montana%20log%20homestead%20cabin%20constructed%20from%20thick%20pine%20trunks%20surrounded%20by%20ancient%20ponderosa%20pine%20forest%2C%20eight-panel%20solar%20array%20on%20the%20corrugated%20metal%20roof%20angled%20towards%20the%20south%2C%20snow-dusted%20Rocky%20Mountain%20peaks%20visible%20above%20the%20dark%20treeline%2C%20warm%20amber%20light%20glowing%20from%20mullioned%20cabin%20windows%20at%20dusk%2C%20wood%20smoke%20rising%20from%20a%20river-stone%20chimney%2C%20deep%20forest%20greens%20and%20warm%20earth%20tones%2C%20cinematic%20wide%20angle%20photography%2C%20photorealistic%2C%20no%20people%2C%20no%20text&width=600&height=380&seq=showcase-cabin-v3-us&orientation=landscape",
    specs: { battery: "3× Battle Born 100Ah LiFePO4", solar: "4× 200W Renogy (800W)", mppt: "Victron SmartSolar 100/50", inverter: "Victron MultiPlus 12/2000" },
    totalWatts: 800, totalAh: 300, autonomy: "4 days",
    tags: ["cabin", "off-grid", "battle-born"], upvotes: 203, views: 4120,
  },
  {
    id: "au-shed-01",
    region: "AU", regionFlag: "🇦🇺",
    builderName: "Dave M.", buildName: "Rural Workshop Solar",
    systemType: "shed", systemTypeLabel: "Shed / Workshop", systemTypeIcon: "ri-tools-line", systemTypeColor: "#a78bfa",
    voltage: 24, location: "Toowoomba, QLD", avgSunHours: 6.1, autonomyDays: 2,
    totalCost: "$2,800 AUD",
    imageUrl: "https://readdy.ai/api/search-image?query=Massive%20corrugated%20iron%20Queenslander%20farm%20workshop%20shed%20with%20six%20large%20solar%20panels%20in%20two%20neat%20rows%20on%20the%20north-facing%20roof%2C%20sweeping%20rural%20pastoral%20property%20with%20wide%20open%20golden%20paddocks%20stretching%20to%20the%20distant%20ranges%20under%20a%20vast%20dramatic%20sky%20with%20towering%20cumulus%20clouds%2C%20warm%20amber%20light%20on%20dry%20grass%20and%20red%20earth%2C%20scattered%20ironbark%20gum%20trees%20silhouetted%20on%20the%20horizon%2C%20warm%20earthy%20Australian%20tones%2C%20cinematic%20photography%2C%20photorealistic%2C%20no%20people%2C%20no%20text&width=600&height=380&seq=showcase-shed-v3-au&orientation=landscape",
    specs: { battery: "2× Renogy 100Ah LiFePO4 24V", solar: "4× 200W Renogy (800W)", mppt: "Victron SmartSolar 100/30", inverter: "Victron Phoenix 24/1200" },
    totalWatts: 800, totalAh: 200, autonomy: "2 days",
    tags: ["shed", "workshop", "24v"], upvotes: 74, views: 1340,
  },
];

const SHOWCASE_COMPONENTS: Record<string, ExistingComponents> = {
  "au-van-01": {
    battery: { ah: 100, qty: 2, chemistry: "lifepo4", brand: "Battle Born", voltageV: 12 },
    panels: { watts: 200, qty: 2, brand: "Enerdrive", voc: 22.5, isc: 11.5 },
    mppt: { maxChargeA: 30, brand: "Victron", maxPvV: 100 },
    inverter: { watts: 1200, brand: "Victron", type: "inverter-charger" },
    dcdc: { outputA: 30, brand: "Redarc" },
  },
  "eu-van-01": {
    battery: { ah: 200, qty: 1, chemistry: "lifepo4", brand: "Victron", voltageV: 12 },
    panels: { watts: 175, qty: 3, brand: "Victron", voc: 21.5, isc: 10.2 },
    mppt: { maxChargeA: 15, brand: "Victron", maxPvV: 75 },
    inverter: { watts: 800, brand: "Victron", type: "inverter-charger" },
    dcdc: { outputA: 30, brand: "Victron" },
  },
  "uk-narrowboat-01": {
    battery: { ah: 100, qty: 2, chemistry: "lifepo4", brand: "Renogy", voltageV: 12 },
    panels: { watts: 175, qty: 2, brand: "Renogy", voc: 22.3, isc: 9.8 },
    mppt: { maxChargeA: 30, brand: "Renogy", maxPvV: 100 },
    inverter: { watts: 1000, brand: "Renogy", type: "inverter-charger" },
    dcdc: null,
  },
  "us-cabin-01": {
    battery: { ah: 100, qty: 3, chemistry: "lifepo4", brand: "Battle Born", voltageV: 12 },
    panels: { watts: 200, qty: 4, brand: "Renogy", voc: 22.6, isc: 11.2 },
    mppt: { maxChargeA: 50, brand: "Victron", maxPvV: 100 },
    inverter: { watts: 2000, brand: "Victron", type: "inverter-charger" },
    dcdc: null,
  },
  "au-shed-01": {
    battery: { ah: 100, qty: 2, chemistry: "lifepo4", brand: "Renogy", voltageV: 24 },
    panels: { watts: 200, qty: 4, brand: "Renogy", voc: 37.2, isc: 10.2 },
    mppt: { maxChargeA: 30, brand: "Victron", maxPvV: 100 },
    inverter: { watts: 1200, brand: "Victron", type: "inverter-charger" },
    dcdc: null,
  },
};

const STATIC_BUILD_IMAGES: string[] = [
  "https://readdy.ai/api/search-image?query=Rugged%20four-wheel-drive%20expedition%20vehicle%20with%20rooftop%20solar%20panels%20and%20roof%20rack%20parked%20on%20an%20elevated%20red%20earth%20plateau%20overlooking%20vast%20Australian%20outback%20valleys%20below%2C%20warm%20late%20afternoon%20amber%20light%20casting%20deep%20shadows%20across%20rocky%20terrain%2C%20ochre%20red%20earth%20and%20sparse%20green%20spinifex%20grass%2C%20dramatic%20wide%20sky%20with%20scattered%20clouds%2C%20rich%20earthy%20warm%20tones%2C%20cinematic%20landscape%20photography%2C%20photorealistic%2C%20no%20people%2C%20no%20text&width=600&height=380&seq=comm-rig-img-v2-01&orientation=landscape",
  "https://readdy.ai/api/search-image?query=Handcrafted%20timber%20off-grid%20homestead%20cabin%20deep%20in%20an%20ancient%20pine%20and%20fir%20forest%20with%20a%20large%20six-panel%20solar%20array%20on%20the%20pitched%20metal%20roof%2C%20warm%20amber%20glow%20from%20the%20interior%20windows%20against%20blue%20twilight%20sky%2C%20snowy%20mountain%20ridges%20rising%20above%20the%20dense%20dark%20treeline%2C%20fresh-fallen%20snow%20on%20the%20ground%20and%20branches%2C%20stone%20chimney%20with%20rising%20smoke%2C%20cinematic%20wide%20angle%20photography%2C%20photorealistic%2C%20no%20people%2C%20no%20text&width=600&height=380&seq=comm-rig-img-v2-02&orientation=landscape",
  "https://readdy.ai/api/search-image?query=Classic%20hand-painted%20British%20narrowboat%20with%20colourful%20traditional%20folk%20art%20decoration%20moored%20on%20a%20glass-calm%20English%20country%20canal%2C%20three%20flush-mounted%20solar%20panels%20on%20the%20curved%20cabin%20roof%2C%20ancient%20weeping%20willows%20and%20cow%20parsley%20lining%20the%20towpath%2C%20dappled%20summer%20afternoon%20light%20filtering%20through%20the%20canopy%20creating%20mirror-perfect%20reflections%20in%20the%20still%20dark%20water%2C%20rich%20emerald%20greens%20and%20warm%20earthy%20browns%2C%20cinematic%20photography%2C%20photorealistic%2C%20no%20people%2C%20no%20text&width=600&height=380&seq=comm-rig-img-v2-03&orientation=landscape",
  "https://readdy.ai/api/search-image?query=Heavy-duty%20black%20aluminium%20canopy%20ute%20with%20two%20large%20solar%20panels%20flush-mounted%20on%20the%20canopy%20roof%20parked%20on%20a%20remote%20outback%20station%20dirt%20track%20at%20golden%20hour%2C%20vast%20red%20earth%20paddock%20stretching%20to%20the%20horizon%2C%20dramatic%20storm%20clouds%20building%20in%20a%20wide%20Australian%20sky%2C%20dry%20golden%20grass%20and%20ancient%20gum%20trees%2C%20red%20dust%20catching%20the%20late%20light%2C%20warm%20earthy%20rich%20tones%2C%20cinematic%20photography%2C%20photorealistic%2C%20no%20people%2C%20no%20text&width=600&height=380&seq=comm-rig-img-v2-04&orientation=landscape",
  "https://readdy.ai/api/search-image?query=Modern%20class-B%20motorhome%20with%20four%20solar%20panels%20on%20the%20roof%20parked%20at%20a%20pristine%20alpine%20glacial%20lake%20campsite%2C%20dramatic%20snow-capped%20peaks%20and%20dark%20green%20pine%20forest%20reflected%20perfectly%20in%20the%20glass-calm%20water%2C%20warm%20golden%20hour%20campfire%20atmosphere%2C%20wildflower%20meadow%20in%20the%20foreground%2C%20rich%20greens%20and%20deep%20blues%20and%20warm%20amber%20highlights%2C%20cinematic%20landscape%20photography%2C%20photorealistic%2C%20no%20people%2C%20no%20text&width=600&height=380&seq=comm-rig-img-v2-05&orientation=landscape",
  "https://readdy.ai/api/search-image?query=Large%20corrugated%20iron%20farm%20workshop%20shed%20with%20eight%20solar%20panels%20in%20two%20rows%20on%20the%20north-facing%20roof%2C%20remote%20Queensland%20rural%20property%20with%20sweeping%20paddock%20views%20to%20the%20horizon%2C%20vast%20deep%20blue%20sky%20with%20dramatic%20cumulus%20clouds%2C%20golden%20afternoon%20light%20on%20dry%20grass%20and%20red%20earth%2C%20old%20fence%20posts%20and%20gum%20trees%20in%20the%20distance%2C%20warm%20Australian%20tones%2C%20cinematic%20photography%2C%20photorealistic%2C%20no%20people%2C%20no%20text&width=600&height=380&seq=comm-rig-img-v2-06&orientation=landscape",
  "https://readdy.ai/api/search-image?query=Matte%20white%20campervan%20with%20three%20rooftop%20solar%20panels%20and%20roof%20vent%20parked%20on%20a%20dramatic%20cliff-edge%20mountain%20overlook%2C%20sweeping%20panoramic%20valley%20view%20below%20filled%20with%20deep%20green%20forests%20and%20morning%20mist%20in%20the%20valleys%2C%20dramatic%20orange%20and%20pink%20sunrise%20light%20breaking%20through%20scattered%20clouds%20and%20casting%20golden%20rays%20across%20the%20landscape%2C%20rich%20deep%20greens%20and%20warm%20amber%20tones%2C%20cinematic%20adventure%20photography%2C%20photorealistic%2C%20no%20people%2C%20no%20text&width=600&height=380&seq=comm-rig-img-v2-07&orientation=landscape",
  "https://readdy.ai/api/search-image?query=Cozy%20off-grid%20cedar%20A-frame%20chalet%20cabin%20deep%20in%20a%20snowy%20Nordic%20pine%20forest%2C%20four%20solar%20panels%20angled%20on%20the%20steep%20pitched%20roof%20with%20fresh%20snow%20around%20them%2C%20thick%20snow%20blanketing%20the%20ground%20and%20pine%20branches%2C%20warm%20amber%20firelight%20glowing%20through%20large%20triangle%20windows%20against%20the%20cold%20dark%20blue%20twilight%20sky%2C%20deep%20winter%20forest%20atmosphere%2C%20cinematic%20landscape%20photography%2C%20photorealistic%2C%20no%20people%2C%20no%20text&width=600&height=380&seq=comm-rig-img-v2-08&orientation=landscape",
];

const SYSTEM_TYPES: { value: string; label: string; icon: string }[] = [
  { value: "all", label: "All Rigs", icon: "ri-apps-line" },
  { value: "van", label: "Van", icon: "ri-car-line" },
  { value: "cabin", label: "Cabin", icon: "ri-home-3-line" },
  { value: "truck", label: "4WD / Ute", icon: "ri-truck-line" },
  { value: "marine", label: "Marine", icon: "ri-ship-line" },
  { value: "rv", label: "RV", icon: "ri-caravan-line" },
  { value: "shed", label: "Shed", icon: "ri-tools-line" },
];

const VOLTAGE_OPTIONS = [
  { label: "All", value: null as number | null },
  { label: "12V", value: 12 },
  { label: "24V", value: 24 },
];

const BATTERY_CHEM_OPTIONS = [
  { label: "All Battery", value: "all" },
  { label: "LiFePO4", value: "lifepo4" },
  { label: "AGM", value: "agm" },
  { label: "Gel", value: "gel" },
];

const SOLAR_BRACKET_OPTIONS = [
  { label: "All Solar", value: "all" },
  { label: "<300W", value: "under300" },
  { label: "300–600W", value: "300to600" },
  { label: "600W+", value: "over600" },
];

const INVERTER_BRACKET_OPTIONS = [
  { label: "All Inverters", value: "all" },
  { label: "<1000W", value: "under1000" },
  { label: "1000–2000W", value: "1000to2000" },
  { label: "2000W+", value: "over2000" },
];

type SortOption = "relevance" | "recent" | "upvotes" | "cost_low" | "cost_high";

/* ── Helpers ───────────────────────────────────────────────────────────── */

function getBuildImage(build: CommunityBuild): string {
  if (build.imageUrl) return build.imageUrl;
  const idx = build.id
    .split("")
    .reduce((acc, c) => acc + c.charCodeAt(0), 0) % STATIC_BUILD_IMAGES.length;
  return STATIC_BUILD_IMAGES[idx];
}

function getShowcaseSpecSummary(build: typeof SHOWCASE_BUILDS[0]): string {
  const parts: string[] = [];
  if (build.totalWatts) parts.push(`${build.totalWatts}W solar`);
  if (build.totalAh) parts.push(`${build.totalAh}Ah LiFePO4`);
  return parts.join(" · ") || "View details for specs";
}

function getDbSpecSummary(build: CommunityBuild): string {
  const ec = build.system_snapshot?.existingComponents ?? {};
  const parts: string[] = [];
  if (ec.panels) parts.push(`${ec.panels.qty * ec.panels.watts}W solar`);
  if (ec.battery) parts.push(`${ec.battery.ah * ec.battery.qty}Ah ${String(ec.battery.chemistry ?? "").toUpperCase()}`);
  return parts.join(" · ") || "View details for specs";
}

function normalizeShowcase(id: string): CommunityBuild {
  const s = SHOWCASE_BUILDS.find((b) => b.id === id);
  if (!s) throw new Error(`Unknown showcase: ${id}`);
  return {
    id: s.id,
    display_name: s.builderName,
    is_anonymous: false,
    system_snapshot: normalizeSystem({
      id: s.id,
      name: s.buildName,
      type: s.systemType as SystemType,
      voltage: s.voltage,
      existingComponents: SHOWCASE_COMPONENTS[s.id] ?? {},
    }),
    location_snapshot: null,
    total_cost_aud: null,
    tags: s.tags,
    system_type: s.systemType as SystemType,
    voltage: s.voltage,
    upvotes: s.upvotes,
    view_count: s.views,
    published_at: new Date().toISOString(),
    is_verified: true,
    cost_display: s.totalCost,
    imageUrl: s.imageUrl,
  };
}

function getCompletenessScore(build: CommunityBuild): number {
  const ec = build.system_snapshot?.existingComponents ?? {};
  let score = 0;
  if (ec.battery) score += 20;
  if (ec.panels) score += 20;
  if (ec.mppt) score += 20;
  if (ec.inverter) score += 20;
  if (build.location_snapshot) score += 10;
  if ((build.system_snapshot?.loads ?? []).length > 0) score += 10;
  return score;
}

function matchesSearch(build: CommunityBuild, query: string): boolean {
  const q = query.toLowerCase();
  return (
    (build.system_snapshot?.name ?? "").toLowerCase().includes(q) ||
    build.display_name.toLowerCase().includes(q) ||
    build.tags.some((t) => t.toLowerCase().includes(q))
  );
}

/* ── Template CTA modal ─────────────────────────────────────────────────── */

function TemplateCTAModal({
  buildName,
  newName,
  onNewNameChange,
  onConfirm,
  onClose,
}: {
  buildName: string;
  newName: string;
  onNewNameChange: (v: string) => void;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-[300] flex items-center justify-center p-4"
      style={{ background: "color-mix(in srgb, #000, transparent 40%)", backdropFilter: "blur(8px)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="rounded-2xl w-full max-w-sm overflow-hidden"
        style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}
      >
        <div className="px-6 pt-6 pb-4">
          <div
            className="w-12 h-12 flex items-center justify-center rounded-2xl mb-4"
            style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }}
          >
            <i className="ri-file-copy-line text-xl" style={{ color: "var(--color-build)" }} />
          </div>
          <h3 className="text-base font-bold mb-1" style={{ color: "var(--color-ink)" }}>
            Use &quot;{buildName}&quot; as your starting point?
          </h3>
          <p className="text-sm leading-relaxed mb-4" style={{ color: "var(--color-ink-muted)" }}>
            This copies the <strong style={{ color: "var(--color-ink)" }}>rig type, voltage, and components</strong>{" "}
            (battery, solar, MPPT, inverter, DC-DC). You&apos;ll add your own{" "}
            <strong style={{ color: "var(--color-ink)" }}>loads and location</strong> afterwards.
          </p>
          <label
            className="text-[10px] font-black uppercase tracking-widest mb-1.5 block"
            style={{ color: "var(--color-ink-faint)" }}
          >
            Name your new rig
          </label>
          <input
            type="text"
            value={newName}
            onChange={(e) => onNewNameChange(e.target.value)}
            maxLength={40}
            className="w-full px-3 py-2.5 rounded-xl text-sm border outline-none"
            style={{
              background: "var(--color-card)",
              borderColor: "var(--color-border)",
              color: "var(--color-ink)",
            }}
            placeholder="e.g. My Weekend Warrior"
          />
        </div>
        <div className="flex gap-3 px-6 pb-6">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2.5 rounded-xl text-sm font-semibold border transition-colors cursor-pointer whitespace-nowrap"
            style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={!newName.trim()}
            className="flex-1 px-4 py-2.5 rounded-xl text-sm font-bold text-white transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
            style={{ background: "var(--color-build)" }}
          >
            Create My Rig
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Main page ──────────────────────────────────────────────────────────── */

export default function CommunityBuildsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const { id: routeId } = useParams<{ id?: string }>();

  const { mode: rigsMode, realCount, threshold, refresh: refreshMode } = useCommunityRigsMode();
  const isPreview = rigsMode === "preview";
  const { savedIds, isSaved, toggle: toggleSave } = useSavedBuilds();
  const { items: recentlyViewed, record: recordViewed, clear: clearViewed } = useRecentlyViewed();

  const [builds, setBuilds] = useState<CommunityBuild[]>([]);
  const [loading, setLoading] = useState(true);
  const [userRigTypes, setUserRigTypes] = useState<string[]>([]);

  /* Filters */
  const [filterType, setFilterType] = useState("all");
  const [filterVoltage, setFilterVoltage] = useState<number | null>(null);
  const [filterBattery, setFilterBattery] = useState("all");
  const [filterSolar, setFilterSolar] = useState("all");
  const [filterInverter, setFilterInverter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>("recent");
  const [viewMode, setViewMode] = useState<"card" | "photo">("card");
  const [showCompare, setShowCompare] = useState(false);
  const [compareIds, setCompareIds] = useState<Set<string>>(new Set());
  const [bannerDismissed, setBannerDismissed] = useState(false);

  /* Selection / modal state */
  const [upvotedIds, setUpvotedIds] = useState<Set<string>>(new Set());
  const [templateTarget, setTemplateTarget] = useState<{ name: string; snapshot: OffGridSystem } | null>(null);
  const [templateName, setTemplateName] = useState("");
  const [detailBuild, setDetailBuild] = useState<CommunityBuild | null>(null);
  const [verifiedBuilds, setVerifiedBuilds] = useState<CommunityBuild[]>([]);

  /* Load user rig types for smart defaults */
  useEffect(() => {
    if (!user) return;
    loadAllSystemsAsync(user.id)
      .then((rigs) => {
        const types = [...new Set(rigs.map((r) => r.type))];
        setUserRigTypes(types);
        if (types.length > 0 && sortBy === "recent") {
          setSortBy("relevance");
        }
      })
      .catch(() => {});
  }, [user]);

  /* Load DB builds */
  useEffect(() => {
    setLoading(true);
    supabase
      .from("community_rigs")
      .select("*")
      .order("published_at", { ascending: false })
      .then(({ data, error }) => {
        if (!error && data) {
          const all = data as CommunityBuild[];
          setBuilds(all);
          if (routeId) {
            const idPart = routeId.split("-")[0];
            const match = all.find((b) => b.id === idPart || routeId.startsWith(b.id));
            if (match) setDetailBuild(match);
          }
        }
        setLoading(false);
      });
  }, [routeId]);

  /* Load verified builds from DB */
  useEffect(() => {
    supabase
      .from("community_rigs")
      .select("*")
      .eq("is_verified", true)
      .order("upvotes", { ascending: false })
      .limit(5)
      .then(({ data, error }) => {
        if (!error && data && data.length > 0) {
          setVerifiedBuilds(data as CommunityBuild[]);
        }
      });
  }, []);

  /* Load upvotes from localStorage */
  useEffect(() => {
    const stored = localStorage.getItem("community_build_upvotes");
    if (stored) setUpvotedIds(new Set(safeParseJson(stored, [] as string[])));
  }, []);

  /* ── Event handlers ──────────────────────────────────────────────────── */

  const openDetail = (build: CommunityBuild) => {
    setDetailBuild(build);
    recordViewed(build);
    const slug = (build.system_snapshot?.name ?? build.id)
      .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    window.history.replaceState(null, "", `/community-rigs/${build.id}-${slug}`);
  };

  const closeDetail = () => {
    setDetailBuild(null);
    window.history.replaceState(null, "", "/community-rigs");
  };

  const handleUpvote = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (upvotedIds.has(id)) return;
    const newIds = new Set(upvotedIds);
    newIds.add(id);
    setUpvotedIds(newIds);
    localStorage.setItem("community_build_upvotes", JSON.stringify([...newIds]));
    setBuilds((prev) => prev.map((b) => (b.id === id ? { ...b, upvotes: b.upvotes + 1 } : b)));
    await supabase.from("community_rigs").update({ upvotes: (builds.find((b) => b.id === id)?.upvotes ?? 0) + 1 }).eq("id", id);
  };

  const handleUseTemplate = (snapshot: OffGridSystem, name: string) => {
    setDetailBuild(null);
    setTemplateName(`My ${name}`);
    setTemplateTarget({ name, snapshot });
  };

  const confirmTemplate = async () => {
    if (!templateTarget) return;
    if (!user) {
      showToast("Sign in to create a rig from a template", "info");
      navigate("/sign-in");
      setTemplateTarget(null);
      return;
    }
    try {
      const newRig = await createRigFromTemplateAsync(templateTarget.snapshot, templateName.trim(), user.id);
      showToast(`Created "${newRig.name}" — add your loads & location next`, "success");
      setTemplateTarget(null);
      setTemplateName("");
      navigate(`/rigs/${newRig.id}`);
    } catch {
      showToast("Couldn&apos;t create rig from template", "error");
    }
  };

  const toggleCompareId = (id: string) => {
    setCompareIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else if (next.size < 3) {
        next.add(id);
      }
      return next;
    });
  };

  const clearCompare = () => {
    setCompareIds(new Set());
    setShowCompare(false);
  };

  /* ── Derived data ────────────────────────────────────────────────────── */

  // All builds available for display (DB + normalized showcases in preview)
  const allBuilds: CommunityBuild[] = useMemo(() => {
    if (isPreview) {
      // In preview mode, also include showcase builds in the main grid so it's not empty
      const showcaseBuilds = SHOWCASE_BUILDS.map((s) => normalizeShowcase(s.id));
      return [...builds, ...showcaseBuilds];
    }
    return builds;
  }, [builds, isPreview]);

  // Featured section: first 3 showcases in preview, first 3 verified in live
  const featuredBuilds: CommunityBuild[] = useMemo(() => {
    if (isPreview) {
      return SHOWCASE_BUILDS.slice(0, 3).map((s) => normalizeShowcase(s.id));
    }
    return verifiedBuilds.slice(0, 3);
  }, [isPreview, verifiedBuilds]);

  // Hero build = first featured
  const heroBuild = featuredBuilds[0] ?? null;
  const regularFeatured = featuredBuilds.slice(1);

  // Filtering
  const filtered = useMemo(() => {
    let list = allBuilds.filter((b) => {
      if (filterType !== "all" && b.system_type !== filterType) return false;
      if (filterVoltage && b.voltage !== filterVoltage) return false;
      if (searchQuery.trim() && !matchesSearch(b, searchQuery)) return false;

      const ec = b.system_snapshot?.existingComponents ?? {};

      if (filterBattery !== "all") {
        const chem = (ec.battery?.chemistry ?? "").toLowerCase();
        if (chem !== filterBattery) return false;
      }
      if (filterSolar !== "all") {
        const watts = (ec.panels?.watts ?? 0) * (ec.panels?.qty ?? 0);
        if (filterSolar === "under300" && watts >= 300) return false;
        if (filterSolar === "300to600" && (watts < 300 || watts > 600)) return false;
        if (filterSolar === "over600" && watts <= 600) return false;
      }
      if (filterInverter !== "all") {
        const invWatts = ec.inverter?.watts ?? 0;
        if (filterInverter === "under1000" && invWatts >= 1000) return false;
        if (filterInverter === "1000to2000" && (invWatts < 1000 || invWatts > 2000)) return false;
        if (filterInverter === "over2000" && invWatts <= 2000) return false;
      }
      return true;
    });

    // Sorting
    list = [...list].sort((a, b) => {
      if (sortBy === "relevance") {
        const aMatch = userRigTypes.includes(a.system_type) ? 1 : 0;
        const bMatch = userRigTypes.includes(b.system_type) ? 1 : 0;
        if (aMatch !== bMatch) return bMatch - aMatch;
        return b.upvotes - a.upvotes;
      }
      if (sortBy === "upvotes") return b.upvotes - a.upvotes;
      if (sortBy === "cost_low") return (a.total_cost_aud ?? Infinity) - (b.total_cost_aud ?? Infinity);
      if (sortBy === "cost_high") return (b.total_cost_aud ?? 0) - (a.total_cost_aud ?? 0);
      return new Date(b.published_at).getTime() - new Date(a.published_at).getTime();
    });

    return list;
  }, [allBuilds, filterType, filterVoltage, searchQuery, filterBattery, filterSolar, filterInverter, sortBy, userRigTypes]);

  // Empty-state relaxed fallback: drop component filters only
  const relaxedBuilds = useMemo(() => {
    if (filtered.length > 0) return [];
    return allBuilds.filter((b) => {
      if (filterType !== "all" && b.system_type !== filterType) return false;
      if (filterVoltage && b.voltage !== filterVoltage) return false;
      if (searchQuery.trim() && !matchesSearch(b, searchQuery)) return false;
      return true;
    });
  }, [allBuilds, filtered.length, filterType, filterVoltage, searchQuery]);

  const typeCounts = useMemo(() => {
    return SYSTEM_TYPES.reduce<Record<string, number>>((acc, t) => {
      acc[t.value] =
        t.value === "all"
          ? allBuilds.length
          : allBuilds.filter((b) => b.system_type === t.value).length;
      return acc;
    }, {});
  }, [allBuilds]);

  const compareBuilds = useMemo(() => {
    return allBuilds.filter((b) => compareIds.has(b.id));
  }, [allBuilds, compareIds]);

  const anyFilterActive =
    filterType !== "all" ||
    filterVoltage !== null ||
    filterBattery !== "all" ||
    filterSolar !== "all" ||
    filterInverter !== "all" ||
    searchQuery.trim().length > 0;

  /* ── Render ──────────────────────────────────────────────────────────── */

  return (
    <PageShell
      seoTitle="Community Off-Grid Solar Builds | DIY Off-Grid Advisor"
      seoDescription="Browse real off-grid solar builds shared by the community. Find inspiration, see what components others use, and start your own rig from a proven template."
      seoKeywords="off-grid solar builds, community solar systems, van solar build, campervan electrical, off-grid cabin power"
      canonical="/community-rigs"
      contentPadding="py-0"
      showFooter={true}
      sidebar={
        <CommunityRigsSidebar
          communityBuilds={allBuilds}
          onOpenSimilar={(b) => openDetail(b)}
          isPreview={isPreview}
        />
      }
    >
      <PageContextBar
        icon="ri-stack-line"
        heading="Browse real off-grid builds from the community"
        description="Find inspiration from proven hardware stacks. See what components others use — battery, solar, MPPT, inverter — and make any build your own."
        color="var(--color-build)"
        aiPage="community-rigs"
      />
      <div className="py-6 md:py-8">
        {/* Preview banner */}
        {!bannerDismissed && (
          <DemoModeBanner
            mode={rigsMode}
            realCount={realCount}
            threshold={threshold}
            onDismiss={() => setBannerDismissed(true)}
          />
        )}

        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="mb-6">
          <ol className="flex items-center gap-2 text-xs">
            <li>
              <a href="/rigs" className="hover:underline cursor-pointer" style={{ color: "var(--color-ink-muted)" }}>
                My Rigs
              </a>
            </li>
            <li>
              <i className="ri-arrow-right-s-line text-[10px]" style={{ color: "var(--color-ink-faint)" }} />
            </li>
            <li>
              <span style={{ color: "var(--color-ink)" }} className="font-medium">Community Rigs</span>
            </li>
          </ol>
        </nav>

        {/* Hero / Filter bar */}
        <div className="mb-8">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold mb-2" style={{ color: "var(--color-ink)" }}>
                Community Rigs
              </h1>
              <p className="text-sm mb-4 max-w-xl" style={{ color: "var(--color-ink-muted)" }}>
                Browse builds for inspiration. Find a hardware stack you like — battery, solar, MPPT, inverter — and make it yours.
                {isPreview && (
                  <span className="block mt-1 text-xs font-bold" style={{ color: "#d97706" }}>
                    <i className="ri-information-line mr-1" />
                    Preview mode — sample builds shown until real community data arrives.
                  </span>
                )}
              </p>
            </div>

            {/* View mode toggle */}
            <div
              className="flex items-center gap-0.5 rounded-lg border p-0.5 flex-shrink-0"
              style={{ borderColor: "var(--color-border)" }}
            >
              <button
                onClick={() => setViewMode("card")}
                className="px-2.5 py-1.5 rounded-md text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1"
                style={
                  viewMode === "card"
                    ? { background: "var(--color-build)", color: "#fff" }
                    : { background: "transparent", color: "var(--color-ink-muted)" }
                }
                aria-label="Card view"
              >
                <i className="ri-layout-grid-line text-[10px]" />
                Cards
              </button>
              <button
                onClick={() => setViewMode("photo")}
                className="px-2.5 py-1.5 rounded-md text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1"
                style={
                  viewMode === "photo"
                    ? { background: "var(--color-build)", color: "#fff" }
                    : { background: "transparent", color: "var(--color-ink-muted)" }
                }
                aria-label="Photo grid view"
              >
                <i className="ri-image-line text-[10px]" />
                Photos
              </button>
            </div>
          </div>

          {/* Search */}
          <div className="relative mb-4">
            <div className="w-5 h-5 flex items-center justify-center absolute left-3.5 top-1/2 -translate-y-1/2">
              <i className="ri-search-line text-sm" style={{ color: "var(--color-ink-faint)" }} />
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search builds, builders, or tags..."
              className="w-full pl-11 pr-10 py-3 rounded-xl text-sm border outline-none"
              style={{
                background: "var(--color-card)",
                borderColor: "var(--color-border)",
                color: "var(--color-ink)",
              }}
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer w-5 h-5 flex items-center justify-center"
                style={{ color: "var(--color-ink-faint)" }}
              >
                <i className="ri-close-line text-sm" />
              </button>
            )}
          </div>

          {/* Filters row */}
          <div className="space-y-3">
            {/* Type pills */}
            <div className="flex gap-1.5 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
              {SYSTEM_TYPES.map((t) => {
                const isActive = filterType === t.value;
                const count = typeCounts[t.value] ?? 0;
                return (
                  <button
                    key={t.value}
                    onClick={() => setFilterType(t.value)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer whitespace-nowrap flex-shrink-0"
                    style={
                      isActive
                        ? {
                            background: "var(--color-build)",
                            borderColor: "var(--color-build)",
                            color: "#fff",
                          }
                        : {
                            background: "var(--color-card)",
                            borderColor: "var(--color-border)",
                            color: "var(--color-ink-muted)",
                          }
                    }
                  >
                    <i className={`${t.icon} text-[10px]`} />
                    {t.label}
                    {count > 0 && (
                      <span
                        className="px-1 py-0 rounded-full text-[9px] font-black"
                        style={
                          isActive
                            ? { background: "rgba(255,255,255,0.25)", color: "#fff" }
                            : {
                                background: "var(--color-surface-muted)",
                                color: "var(--color-ink-muted)",
                              }
                        }
                      >
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Secondary filters: voltage + component filters + sort */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Voltage toggle */}
              <div
                className="flex items-center gap-0.5 rounded-lg border p-0.5"
                style={{ borderColor: "var(--color-border)" }}
              >
                {VOLTAGE_OPTIONS.map((opt) => {
                  const isActive = filterVoltage === opt.value;
                  return (
                    <button
                      key={opt.label}
                      onClick={() => setFilterVoltage(opt.value)}
                      className="px-2.5 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap"
                      style={
                        isActive
                          ? { background: "var(--color-build)", color: "#fff" }
                          : { background: "transparent", color: "var(--color-ink-muted)" }
                      }
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {/* Battery chemistry */}
              <select
                value={filterBattery}
                onChange={(e) => setFilterBattery(e.target.value)}
                className="px-2.5 h-7 py-0 rounded-lg text-[11px] font-bold border outline-none cursor-pointer appearance-none bg-no-repeat bg-right pr-6"
                style={{
                  backgroundColor: "var(--color-card)",
                  borderColor: "var(--color-border)",
                  color: "var(--color-ink-muted)",
                  backgroundImage: "url('data:image/svg+xml;charset=UTF-8,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2712%27 height=%2712%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%23999%27 stroke-width=%272%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpolyline points=%276 9 12 15 18 9%27/%3E%3C/svg%3E')",
                  backgroundPosition: "right 8px center",
                  backgroundSize: "12px",
                }}
              >
                {BATTERY_CHEM_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>

              {/* Solar bracket */}
              <select
                value={filterSolar}
                onChange={(e) => setFilterSolar(e.target.value)}
                className="px-2.5 h-7 py-0 rounded-lg text-[11px] font-bold border outline-none cursor-pointer appearance-none bg-no-repeat bg-right pr-6"
                style={{
                  backgroundColor: "var(--color-card)",
                  borderColor: "var(--color-border)",
                  color: "var(--color-ink-muted)",
                  backgroundImage: "url('data:image/svg+xml;charset=UTF-8,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2712%27 height=%2712%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%23999%27 stroke-width=%272%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpolyline points=%276 9 12 15 18 9%27/%3E%3C/svg%3E')",
                  backgroundPosition: "right 8px center",
                  backgroundSize: "12px",
                }}
              >
                {SOLAR_BRACKET_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>

              {/* Inverter bracket */}
              <select
                value={filterInverter}
                onChange={(e) => setFilterInverter(e.target.value)}
                className="px-2.5 h-7 py-0 rounded-lg text-[11px] font-bold border outline-none cursor-pointer appearance-none bg-no-repeat bg-right pr-6"
                style={{
                  backgroundColor: "var(--color-card)",
                  borderColor: "var(--color-border)",
                  color: "var(--color-ink-muted)",
                  backgroundImage: "url('data:image/svg+xml;charset=UTF-8,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2712%27 height=%2712%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%23999%27 stroke-width=%272%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpolyline points=%276 9 12 15 18 9%27/%3E%3C/svg%3E')",
                  backgroundPosition: "right 8px center",
                  backgroundSize: "12px",
                }}
              >
                {INVERTER_BRACKET_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>

              {/* Sort */}
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="px-2.5 h-7 py-0 rounded-lg text-[11px] font-bold border outline-none cursor-pointer ml-auto appearance-none bg-no-repeat bg-right pr-6"
                style={{
                  backgroundColor: "var(--color-card)",
                  borderColor: "var(--color-border)",
                  color: "var(--color-ink-muted)",
                  backgroundImage: "url('data:image/svg+xml;charset=UTF-8,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2712%27 height=%2712%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%23999%27 stroke-width=%272%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpolyline points=%276 9 12 15 18 9%27/%3E%3C/svg%3E')",
                  backgroundPosition: "right 8px center",
                  backgroundSize: "12px",
                }}
              >
                <option value="relevance">Most Relevant</option>
                <option value="recent">Most Recent</option>
                <option value="upvotes">Most Upvoted</option>
                <option value="cost_low">Cost: Low &rarr; High</option>
                <option value="cost_high">Cost: High &rarr; Low</option>
              </select>
            </div>

            {/* Active filter chips + clear */}
            {anyFilterActive && (
              <div className="flex items-center gap-2 flex-wrap">
                {filterType !== "all" && (
                  <button
                    onClick={() => setFilterType("all")}
                    className="flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold border cursor-pointer whitespace-nowrap"
                    style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
                  >
                    Type: {SYSTEM_TYPES.find((t) => t.value === filterType)?.label}
                    <i className="ri-close-line text-[10px]" />
                  </button>
                )}
                {filterVoltage && (
                  <button
                    onClick={() => setFilterVoltage(null)}
                    className="flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold border cursor-pointer whitespace-nowrap"
                    style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
                  >
                    {filterVoltage}V
                    <i className="ri-close-line text-[10px]" />
                  </button>
                )}
                {filterBattery !== "all" && (
                  <button
                    onClick={() => setFilterBattery("all")}
                    className="flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold border cursor-pointer whitespace-nowrap"
                    style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
                  >
                    Battery: {BATTERY_CHEM_OPTIONS.find((o) => o.value === filterBattery)?.label}
                    <i className="ri-close-line text-[10px]" />
                  </button>
                )}
                {filterSolar !== "all" && (
                  <button
                    onClick={() => setFilterSolar("all")}
                    className="flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold border cursor-pointer whitespace-nowrap"
                    style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
                  >
                    Solar: {SOLAR_BRACKET_OPTIONS.find((o) => o.value === filterSolar)?.label}
                    <i className="ri-close-line text-[10px]" />
                  </button>
                )}
                {filterInverter !== "all" && (
                  <button
                    onClick={() => setFilterInverter("all")}
                    className="flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold border cursor-pointer whitespace-nowrap"
                    style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
                  >
                    Inverter: {INVERTER_BRACKET_OPTIONS.find((o) => o.value === filterInverter)?.label}
                    <i className="ri-close-line text-[10px]" />
                  </button>
                )}
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold border cursor-pointer whitespace-nowrap"
                    style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
                  >
                    &quot;{searchQuery}&quot;
                    <i className="ri-close-line text-[10px]" />
                  </button>
                )}
                <button
                  onClick={() => {
                    setFilterType("all");
                    setFilterVoltage(null);
                    setFilterBattery("all");
                    setFilterSolar("all");
                    setFilterInverter("all");
                    setSearchQuery("");
                  }}
                  className="text-[11px] font-bold cursor-pointer hover:underline"
                  style={{ color: "var(--color-build)" }}
                >
                  Clear all
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Recently Viewed */}
        <RecentlyViewedStrip
          items={recentlyViewed}
          isPreview={isPreview}
          onClick={(id) => {
            const build = allBuilds.find((b) => b.id === id);
            if (build) openDetail(build);
          }}
          onClear={clearViewed}
        />

        {/* ── Featured / Showcase builds ─────────────────────────────── */}
        {featuredBuilds.length > 0 && (
          <div className="mb-10">
            <div className="flex items-center gap-2 mb-4">
              <h2 className="text-sm font-bold flex items-center gap-2" style={{ color: "var(--color-ink)" }}>
                <div className="w-5 h-5 flex items-center justify-center">
                  <i className="ri-vip-crown-line" style={{ color: "#d97706" }} />
                </div>
                Featured Builds
              </h2>
              {isPreview && (
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                  Sample
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {heroBuild && (
                <FeaturedHeroCard
                  key={heroBuild.id}
                  id={heroBuild.id}
                  name={heroBuild.system_snapshot?.name ?? "Unnamed Build"}
                  builderName={heroBuild.is_anonymous ? "Anonymous" : heroBuild.display_name}
                  systemType={heroBuild.system_type}
                  voltage={heroBuild.voltage}
                  imageUrl={getBuildImage(heroBuild)}
                  specSummary={getDbSpecSummary(heroBuild)}
                  tags={heroBuild.tags ?? []}
                  upvotes={heroBuild.upvotes ?? 0}
                  isPreview={isPreview}
                  onUseTemplate={() => {
                    const snapshot = normalizeSystem(heroBuild.system_snapshot);
                    handleUseTemplate(snapshot, heroBuild.system_snapshot?.name ?? "Build");
                  }}
                  onOpenDetail={() => openDetail(heroBuild)}
                  onUpvote={(e) => handleUpvote(e, heroBuild.id)}
                  upvoted={upvotedIds.has(heroBuild.id)}
                />
              )}
              {regularFeatured.map((build) => {
                const meta = SYSTEM_TYPE_META[build.system_type];
                return (
                  <SimplifiedRigCard
                    key={build.id}
                    id={build.id}
                    name={build.system_snapshot?.name ?? "Unnamed Build"}
                    builderName={build.is_anonymous ? "Anonymous" : build.display_name}
                    systemType={build.system_type}
                    systemTypeLabel={meta.label.split(" / ")[0]}
                    systemTypeIcon={meta.icon}
                    systemTypeColor={meta.color}
                    voltage={build.voltage}
                    imageUrl={getBuildImage(build)}
                    specSummary={getDbSpecSummary(build)}
                    tags={build.tags ?? []}
                    upvotes={build.upvotes ?? 0}
                    isVerified={build.is_verified ?? false}
                    isSaved={isSaved(build.id)}
                    isPreview={isPreview}
                    viewMode={viewMode}
                    costEstimate={build.cost_display ?? undefined}
                    completenessScore={getCompletenessScore(build)}
                    onUseTemplate={() => {
                      const snapshot = normalizeSystem(build.system_snapshot);
                      handleUseTemplate(snapshot, build.system_snapshot?.name ?? "Build");
                    }}
                    onOpenDetail={() => openDetail(build)}
                    onUpvote={(e) => handleUpvote(e, build.id)}
                    onToggleSave={(e) => { e.stopPropagation(); toggleSave(build.id); }}
                    upvoted={upvotedIds.has(build.id)}
                  />
                );
              })}
            </div>
          </div>
        )}

        {/* ── Community Builds grid ────────────────────────────────── */}
        <div className="mb-10">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
                Community Builds
              </h2>
              {isPreview && (
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                  Sample Data
                </span>
              )}
              <span className="text-xs font-normal" style={{ color: "var(--color-ink-faint)" }}>
                {loading ? "Loading..." : `${filtered.length} result${filtered.length !== 1 ? "s" : ""}`}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {/* Compare toggle button */}
              <button
                onClick={() => setShowCompare((s) => !s)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-all cursor-pointer whitespace-nowrap ${
                  showCompare ? "border-amber-500 text-amber-700" : ""
                }`}
                style={{
                  background: showCompare ? "#fef3c7" : "var(--color-card)",
                  borderColor: showCompare ? "#fbbf24" : "var(--color-border)",
                  color: showCompare ? "#92400e" : "var(--color-ink-muted)",
                }}
              >
                <i className="ri-arrow-left-right-line text-[10px]" />
                Compare
                {compareIds.size > 0 && (
                  <span className="ml-0.5 px-1 py-0 rounded-full text-[9px] font-black bg-amber-500 text-white">
                    {compareIds.size}
                  </span>
                )}
              </button>
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <SkeletonCard key={i} />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div
              className="text-center py-16 rounded-2xl border"
              style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}
            >
              <div
                className="w-16 h-16 flex items-center justify-center rounded-2xl border mx-auto mb-4"
                style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-border)" }}
              >
                <i className="ri-community-line text-3xl" style={{ color: "var(--color-ink-faint)" }} />
              </div>
              <h2 className="text-lg font-bold mb-2" style={{ color: "var(--color-ink)" }}>
                {allBuilds.length === 0 ? "No community rigs yet" : "No rigs match your filters"}
              </h2>
              <p className="text-sm mb-6 max-w-sm mx-auto" style={{ color: "var(--color-ink-muted)" }}>
                {allBuilds.length === 0
                  ? "Be the first to share your off-grid rig with the community!"
                  : "Try a different filter or search term."}
              </p>
              {anyFilterActive && (
                <div className="flex items-center justify-center gap-3 flex-wrap">
                  <button
                    onClick={() => {
                      setFilterType("all");
                      setFilterVoltage(null);
                      setFilterBattery("all");
                      setFilterSolar("all");
                      setFilterInverter("all");
                      setSearchQuery("");
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border transition-colors cursor-pointer whitespace-nowrap"
                    style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
                  >
                    <i className="ri-apps-line" />Clear All Filters
                  </button>
                </div>
              )}

              {/* Relaxed fallback: closest matches */}
              {relaxedBuilds.length > 0 && (
                <div className="mt-8 pt-6 border-t" style={{ borderColor: "var(--color-border)" }}>
                  <p className="text-sm font-bold mb-3" style={{ color: "var(--color-ink)" }}>
                    Closest matches with relaxed filters
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 max-w-4xl mx-auto">
                    {relaxedBuilds.slice(0, 3).map((build) => {
                      const meta = SYSTEM_TYPE_META[build.system_type];
                      return (
                        <SimplifiedRigCard
                          key={build.id}
                          id={build.id}
                          name={build.system_snapshot?.name ?? "Unnamed Build"}
                          builderName={build.is_anonymous ? "Anonymous" : build.display_name}
                          systemType={build.system_type}
                          systemTypeLabel={meta.label.split(" / ")[0]}
                          systemTypeIcon={meta.icon}
                          systemTypeColor={meta.color}
                          voltage={build.voltage}
                          imageUrl={getBuildImage(build)}
                          specSummary={getDbSpecSummary(build)}
                          tags={build.tags ?? []}
                          upvotes={build.upvotes}
                          isVerified={build.is_verified ?? false}
                          isSaved={isSaved(build.id)}
                          isPreview={isPreview}
                          viewMode={viewMode}
                          costEstimate={build.cost_display ?? undefined}
                          completenessScore={getCompletenessScore(build)}
                          onUseTemplate={() => {
                            const snapshot = normalizeSystem(build.system_snapshot);
                            handleUseTemplate(snapshot, build.system_snapshot?.name ?? "Build");
                          }}
                          onOpenDetail={() => openDetail(build)}
                          onUpvote={(e) => handleUpvote(e, build.id)}
                          onToggleSave={(e) => { e.stopPropagation(); toggleSave(build.id); }}
                          upvoted={upvotedIds.has(build.id)}
                        />
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className={`grid gap-4 ${
              viewMode === "photo"
                ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4"
                : "grid-cols-1 md:grid-cols-2 xl:grid-cols-3"
            }`}>
              {filtered.map((build) => {
                const meta = SYSTEM_TYPE_META[build.system_type];
                return (
                  <SimplifiedRigCard
                    key={build.id}
                    id={build.id}
                    name={build.system_snapshot?.name ?? "Unnamed Build"}
                    builderName={build.is_anonymous ? "Anonymous" : build.display_name}
                    systemType={build.system_type}
                    systemTypeLabel={meta.label.split(" / ")[0]}
                    systemTypeIcon={meta.icon}
                    systemTypeColor={meta.color}
                    voltage={build.voltage}
                    imageUrl={getBuildImage(build)}
                    specSummary={getDbSpecSummary(build)}
                    tags={build.tags ?? []}
                    upvotes={build.upvotes}
                    isVerified={build.is_verified ?? false}
                    isSaved={isSaved(build.id)}
                    isPreview={isPreview}
                    viewMode={viewMode}
                    showCompare={showCompare}
                    isCompareSelected={compareIds.has(build.id)}
                    costEstimate={build.cost_display ?? undefined}
                    completenessScore={getCompletenessScore(build)}
                    onUseTemplate={() => {
                      const snapshot = normalizeSystem(build.system_snapshot);
                      handleUseTemplate(snapshot, build.system_snapshot?.name ?? "Build");
                    }}
                    onOpenDetail={() => openDetail(build)}
                    onUpvote={(e) => handleUpvote(e, build.id)}
                    onToggleSave={(e) => { e.stopPropagation(); toggleSave(build.id); }}
                    onToggleCompare={(e) => { e.stopPropagation(); toggleCompareId(build.id); }}
                    upvoted={upvotedIds.has(build.id)}
                  />
                );
              })}
            </div>
          )}
        </div>

        {/* ── Bottom CTA ─────────────────────────────────────────────── */}
        <div
          className="rounded-xl border p-5 flex flex-col sm:flex-row items-start sm:items-center gap-4"
          style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}
        >
          <div className="flex-1">
            <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>
              {isPreview ? "Be the first to share your rig" : "Share your rig with the community"}
            </p>
            <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
              {isPreview
                ? "These are sample builds. Once you create and share your rig, real community data will replace the previews."
                : "Every build shared helps someone else plan theirs. The more real-world data we have, the better the recommendations get for everyone."}
            </p>
          </div>
          <div className="flex items-center gap-3 flex-shrink-0 flex-wrap">
            <a
              href={user ? "/rigs" : "/signup"}
              className="flex items-center gap-2 text-white text-sm font-bold px-5 py-2.5 rounded-full cursor-pointer whitespace-nowrap transition-all"
              style={{ background: "var(--color-learn)" }}
            >
              <i className="ri-add-circle-line" />{isPreview ? "Share Your Rig" : "Share Your Rig"}
            </a>
            <a
              href="/new-rig"
              className="flex items-center gap-2 border text-sm font-semibold px-5 py-2.5 rounded-full cursor-pointer whitespace-nowrap transition-all"
              style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
            >
              <i className="ri-stack-line" />Start from Scratch
            </a>
          </div>
        </div>
      </div>

      {/* ── Modals & Drawers ───────────────────────────────────────── */}
      {templateTarget && (
        <TemplateCTAModal
          buildName={templateTarget.name}
          newName={templateName}
          onNewNameChange={setTemplateName}
          onConfirm={confirmTemplate}
          onClose={() => { setTemplateTarget(null); setTemplateName(""); }}
        />
      )}

      {detailBuild && (
        <RigDetailModal
          build={detailBuild}
          isPreview={isPreview}
          onClose={closeDetail}
          onUseTemplate={(snapshot, name) => handleUseTemplate(snapshot, name)}
        />
      )}

      <CompareDrawer
        builds={compareBuilds}
        isPreview={isPreview}
        onClose={clearCompare}
        onRemove={(id) => toggleCompareId(id)}
        onUseTemplate={(build) => {
          const snapshot = normalizeSystem(build.system_snapshot);
          handleUseTemplate(snapshot, build.system_snapshot?.name ?? "Build");
          clearCompare();
        }}
      />
    </PageShell>
  );
}