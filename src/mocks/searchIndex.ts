export interface SearchIndexItem {
  title: string;
  desc: string;
  page: string;
  to: string;
  icon: string;
  tag: string;
}

export const SEARCH_INDEX: SearchIndexItem[] = [
  // Electrical Basics
  { title: "Electrical Units & Basics", desc: "Voltage, current, watts, watt-hours, amp-hours explained", page: "Electrical 101", to: "/electrical-basics#s1-units", icon: "ri-flashlight-line", tag: "101" },
  { title: "Essential Formulas", desc: "Ohm's Law, power formula, daily energy budget, solar sizing", page: "Electrical 101", to: "/electrical-basics#s1-formulas", icon: "ri-calculator-line", tag: "101" },
  { title: "Fuse Types Explained", desc: "Class T, ANL, MIDI, blade, MC4 — which fuse goes where", page: "Electrical 101", to: "/electrical-basics#s1-fuses", icon: "ri-shield-line", tag: "101" },
  { title: "Equipment Overview", desc: "Cable, lugs, busbars, fuses, isolators, conduit", page: "Electrical 101", to: "/electrical-basics#s1-equipment", icon: "ri-tools-line", tag: "101" },
  { title: "Cable Sizing — Beginner Guide", desc: "Two simple rules, quick ampacity table, 3% voltage drop limits", page: "Electrical 101", to: "/electrical-basics#s1-cable-sizing", icon: "ri-ruler-line", tag: "101" },
  { title: "Required Tools", desc: "Crimpers, strippers, multimeter, clamp meter, torque wrench", page: "Electrical 101", to: "/electrical-basics#s1-tools", icon: "ri-hammer-line", tag: "101" },
  { title: "Solar Panels — Basics", desc: "Mono vs poly, tilt angles, shading, peak sun hours", page: "Electrical 101", to: "/electrical-basics#s2-solar", icon: "ri-sun-line", tag: "101" },
  { title: "Batteries — Beginner Guide", desc: "LiFePO4 vs AGM, series vs parallel, price vs lifespan", page: "Electrical 101", to: "/electrical-basics#s2-batteries", icon: "ri-battery-2-charge-line", tag: "101" },
  { title: "Charge Controllers — Basics", desc: "MPPT vs PWM, sizing formula, cold Voc warning", page: "Electrical 101", to: "/electrical-basics#s2-controllers", icon: "ri-cpu-line", tag: "101" },
  { title: "Inverters — Basics", desc: "Pure sine wave, modified sine, inverter-charger, sizing", page: "Electrical 101", to: "/electrical-basics#s2-inverters", icon: "ri-plug-2-line", tag: "101" },
  { title: "Sizing Your System", desc: "6-step guide: loads, sun hours, solar, battery, MPPT, cables", page: "Electrical 101", to: "/electrical-basics#s3-sizing", icon: "ri-bar-chart-line", tag: "101" },
  { title: "Vehicle Integration", desc: "DC-DC charger vs VSR, smart alternators, sizing", page: "Electrical 101", to: "/electrical-basics#s3-vehicle", icon: "ri-car-line", tag: "101" },
  { title: "Common Beginner Mistakes", desc: "Undersized cable, wrong fuse, LiFePO4 with AGM settings", page: "Electrical 101", to: "/electrical-basics#common-mistakes", icon: "ri-error-warning-line", tag: "101" },
  { title: "Beginner FAQs", desc: "40+ common questions answered in plain language", page: "Electrical 101", to: "/electrical-basics#faqs-basics", icon: "ri-question-answer-line", tag: "101" },
  // Deep Dive
  { title: "Fuse Types — Technical Reference", desc: "Interrupt ratings, blow speeds, DC voltage ratings, comparison table", page: "Deep Dive", to: "/electrical-deep-dive#fuse-types", icon: "ri-shield-check-line", tag: "Deep" },
  { title: "Voltage Drop & I²R Loss", desc: "Cable resistance, power loss calculations, 3% rule", page: "Deep Dive", to: "/electrical-deep-dive#fundamentals", icon: "ri-flashlight-line", tag: "Deep" },
  { title: "Cable Sizing — Technical Reference", desc: "Full ampacity table with derating multipliers, voltage drop formula", page: "Deep Dive", to: "/electrical-deep-dive#cable-sizing", icon: "ri-git-branch-line", tag: "Deep" },
  { title: "Wire & Cable Types", desc: "V90, PV1-F, TXL, marine tinned copper — when to use each", page: "Deep Dive", to: "/electrical-deep-dive#equipment", icon: "ri-git-branch-line", tag: "Deep" },
  { title: "System Voltage — 12V vs 24V", desc: "Comparison table, battery wiring configs, series-parallel", page: "Deep Dive", to: "/electrical-deep-dive#system-voltage", icon: "ri-battery-2-charge-line", tag: "Deep" },
  { title: "Solar Panel Datasheet", desc: "Reading Voc, Isc, Vmp, Imp, temp coefficients", page: "Deep Dive", to: "/electrical-deep-dive#solar-panels", icon: "ri-sun-line", tag: "Deep" },
  { title: "Tilt Angles & Optimisation", desc: "Location-based tilt tables, cleaning, real-world derating factors", page: "Deep Dive", to: "/electrical-deep-dive#solar-optimisation", icon: "ri-compass-3-line", tag: "Deep" },
  { title: "Battery Chemistry Deep Dive", desc: "LiFePO4 vs AGM vs flooded, true cost of ownership, C-rate", page: "Deep Dive", to: "/electrical-deep-dive#batteries", icon: "ri-battery-2-line", tag: "Deep" },
  { title: "Battery Maintenance", desc: "LiFePO4, AGM, and flooded care — what kills batteries early", page: "Deep Dive", to: "/electrical-deep-dive#battery-maintenance", icon: "ri-heart-pulse-line", tag: "Deep" },
  { title: "MPPT vs PWM — Full Comparison", desc: "Efficiency, cold Voc, cable cost, winter performance", page: "Deep Dive", to: "/electrical-deep-dive#charge-controllers", icon: "ri-cpu-line", tag: "Deep" },
  { title: "Inverters & AC Systems", desc: "Efficiency ratings, idle draw, surge capacity, inverter-charger", page: "Deep Dive", to: "/electrical-deep-dive#inverters", icon: "ri-plug-2-line", tag: "Deep" },
  { title: "The Fuse Hierarchy", desc: "Where each fuse type lives in the system and why", page: "Deep Dive", to: "/electrical-deep-dive#monitoring-safety", icon: "ri-shield-line", tag: "Deep" },
  { title: "BMS Protection Functions", desc: "HVC, LVC, over-current, short circuit, temperature, balancing", page: "Deep Dive", to: "/electrical-deep-dive#monitoring-safety", icon: "ri-shield-check-line", tag: "Deep" },
  { title: "DC-DC Charger vs VSR", desc: "Why VSRs fail with smart alternators, sizing a DC-DC charger", page: "Deep Dive", to: "/electrical-deep-dive#vehicle-integration", icon: "ri-car-line", tag: "Deep" },
  { title: "Worked Build Examples", desc: "Weekend van, full-time van, off-grid cabin — full component lists", page: "Deep Dive", to: "/electrical-deep-dive#build-guide", icon: "ri-git-branch-line", tag: "Deep" },
  { title: "Advanced Common Mistakes", desc: "No Class T fuse, cold Voc error, equalisation on LiFePO4", page: "Deep Dive", to: "/electrical-deep-dive#common-mistakes", icon: "ri-error-warning-line", tag: "Deep" },
  { title: "Full Technical Glossary", desc: "STC, NOCT, C-rate, BMS, ANL, Class T, ABYC, NEC 690 and more", page: "Deep Dive", to: "/electrical-deep-dive#glossary", icon: "ri-file-list-line", tag: "Deep" },
  // Guides
  { title: "How to Crimp a Cable Lug", desc: "Step-by-step crimping guide — the most critical skill in any DC build", page: "Guides", to: "/guides", icon: "ri-hammer-line", tag: "Guide" },
  { title: "How to Install MC4 Connectors", desc: "MC4 crimping, assembly, and testing for solar panel connections", page: "Guides", to: "/guides", icon: "ri-sun-line", tag: "Guide" },
  { title: "How to Wire a Battery to a Busbar", desc: "Battery-to-busbar connection sequence and fusing", page: "Guides", to: "/guides", icon: "ri-battery-2-charge-line", tag: "Guide" },
  { title: "How to Connect an MPPT Charge Controller", desc: "Correct wiring sequence — battery first, solar last", page: "Guides", to: "/guides", icon: "ri-cpu-line", tag: "Guide" },
  { title: "How to Wire an Inverter", desc: "Inverter cable sizing, fusing, and connection sequence", page: "Guides", to: "/guides", icon: "ri-plug-2-line", tag: "Guide" },
  { title: "First Power-On Commissioning Checklist", desc: "Systematic first power-on to prevent damage and catch wiring errors", page: "Guides", to: "/guides", icon: "ri-checkbox-multiple-line", tag: "Guide" },
  // Troubleshooting
  { title: "MPPT Underperforming", desc: "Less output than expected — shading, cable sizing, temperature", page: "Troubleshooting", to: "/troubleshooting", icon: "ri-sun-line", tag: "Fix" },
  { title: "Battery Not Reaching Full Charge", desc: "Stuck at 80–90% — absorption voltage, BMS imbalance, parasitic loads", page: "Troubleshooting", to: "/troubleshooting", icon: "ri-battery-charge-line", tag: "Fix" },
  { title: "Inverter Shutting Down Under Load", desc: "Voltage sag, battery C-rate, BMS over-current trip", page: "Troubleshooting", to: "/troubleshooting", icon: "ri-plug-2-line", tag: "Fix" },
  { title: "BMS Tripping Unexpectedly", desc: "Over-current, cell imbalance, low temperature protection", page: "Troubleshooting", to: "/troubleshooting", icon: "ri-shield-line", tag: "Fix" },
  { title: "Fuse Blowing Repeatedly", desc: "Undersized fuse, intermittent short, overloaded circuit", page: "Troubleshooting", to: "/troubleshooting", icon: "ri-flashlight-line", tag: "Fix" },
  { title: "DC-DC Charger Not Charging", desc: "Engine not running, smart alternator voltage, D+ signal, blown fuse", page: "Troubleshooting", to: "/troubleshooting", icon: "ri-car-line", tag: "Fix" },
  { title: "Hot Connection / Terminal", desc: "Loose bolt, poor crimp, corroded contact, undersized cable", page: "Troubleshooting", to: "/troubleshooting", icon: "ri-flashlight-line", tag: "Fix" },
  { title: "Battery Monitor SoC Drifting", desc: "Sync threshold, parasitic load bypassing shunt, wrong capacity setting", page: "Troubleshooting", to: "/troubleshooting", icon: "ri-dashboard-line", tag: "Fix" },
  { title: "Solar Panels Zero Output", desc: "MC4 connectors, blown fuse, MPPT input voltage, reverse polarity", page: "Troubleshooting", to: "/troubleshooting", icon: "ri-sun-line", tag: "Fix" },
  { title: "LiFePO4 Battery Dead — BMS Disconnected", desc: "Over-discharged, BMS wake-up charge, cell voltage too low", page: "Troubleshooting", to: "/troubleshooting", icon: "ri-shield-line", tag: "Fix" },
  { title: "Inverter Not Switching to Shore Power", desc: "Input voltage out of range, wrong frequency, blown fuse, RCD trip", page: "Troubleshooting", to: "/troubleshooting", icon: "ri-plug-2-line", tag: "Fix" },
  { title: "Burning Smell from Wiring", desc: "Overloaded cable, loose connection arcing, short circuit — stop immediately", page: "Troubleshooting", to: "/troubleshooting", icon: "ri-fire-line", tag: "Fix" },
  { title: "GFCI / RCD Tripping on Inverter", desc: "Earth leakage, faulty appliance, neutral-earth bonding, sensitive RCD", page: "Troubleshooting", to: "/troubleshooting", icon: "ri-flashlight-line", tag: "Fix" },
  { title: "Alternator Overheating", desc: "DC-DC charger drawing too much, sustained high load, undersized wiring", page: "Troubleshooting", to: "/troubleshooting", icon: "ri-car-line", tag: "Fix" },
  // FAQ
  { title: "FAQ — Getting Started", desc: "Where to start, 12V vs 24V, how much solar, DIY permissibility", page: "FAQ", to: "/faq", icon: "ri-seedling-line", tag: "FAQ" },
  { title: "FAQ — Batteries", desc: "LiFePO4 lifespan, charging, BMS, mixing batteries, storage", page: "FAQ", to: "/faq", icon: "ri-battery-2-charge-line", tag: "FAQ" },
  { title: "FAQ — Inverters", desc: "Sizing, pure sine wave, inverter-charger, idle draw", page: "FAQ", to: "/faq", icon: "ri-plug-2-line", tag: "FAQ" },
  { title: "FAQ — Wiring & Safety", desc: "Cable sizing, fuse placement, Class T, voltage drop", page: "FAQ", to: "/faq", icon: "ri-git-branch-line", tag: "FAQ" },
  { title: "FAQ — Marine & Boating", desc: "Tinned copper, two-wire systems, RCD, galvanic isolation", page: "FAQ", to: "/faq", icon: "ri-ship-2-line", tag: "FAQ" },
  { title: "FAQ — Component Selection", desc: "Victron vs budget, SmartShunt vs BMV-712, Class T fuse", page: "FAQ", to: "/faq", icon: "ri-cpu-line", tag: "FAQ" },
  // Glossary
  { title: "Glossary — Electrical Fundamentals", desc: "Volt, Amp, Watt, Wh, Ah, Ohm, voltage drop, power factor", page: "Glossary", to: "/glossary", icon: "ri-flashlight-line", tag: "Glossary" },
  { title: "Glossary — Battery Terms", desc: "SoC, DoD, C-rate, BMS, HVC, LVC, cell balancing, sulfation", page: "Glossary", to: "/glossary", icon: "ri-battery-2-charge-line", tag: "Glossary" },
  { title: "Glossary — Solar Terms", desc: "STC, NOCT, PSH, Voc, Vmp, Isc, MPPT, string fusing", page: "Glossary", to: "/glossary", icon: "ri-sun-line", tag: "Glossary" },
  { title: "Glossary — Standards & Codes", desc: "AS/NZS 5033, ABYC E-11, NEC 690, RCD, GFCI, IEC 62548", page: "Glossary", to: "/glossary", icon: "ri-shield-check-line", tag: "Glossary" },
  // Buyer's Guide
  { title: "Battery Buyer's Guide", desc: "Battle Born, Epoch, Victron, AIMS — which LiFePO4 to buy", page: "Buyer's Guide", to: "/buyers-guide", icon: "ri-battery-2-charge-line", tag: "Buy" },
  { title: "MPPT Controller Buyer's Guide", desc: "Victron SmartSolar vs Renogy — which MPPT for your system", page: "Buyer's Guide", to: "/buyers-guide", icon: "ri-cpu-line", tag: "Buy" },
  { title: "Inverter Buyer's Guide", desc: "Victron MultiPlus vs Renogy — pure sine wave inverter recommendations", page: "Buyer's Guide", to: "/buyers-guide", icon: "ri-plug-2-line", tag: "Buy" },
  { title: "DC-DC Charger Buyer's Guide", desc: "Victron Orion-Tr vs REDARC BCDC — which DC-DC charger to buy", page: "Buyer's Guide", to: "/buyers-guide", icon: "ri-car-line", tag: "Buy" },
  // Regulations
  { title: "Australia & NZ Regulations", desc: "AS/NZS 5033, AS/NZS 3001.2 — what's required for AU/NZ builds", page: "Regulations", to: "/regulations#aunz", icon: "ri-earth-line", tag: "Regs" },
  { title: "Marine Regulations", desc: "ABYC E-11, AS/NZS 3004, ISO 10133 — marine electrical standards", page: "Regulations", to: "/regulations#marine", icon: "ri-ship-2-line", tag: "Regs" },
  { title: "US Regulations — NEC 690", desc: "National Electrical Code Article 690 — solar PV requirements", page: "Regulations", to: "/regulations#usa", icon: "ri-flag-2-line", tag: "Regs" },
  // Tools
  { title: "DC Wire Size Calculator", desc: "Cable gauge, fuse rating, voltage drop for any DC circuit", page: "Tools", to: "/cable-checker", icon: "ri-flashlight-line", tag: "Tool" },
  { title: "Load Planner", desc: "Build your AC & DC load list, calculate daily Wh", page: "Tools", to: "/rigs", icon: "ri-plug-2-line", tag: "Tool" },
  { title: "My Rigs", desc: "Create and manage your off-grid rigs — vehicle type, voltage, existing equipment", page: "Tools", to: "/rigs", icon: "ri-tools-line", tag: "Tool" },
  { title: "Locations", desc: "Add location profiles — GPS, sun hours, seasons, tilt, shade risk, charging sources", page: "Tools", to: "/locations", icon: "ri-map-pin-line", tag: "Tool" },
  { title: "Component Wizard", desc: "Get specific component recommendations for your rig", page: "Tools", to: "/component-wizard", icon: "ri-stack-line", tag: "Tool" },
];

export const TAG_STYLES: Record<string, string> = {
  "101":      "bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)] text-[var(--color-success)] border-[color-mix(in_srgb,var(--color-success)_25%,transparent)]",
  "Deep":     "bg-[#f97316]/15 text-[#f97316] border-[#f97316]/25",
  "Guide":    "bg-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] text-[var(--color-warning)] border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]",
  "Fix":      "bg-[color-mix(in_srgb,var(--color-danger)_15%,transparent)] text-[var(--color-danger)] border-[color-mix(in_srgb,var(--color-danger)_25%,transparent)]",
  "FAQ":      "bg-[var(--color-info)]/15 text-[var(--color-info)] border-[var(--color-info)]/25",
  "Glossary": "bg-[var(--color-accent)]/15 text-[var(--color-accent)] border-[var(--color-accent)]/25",
  "Buy":      "bg-yellow-400/15 text-yellow-400 border-yellow-400/25",
  "Regs":     "bg-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] text-[var(--color-warning)] border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]",
  "Tool":     "bg-teal-400/15 text-teal-400 border-teal-400/25",
  "Learn":    "bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)] text-[var(--color-success)] border-[color-mix(in_srgb,var(--color-success)_25%,transparent)]",
};
