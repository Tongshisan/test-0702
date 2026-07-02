/**
 * RigHubHelpTab — Dynamic help drawer for the Rig Hub.
 *
 * Works exactly like WizardHelpTab: a slide-out tab on the right side of the
 * screen that opens the PageHelpDrawer with content tailored to whichever tab
 * is currently active. First visit pulses once to attract attention.
 */

import { useState, useMemo, useCallback } from "react";
import PageHelpDrawer, { type PageHelpContent } from "@/components/feature/PageHelpDrawer";

// ── Per-tab help content ────────────────────────────────────────────────────

export type RigHubTabId =
  | "healthcheck"
  | "overview"
  | "loads"
  | "rig"
  | "components"
  | "location"
  | "livedata"
  | "water"
  | "maintenance"
  | "photos"
  | "considered";

export const RIG_HUB_TAB_HELP: Record<RigHubTabId, PageHelpContent> = {
  healthcheck: {
    title: "Health Check",
    subtitle: "Fix issues, verify defaults, boost your rig's score",
    icon: "ri-heart-pulse-line",
    color: "var(--color-success)",
    overview:
      "The Health Check tab is your rig's diagnostic centre. It surfaces every issue, unverified default, and missing data point that's holding your score back — with direct actions to fix each one. Work through the items here to push your rig toward a perfect score.",
    steps: [
      {
        num: "1",
        icon: "ri-shield-check-line",
        title: "Verify your defaults",
        desc: "Wizard-estimated settings (tilt, location, alternator, seasons) need your confirmation. Each verified item improves calculation accuracy and removes the warning badge.",
      },
      {
        num: "2",
        icon: "ri-error-warning-line",
        title: "Critical & important issues",
        desc: "Issues are ranked by severity. Critical issues (missing battery, no location) block accurate sizing. Important issues (no MPPT linked, few loads) reduce forecast quality. Fix them in order.",
      },
      {
        num: "3",
        icon: "ri-bar-chart-line",
        title: "Health score breakdown",
        desc: "Five lenses contribute to your score: Build (components), Location, Loads, Infrastructure, and Rig metadata. Tap any lens to jump to the action that improves it.",
      },
      {
        num: "4",
        icon: "ri-lightbulb-flash-line",
        title: "Smart tips",
        desc: "Beyond the checklist, Smart Tips surface deeper optimisations — unlinked solar arrays, oversized MPPT, missing DC-DC charger — that aren't hard errors but make a real difference.",
      },
    ],
    tips: [
      {
        icon: "ri-lightbulb-line",
        text: "A rig with 80+ health score has correctly-specced components, a real location, and 5+ loads entered. That's the minimum needed for accurate trip planning.",
        type: "success",
      },
      {
        icon: "ri-information-line",
        text: "Verifying your solar array configuration (tilt, azimuth, shade) is the single highest-impact action you can take for forecast accuracy — it can shift your seasonal estimates by 15–30%.",
        type: "info",
      },
    ],
    relatedLinks: [
      { label: "Solar Forecast", to: "/solar-forecast", icon: "ri-sun-line" },
      { label: "MPPT Sizer", to: "/mppt-sizer", icon: "ri-cpu-line" },
    ],
  },
  overview: {
    title: "Trip Readiness",
    subtitle: "Your system at a glance",
    icon: "ri-dashboard-3-line",
    color: "var(--color-build)",
    overview:
      "The Trip Readiness tab is your command centre. It shows your health score, flags gaps in your system spec, and gives you quick actions to drill into any problem. The more data you add — components, loads, a location — the more accurate the score gets.",
    steps: [
      {
        num: "1",
        icon: "ri-heart-pulse-line",
        title: "Health score",
        desc: "The health score summarises how complete and well-matched your system spec is. Tap any red or amber item in the checklist to jump straight to the fix.",
      },
      {
        num: "2",
        icon: "ri-checkbox-circle-line",
        title: "Readiness checklist",
        desc: "Each checklist item links to the right tab. Missing battery → Components. No loads → Loads tab. No location → Context tab.",
      },
      {
        num: "3",
        icon: "ri-bar-chart-2-line",
        title: "Seasonal performance",
        desc: "The seasonal panel shows how your solar generation compares to your daily load — split by summer, autumn, winter and spring. Click a season bar to jump to your loads for that season.",
      },
      {
        num: "4",
        icon: "ri-lightbulb-flash-line",
        title: "Smart tips",
        desc: "The bulb icon in the top-right opens Smart Tips — AI-powered suggestions based on gaps in your build. Run these when your health score stalls.",
      },
    ],
    tips: [
      {
        icon: "ri-information-line",
        text: "Health score 80+ means your core system is correctly specced. 60-80 means something important is missing. Below 60 — you probably have a mismatch (wrong MPPT, undersized battery, no location data).",
        type: "info",
      },
      {
        icon: "ri-lightbulb-line",
        text: "The fastest way to improve your score is to add a location profile — it unlocks the seasonal solar estimate which drives the autonomy calculations.",
        type: "success",
      },
    ],
    relatedLinks: [
      { label: "Solar Forecast", to: "/solar-forecast", icon: "ri-sun-line" },
      { label: "Battery Bank Sizer", to: "/battery-bank", icon: "ri-battery-2-charge-line" },
    ],
  },

  loads: {
    title: "Loads Tab",
    subtitle: "What's drawing power from your system",
    icon: "ri-flashlight-line",
    color: "var(--color-warning)",
    overview:
      "The Loads tab shows every appliance drawing from your battery. Add what you use, set how long per day, and the system calculates your total daily Wh demand. This feeds the health score, seasonal performance, and battery autonomy calculations.",
    steps: [
      {
        num: "1",
        icon: "ri-add-circle-line",
        title: "Add loads",
        desc: "Tap + to browse common appliances (fridge, lights, inverter, water pump, laptop, coffee machine). Anything not listed can be added as a custom load with watts and hours.",
      },
      {
        num: "2",
        icon: "ri-calendar-line",
        title: "Season tabs",
        desc: "If you have seasons configured, switch between Summer / Winter / Autumn / Spring to set per-season usage. A heater running in winter shouldn't affect your summer demand.",
      },
      {
        num: "3",
        icon: "ri-bar-chart-grouped-line",
        title: "Analysis tab",
        desc: "Flip to Analysis to see peak concurrent wattage — the highest power draw at any one moment. This is what sizes your inverter and determines cable thickness.",
      },
      {
        num: "4",
        icon: "ri-drag-move-line",
        title: "Power Planner",
        desc: "In Power Planner view, drag load blocks to different times of day. Staggering high-draw appliances (kettle, microwave) reduces your peak load and could let you drop one inverter size.",
      },
    ],
    tips: [
      {
        icon: "ri-information-line",
        text: "A 50-80W fridge running at 30% duty cycle = only 15-24W actual draw. Set both watts AND load cycle for accurate Wh calculations.",
        type: "info",
      },
      {
        icon: "ri-error-warning-line",
        text: "AC loads (microwave, coffee machine, laptop adapter) add ~10-15% overhead for inverter losses. We apply this automatically.",
        type: "warning",
      },
    ],
    relatedLinks: [
      { label: "Full Loads Calculator", to: "/rigs", icon: "ri-calculator-line" },
      { label: "Inverter Sizer", to: "/inverter-sizer", icon: "ri-flashlight-line" },
    ],
  },

  rig: {
    title: "Rig Profile",
    subtitle: "Your vehicle and build identity",
    icon: "ri-car-line",
    color: "var(--color-build)",
    overview:
      "The Rig Profile tab stores the identity details for your vehicle — make, model, year, build status, roof direction, and tilt. These fields are used for solar calculations, community sharing, and filtering community rigs similar to yours.",
    steps: [
      {
        num: "1",
        icon: "ri-car-line",
        title: "Vehicle details",
        desc: "Add your vehicle make, model, and year. This shows up on your community profile and helps match you with builders running similar setups.",
      },
      {
        num: "2",
        icon: "ri-compass-3-line",
        title: "Roof direction and tilt",
        desc: "Roof direction (azimuth) and panel tilt are used in solar yield calculations. Panels facing directly toward the equator get maximum seasonal output.",
      },
      {
        num: "3",
        icon: "ri-image-add-line",
        title: "Rig photo",
        desc: "Upload a photo of your rig to personalise your hub and community listing. JPG, PNG, or WEBP up to 25MB.",
      },
    ],
    tips: [
      {
        icon: "ri-information-line",
        text: "Southern hemisphere: equator-facing is north. Northern hemisphere: equator-facing is south. The compass dial in this tab shows you which way to point.",
        type: "info",
      },
    ],
  },

  components: {
    title: "Components Tab",
    subtitle: "Your battery, solar, and power gear",
    icon: "ri-cpu-line",
    color: "var(--color-success)",
    overview:
      "The Components tab tracks every piece of electrical gear in your build. Battery banks, solar arrays, MPPT controllers, inverters, DC-DC chargers, and shore power inlets. The more complete this list, the more accurate your health score and seasonal performance calculations.",
    steps: [
      {
        num: "1",
        icon: "ri-search-line",
        title: "Find your gear",
        desc: "Tap any category (Battery, Solar, MPPT, Inverter, DC-DC) to search our database by brand and model. Real spec data pulls automatically.",
      },
      {
        num: "2",
        icon: "ri-settings-line",
        title: "Configure arrays",
        desc: "When you add solar panels, configure quantity, wiring (series/parallel), tilt, and mount type. For batteries, set quantity and wiring — this calculates real total Ah and voltage.",
      },
      {
        num: "3",
        icon: "ri-pencil-line",
        title: "Edit or remove",
        desc: "Tap any existing component to edit specs or remove it. Useful if you've upgraded gear since first setting it up.",
      },
      {
        num: "4",
        icon: "ri-tools-line",
        title: "Add manually",
        desc: "Can't find a product in the database? Use the manual entry option to enter brand, model, and specs directly. We'll flag it for database review.",
      },
    ],
    tips: [
      {
        icon: "ri-error-warning-line",
        text: "Two 100Ah batteries in parallel = 200Ah at 12V. Two in series = 100Ah at 24V. Wiring changes the voltage, not the Ah. Make sure your system voltage matches your component wiring.",
        type: "warning",
      },
      {
        icon: "ri-information-line",
        text: "Adding your MPPT and linking it to your solar array unlocks real charge current calculations — we can then flag if your MPPT is undersized for your array.",
        type: "info",
      },
    ],
    relatedLinks: [
      { label: "MPPT Sizer", to: "/mppt-sizer", icon: "ri-cpu-line" },
      { label: "DC-DC Sizer", to: "/dcdc-sizer", icon: "ri-car-line" },
      { label: "Battery Bank Sizer", to: "/battery-bank", icon: "ri-battery-2-charge-line" },
    ],
  },

  location: {
    title: "Location Tab",
    subtitle: "Real ERA5 solar data for where you actually camp",
    icon: "ri-map-pin-line",
    color: "var(--color-travel)",
    overview:
      "The Location tab is where you tell the rig how it's actually used. Each location profile pulls live ERA5 satellite climate data — real 20-year monthly solar averages — and uses that to drive accurate seasonal solar yield, autonomy estimates, and sizing calculations across the whole rig.",
    steps: [
      {
        num: "1",
        icon: "ri-map-pin-add-line",
        title: "Add a location profile",
        desc: "Tap Add Location and search by town, region, or coordinates. We fetch ERA5 solar data for that exact lat/lon. Give it a name like 'Home Base' or 'Queensland Tour'.",
      },
      {
        num: "2",
        icon: "ri-toggle-line",
        title: "Set it as active",
        desc: "Your active location drives all sizing numbers — health score, autonomy, seasonal performance. Toggle the switch when adding, or click Set Active on any card in the sidebar. You'll see a recalculating indicator while numbers update.",
      },
      {
        num: "3",
        icon: "ri-bar-chart-line",
        title: "Read the ERA5 monthly chart",
        desc: "The bar chart shows real peak sun hours for every month of the year at your location. The worst month in your selected seasons is automatically used as the sizing benchmark.",
      },
      {
        num: "4",
        icon: "ri-sun-cloudy-line",
        title: "Seasonal Performance panel",
        desc: "Below the chart, the Seasonal Performance panel shows Summer, Autumn, Winter, and Spring. Each season displays PSH, daily generation, solar coverage %, and battery autonomy. Tap 'View [season] loads' to jump directly to that season's load plan.",
      },
      {
        num: "5",
        icon: "ri-paint-brush-line",
        title: "Regional theme",
        desc: "When you switch to a location in a different climate region, you'll be offered a matching colour theme (e.g. Red Earth & Indian Ocean for WA). You can accept or keep your current theme.",
      },
    ],
    tips: [
      {
        icon: "ri-information-line",
        text: "PSH (Peak Sun Hours) is NOT the same as hours of daylight. A clear 12-hour day in winter might only give 2–3 PSH after accounting for the low sun angle and atmospheric losses.",
        type: "info",
      },
      {
        icon: "ri-lightbulb-line",
        text: "Add a profile for each place you regularly camp — like home base, summer destination, and a winter touring route. Switching between them is instant and shows exactly how your system performs in each.",
        type: "success",
      },
      {
        icon: "ri-error-warning-line",
        text: "The Seasonal Performance panel uses your actual solar panel specs (watts, tilt, azimuth) from the Components tab. If you haven't added panels yet, the generation numbers will show dashes.",
        type: "warning",
      },
    ],
    relatedLinks: [
      { label: "Solar Forecast", to: "/solar-forecast", icon: "ri-sun-line" },
      { label: "Campsite Finder", to: "/campsites", icon: "ri-map-pin-line" },
      { label: "Trip Planner", to: "/trip-planner", icon: "ri-road-map-line" },
    ],
  },

  livedata: {
    title: "Live Data",
    subtitle: "Real-time monitoring from your system",
    icon: "ri-dashboard-line",
    color: "var(--color-travel)",
    overview:
      "The Live Data tab connects to your battery monitor, BMS, or solar controller to show real-time voltage, current, state of charge, and temperature. Supported devices include Victron Cerbo GX, BMV series, and Bluetooth BMS units.",
    steps: [
      {
        num: "1",
        icon: "ri-link",
        title: "Connect a device",
        desc: "Tap Connect Device and choose your monitoring hardware. Victron users can connect via VRM API; Bluetooth BMS units connect directly from your browser.",
      },
      {
        num: "2",
        icon: "ri-bar-chart-line",
        title: "Live charts",
        desc: "Once connected, voltage, current, SOC, and temperature update in real time. Charts show the last 24 hours of data.",
      },
      {
        num: "3",
        icon: "ri-alarm-warning-line",
        title: "Anomaly alerts",
        desc: "We monitor for unusually high discharge rates, voltage sags under load, and overnight SOC loss. Alerts appear on your Trip Readiness tab.",
      },
    ],
    tips: [
      {
        icon: "ri-information-line",
        text: "Even without hardware monitoring, you can manually log your SOC after each trip. This builds a history graph that helps identify declining battery health over time.",
        type: "info",
      },
    ],
    relatedLinks: [
      { label: "Monitoring Setup", to: "/monitoring-selector", icon: "ri-dashboard-line" },
    ],
  },

  water: {
    title: "Water & Temperature",
    subtitle: "Tank levels and thermal monitoring",
    icon: "ri-drop-line",
    color: "var(--color-learn)",
    overview:
      "The Water tab tracks your tank levels (fresh water, grey water, black water) and ambient temperature readings. Log levels manually after refills, or connect a sensor for automatic updates.",
    steps: [
      {
        num: "1",
        icon: "ri-drop-line",
        title: "Log tank levels",
        desc: "Tap a tank to log its current fill level as a percentage. The system calculates estimated days remaining based on your water consumption profile.",
      },
      {
        num: "2",
        icon: "ri-temp-hot-line",
        title: "Temperature readings",
        desc: "Add interior and exterior temperature sensors to track thermal comfort and battery operating temperature — critical for cold-weather lithium charging.",
      },
    ],
    tips: [
      {
        icon: "ri-error-warning-line",
        text: "LiFePO4 batteries should not be charged below 0°C. If you camp in cold climates, add a battery heater — the Temperature tab helps you know when to turn it on.",
        type: "warning",
      },
    ],
  },

  maintenance: {
    title: "Maintenance",
    subtitle: "Service schedule and expense log",
    icon: "ri-tools-line",
    color: "var(--color-build)",
    overview:
      "The Maintenance tab tracks recurring service reminders, logs expenses, and stores warranty records for your components. Set reminders for battery equalisation, tyre checks, oil changes, and solar panel cleaning — they appear on your dashboard when due.",
    steps: [
      {
        num: "1",
        icon: "ri-alarm-line",
        title: "Add a reminder",
        desc: "Create a maintenance reminder with a name, interval (weekly / monthly / yearly), and next due date. Upcoming reminders show as a banner on your Trip Readiness tab.",
      },
      {
        num: "2",
        icon: "ri-receipt-line",
        title: "Log expenses",
        desc: "Track what you spend on parts, servicing, and upgrades. The expense log gives you a running total for the year.",
      },
      {
        num: "3",
        icon: "ri-shield-check-line",
        title: "Warranty tracker",
        desc: "Store purchase dates and warranty periods for your components. We'll remind you before a warranty expires so you can claim while you still can.",
      },
    ],
    tips: [
      {
        icon: "ri-lightbulb-line",
        text: "LiFePO4 batteries need a full balance cycle every 3-6 months. Add a reminder here so you don't forget — chronic imbalance reduces capacity over time.",
        type: "success",
      },
    ],
  },

  photos: {
    title: "Build Photos",
    subtitle: "Document your build as it evolves",
    icon: "ri-image-line",
    color: "var(--color-community)",
    overview:
      "The Photos tab is your visual build journal. Upload photos of your electrical installation, battery mounting, panel placement, and interior fit-out. Photos link to build stages so you can see before/after shots as your rig evolves.",
    steps: [
      {
        num: "1",
        icon: "ri-upload-cloud-line",
        title: "Upload photos",
        desc: "Tap the upload zone to add photos. You can upload multiple at once. JPG, PNG, and WEBP supported up to 25MB each.",
      },
      {
        num: "2",
        icon: "ri-price-tag-3-line",
        title: "Tag by category",
        desc: "Tag each photo with a build category — Electrical, Solar, Interior, Exterior, Before/After. Makes it easy to find specific photos later.",
      },
      {
        num: "3",
        icon: "ri-share-line",
        title: "Share your build",
        desc: "Make selected photos public to appear in your Community Rig profile. Verified builds with photos get higher visibility in the community gallery.",
      },
    ],
    tips: [
      {
        icon: "ri-information-line",
        text: "Photo documentation of your wiring is genuinely useful — many builders have fixed issues years later by referring back to their own install photos.",
        type: "info",
      },
    ],
  },

  considered: {
    title: "Features Considered",
    subtitle: "What's missing or worth upgrading?",
    icon: "ri-lightbulb-flash-line",
    color: "var(--color-build)",
    overview:
      "The Features Considered tab is your gap analysis and upgrade thinking space. It's not about what you have — it's about what's missing, what's undersized, and what you should think about before you buy. Everything here is driven by your actual build data.",
    steps: [
      {
        num: "1",
        icon: "ri-sun-line",
        title: "Solar gap analysis",
        desc: "We compare your nameplate solar watts to what your system actually produces after heat, angle, shade, and cable losses. If you're undersized, the gap shows up here with a specific wattage shortfall.",
      },
      {
        num: "2",
        icon: "ri-bar-chart-grouped-line",
        title: "What If simulator",
        desc: "Toggle upgrade options — +100W panels, +100Ah battery, DC-DC charger — and see instantly how your solar coverage %, daily yield, and autonomy days change. Test before you buy.",
      },
      {
        num: "3",
        icon: "ri-tools-line",
        title: "Smart fixes",
        desc: "Each readiness gap in your build has a guided fix here. Tap any gap to get step-by-step guidance, and optionally ask Watt to explain the trade-offs in more detail.",
      },
      {
        num: "4",
        icon: "ri-bookmark-line",
        title: "Pending upgrades",
        desc: "Track upgrades you're considering but haven't bought yet. Add notes, rough costs, and a priority level. Useful for keeping a wishlist grounded in your actual system needs.",
      },
    ],
    tips: [
      {
        icon: "ri-information-line",
        text: "The performance vs rating card shows your real-world solar output after all losses. A 200W panel might only deliver 140–160W — knowing this gap is what makes the upgrade decision defensible.",
        type: "info",
      },
      {
        icon: "ri-lightbulb-line",
        text: "Set your panel tilt, direction, and shade risk in the Location tab first. That data flows into the Features Considered tab and makes the gap analysis 15–30% more accurate.",
        type: "success",
      },
      {
        icon: "ri-error-warning-line",
        text: "The What If simulator uses your actual daily demand. If you haven't added loads yet, the coverage % will be misleading — add your loads first, then come back here.",
        type: "warning",
      },
    ],
    relatedLinks: [
      { label: "MPPT Sizer", to: "/mppt-sizer", icon: "ri-cpu-line" },
      { label: "Battery Bank Sizer", to: "/battery-bank", icon: "ri-battery-2-charge-line" },
      { label: "Solar Forecast", to: "/solar-forecast", icon: "ri-sun-line" },
    ],
  },
};

// ── Component ─────────────────────────────────────────────────────────────────

interface Props {
  activeTab: RigHubTabId;
}

export default function RigHubHelpTab({ activeTab }: Props) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const content = useMemo<PageHelpContent>(
    () => RIG_HUB_TAB_HELP[activeTab] ?? RIG_HUB_TAB_HELP.overview,
    [activeTab]
  );

  const handleOpen = useCallback(() => setDrawerOpen(true), []);

  return (
    <>
      <PageHelpDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        content={content}
      />
    </>
  );
}