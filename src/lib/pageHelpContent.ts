/**
 * pageHelpContent.ts — Centralized page help content for the site-wide help drawer.
 *
 * Add new pages here and call useRegisterPageHelp(pageHelpContent.XXX) in the page component.
 */
import type { PageHelpContent } from "@/components/feature/PageHelpDrawer";

export const pageHelpContent: Record<string, PageHelpContent> = {

  /* ── Daily Dashboard ────────────────────────────────────── */
  dailyDashboard: {
    title: "Daily Dashboard",
    subtitle: "Your live off-grid command centre",
    icon: "ri-dashboard-3-line",
    color: "var(--color-build)",
    overview: "The Daily Dashboard is your real-time overview of everything happening in your off-grid system. It shows your energy flow diagram, battery SOC trajectory, solar forecast, remaining loads, and maintenance alerts — all in one place.",
    steps: [
      { num: "1", icon: "ri-share-circle-line", title: "Energy Flow Diagram", desc: "The interactive topology shows how power moves from your solar panels and alternator through charge controllers to your battery, then out to DC and AC loads. Drag any card to rearrange the layout. Click wires to re-route connections. Toggle switches on/off to simulate different scenarios." },
      { num: "2", icon: "ri-battery-2-charge-line", title: "Battery & SOC", desc: "The large SOC gauge shows your current battery percentage with a traffic-light color scale — red when critical, through orange and yellow, to green when healthy. The trajectory chart below predicts where your battery will be by midnight based on today's solar and load schedule." },
      { num: "3", icon: "ri-sun-line", title: "Solar Forecast", desc: "See today's expected solar yield, what's already been collected, and how much remains. The weather-aware forecast updates automatically based on your location profile." },
      { num: "4", icon: "ri-plug-2-line", title: "Remaining Load & Solar", desc: "Three quick-read cards show how much energy your loads still need today, how much solar is still expected, and tomorrow's forecast. Green = surplus, red = shortfall." },
      { num: "5", icon: "ri-tools-line", title: "Maintenance Alerts", desc: "The maintenance card surfaces upcoming and overdue tasks for your rig. Red dot = overdue, orange = due soon. Click through to the Rig Hub to log service records." },
    ],
    tips: [
      { icon: "ri-lightbulb-line", text: "The Energy Flow diagram is fully interactive on desktop — drag cards, re-route wires, and toggle switches to simulate 'what-if' scenarios.", type: "info" },
      { icon: "ri-alert-line", text: "If your SOC trajectory drops below 20% before sunset, the dashboard will show an urgency banner suggesting you reduce loads or find shore power.", type: "warning" },
      { icon: "ri-check-line", text: "Connect live monitoring (Victron Cerbo, BMV, etc.) to see real-time watts, amps, and temperature directly on the diagram cards.", type: "success" },
    ],
    relatedLinks: [
      { label: "Rig Hub", to: "/rigs", icon: "ri-tools-line" },
      { label: "Live Monitoring", to: "/live-monitoring", icon: "ri-pulse-line" },
      { label: "Trip Planner", to: "/trip-planner", icon: "ri-route-line" },
      { label: "Solar Forecast", to: "/solar-forecast", icon: "ri-sun-line" },
    ],
  },

  /* ── Project Hub ────────────────────────────────────────── */
  projectHub: {
    title: "Project Hub",
    subtitle: "Your central command for rig projects",
    icon: "ri-hammer-line",
    color: "var(--color-build)",
    overview: "The Project Hub is your one-stop dashboard for everything related to building, maintaining, and upgrading your rig. From here you can track build progress phase by phase, jump into your journal, check what maintenance is due, manage your GTD task workflow, and access every calculator on the platform.",
    steps: [
      { num: "1", icon: "ri-pie-chart-line", title: "Track build progress", desc: "The Build Progress section at the top shows your rig's overall completion percentage plus a breakdown by phase — Prep, Battery Bank, Solar & MPPT, Distribution, and Commissioning. Each phase fills up as you mark steps complete in the Build Guide." },
      { num: "2", icon: "ri-flashlight-line", title: "Use the Quick Actions", desc: "Six shortcut cards link you to the Build Guide, Journal, Maintenance, Upgrades, GTD, and Wire Guide. Click any one to jump straight into that workspace." },
      { num: "3", icon: "ri-tools-line", title: "Stay on top of maintenance", desc: "The Maintenance panel shows upcoming and overdue items sorted by priority. Red dot = high priority, orange = medium. Overdue items get a red badge." },
      { num: "4", icon: "ri-focus-3-line", title: "Manage your GTD workflow", desc: "The GTD panel shows your inbox count, next actions, and today's focus items. Hit 'Capture to Offload' to dump a thought into your inbox for later processing." },
      { num: "5", icon: "ri-calculator-line", title: "Explore the calculators", desc: "All 14 calculators are one click away at the bottom — inverter sizing, cable checking, MPPT matching, battery bank sizing, and more." },
    ],
    tips: [
      { icon: "ri-lightbulb-line", text: "The hero stats bar shows your overall build percentage, open tasks, due maintenance count, and recent journal entries at a glance.", type: "info" },
      { icon: "ri-alert-line", text: "No rig selected? The Build Progress section will show generic guidance. Pick a rig from the context bar at the top to see rig-specific data.", type: "warning" },
      { icon: "ri-check-line", text: "Marking build steps as complete in the Build Guide automatically updates the progress bars here on the Project Hub.", type: "success" },
    ],
    relatedLinks: [
      { label: "Build Dashboard", to: "/build-hub", icon: "ri-hammer-line" },
      { label: "Wire Guide", to: "/installation", icon: "ri-node-tree" },
      { label: "New Rig Wizard", to: "/new-rig", icon: "ri-add-line" },
      { label: "Battery Bank Sizer", to: "/battery-bank", icon: "ri-battery-2-charge-line" },
    ],
  },

  /* ── Rig Hub ───────────────────────────────────────────── */
  rigHub: {
    title: "Rig Hub",
    subtitle: "Your off-grid system command centre",
    icon: "ri-tools-line",
    color: "var(--color-build)",
    overview: "The Rig Hub is where you manage everything about your off-grid build. From here you can track your components, review your energy loads, monitor solar performance, maintain your build, and plan your next trip — all tied to your specific system.",
    steps: [
      { num: "1", icon: "ri-dashboard-line", title: "Check your health score", desc: "The Pulse Hero at the top shows your system health score. Green is great — tap any warning to drill into what's missing or mismatched." },
      { num: "2", icon: "ri-cpu-line", title: "Add or edit components", desc: "Go to the Components tab to add batteries, solar panels, MPPTs, inverters, and DC-DC chargers. Use the picker to find verified products from our database." },
      { num: "3", icon: "ri-flashlight-line", title: "Set up your loads", desc: "The Loads tab shows what's drawing power from your system. Add appliances, set hours per day, and see how many days of autonomy your battery bank gives you." },
      { num: "4", icon: "ri-map-pin-line", title: "Add a location profile", desc: "Add your camping location in the Context tab to get accurate solar estimates. Your tilt, direction, and sun hours all factor into daily yield calculations." },
      { num: "5", icon: "ri-bar-chart-line", title: "Monitor in real-time", desc: "Connect a Victron Cerbo or other monitoring device in the Monitoring tab to see live SOC, current, and temperature data." },
    ],
    tips: [
      { icon: "ri-lightbulb-line", text: "The health score improves as you add more data — location profiles, loads, and verified specs all contribute.", type: "info" },
      { icon: "ri-alert-line", text: "If you see a red warning on the Overview tab, it usually means a core component is missing or the system voltage is mismatched.", type: "warning" },
      { icon: "ri-check-line", text: "Completing the Rig Checklist shown at the top of Overview unlocks more accurate sizing recommendations.", type: "success" },
    ],
    relatedLinks: [
      { label: "Loads Calculator", to: "/rigs", icon: "ri-flashlight-line" },
      { label: "Solar Forecast", to: "/solar-forecast", icon: "ri-sun-line" },
      { label: "Wire Guide", to: "/installation", icon: "ri-node-tree" },
      { label: "MPPT Sizer", to: "/mppt-sizer", icon: "ri-cpu-line" },
    ],
  },

  /* ── Loads Calculator ─────────────────────────────────── */
  loads: {
    title: "Loads Calculator",
    subtitle: "Map your daily power consumption",
    icon: "ri-flashlight-line",
    color: "var(--color-warning)",
    overview: "The Loads Calculator helps you figure out exactly how much energy your appliances consume each day. Add everything from your fridge to your laptop, set usage patterns, and see your total daily Wh — the critical number for sizing your battery and solar.",
    steps: [
      { num: "1", icon: "ri-add-line", title: "Add your appliances", desc: "Hit Add Load and either pick from common presets (fridge, fan, lights) or enter a custom wattage. Set the hours per day you use it." },
      { num: "2", icon: "ri-time-line", title: "Set time-of-use", desc: "Switch to hourly view to set exactly when each load runs. This helps the system calculate peak draw and solar offset more accurately." },
      { num: "3", icon: "ri-bar-chart-2-line", title: "Review your daily total", desc: "The summary bar shows your total daily Wh, split by DC and AC loads. This is your minimum battery capacity requirement." },
      { num: "4", icon: "ri-save-line", title: "Save your profile", desc: "Save this load profile to your rig. It feeds into the Rig Hub health score and solar forecast calculations." },
    ],
    tips: [
      { icon: "ri-lightbulb-line", text: "Most fridges draw 40-80W but run in duty cycles — the actual daily Wh is usually 30-50% of peak watts × 24h.", type: "info" },
      { icon: "ri-alert-line", text: "AC loads (anything plugged into mains-style outlets) require an inverter and add inverter efficiency losses (~10-15%).", type: "warning" },
    ],
    relatedLinks: [
      { label: "Battery Bank Sizer", to: "/battery-bank", icon: "ri-battery-2-charge-line" },
      { label: "Solar Forecast", to: "/solar-forecast", icon: "ri-sun-line" },
      { label: "Inverter Sizer", to: "/inverter-sizer", icon: "ri-flashlight-line" },
    ],
  },

  /* ── Solar Forecast ───────────────────────────────────── */
  solarForecast: {
    title: "Solar Forecast",
    subtitle: "Predict your daily solar yield",
    icon: "ri-sun-line",
    color: "var(--color-build)",
    overview: "The Solar Forecast calculates how much energy your panels will actually produce each day, based on your location, panel wattage, tilt, orientation, and shading. Use it to verify your system is sized correctly for your camping trips.",
    steps: [
      { num: "1", icon: "ri-map-pin-line", title: "Enter your location", desc: "Type a city, region, or camping area. The tool uses real peak sun hours (PSH) data for that latitude." },
      { num: "2", icon: "ri-sun-cloudy-line", title: "Set your panel config", desc: "Enter total watt peak, tilt angle, and compass direction. Roof-mounted panels face the direction you specify; portable panels can be optimised daily." },
      { num: "3", icon: "ri-bar-chart-line", title: "Read your yield estimate", desc: "The result shows daily Wh under ideal, typical, and overcast conditions. Compare this to your loads total to check autonomy." },
    ],
    tips: [
      { icon: "ri-lightbulb-line", text: "Portable panels laid flat lose ~10-15% vs. optimal tilt. Tilting toward the equator (north in southern hemisphere) gains real yield.", type: "info" },
      { icon: "ri-alert-line", text: "Trees and roof obstructions can cut yield by 30-50%. The forecast assumes clear sky — factor in your realistic shading.", type: "warning" },
    ],
    relatedLinks: [
      { label: "MPPT Sizer", to: "/mppt-sizer", icon: "ri-cpu-line" },
      { label: "Panel Checker", to: "/panel-checker", icon: "ri-sun-line" },
      { label: "Rig Hub", to: "/rigs", icon: "ri-tools-line" },
    ],
  },

  /* ── Battery Bank Sizer ───────────────────────────────── */
  batteryBank: {
    title: "Battery Bank Sizer",
    subtitle: "Right-size your battery storage",
    icon: "ri-battery-2-charge-line",
    color: "var(--color-success)",
    overview: "The Battery Bank Sizer calculates the minimum battery capacity you need based on your daily Wh consumption, desired days of autonomy, and battery chemistry. It also accounts for depth-of-discharge limits so you don't kill your batteries early.",
    steps: [
      { num: "1", icon: "ri-flashlight-line", title: "Enter your daily Wh", desc: "Use the total from your Loads Calculator, or type it manually. This is the baseline energy you need to replace each day." },
      { num: "2", icon: "ri-sun-line", title: "Set autonomy days", desc: "How many cloudy days should your system survive without solar? 1-2 days is common for van builds; cabins often target 3-5 days." },
      { num: "3", icon: "ri-battery-line", title: "Choose your chemistry", desc: "LiFePO4 (lithium) can use 80-100% DoD; AGM/GEL should stay above 50%. The sizer adjusts usable capacity accordingly." },
    ],
    tips: [
      { icon: "ri-lightbulb-line", text: "LiFePO4 costs more upfront but lasts 3-5× longer and uses 2× more of its rated capacity vs AGM.", type: "info" },
      { icon: "ri-alert-line", text: "Cold temperatures can reduce lithium battery capacity by 20-40%. If you camp below 5°C regularly, size up.", type: "warning" },
    ],
    relatedLinks: [
      { label: "Loads Calculator", to: "/rigs", icon: "ri-flashlight-line" },
      { label: "Lithium Upgrade Guide", to: "/lithium-upgrade", icon: "ri-battery-2-charge-line" },
    ],
  },

  /* ── MPPT Sizer ───────────────────────────────────────── */
  mpptSizer: {
    title: "MPPT Sizer",
    subtitle: "Match your charge controller to your solar array",
    icon: "ri-cpu-line",
    color: "var(--color-build)",
    overview: "The MPPT Sizer checks that your charge controller can handle your solar array's voltage and current. An undersized MPPT throttles your solar output; an oversized one is wasted money. This tool finds the sweet spot.",
    steps: [
      { num: "1", icon: "ri-sun-line", title: "Enter your panel specs", desc: "Input Voc, Vmp, Isc, Imp, and panel count. If you don't know them, use the Panel Checker to look them up from the database." },
      { num: "2", icon: "ri-battery-2-charge-line", title: "Set system voltage", desc: "12V and 24V systems need different MPPT charge current ratings. A 400W array at 12V needs a larger MPPT than at 24V." },
      { num: "3", icon: "ri-cpu-line", title: "Check the recommendations", desc: "The tool tells you minimum and recommended MPPT specs, and flags whether series/parallel wiring is safe for your array." },
    ],
    tips: [
      { icon: "ri-alert-line", text: "Voc (open circuit voltage) rises in cold weather by ~10%. The MPPT must handle the maximum cold Voc, not the nominal value.", type: "warning" },
      { icon: "ri-lightbulb-line", text: "Two panels in series doubles voltage and keeps current the same — easier for long cable runs and higher MPPT efficiency.", type: "info" },
    ],
    relatedLinks: [
      { label: "Panel Checker", to: "/panel-checker", icon: "ri-sun-line" },
      { label: "Solar Wiring Guide", to: "/solar-wiring", icon: "ri-node-tree" },
      { label: "DC-DC Sizer", to: "/dcdc-sizer", icon: "ri-car-line" },
    ],
  },

  /* ── Inverter Sizer ───────────────────────────────────── */
  inverterSizer: {
    title: "Inverter Sizer",
    subtitle: "Size your inverter for your AC loads",
    icon: "ri-flashlight-line",
    color: "var(--color-warning)",
    overview: "The Inverter Sizer helps you find the right inverter wattage for your appliances. It calculates your total continuous load, peak surge requirement (for motors and compressors), and recommends whether a pure sine or modified sine inverter is appropriate.",
    steps: [
      { num: "1", icon: "ri-plug-line", title: "Add your AC appliances", desc: "List every device you plan to run through the inverter — coffee machine, laptop, TV, tools. Include the watts (usually on the back label)." },
      { num: "2", icon: "ri-flashlight-line", title: "Identify surge loads", desc: "Motors, fridges, air conditioners, and power tools draw 2-7× their running watts at startup. The sizer accounts for this." },
      { num: "3", icon: "ri-check-line", title: "Get your recommendation", desc: "The result shows minimum continuous watts, minimum surge watts, and the recommended inverter size with a safety buffer." },
    ],
    tips: [
      { icon: "ri-alert-line", text: "Laptops and electronics with SMPS power supplies require pure sine wave. Modified sine inverters can damage sensitive equipment.", type: "warning" },
      { icon: "ri-lightbulb-line", text: "Inverters are most efficient at 50-80% of their rated load. Don't go too large — a 3000W inverter running a 200W laptop is wasteful.", type: "info" },
    ],
    relatedLinks: [
      { label: "Loads Calculator", to: "/rigs", icon: "ri-flashlight-line" },
      { label: "Battery Bank Sizer", to: "/battery-bank", icon: "ri-battery-2-charge-line" },
    ],
  },

  /* ── Wire Guide ───────────────────────────────────────── */
  wireGuide: {
    title: "Wire & Cable Guide",
    subtitle: "Size your cables for safety and performance",
    icon: "ri-node-tree",
    color: "var(--color-danger)",
    overview: "Undersized cables cause voltage drop, heat, and fire risk. The Wire Guide calculates the correct cable cross-section for each run in your system, based on current, cable length, and acceptable voltage drop.",
    steps: [
      { num: "1", icon: "ri-node-tree", title: "Add a cable run", desc: "Specify the two connection points (e.g. battery to inverter), the expected current, and the cable length (both ways counts — use one-way length, it doubles automatically)." },
      { num: "2", icon: "ri-flashlight-line", title: "Set your voltage drop tolerance", desc: "Most builds target <3% voltage drop for critical runs. Lighting can tolerate up to 5%. The tool shows mm² and AWG recommendations for your target." },
      { num: "3", icon: "ri-shield-check-line", title: "Check fuse requirements", desc: "Every cable needs a fuse or breaker rated to protect the cable, not the device. The guide shows the correct fuse size for your cable CSA." },
    ],
    tips: [
      { icon: "ri-alert-line", text: "The fuse protects the cable, not the device. Always fuse as close to the positive terminal as possible — within 30cm for high-current runs.", type: "warning" },
      { icon: "ri-lightbulb-line", text: "Go one size up on battery cables. The extra cost is minimal but the safety margin is significant at high currents.", type: "info" },
    ],
    relatedLinks: [
      { label: "Cable Checker", to: "/cable-checker", icon: "ri-node-tree" },
      { label: "Solar Wiring Guide", to: "/solar-wiring", icon: "ri-sun-line" },
      { label: "MPPT Sizer", to: "/mppt-sizer", icon: "ri-cpu-line" },
    ],
  },

  /* ── Learn Hub ────────────────────────────────────────── */
  learnHub: {
    title: "Learn Hub",
    subtitle: "Master off-grid systems step by step",
    icon: "ri-book-open-line",
    color: "var(--color-learn)",
    overview: "The Learn Hub is your structured learning path for understanding off-grid systems. Start with the basics, go deeper into electrical theory, and follow guided build paths that match your specific rig type.",
    steps: [
      { num: "1", icon: "ri-route-line", title: "Pick a learning path", desc: "Choose a path based on your rig type (van, caravan, cabin, boat) or start with the fundamentals — DC basics, battery chemistry, solar physics, MPPT, inverters, and distribution." },
      { num: "2", icon: "ri-article-line", title: "Read guides with context", desc: "Each guide links to related tools, glossary terms, and community questions. Hover any underlined term to get an instant definition." },
      { num: "3", icon: "ri-question-answer-line", title: "Ask the community", desc: "Stuck on something? Hit 'Ask the community' on any guide page to post a question. Real members answer." },
    ],
    tips: [
      { icon: "ri-lightbulb-line", text: "The guides are sorted by complexity. Electrical basics → battery chemistry → solar → MPPT → inverters → distribution is the natural progression.", type: "info" },
    ],
    relatedLinks: [
      { label: "Glossary", to: "/glossary", icon: "ri-book-line" },
      { label: "FAQ", to: "/faq", icon: "ri-question-answer-line" },
      { label: "Community", to: "/community-hub", icon: "ri-group-line" },
    ],
  },

  /* ── Community Hub ────────────────────────────────────── */
  communityHub: {
    title: "Community Hub",
    subtitle: "Connect with other off-grid members",
    icon: "ri-group-line",
    color: "var(--color-community)",
    overview: "The Community Hub is where members share builds, ask questions, report product experiences, and help each other solve real problems. Every answer and experience report is tied to verified system data — not random internet advice.",
    steps: [
      { num: "1", icon: "ri-search-line", title: "Search before posting", desc: "Your question has probably been asked. Search first — you'll find answers from members with similar systems to yours." },
      { num: "2", icon: "ri-question-line", title: "Ask a question", desc: "Click Ask a Question and tag it with your rig type and components. The more specific you are, the better answers you'll get." },
      { num: "3", icon: "ri-star-line", title: "Share your experience", desc: "Tried a product? Write an Experience Report. These are the most valuable posts — real data from real builds." },
    ],
    tips: [
      { icon: "ri-lightbulb-line", text: "Your reputation score increases when your answers are marked as helpful. High-rep members get early access to new features.", type: "info" },
    ],
    relatedLinks: [
      { label: "Community Rigs", to: "/community-rigs", icon: "ri-tools-line" },
      { label: "Platform Forum", to: "/platform-forum", icon: "ri-discuss-line" },
    ],
  },

  /* ── Travel Hub ───────────────────────────────────────── */
  travelHub: {
    title: "Travel Hub",
    subtitle: "Plan and track your adventures",
    icon: "ri-map-2-line",
    color: "var(--color-travel)",
    overview: "The Travel Hub is your adventure planning centre. Drop pins, plan routes, check solar potential at campsites, and log your trip journals — all connected to your rig data so you know if your system can handle the trip.",
    steps: [
      { num: "1", icon: "ri-map-pin-line", title: "Drop adventure pins", desc: "Mark places you've been or want to go. Each pin stores photos, solar data, signal strength, and your notes." },
      { num: "2", icon: "ri-route-line", title: "Plan a trip route", desc: "String pins into a trip, set dates, and get a solar viability check — can your battery handle the expected cloudy days at your destination?" },
      { num: "3", icon: "ri-book-line", title: "Keep a trip journal", desc: "Log daily entries while you're on the road. Notes, photos, battery stats, and weather observations — all stored against your trip." },
    ],
    tips: [
      { icon: "ri-lightbulb-line", text: "The solar potential layer on the map shows average peak sun hours by region — incredibly useful for planning winter trips.", type: "info" },
    ],
    relatedLinks: [
      { label: "Campsites", to: "/campsites", icon: "ri-map-pin-line" },
      { label: "Trip Cost", to: "/trip-cost", icon: "ri-money-dollar-circle-line" },
    ],
  },

  /* ── DC-DC Sizer ──────────────────────────────────────── */
  dcdcSizer: {
    title: "DC-DC Sizer",
    subtitle: "Size your alternator charger",
    icon: "ri-car-line",
    color: "var(--color-travel)",
    overview: "A DC-DC charger (DCDC or B2B charger) charges your leisure battery from your vehicle alternator without damaging your starter battery. The sizer helps you choose the right output current for your charging time and battery capacity.",
    steps: [
      { num: "1", icon: "ri-car-line", title: "Enter your battery capacity", desc: "Input your leisure battery bank size in Ah. The tool calculates how many hours of driving you need to meaningfully recharge it." },
      { num: "2", icon: "ri-time-line", title: "Set your typical drive time", desc: "How many hours a day do you usually drive? This determines whether a 20A or 50A DC-DC makes more sense for your usage pattern." },
      { num: "3", icon: "ri-cpu-line", title: "Check compatibility", desc: "If you have a smart alternator (modern Euro vehicles), you'll need a DC-DC with smart alternator detection — the sizer flags this." },
    ],
    tips: [
      { icon: "ri-alert-line", text: "Smart alternators in modern vehicles reduce voltage when battery is full, which tricks dumb DC-DC chargers into throttling. Always use a smart-alternator-compatible DCDC.", type: "warning" },
    ],
    relatedLinks: [
      { label: "MPPT Sizer", to: "/mppt-sizer", icon: "ri-cpu-line" },
      { label: "Battery Bank", to: "/battery-bank", icon: "ri-battery-2-charge-line" },
    ],
  },

  /* ── Monitoring ───────────────────────────────────────── */
  monitoringSelector: {
    title: "Monitoring Setup",
    subtitle: "Connect live data from your system",
    icon: "ri-dashboard-line",
    color: "var(--color-travel)",
    overview: "Connect a battery monitor, shunt, or smart controller to see real-time SOC, current, voltage, and temperature in your Rig Hub. Supported devices include Victron Cerbo, BMV monitors, and Bluetooth BMS units.",
    steps: [
      { num: "1", icon: "ri-search-line", title: "Choose your device type", desc: "Select whether you have a Victron Cerbo GX, a BMV-712, a BMS with Bluetooth, or another supported monitor." },
      { num: "2", icon: "ri-link", title: "Connect via VRM or Bluetooth", desc: "Victron users connect via VRM API key. Other devices may use local Bluetooth or a direct IP connection." },
      { num: "3", icon: "ri-bar-chart-line", title: "View live data in your Rig Hub", desc: "Once connected, your Rig Hub Monitoring tab shows live charts, battery percentage, charging state, and any active alarms." },
    ],
    tips: [
      { icon: "ri-lightbulb-line", text: "Even without monitoring hardware, you can manually log SOC and maintenance events in the Rig Hub to track battery health over time.", type: "info" },
    ],
    relatedLinks: [
      { label: "My Rig Hub", to: "/rigs", icon: "ri-tools-line" },
    ],
  },

  /* ── Site Guide ────────────────────────────────────────── */
  siteGuide: {
    title: "Site Guide",
    subtitle: "How to use the entire platform",
    icon: "ri-compass-3-line",
    color: "var(--color-learn)",
    overview: "The Site Guide is your map of the entire platform. It shows you every tool, guide, and feature — organised by where you are in your build journey. Pick your starting point from the four journey paths, explore the platform map to discover everything available, or follow the 5-step core workflow.",
    steps: [
      { num: "1", icon: "ri-route-line", title: "Pick your journey path", desc: "Four paths at the top — brand new to off-grid, mid-build or upgrading, have a specific question, or want to connect with others. Each shows a tailored sequence of steps." },
      { num: "2", icon: "ri-apps-line", title: "Explore the platform map", desc: "Four pillars — Learn, Design & Build, Travel, Community. Switch tabs to see every tool and guide organised by what you're trying to do. Each card has a badge showing what it's best for." },
      { num: "3", icon: "ri-route-line", title: "Follow the 5-step workflow", desc: "The core workflow is the proven sequence: Create your build → Add location → Calculate loads → Size components → Check cables. Each step links to the right tool." },
    ],
    tips: [
      { icon: "ri-lightbulb-line", text: "The journey paths update dynamically — pick 'I'm mid-build' and you'll see upgrade tools and troubleshooting links instead of beginner content.", type: "info" },
      { icon: "ri-information-line", text: "If you're completely new, start with the 'I'm brand new to off-grid' journey and follow it in order. It takes about 35 minutes end to end.", type: "success" },
      { icon: "ri-alert-line", text: "Can't find what you need? Use the AI assistant at /watt — it searches the entire platform and gives direct answers with links to the right tool.", type: "warning" },
    ],
    relatedLinks: [
      { label: "AI Assistant", to: "/watt", icon: "ri-sparkling-line" },
      { label: "Electrical 101", to: "/electrical-basics", icon: "ri-book-open-line" },
      { label: "Component Wizard", to: "/component-wizard", icon: "ri-stack-line" },
    ],
  },

};

export default pageHelpContent;