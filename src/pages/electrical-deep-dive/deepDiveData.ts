/**
 * deepDiveData.ts — extracted data arrays for the Electrical Deep Dive page.
 * Keeps page.tsx under 500 lines by moving static data here.
 */

export const ESSENTIAL_FORMULAS = [
  { name: "Ohm's Law — Voltage", formula: "V = I × R", desc: "Voltage (V) equals current (A) multiplied by resistance (Ω). The foundation of all DC circuit analysis.", example: "A 100A load through 0.01Ω of cable resistance drops 1V." },
  { name: "Ohm's Law — Current", formula: "I = V ÷ R", desc: "Current (A) equals voltage divided by resistance. Used to find fault current or check load draw.", example: "A 12V battery into a 0.006Ω short delivers 2000A — why Class T fuses are mandatory." },
  { name: "Power", formula: "P = V × I", desc: "Power in watts equals voltage multiplied by current. The most-used formula in system sizing.", example: "A 24V system drawing 50A delivers 1200W to the load." },
  { name: "Energy (Watt-hours)", formula: "Wh = W × hours", desc: "Energy consumed equals power multiplied by time. Used to calculate daily load and battery sizing.", example: "A 60W fridge running 24 hours uses 1440Wh (1.44kWh) per day." },
  { name: "Amp-hours to Watt-hours", formula: "Wh = Ah × V", desc: "Convert battery capacity from Ah to Wh by multiplying by system voltage.", example: "A 100Ah 12V battery holds 1200Wh. The same 100Ah at 24V holds 2400Wh." },
  { name: "Voltage Drop", formula: "Vdrop = I × R_cable", desc: "Resistive loss in a cable run. R_cable = (ρ × 2L) ÷ A, where ρ is resistivity, L is one-way length, A is cross-section.", example: "10m of 6mm² cable at 50A drops ~0.3V — within the 3% limit for a 12V system." },
  { name: "Power Loss (I²R)", formula: "P_loss = I² × R", desc: "Heat generated in a cable. Doubles with every doubling of current — the reason undersized cables overheat.", example: "50A through 0.01Ω loses 25W as heat. 100A through the same cable loses 100W." },
];

export const WIRE_TYPES = [
  // ── Australia / New Zealand ──────────────────────────────────────────────
  // Primary source: Tycab Australia — https://www.tycab.com.au/products/battery-cable
  // Tycab uses B&S (Brown & Sharpe/AWG) sizing, not IEC mm².
  // Published JASO open-air ratings must be derated ~30% for bundled/conduit use per AS/NZS 3008.1.1.
  { type: "Tycab V90 Tinned Copper Battery Cable (AU/NZ)", color: "text-[var(--color-success)]", use: "All battery and high-current DC runs in AU/NZ vehicles and caravans", note: "V90 PVC insulation (90°C rated). Class 5 flexible tinned copper per AS/NZS 1125. Available in 8 B&S (7.7mm²) through 000 B&S (95mm²). The AU/NZ market standard for caravan battery cable. Source: tycab.com.au" },
  { type: "Olex/Nexans Flexolex DC Cable (AU/NZ alternative)", color: "text-stone-700", use: "Battery interconnects and fixed off-grid installations in AU/NZ", note: "Industrial-grade XLPE or V90 PVC. Nexans (formerly Olex) publishes AS/NZS 3008.1 compliant ampacity tables. More conservative ratings than Tycab's JASO figures. Source: nexans.com.au" },
  // ── United States / Marine ────────────────────────────────────────────────
  // Primary source: Ancor Marine Grade — https://www.ancorproducts.com/wire-cable/
  // ABYC E-11 compliance requires tinned copper for ALL marine DC wiring.
  { type: "Ancor Marine Grade Tinned Copper Battery Cable (US Marine/RV)", color: "text-[var(--color-info)]", use: "All DC wiring in US boats, RVs, and vehicles (ABYC E-11 compliant)", note: "UL 1426 / US Coast Guard CFR Title 46 / ABYC E-11 compliant. 105°C PVC insulation. AWG sizing (2 AWG through 4/0 AWG). Tinned copper is non-negotiable in US marine. Source: ancorproducts.com" },
  // ── Europe / UK ────────────────────────────────────────────────────────────
  // Primary source: Nexans/Prysmian — https://www.nexans.com.au
  { type: "Nexans / Prysmian H07V-K Flexible DC Cable (EU/UK)", color: "text-[var(--color-warning)]", use: "Battery wiring and DC runs in European and UK caravans and off-grid installations", note: "IEC 60228 Class 5 flexible copper. 70°C PVC rated. mm² sizing. IEC 60364-5-52 ampacity tables apply. BASEC or HAR mark for UK. Source: nexans.com.au, prysmiangroup.com" },
  // ── All regions ───────────────────────────────────────────────────────────
  { type: "PV Solar Cable (PV1-F / USE-2)", color: "text-[var(--color-warning)]", use: "Panel strings, roof-to-MPPT runs (all regions)", note: "Double-insulated, UV-resistant, rated 1000V DC. Mandatory for all outdoor panel wiring. Not interchangeable with standard DC cable." },
  { type: "Automotive TXL / GXL", color: "text-[var(--color-info)]", use: "Low-current branch circuits, signal wiring", note: "Thin-wall insulation, rated 125°C. Good for 12V accessories and control wiring under 20A. Not suitable for high-current runs." },
  { type: "Welding Cable (NOT recommended for fixed DC wiring)", color: "text-stone-500", use: "Short-duration, intermittent use only — NOT for permanent DC wiring", note: "Very flexible but rated for intermittent/duty-cycle use, not continuous DC loads. A “400A welding cable” is NOT rated for 400A continuous. Insulation degrades faster than purpose-made DC cable. Use Tycab/Ancor/Nexans instead." },
];

export const TOOLS_LIST = [
  { cat: "Cutting", icon: "ri-scissors-cut-line", color: "text-[var(--color-danger)]", tools: ["Wire cutters / cable cutters (sized for your largest cable)", "Conduit cutter or hacksaw for cable management", "Utility knife for insulation trimming"] },
  { cat: "Stripping", icon: "ri-tools-line", color: "text-[var(--color-warning)]", tools: ["Automatic wire stripper (for branch wiring 0.5–6mm²)", "Heavy-duty cable stripper (for 10–120mm² battery cable)", "Rotary cable stripper for large lugs"] },
  { cat: "Crimping", icon: "ri-hammer-line", color: "text-stone-700", tools: ["Ratchet lug crimper (hydraulic or mechanical) — for battery lugs 10–120mm²", "Ratchet ferrule crimper — for bootlace ferrules on fine-strand wire", "Insulated terminal crimper — for blade connectors and ring terminals"] },
  { cat: "Measuring", icon: "ri-ruler-2-line", color: "text-[var(--color-info)]", tools: ["Digital multimeter (voltage, current, resistance, continuity)", "Clamp meter (non-contact current measurement — essential for commissioning)", "Thermal camera or IR thermometer (post-install hot-spot check)"] },
  { cat: "Fastening", icon: "ri-settings-line", color: "text-[var(--color-success)]", tools: ["Torque wrench or torque screwdriver (for terminal bolts — over-torquing cracks lugs)", "Hex key / Allen key set (for busbar and fuse holder bolts)", "Cable tie gun and stainless cable ties"] },
  { cat: "Safety", icon: "ri-shield-check-line", color: "text-[var(--color-accent)]", tools: ["Insulated gloves (rated for DC voltage)", "Safety glasses", "Voltage tester / non-contact tester before touching any terminal"] },
];

export const VOLTAGE_TABLE = [
  { label: "Typical use case", v12: "Camper / small RV", v24: "Van / cabin / medium RV" },
  { label: "Max practical solar", v12: "~600W", v24: "~2400W+" },
  { label: "Wire gauge benefit", v12: "None — thickest cable", v24: "Same power, half the amps" },
  { label: "DC appliances", v12: "Wide availability", v24: "Good availability" },
  { label: "Charge controller", v12: "Any MPPT", v24: "Any MPPT" },
  { label: "System complexity", v12: "Lowest", v24: "Moderate" },
];

export const DATASHEET_FIELDS = [
  { label: "Pmax", example: "200W", why: "Rated output at STC — the headline number" },
  { label: "Voc", example: "24.4V", why: "Critical for MPPT sizing — rises sharply in cold" },
  { label: "Isc", example: "10.8A", why: "Used to size string fuses — max under any condition" },
  { label: "Vmp", example: "20.2V", why: "Actual working voltage — what MPPT tracks" },
  { label: "Imp", example: "9.9A", why: "Working current at peak power" },
  { label: "Max Series Fuse", example: "20A", why: "Sets the upper limit for MC4 fuse selection" },
  { label: "Voc Temp Coeff.", example: "−0.30%/°C", why: "Used to calculate cold Voc — never ignore" },
];

export const BATTERY_COMPARE = [
  { type: "LiFePO4", icon: "ri-battery-2-charge-line", color: "text-[var(--color-success)]", border: "border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]", bg: "bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]", dod: "95–100%", cycles: "3,000–6,000", weight: "Lightest", cost: "Highest upfront", selfDischarge: "~2% / month", notes: "Requires BMS. Low internal resistance — Class T fusing mandatory on the main battery cable. No memory effect. Best choice for mobile." },
  { type: "AGM", icon: "ri-battery-2-line", color: "text-[var(--color-warning)]", border: "border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]", bg: "bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]", dod: "50–60%", cycles: "400–800", weight: "Heavy", cost: "Moderate", selfDischarge: "~3% / month", notes: "Sealed — no venting required. Tolerates overcharge better than flooded. Widely available. Good for budget builds." },
  { type: "Lead Acid (Flooded)", icon: "ri-battery-line", color: "text-stone-500", border: "border-stone-200", bg: "bg-stone-50", dod: "40–50%", cycles: "200–500", weight: "Heaviest", cost: "Lowest", selfDischarge: "~5% / month", notes: "Requires venting. Regular watering needed. Temperature sensitive. Suitable for stationary, low-budget applications." },
];

export const MPPT_VS_PWM = [
  { aspect: "Efficiency", mppt: "93–98%", pwm: "~70% (at battery voltage)", winner: "mppt" },
  { aspect: "High Voc arrays", mppt: "Handles any Voc > V_battery", pwm: "Panel Vmp must ≈ battery V", winner: "mppt" },
  { aspect: "Cost", mppt: "Higher", pwm: "Lower", winner: "pwm" },
  { aspect: "Small 12V systems", mppt: "Slight overkill < 200W", pwm: "Works fine if panel Vmp ≈ 14–15V", winner: "pwm" },
  { aspect: "Winter performance", mppt: "Better (converts voltage boost)", pwm: "Poor — cold = higher Voc = waste", winner: "mppt" },
  { aspect: "Cable cost", mppt: "Lower — higher V, lower A", pwm: "Higher — must match battery voltage", winner: "mppt" },
];

export const SIZING_STEPS = [
  { step: "01", title: "List every load", color: "text-stone-700", border: "border-stone-200", bg: "bg-stone-50", desc: "Write down every device you plan to run — fridge, lighting, laptop, inverter loads, water pump, fans. For each, note the wattage (from the label or datasheet) and the realistic hours per day you'll use it.", tip: "Don't guess wattage — measure it. A cheap plug-in power meter (Kill-A-Watt or similar) on your actual appliances gives far more accurate numbers than label ratings, which are often peak not average." },
  { step: "02", title: "Calculate daily Wh", color: "text-[var(--color-warning)]", border: "border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]", bg: "bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]", desc: "Multiply each device's watts by its daily hours to get Wh/day. Sum all devices for your total daily energy requirement. Add a 20% buffer for inefficiencies (inverter losses, cable losses, charger losses).", tip: "Compressor fridges are the biggest variable — they cycle on and off. A 50L fridge in a hot van might run 60–70% of the time; in a cool cabin, 30–40%. Measure or use a conservative estimate." },
  { step: "03", title: "Size the battery bank", color: "text-[var(--color-success)]", border: "border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]", bg: "bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]", desc: "Divide daily Wh by your chemistry's usable DoD, then multiply by autonomy days. For LiFePO4: ÷ 0.95. For AGM: ÷ 0.50. For flooded: ÷ 0.45.", tip: "For most van builds, 1–2 days autonomy is realistic. For remote cabins, 3–5 days. More autonomy = more battery cost and weight — balance against your solar array size." },
  { step: "04", title: "Size the solar array", color: "text-[var(--color-info)]", border: "border-[var(--color-info)]/20", bg: "bg-[var(--color-info)]/8", desc: "Divide your daily Wh requirement by your location's peak sun hours. Then multiply by 1.25 to account for real-world derating (heat, dust, wiring losses).", tip: "Peak sun hours are not daylight hours — they're the equivalent hours of full 1000W/m² irradiance. Always use your worst-case month (winter) for sizing if you use the system year-round." },
  { step: "05", title: "Select the MPPT controller", color: "text-[var(--color-accent)]", border: "border-[var(--color-accent)]/20", bg: "bg-[var(--color-accent)]/8", desc: "MPPT output current = array watts ÷ battery voltage × 1.1. Round up to the next standard size. Check that the cold-corrected array Voc is below the controller's maximum input voltage.", tip: "It's fine to slightly oversize the MPPT — a 40A controller on a 30A array just means the controller never runs at full capacity. Undersizing clips your solar harvest on bright days." },
  { step: "06", title: "Choose the inverter", color: "text-[var(--color-danger)]", border: "border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]", bg: "bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]", desc: "Inverter continuous rating must exceed your peak simultaneous AC load. For motor loads (pumps, compressors, power tools), size for the startup surge — typically 3–6× the running wattage (NEMA MG-1 / IEC 60034 governs motor starting characteristics). Always choose pure sine wave.", tip: "If you only run one large AC load at a time, size for the largest single load plus a 20% margin — not the sum of all loads." },
];

export const FUSE_HIERARCHY = [
  { pos: 1, location: "Battery terminal", type: "Class T / ANL", purpose: "Main protection — first defence against catastrophic fault. Fuse placement standards: ABYC E-11 Cl 13.5.1 = 178mm (7\") max, AS/NZS 3000 Cl 6.2.4 = 300mm max, BS 7671 = 300mm max, NEC 310 = 300mm max.", color: "text-[var(--color-danger)]", bg: "bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]" },
  { pos: 2, location: "At distribution panel feed", type: "ANL / MIDI", purpose: "Protects the main cable run from battery to busbars. Sized to the cable ampacity.", color: "text-[var(--color-warning)]", bg: "bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]" },
  { pos: 3, location: "Each branch circuit", type: "Blade (ATO) / MIDI", purpose: "Individual device protection. Sized to the branch cable, NOT the device draw.", color: "text-stone-600", bg: "bg-stone-50", border: "border-stone-200" },
  { pos: 4, location: "Solar array strings", type: "MC4 inline fuse", purpose: "String protection for parallel solar arrays (2+ strings). See MC4 Fuse Calculator.", color: "text-[var(--color-info)]", bg: "bg-[var(--color-info)]/8", border: "border-[var(--color-info)]/20" },
];

export const BUILDS = [
  {
    id: "weekend-van", title: "Weekend Camper Van", subtitle: "12V · 200Ah LiFePO4 · 400W Solar · 2000W Inverter",
    tag: "Entry Level", tagColor: "text-[var(--color-success)]", tagBg: "bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]", tagBorder: "border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]",
    loads: [
      { device: "12V Compressor Fridge (50L)", watts: 45, hours: 24, daily: 1080 },
      { device: "LED Lighting", watts: 20, hours: 5, daily: 100 },
      { device: "Phone / Laptop Charging", watts: 60, hours: 3, daily: 180 },
      { device: "Induction Cooktop (via inverter)", watts: 1800, hours: 0.5, daily: 900 },
      { device: "Fan / Ventilation", watts: 15, hours: 8, daily: 120 },
    ],
    components: [
      { cat: "Battery", item: "2× Renogy Core 12V 100Ah LiFePO4 (parallel)", detail: "200Ah · 2.4kWh · 1 day autonomy at 80% DoD" },
      { cat: "Solar", item: "2× 200W Renogy Mono panels (400W total)", detail: "Roof-mounted, 4–5 peak sun hours → ~1.6–2kWh/day" },
      { cat: "MPPT", item: "Victron SmartSolar 100/30", detail: "400W ÷ 12V × 1.1 = 36A → 30A controller adequate" },
      { cat: "Inverter", item: "Renogy 2000W Pure Sine Inverter", detail: "Handles 1800W induction cooktop with 200W headroom" },
      { cat: "DC-DC", item: "Victron Orion-Tr Smart 12/12-30A", detail: "Charges from van alternator while driving" },
      { cat: "Main Fuse", item: "Class T 200A at battery terminal", detail: "Mandatory for LiFePO4 main battery cable — clears in microseconds" },
    ],
    notes: ["The induction cooktop is the biggest single load at 1800W — this drives the inverter size.", "200Ah LiFePO4 at 1C can deliver 200A (2400W at 12V) — just enough for the cooktop with margin.", "400W solar covers the daily load on a good day. DC-DC charger from driving makes up the difference."],
  },
  {
    id: "full-time-van", title: "Full-Time Van Life Build", subtitle: "24V · 400Ah LiFePO4 · 800W Solar · 3000W Inverter-Charger",
    tag: "Mid-Range", tagColor: "text-[var(--color-warning)]", tagBg: "bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]", tagBorder: "border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]",
    loads: [
      { device: "12V Compressor Fridge (80L)", watts: 60, hours: 24, daily: 1440 },
      { device: "Laptop + Dual Monitors", watts: 120, hours: 8, daily: 960 },
      { device: "Coffee Machine (via inverter)", watts: 1200, hours: 0.25, daily: 300 },
      { device: "LED Lighting", watts: 30, hours: 6, daily: 180 },
      { device: "Phone / Tablet Charging", watts: 40, hours: 3, daily: 120 },
      { device: "Water Pump", watts: 60, hours: 0.5, daily: 30 },
    ],
    components: [
      { cat: "Battery", item: "4× Victron Smart Lithium 24V 100Ah (parallel)", detail: "400Ah @ 24V · 9.6kWh · 3 days autonomy at 80% DoD" },
      { cat: "Solar", item: "4× 200W panels in 2S×2P (800W total)", detail: "2 series strings of 2 panels → 40V Vmp input to MPPT" },
      { cat: "MPPT", item: "Victron SmartSolar 100/50", detail: "800W ÷ 24V × 1.1 = 36A → 50A controller with headroom" },
      { cat: "Inverter-Charger", item: "Victron MultiPlus-II 24/3000/70", detail: "3000W inverter + 70A charger + shore power passthrough" },
      { cat: "DC-DC", item: "REDARC BCDC Alpha 50A", detail: "50A DC-DC from vehicle alternator, isolated output" },
      { cat: "GX Monitor", item: "Victron Cerbo GX + Touch 50", detail: "Full system monitoring, VRM portal, touchscreen display" },
    ],
    notes: ["24V system halves the current vs 12V — the 3000W inverter draws 125A at 24V vs 250A at 12V.", "400Ah at 24V = 9.6kWh. At 3.1kWh/day, that's 3 days autonomy at 80% DoD.", "The MultiPlus-II handles shore power at campsites — charges the battery at 70A and passes AC through simultaneously."],
  },
  {
    id: "off-grid-cabin", title: "Off-Grid Cabin", subtitle: "24V · 800Ah LiFePO4 · 2400W Solar · 5000W Inverter-Charger",
    tag: "Large System", tagColor: "text-[var(--color-info)]", tagBg: "bg-[var(--color-info)]/8", tagBorder: "border-[var(--color-info)]/20",
    loads: [
      { device: "Fridge/Freezer (240V)", watts: 150, hours: 24, daily: 3600 },
      { device: "Washing Machine (cold wash)", watts: 500, hours: 1, daily: 500 },
      { device: "LED Lighting (whole cabin)", watts: 100, hours: 5, daily: 500 },
      { device: "Water Pump (pressure pump)", watts: 400, hours: 1, daily: 400 },
      { device: "TV + Entertainment", watts: 150, hours: 4, daily: 600 },
      { device: "Power Tools (occasional)", watts: 1500, hours: 0.5, daily: 750 },
    ],
    components: [
      { cat: "Battery", item: "8× Epoch 24V 200Ah LiFePO4 (parallel)", detail: "1600Ah @ 24V · 38.4kWh · 5+ days autonomy at 80% DoD" },
      { cat: "Solar", item: "6× 400W panels in 2S×3P (2400W total)", detail: "3 parallel strings of 2 series panels → 80V Vmp input" },
      { cat: "MPPT", item: "Victron SmartSolar 150/100", detail: "2400W ÷ 24V × 1.1 = 110A → 100A controller" },
      { cat: "Inverter-Charger", item: "Victron Quattro 24/5000/120", detail: "5000W inverter + 120A charger + dual AC input" },
      { cat: "Generator Backup", item: "Honda EU22i 2200W", detail: "Backup charging via Quattro AC input on extended cloudy periods" },
      { cat: "GX Monitor", item: "Victron Cerbo GX + Ekrano GX", detail: "Full system monitoring with large touchscreen display" },
    ],
    notes: ["The washing machine surge current (motor start) can be 3× running current (NEMA MG-1 / IEC 60034 motor starting surge). The 5000W Quattro handles this easily.", "38.4kWh of storage — even at 6.75kWh/day, that's 5+ days without any charging.", "At this scale, a licensed electrician is required for AC wiring in most jurisdictions."],
  },
];

export const DEEP_DIVE_MISTAKES = [
  { id: 1, severity: "danger", icon: "ri-fire-line", title: "No Class T Fuse on LiFePO4 Main Battery Cable", short: "Using an ANL or blade fuse on a lithium battery main cable.", detail: "A fully charged LiFePO4 battery can deliver 3,000–10,000A into a dead short before the BMS trips. Standard ANL fuses may not interrupt this current fast enough on the main battery cable — the fuse element can arc and weld closed. Class T fuses clear in microseconds and are the only fuse type rated for LiFePO4 fault currents on the main battery cable. Branch circuits (MPPT, DC-DC, lights) do NOT require Class T.", fix: "Install a Class T fuse (Littelfuse KLKD or equivalent) within 178–300mm of the positive terminal on every LiFePO4 battery's main cable. 178mm (7\") is the ABYC E-11 specification for marine; 300mm is the AS/NZS 3000 / NEC 310 land requirement. Size it to the cable ampacity, not the load." },
  { id: 2, severity: "danger", icon: "ri-git-merge-line", title: "Incorrect Cold Voc Calculation", short: "Undersizing the MPPT controller's input voltage rating for cold climates.", detail: "Solar panel Voc increases as temperature drops — typically by 0.3–0.4% per °C below 25°C per IEC 62548 and NEC 690.47. A 2-panel series string with 40V Voc each = 80V at STC. On a −10°C morning, that rises to ~92V. If your MPPT controller is rated for 75V input, you've just destroyed it.", fix: "Cold Voc = STC Voc × (1 + (Tmin − 25) × TempCoeff). Use the coldest temperature your panels will ever see. Add 10% margin to the result when selecting a controller. Cite IEC 62548 or NEC 690.47 in your design documentation." },
  { id: 3, severity: "danger", icon: "ri-battery-charge-line", title: "Equalisation Charge on LiFePO4", short: "Applying a lead-acid equalisation cycle to a lithium battery.", detail: "Equalisation charges apply 15.5–16V+ to lead-acid batteries to remove sulphation. LiFePO4 cells have a maximum charge voltage of 3.65V per cell (14.6V for a 4S 12V pack). Exceeding this triggers the BMS HVC cutoff — but if the BMS fails or is bypassed, cells can enter thermal runaway.", fix: "Set every charging source to LiFePO4 profile. Verify absorption voltage is 14.2–14.6V (12V system) or 28.4–29.2V (24V system). Disable equalisation completely." },
  { id: 4, severity: "danger", icon: "ri-flashlight-line", title: "Undersized Inverter Cable", short: "Running a large inverter on cable sized for the inverter's rated watts, not its actual current.", detail: "A 3000W inverter at 24V draws 125A continuous. At 12V it draws 250A. Many builders size the cable for the inverter's watt rating using a 240V assumption — completely wrong for DC. At 250A, you need 70mm² cable minimum for a 1m run.", fix: "Calculate inverter DC current: Watts ÷ Battery Voltage ÷ Inverter Efficiency. Size cable for that current. Keep the run as short as physically possible." },
  { id: 5, severity: "warning", icon: "ri-cpu-line", title: "Mismatched MPPT and Battery Voltage", short: "Connecting a 12V MPPT to a 24V battery bank (or vice versa).", detail: "MPPT controllers must be configured for the correct battery voltage. Most auto-detect on first connection — but if the battery is disconnected and reconnected, some controllers reset to 12V default. A 12V-configured MPPT connected to a 24V bank will stop charging at 14.6V, leaving the battery at ~50% SoC.", fix: "Manually set the battery voltage in the MPPT controller settings. Don't rely on auto-detect. Verify with a multimeter that the absorption voltage matches your battery spec." },
  { id: 6, severity: "warning", icon: "ri-sun-cloudy-line", title: "Using STC Wattage for Energy Calculations", short: "Assuming panels produce their rated wattage in real-world conditions.", detail: "STC assumes 1000W/m² irradiance at exactly 25°C cell temperature. In practice, cell temperatures of 55–70°C are common on a hot roof, reducing output by 12–18%. Real-world output is typically 70–80% of STC.", fix: "Multiply your panel's STC wattage by 0.75–0.80 for realistic output estimates. Use this derated figure in your daily energy calculations." },
  { id: 7, severity: "warning", icon: "ri-link-m", title: "Parallel Strings Without String Fuses", short: "Wiring 2+ solar panel strings in parallel without MC4 inline fuses.", detail: "When two or more strings are wired in parallel, a fault in one string can cause the other strings to back-feed current into the fault. NEC 690 and IEC 62548 require string fuses when the combined Isc of all other strings exceeds the cable's ampacity.", fix: "Install MC4 inline fuses on each string's positive cable when wiring 2+ strings in parallel. Use our MPPT Calculator to get the correct fuse rating." },
  { id: 8, severity: "warning", icon: "ri-temp-cold-line", title: "Ignoring Battery Temperature Derating", short: "Sizing a battery bank without accounting for cold-weather capacity loss.", detail: "LiFePO4 capacity drops significantly in cold weather: at 0°C you get ~80% of rated capacity; at −10°C, ~70%; at −20°C, ~60%. AGM is worse: −10°C delivers ~50% of rated capacity. These figures align with manufacturer datasheets (e.g. Victron LiFePO4 temperature curves) and are widely accepted across IEC 62660 and UN 38.3 testing standards.", fix: "For cold climates, multiply your required Ah by 1.25–1.5 to account for temperature derating. Consider batteries with integrated heating pads for sub-zero environments." },
  { id: 9, severity: "info", icon: "ri-route-line", title: "Shared Negative Return Path", short: "Using the vehicle chassis as the negative return for high-current DC circuits.", detail: "Chassis grounding works for low-current automotive circuits, but is unreliable for high-current off-grid systems. Chassis connections corrode, have variable resistance, and create ground loops that cause battery monitor inaccuracy.", fix: "Run a dedicated negative cable from every high-current component back to the battery negative busbar. Only use chassis ground for low-current 12V accessories." },
  { id: 10, severity: "info", icon: "ri-dashboard-3-line", title: "Shunt in the Wrong Location", short: "Installing the battery monitor shunt on the positive cable, or after loads.", detail: "A battery monitor shunt must be installed in the main negative cable, between the battery negative terminal and everything else in the system. If any load or charging source bypasses the shunt, the monitor's SoC calculation will drift over time.", fix: "Install the shunt directly on the battery negative terminal. Run all negative connections to a negative busbar on the load side of the shunt. Nothing connects to battery negative except the shunt." },
  { id: 11, severity: "warning", icon: "ri-loop-left-line", title: "Sizing Cable Before Fuse — Wrong Design Order", short: "Picking a cable first, then putting whatever fuse fits. Backwards.", detail: "The correct design order is: (1) Calculate the maximum load current Ib. (2) Size the fuse In ≥ Ib × 1.25 per NEC 210.20 / AS/NZS 3000 Cl 2.5 — this 1.25× IS the fuse sizing rule for continuous loads, not an extra safety margin. (3) Select cable with Iz ≥ In — the cable must carry at least the fuse rating. Many builders do it backwards: pick a cable, then pick a fuse that fits. That's wrong — the fuse protects the cable, so the cable must be sized FROM the fuse.", fix: "Always design in this order: Load → Fuse → Cable. The fuse rating drives the cable selection, not the other way around." },
  { id: 12, severity: "warning", icon: "ri-git-branch-line", title: "No Branch Fuse Architecture", short: "One big main fuse and no per-circuit protection.", detail: "A master battery fuse protects the main cable from catastrophic fault, but it does nothing for individual branch circuits. Each circuit (inverter, MPPT, DC-DC, fuse box feed) needs its own fuse sized to that branch cable. Without branch fuses, a fault on a 6mm² branch cable won't blow the 300A main fuse — the cable melts first. This is the most common wiring fault in DIY builds.", fix: "Install per-circuit fuses at the distribution point for every branch. Downstream fuse must trip before upstream: Id × 1.6 < Iup. Label every fuse with its circuit name and rating." },
];

// ── Design Order: Load → Fuse → Cable ──────────────────────────────────
export const DESIGN_ORDER_STEPS = [
  {
    step: "Ib",
    label: "Max Demand Current",
    color: "text-[var(--color-info)]",
    bg: "bg-[var(--color-info)]/8",
    border: "border-[var(--color-info)]/20",
    desc: "Calculate the maximum current your system will actually draw simultaneously — not what the battery CAN deliver, but what your loads WILL draw. This is Ib (design current).",
    formula: "Ib = (Peak AC watts ÷ Inverter efficiency + DC load watts) ÷ System voltage",
    example: "A 2000W inverter at 12V with 91.6% efficiency draws 182A at full nameplate. Add 15A of DC loads (fridge, lights, fans) = Ib = 197A.",
  },
  {
    step: "In",
    label: "Fuse Rating",
    color: "text-[var(--color-danger)]",
    bg: "bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]",
    border: "border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]",
    desc: "Fuse rating In must be ≥ Ib × 1.25 for continuous loads (NEC 210.20 / AS/NZS 3000 Cl 2.5). This 1.25× continuous-load factor IS the fuse sizing rule. Pick the nearest standard fuse size — you don't always have to round up.",
    formula: "In ≥ Ib × 1.25 → nearest standard size",
    example: "Ib = 197A × 1.25 = 246A minimum → nearest Class T size is 250A (1.1% below 250A, well within 5% tolerance). Cable must now carry ≥ 250A.",
  },
  {
    step: "Iz",
    label: "Cable Ampacity",
    color: "text-[var(--color-success)]",
    bg: "bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]",
    border: "border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]",
    desc: "Cable continuous ampacity Iz must be ≥ fuse rating In. Then check voltage drop at Ib. In 12V systems, voltage drop almost always governs — the cable will be larger than thermal ampacity alone requires.",
    formula: "Iz ≥ In, then Vdrop = Ib × R × 2L ÷ 1000 < 3%",
    example: "250A fuse → cable Iz ≥ 250A → 95mm² (234A rated, close) or 120mm² (264A). At 2m round-trip and 197A, 120mm² drops 0.60V (5.0% at 12V) → marginal → 150mm² drops 0.49V (4.1%) → still marginal → 185mm² for 3% compliance.",
  },
];

// ── Branch Fuse Architecture ──────────────────────────────────────────────
export const BRANCH_FUSE_ARCHITECTURE = [
  {
    level: "Master",
    location: "Battery +ve terminal",
    fuseType: "Class T (LiFePO4) / ANL (AGM)",
    purpose: "Last line of defence. Protects the main battery cable from catastrophic short-circuit. Must be within 178–300mm of battery positive.",
    sizing: "In ≥ Ib × 1.25, then cable Iz ≥ In. Every other fuse is downstream of this one.",
    icon: "ri-shield-flash-line",
    color: "text-[var(--color-danger)]",
  },
  {
    level: "Distribution",
    location: "Main busbar / distribution panel feed",
    fuseType: "ANL / MIDI / Mega",
    purpose: "Protects the main busbar feed cable. This fuse sits between the battery busbar and the distribution panel, sized for the panel's total connected load.",
    sizing: "Downstream fuses must trip first: each branch fuse × 1.6 < this fuse. Cable sized to carry at least this fuse rating.",
    icon: "ri-node-tree",
    color: "text-[var(--color-warning)]",
  },
  {
    level: "Branch",
    location: "Each circuit (inverter, MPPT, DC-DC, fuse box)",
    fuseType: "Blade / MIDI / ANL (per circuit)",
    purpose: "Protects each individual circuit's cable. If your MPPT cable shorts, only the MPPT fuse blows — the rest of the system stays live.",
    sizing: "Each fuse sized to its branch cable ampacity. Fuse must be ≤ cable rating. Cable selected for the branch's continuous load current × 1.25.",
    icon: "ri-git-branch-line",
    color: "text-[var(--color-success)]",
  },
  {
    level: "String",
    location: "Solar array parallel strings",
    fuseType: "MC4 inline fuse",
    purpose: "Required when 2+ panel strings are wired in parallel. If one string faults, the other strings can back-feed into it. Fuse each string.",
    sizing: "1.56 × Isc per string, not exceeding the panel's max series fuse rating. NEC 690.8 / IEC 62548.",
    icon: "ri-sun-line",
    color: "text-[var(--color-build)]",
  },
];
