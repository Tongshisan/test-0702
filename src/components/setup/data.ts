export type SetupId = "van" | "rv" | "cabin" | "marine" | "shed" | "ute" | "camper_trailer" | "caravan" | "motorhome" | "slide_on";
export type VoltageOption = "12V" | "24V";

export function voltageToNumber(v: VoltageOption): number {
  return parseInt(v, 10);
}

export function numberToVoltage(v: number): VoltageOption {
  return `${v}V` as VoltageOption;
}

export interface ChargingOption {
  id: string;
  icon: string;
  label: string;
  desc: string;
  common: boolean;
}

export interface MountType {
  id: string;
  label: string;
}

export interface SeasonProfile {
  id: string;
  season: string;
  icon: string;
  sunHoursBase: number;
  sunHoursMin: number;
  sunHoursMax: number;
  color: string;
  notes: string;
}

export interface SetupType {
  id: SetupId;
  label: string;
  icon: string;
  tagline: string;
  color: string;
  image: string;
  overview: string;
  voltageOptions: VoltageOption[];
  defaultVoltage: VoltageOption;
  voltageNote?: string;
  batteryChemistry: string;
  typicalCapacity: string;
  chargingOptions: ChargingOption[];
  mountTypes: MountType[];
  defaultMount: string;
  defaultTilt: number;
  defaultRoofDirection: number;
  panelTilt: string;
  panelAzimuth: string;
  shadeRisk: string;
  panelNotes: string;
  seasons: SeasonProfile[];
  keyConsiderations: string[];
  typicalLoads: { icon: string; label: string; watts: string }[];
}

export const SETUPS: SetupType[] = [
  {
    id: "ute",
    label: "Pickup / Ute / Van",
    icon: "ri-truck-line",
    tagline: "Workhorse to weekender \u2014 tools by day, campfire by night",
    color: "#dc2626",
    image: "https://readdy.ai/api/search-image?query=rugged%20dual-cab%20ute%20pickup%20truck%20with%20canopy%20and%20rooftop%20solar%20panels%20parked%20on%20a%20remote%20dirt%20track%20in%20the%20Australian%20outback%2C%20red%20dust%2C%20dry%20scrub%2C%20dramatic%20wide%20sky%2C%204x4%20adventure%20setup%2C%20photorealistic%2C%20golden%20afternoon%20light%2C%20wide%20angle&width=800&height=500&seq=setup-ute-01&orientation=landscape",
    overview: "The pickup/ute/van build is the ultimate dual-purpose system \u2014 powering trade tools and air compressors during the week, then switching to camping, fishing, and 4WD adventure on weekends. You need serious power delivery for high-draw tools (angle grinders, impact drivers, compressors) and reliable overnight capacity for a fridge, lights, and coffee machine. A 24V system is strongly recommended \u2014 the high current demands of trade tools make 12V cable sizing painful. A DC-DC charger keeps the aux battery topped up from the alternator while driving to site. Rooftop solar on the canopy or tray handles stationary days. A quality inverter-charger sized for compressor surge is the heart of the system.",
    voltageOptions: ["12V", "24V"],
    defaultVoltage: "24V",
    voltageNote: "24V strongly recommended \u2014 trade tools and compressors draw high current. 24V halves cable sizing vs 12V for the same power output.",
    batteryChemistry: "LiFePO\u2084 strongly recommended \u2014 handles high discharge rates for power tools without voltage sag",
    typicalCapacity: "100\u2013300Ah (24V) \u00b7 2.4\u20137.2kWh",
    chargingOptions: [
      { id: "b2b", icon: "ri-refresh-line", label: "DC-DC Charger (B2B)", desc: "Charges aux battery from alternator while driving to site. Essential for LiFePO\u2084 \u2014 never direct connect.", common: true },
      { id: "solar-canopy", icon: "ri-sun-line", label: "Canopy / Tray Solar", desc: "Panels on the canopy roof or tray rack. 200\u2013400W typical. Flat mount or slight tilt.", common: true },
      { id: "shore", icon: "ri-plug-2-line", label: "Shore Power / AC Charger", desc: "Plug into workshop or campsite power. Inverter-charger handles both AC supply and battery charging.", common: false },
      { id: "portable", icon: "ri-flashlight-line", label: "Portable Solar Blanket", desc: "Deploy at camp for extra harvest. Folds away in the canopy when driving.", common: false },
    ],
    mountTypes: [
      { id: "canopy-flat", label: "Canopy Roof (Flat)" },
      { id: "tray-rack", label: "Tray Rack Mount" },
      { id: "portable", label: "Portable / Foldable" },
    ],
    defaultMount: "bracket",
    defaultTilt: 0,
    defaultRoofDirection: 0,
    panelTilt: "0\u201310\u00b0 (flat or slight tilt) \u2014 limited by canopy profile and clearance",
    panelAzimuth: "Fixed to vehicle orientation \u2014 varies constantly while driving and at work sites",
    shadeRisk: "Medium \u2014 work sites, trees, buildings. Panels often shaded by canopy structure itself.",
    panelNotes: "Canopy roofs are typically aluminium \u2014 panels mount well with standard brackets. Leave 30\u201350mm clearance underneath for airflow. Panels lose ~0.4% output per 1\u00b0C above 25\u00b0C (77\u00b0F) \u2014 a panel on a hot aluminium canopy in summer can hit 70\u00b0C, losing 18% output before any other losses. Use MPPT not PWM \u2014 the efficiency gain matters when roof space is limited. Consider a tilt kit for weekend camp use to boost stationary yield.",
    seasons: [
      { id: "summer", season: "Summer", icon: "ri-sun-fill", sunHoursBase: 6.5, sunHoursMin: 5, sunHoursMax: 8, color: "#f97316", notes: "Peak yield. High ambient temps \u2014 compressor and fridge loads increase. Canopy gets very hot." },
      { id: "autumn", season: "Autumn", icon: "ri-leaf-line", sunHoursBase: 4.5, sunHoursMin: 3.5, sunHoursMax: 5.5, color: "#eab308", notes: "Good yield. Ideal for 4WD trips and fishing. Alternator charging covers shorter days." },
      { id: "winter", season: "Winter", icon: "ri-snowy-line", sunHoursBase: 2.5, sunHoursMin: 1.5, sunHoursMax: 3.5, color: "#38bdf8", notes: "Driving to work sites keeps battery topped up. Weekend camping needs careful load management." },
      { id: "spring", season: "Spring", icon: "ri-plant-line", sunHoursBase: 5.5, sunHoursMin: 4.5, sunHoursMax: 6.5, color: "#22c55e", notes: "Excellent for camping and fishing trips. Good solar yield with mild temperatures." },
    ],
    keyConsiderations: [
      "Size inverter for compressor surge \u2014 3\u20135\u00d7 running watts on startup",
      "24V system strongly recommended \u2014 halves cable current for high-draw tools",
      "DC-DC charger is essential \u2014 never direct-connect LiFePO\u2084 to alternator",
      "Fuse within 150mm of every battery positive terminal \u2014 no exceptions",
      "Canopy ventilation \u2014 batteries and inverters need airflow in enclosed spaces",
      "Dual-use design \u2014 size for weekday tool loads, verify weekend camping loads fit too",
    ],
    typicalLoads: [
      { icon: "ri-tools-line", label: "Air Compressor (240V)", watts: "1500\u20132200W surge" },
      { icon: "ri-hammer-line", label: "Angle Grinder / Drill (240V)", watts: "700\u20132000W" },
      { icon: "ri-battery-charge-line", label: "Tool Battery Chargers \u00d74", watts: "400\u2013800W" },
      { icon: "ri-temp-cold-line", label: "12V/24V Compressor Fridge (50L)", watts: "50W avg \u00b7 24h" },
      { icon: "ri-lightbulb-line", label: "LED Work Lights / Camp Lights", watts: "30\u2013100W" },
      { icon: "ri-flashlight-line", label: "LED Spotlights (hunting/fishing)", watts: "50\u2013200W" },
      { icon: "ri-cup-line", label: "Coffee Machine (240V)", watts: "1000\u20131500W \u00b7 10min" },
      { icon: "ri-water-flash-line", label: "12V Water Pump / Shower", watts: "80W \u00b7 10% duty" },
      { icon: "ri-smartphone-line", label: "USB Charging / Comms", watts: "30W \u00b7 8h/day" },
      { icon: "ri-signal-tower-line", label: "UHF Radio / GPS / Comms", watts: "15\u201340W" },
    ],
  },
  {
    id: "van",
    label: "Van / Campervan",
    icon: "ri-car-line",
    tagline: "Mobile freedom \u2014 compact, efficient, always moving",
    color: "#f97316",
    image: "https://readdy.ai/api/search-image?query=modern%20campervan%20conversion%20interior%20with%20solar%20panels%20on%20roof%2C%20cozy%20living%20space%20with%20wooden%20panels%2C%20warm%20lighting%2C%20compact%20kitchen%20setup%2C%20minimalist%20design%2C%20parked%20in%20scenic%20mountain%20location%20at%20golden%20hour%2C%20photorealistic&width=800&height=500&seq=setup-van-01&orientation=landscape",
    overview: "Van builds are all about maximising usable energy in a tight space. You\u2019re typically running 12V DC loads directly \u2014 fridge, lighting, fans, USB charging \u2014 with a small 1000\u20132000W inverter for laptops and AC devices. A DC-DC (B2B) charger is essential to top up from the alternator while driving without damaging your starter battery. Rooftop solar (200\u2013400W is typical on a standard van roof) handles stationary days. Most builds run a single 100\u2013200Ah LiFePO\u2084 battery, though twin-battery setups are common for full-time van life. Shore power via a small AC charger rounds out the system for campsite nights. Weight and roof space are your biggest constraints.",
    voltageOptions: ["12V", "24V"],
    defaultVoltage: "12V",
    voltageNote: "12V is standard for vans \u2014 most 12V appliances work natively. 24V suits larger builds with longer cable runs.",
    batteryChemistry: "LiFePO\u2084 strongly recommended \u2014 weight savings and full usable capacity matter in a van",
    typicalCapacity: "100\u2013300Ah (12V) \u00b7 1.2\u20133.6kWh",
    chargingOptions: [
      { id: "b2b", icon: "ri-refresh-line", label: "DC-DC Charger (B2B)", desc: "Charges aux battery from alternator while driving. Isolates starter battery. Essential for LiFePO\u2084.", common: true },
      { id: "solar-roof", icon: "ri-sun-line", label: "Rooftop Solar", desc: "Flat-mounted on van roof. Limited by roof area \u2014 typically 200\u2013400W max on a standard van.", common: true },
      { id: "shore", icon: "ri-plug-2-line", label: "Shore Power / AC Charger", desc: "Plug into campsite power or home garage. Great for top-ups when stationary.", common: false },
      { id: "portable", icon: "ri-flashlight-line", label: "Solar Blanket / Portable", desc: "Foldable panels deployed when parked. Adds flexibility when roof space is maxed out.", common: false },
    ],
    mountTypes: [
      { id: "flush-roof", label: "Flush Roof Mount" },
      { id: "tilt-rack", label: "Tilting Roof Rack" },
      { id: "portable", label: "Portable / Foldable" },
    ],
    defaultMount: "bracket",
    defaultTilt: 0,
    defaultRoofDirection: 0,
    panelTilt: "0\u201315\u00b0 (flat or slight tilt) \u2014 limited by roof profile",
    panelAzimuth: "Fixed to vehicle orientation \u2014 varies constantly while driving",
    shadeRisk: "High \u2014 trees, buildings, other vehicles. Shade-tolerant panels (half-cut, MWT) recommended.",
    panelNotes: "Flat roof mounting is standard for vans. Leave at least 30\u201350mm (1\u20132\") clearance underneath panels for airflow \u2014 panels run cooler and produce more power. Solar panels lose roughly 0.4% output for every 1\u00b0C above 25\u00b0C (77\u00b0F) \u2014 a panel sitting at 65\u00b0C on a hot summer day is already losing 16% of its rated output before shade or wiring losses are factored in. Use MPPT not PWM \u2014 the efficiency gain matters more in a space-constrained system.",
    seasons: [
      { id: "summer", season: "Summer", icon: "ri-sun-fill", sunHoursBase: 6, sunHoursMin: 5, sunHoursMax: 7, color: "#f97316", notes: "Peak yield. Roof gets hot \u2014 high ambient temp derating applies to wire sizing." },
      { id: "autumn", season: "Autumn", icon: "ri-leaf-line", sunHoursBase: 4, sunHoursMin: 3, sunHoursMax: 5, color: "#eab308", notes: "Good yield in most regions. Start planning for shorter days." },
      { id: "winter", season: "Winter", icon: "ri-snowy-line", sunHoursBase: 2, sunHoursMin: 1, sunHoursMax: 3, color: "#38bdf8", notes: "Driving becomes critical for charging. DC-DC charger earns its keep here." },
      { id: "spring", season: "Spring", icon: "ri-plant-line", sunHoursBase: 5, sunHoursMin: 4, sunHoursMax: 6, color: "#22c55e", notes: "Recovering yield. Good time to test your system before summer travel." },
    ],
    keyConsiderations: [
      "Weight budget \u2014 LiFePO\u2084 saves 50\u201360% vs AGM for same capacity",
      "Roof space limits total panel wattage \u2014 plan loads accordingly",
      "Alternator protection \u2014 always use a DC-DC charger, never direct connect",
      "Ventilation \u2014 batteries and inverters need airflow even in tight builds",
      "Fuse within 150mm of every battery positive terminal",
      "Marine-grade tinned copper cable recommended for humid environments",
    ],
    typicalLoads: [
      { icon: "ri-temp-cold-line", label: "12V Compressor Fridge (40L)", watts: "45W avg \u00b7 24h" },
      { icon: "ri-lightbulb-line", label: "LED Strip Lights \u00d72", watts: "12W \u00b7 4h/day" },
      { icon: "ri-temp-hot-line", label: "Roof Vent Fan", watts: "25W \u00b7 8h/day" },
      { icon: "ri-computer-line", label: "Laptop (12V adapter)", watts: "65W \u00b7 4h/day" },
      { icon: "ri-signal-tower-line", label: "4G/5G Mobile Router", watts: "15W \u00b7 16h/day" },
      { icon: "ri-water-flash-line", label: "12V Pressure Water Pump", watts: "80W \u00b7 10% duty" },
      { icon: "ri-smartphone-line", label: "USB Device Charging \u00d72", watts: "20W \u00b7 3h/day" },
      { icon: "ri-fire-line", label: "Induction Cooktop (AC)", watts: "2000W \u00b7 20min/day" },
      { icon: "ri-cup-line", label: "Coffee Machine (AC)", watts: "1000W \u00b7 12min/day" },
      { icon: "ri-wifi-line", label: "Starlink Satellite Internet", watts: "65W avg \u00b7 12h/day" },
    ],
  },
  {
    id: "rv",
    label: "RV / Motorhome",
    icon: "ri-caravan-line",
    tagline: "Home on wheels \u2014 bigger system, more comfort",
    color: "#eab308",
    image: "https://readdy.ai/api/search-image?query=large%20modern%20motorhome%20RV%20parked%20in%20scenic%20desert%20landscape%20with%20solar%20panels%20on%20roof%2C%20dramatic%20sunset%20sky%2C%20luxury%20camping%20setup%2C%20photorealistic%20wide%20angle%20shot&width=800&height=500&seq=setup-rv-01&orientation=landscape",
    overview: "RVs have more roof space, more loads, and typically a larger battery bank than vans. You\u2019re running a mix of 12V DC loads (fridge, lighting, water pump) and 240V AC loads (air conditioner, microwave, induction cooktop) via an inverter-charger. A 400\u20131200W rooftop solar array is common, paired with a DC-DC charger to harvest from the chassis alternator while driving. Shore power at caravan parks feeds the inverter-charger directly. Battery banks of 200\u2013400Ah LiFePO\u2084 are typical, with a generator as backup for extended off-grid stays or high AC demand. The system needs to handle both stationary and travelling scenarios.",
    voltageOptions: ["12V", "24V"],
    defaultVoltage: "12V",
    voltageNote: "12V is most common for smaller RVs. 24V is worth considering for larger banks (400Ah+) \u2014 halves cable current and reduces losses.",
    batteryChemistry: "LiFePO\u2084 preferred for full-time travellers. AGM still common in part-time use RVs.",
    typicalCapacity: "200\u2013600Ah (12V) \u00b7 2.4\u20137.2kWh",
    chargingOptions: [
      { id: "b2b", icon: "ri-refresh-line", label: "DC-DC Charger (B2B)", desc: "Charges house battery from chassis alternator while driving. Size to alternator output.", common: true },
      { id: "solar-roof", icon: "ri-sun-line", label: "Rooftop Solar", desc: "Larger roof area allows 400\u20131200W. Series-parallel arrays common. MPPT essential.", common: true },
      { id: "shore", icon: "ri-plug-2-line", label: "Shore Power / Inverter-Charger", desc: "Plug into 240V at caravan parks. Inverter-charger handles both AC supply and battery charging.", common: true },
      { id: "generator", icon: "ri-gas-station-line", label: "Generator", desc: "Backup for extended off-grid stays or high AC demand. Feeds inverter-charger.", common: false },
    ],
    mountTypes: [
      { id: "flush-roof", label: "Flush Roof Mount" },
      { id: "tilt-rack", label: "Tilting Roof Rack" },
      { id: "awning-portable", label: "Awning-Mounted Portable" },
    ],
    defaultMount: "bracket",
    defaultTilt: 0,
    defaultRoofDirection: 0,
    panelTilt: "0\u201320\u00b0 fixed, or adjustable tilt rack for stationary use",
    panelAzimuth: "Fixed to vehicle when driving. Manually orient when parked for best yield.",
    shadeRisk: "Medium \u2014 roof is higher than a van, less tree shade. Air con unit and vents create partial shade.",
    panelNotes: "RV roofs are often aluminium or fibreglass \u2014 ensure mounting brackets are sealed to prevent leaks. Maintain a 2\u20133\" (50\u201375mm) gap under panels for cooling airflow. Panels lose ~0.4% output per 1\u00b0C above 25\u00b0C (77\u00b0F) \u2014 a flush-mounted panel on a hot RV roof can hit 75\u00b0C, costing you 20% output before anything else. Shade from roof-mounted AC units is a common issue \u2014 plan panel layout around them carefully.",
    seasons: [
      { id: "summer", season: "Summer", icon: "ri-sun-fill", sunHoursBase: 6.5, sunHoursMin: 5, sunHoursMax: 8, color: "#f97316", notes: "High yield. AC loads increase significantly \u2014 size inverter and battery for peak demand." },
      { id: "autumn", season: "Autumn", icon: "ri-leaf-line", sunHoursBase: 4, sunHoursMin: 3, sunHoursMax: 5, color: "#eab308", notes: "Good balance. Heating loads start to appear in cooler regions." },
      { id: "winter", season: "Winter", icon: "ri-snowy-line", sunHoursBase: 3, sunHoursMin: 2, sunHoursMax: 4, color: "#38bdf8", notes: "Shore power or generator becomes important. Heating loads dominate." },
      { id: "spring", season: "Spring", icon: "ri-plant-line", sunHoursBase: 5, sunHoursMin: 4, sunHoursMax: 6, color: "#22c55e", notes: "Ideal travel season. System should be well-balanced for this window." },
    ],
    keyConsiderations: [
      "Inverter-charger is the heart of the system \u2014 size it for peak AC load",
      "Shore power inlet needs correct RCD/GFCI protection",
      "Battery bank location \u2014 weight distribution matters for vehicle handling",
      "Roof AC unit creates shade \u2014 map panel layout around it",
      "Consider 24V system for larger banks \u2014 halves cable current, reduces losses",
      "Generator integration \u2014 ensure transfer switch or inverter-charger handles switchover",
    ],
    typicalLoads: [
      { icon: "ri-temp-cold-line", label: "12V Compressor Fridge (60L)", watts: "55W avg \u00b7 24h" },
      { icon: "ri-lightbulb-line", label: "LED Lighting (interior)", watts: "30W \u00b7 5h/day" },
      { icon: "ri-tv-line", label: "TV / Entertainment", watts: "80W \u00b7 4h/day" },
      { icon: "ri-computer-line", label: "Laptops / Devices", watts: "130W \u00b7 4h/day" },
      { icon: "ri-signal-tower-line", label: "4G/5G Mobile Router", watts: "15W \u00b7 16h/day" },
      { icon: "ri-water-flash-line", label: "Water Pump + Hot Water", watts: "100\u20131200W" },
      { icon: "ri-temp-hot-line", label: "Rooftop Air Conditioner", watts: "1000W \u00b7 2\u20134h/day" },
      { icon: "ri-fire-line", label: "Induction Cooktop (AC)", watts: "2000W \u00b7 30min/day" },
      { icon: "ri-cup-line", label: "Coffee Machine (AC)", watts: "1000W \u00b7 12min/day" },
      { icon: "ri-wifi-line", label: "Starlink Satellite Internet", watts: "65W avg \u00b7 12h/day" },
    ],
  },
  {
    id: "marine",
    label: "Boat / Marine",
    icon: "ri-ship-line",
    tagline: "Life on the water \u2014 ABYC standards, salt-proof everything",
    color: "#38bdf8",
    image: "https://readdy.ai/api/search-image?query=sailing%20yacht%20anchored%20in%20tropical%20turquoise%20bay%20with%20solar%20panels%20mounted%20on%20bimini%20and%20deck%2C%20clear%20blue%20sky%2C%20tropical%20island%20backdrop%2C%20luxury%20sailing%20lifestyle%2C%20photorealistic%20wide%20angle&width=800&height=500&seq=setup-marine-01&orientation=landscape",
    overview: "Marine systems operate in the harshest electrical environment \u2014 salt air, vibration, moisture, and constant motion. ABYC E-11 is the governing standard and every component must be marine-rated. Tinned copper cable is mandatory throughout. A typical cruising boat runs 12V DC for navigation electronics, fridge, lighting, and watermaker, with a 1000\u20132000W inverter for AC appliances at anchor. Solar panels on the bimini or stern arch (100\u2013400W) provide passive charging, while the engine alternator with a smart regulator or DC-DC charger handles bulk charging underway. Wind generators and tow hydro generators are popular additions for offshore passages. Battery banks of 200\u2013400Ah AGM or LiFePO\u2084 are typical, sized for 3\u20135 days at anchor without motoring.",
    voltageOptions: ["12V", "24V"],
    defaultVoltage: "12V",
    voltageNote: "12V is standard for most boats. 24V suits larger vessels with significant DC loads \u2014 reduces cable weight which matters on a boat.",
    batteryChemistry: "AGM still common for budget builds. LiFePO\u2084 increasingly popular \u2014 weight savings are significant on a boat.",
    typicalCapacity: "200\u2013600Ah (12V) \u00b7 2.4\u20137.2kWh",
    chargingOptions: [
      { id: "solar-bimini", icon: "ri-sun-line", label: "Bimini / Arch Solar", desc: "Mounted on bimini top or stern arch. Flexible panels for curved surfaces. Shade from sails is a major issue.", common: true },
      { id: "alternator", icon: "ri-refresh-line", label: "Alternator + Smart Regulator", desc: "Engine alternator charges house bank while motoring. Smart regulator essential for LiFePO\u2084.", common: true },
      { id: "wind", icon: "ri-windy-line", label: "Wind Turbine", desc: "Effective at anchor in windy anchorages. 200\u2013400W typical. Consider noise for nearby boats.", common: false },
      { id: "hydro-tow", icon: "ri-water-flash-line", label: "Hydro Generator (tow)", desc: "Towed behind the boat while sailing. Generates 100\u2013400W at hull speed. Excellent for offshore passages.", common: false },
    ],
    mountTypes: [
      { id: "bimini", label: "Bimini-Mounted" },
      { id: "stern-arch", label: "Stern Arch" },
      { id: "deck-fixed", label: "Deck-Mounted Fixed" },
      { id: "flexible", label: "Flexible Panels (curved surfaces)" },
    ],
    defaultMount: "bimini",
    defaultTilt: 0,
    defaultRoofDirection: 0,
    panelTilt: "0\u201315\u00b0 \u2014 limited by bimini/arch geometry. Rarely optimal.",
    panelAzimuth: "Constantly changing as boat swings at anchor or changes course",
    shadeRisk: "Very high \u2014 sails, mast, boom, rigging all cast shade. MPPT with shade tolerance essential.",
    panelNotes: "Marine panels are typically flush or near-flat on biminis and arches. Airflow under panels is critical \u2014 salt-laden air traps heat fast. Leave 1.5\u20132.5\" (40\u201360mm) clearance and use stainless standoffs. Panels lose ~0.4% output per 1\u00b0C above 25\u00b0C (77\u00b0F). Flexible panels bonded directly to surfaces routinely hit 75\u201380\u00b0C, losing 20%+ output compared to raised rigid panels.",
    seasons: [
      { id: "summer", season: "Summer", icon: "ri-sun-fill", sunHoursBase: 6.5, sunHoursMin: 5, sunHoursMax: 8, color: "#f97316", notes: "Peak yield. High UV \u2014 check panel and cable UV ratings. Cooling loads increase." },
      { id: "autumn", season: "Autumn", icon: "ri-leaf-line", sunHoursBase: 4, sunHoursMin: 3, sunHoursMax: 5, color: "#eab308", notes: "Good yield in tropical regions. Motoring more in variable winds helps charging." },
      { id: "winter", season: "Winter", icon: "ri-snowy-line", sunHoursBase: 3, sunHoursMin: 2, sunHoursMax: 4, color: "#38bdf8", notes: "Most cruisers head to warmer latitudes. Shore power at marinas becomes important." },
      { id: "spring", season: "Spring", icon: "ri-plant-line", sunHoursBase: 5, sunHoursMin: 4, sunHoursMax: 6, color: "#22c55e", notes: "Preparing for the season. Service all connections \u2014 salt corrosion check essential." },
    ],
    keyConsiderations: [
      "ABYC E-11 compliance \u2014 use the marine ampacity table, not standard NEC/AS values",
      "Tinned copper cable only \u2014 bare copper corrodes rapidly in salt air",
      "All connections must be waterproof \u2014 heat-shrink solder connectors or marine-grade terminals",
      "Fuse within 7 inches (178mm) of battery positive \u2014 ABYC E-11 requirement",
      "Bilge pump circuit must be always-on \u2014 never fused through a switch",
      "Shore power inlet must have galvanic isolator to prevent electrolytic corrosion",
    ],
    typicalLoads: [
      { icon: "ri-temp-cold-line", label: "12V Fridge / Freezer", watts: "30\u201380W avg" },
      { icon: "ri-compass-3-line", label: "Navigation Electronics", watts: "50\u2013150W" },
      { icon: "ri-lightbulb-line", label: "LED Cabin Lighting", watts: "10\u201340W" },
      { icon: "ri-water-flash-line", label: "Watermaker (12V)", watts: "60\u2013120W" },
      { icon: "ri-anchor-line", label: "Windlass (anchor)", watts: "1000\u20132000W peak" },
      { icon: "ri-wifi-line", label: "Comms / Satellite", watts: "20\u201380W" },
    ],
  },
  {
    id: "shed",
    label: "Shed / Workshop",
    icon: "ri-tools-line",
    tagline: "Off-grid power where the grid doesn\u2019t reach",
    color: "#a78bfa",
    image: "https://readdy.ai/api/search-image?query=modern%20workshop%20shed%20with%20solar%20panels%20on%20metal%20roof%2C%20rural%20property%20setting%2C%20tools%20and%20workbench%20visible%20through%20open%20door%2C%20late%20afternoon%20golden%20light%2C%20photorealistic&width=800&height=500&seq=setup-shed-01&orientation=landscape",
    overview: "Shed and workshop systems are fixed installations that need to power tools, lighting, and sometimes EV charging. A roof-mounted solar array (500W\u20132kW is typical on a metal shed roof) feeds a battery bank through an MPPT controller. An inverter-charger provides 240V AC for power tools \u2014 but it must be sized for surge current, not just continuous load, since angle grinders and compressors draw 3\u20135\u00d7 their rated wattage on startup. Battery banks of 100\u2013400Ah are common, with a generator as backup for heavy tool days or extended cloudy periods. The system is simpler than a cabin but the intermittent high-peak loads make inverter and cable sizing critical.",
    voltageOptions: ["12V", "24V"],
    defaultVoltage: "12V",
    voltageNote: "12V works for small sheds. 24V is better for larger tool loads \u2014 reduces cable sizing requirements significantly.",
    batteryChemistry: "AGM is cost-effective for part-time use. LiFePO\u2084 for daily-use workshops.",
    typicalCapacity: "100\u2013400Ah (12V) \u00b7 1.2\u201320kWh",
    chargingOptions: [
      { id: "solar-roof", icon: "ri-sun-line", label: "Roof-Mounted Solar", desc: "Metal shed roofs are ideal for solar \u2014 large flat area, good orientation possible.", common: true },
      { id: "grid", icon: "ri-plug-2-line", label: "Grid Top-Up (if available)", desc: "Some sheds have limited grid access \u2014 use it to top up batteries when solar is low.", common: false },
      { id: "generator", icon: "ri-gas-station-line", label: "Generator", desc: "For high-demand tools or extended cloudy periods. Size to your largest tool load.", common: true },
      { id: "inverter-charger", icon: "ri-flashlight-line", label: "Inverter-Charger", desc: "Manages solar, generator, and grid inputs. Provides 240V AC for tools.", common: true },
    ],
    mountTypes: [
      { id: "roof-fixed", label: "Roof-Mounted Fixed" },
      { id: "ground-fixed", label: "Ground-Mounted Fixed" },
    ],
    defaultMount: "bracket",
    defaultTilt: 30,
    defaultRoofDirection: 0,
    panelTilt: "Latitude \u00b1 5\u00b0 \u2014 optimise for year-round use",
    panelAzimuth: "True North (SH) or True South (NH) \u2014 fixed to shed roof orientation",
    shadeRisk: "Low to medium \u2014 trees and neighbouring structures. Roof orientation may not be ideal.",
    panelNotes: "Shed metal roofs get extremely hot \u2014 panels mounted flush on steel roofing can exceed 185\u00b0F (85\u00b0C) on a summer day. At that temperature you\u2019re losing over 24% output from heat alone (~0.4% per 1\u00b0C above 25\u00b0C/77\u00b0F). Use standoff brackets to create at least 3\u20134\" (75\u2013100mm) of airflow gap underneath. A 20\u201330\u00b0 deviation from true south costs only 5\u201310% yield \u2014 don\u2019t let imperfect orientation stop you.",
    seasons: [
      { id: "summer", season: "Summer", icon: "ri-sun-fill", sunHoursBase: 7, sunHoursMin: 6, sunHoursMax: 8, color: "#f97316", notes: "Excellent yield. Metal roof gets very hot \u2014 check panel temperature derating." },
      { id: "autumn", season: "Autumn", icon: "ri-leaf-line", sunHoursBase: 4.5, sunHoursMin: 4, sunHoursMax: 5, color: "#eab308", notes: "Good yield. Ideal for most workshop use patterns." },
      { id: "winter", season: "Winter", icon: "ri-snowy-line", sunHoursBase: 3, sunHoursMin: 2, sunHoursMax: 4, color: "#38bdf8", notes: "Generator use increases. Snow load on panels is a structural consideration." },
      { id: "spring", season: "Spring", icon: "ri-plant-line", sunHoursBase: 6, sunHoursMin: 5, sunHoursMax: 7, color: "#22c55e", notes: "Good yield. Check all connections after winter." },
    ],
    keyConsiderations: [
      "Surge current \u2014 angle grinders and compressors draw 3\u20135\u00d7 rated current on startup",
      "Inverter must be sized for peak surge, not just continuous load",
      "Earthing \u2014 metal shed structure must be properly earthed",
      "Cable runs from roof to battery can be long \u2014 voltage drop matters",
      "Tool loads are intermittent \u2014 battery can recover between uses",
      "Consider 24V for larger systems \u2014 significantly reduces cable sizing requirements",
    ],
    typicalLoads: [
      { icon: "ri-tools-line", label: "Angle Grinder", watts: "700\u20132000W" },
      { icon: "ri-hammer-line", label: "Air Compressor", watts: "750\u20132200W" },
      { icon: "ri-lightbulb-line", label: "Workshop Lighting", watts: "50\u2013200W" },
      { icon: "ri-computer-line", label: "Computer / Radio", watts: "50\u2013150W" },
      { icon: "ri-battery-charge-line", label: "Battery Chargers", watts: "100\u2013500W" },
      { icon: "ri-flashlight-line", label: "Welder (small)", watts: "2000\u20135000W" },
    ],
  },
  {
    id: "cabin",
    label: "Off-Grid Cabin",
    icon: "ri-home-3-line",
    tagline: "Fixed installation \u2014 full home comfort, no grid",
    color: "#22c55e",
    image: "https://readdy.ai/api/search-image?query=beautiful%20off-grid%20cabin%20in%20forest%20clearing%20with%20large%20solar%20panel%20array%20on%20south-facing%20roof%2C%20mountain%20backdrop%2C%20rustic%20modern%20architecture%2C%20warm%20interior%20lights%20visible%20through%20windows%2C%20dusk%20lighting%2C%20photorealistic&width=800&height=500&seq=setup-cabin-01&orientation=landscape",
    overview: "Cabin systems are fixed installations designed for long-term reliability. You have full control over panel orientation and tilt \u2014 optimise for your latitude and worst-case season. A 1\u20135kW solar array feeds a large battery bank (400Ah\u20131000Ah at 24V is typical) through an MPPT charge controller. An inverter-charger (Victron MultiPlus or similar) runs the full 240V AC household \u2014 fridge, lighting, water pump, washing machine. A petrol or diesel generator provides backup during extended low-sun periods, often with auto-start integration. Wind or micro-hydro can supplement solar where the resource exists. The system is designed for 3\u20135 days of autonomy without any charging input.",
    voltageOptions: ["12V", "24V"],
    defaultVoltage: "24V",
    voltageNote: "24V is recommended for most cabins \u2014 reduces cable losses on longer runs.",
    batteryChemistry: "LiFePO\u2084 for full-time use. AGM for seasonal/part-time cabins where cost matters more.",
    typicalCapacity: "400Ah\u20131000Ah (24V) \u00b7 10\u201350kWh",
    chargingOptions: [
      { id: "solar-fixed", icon: "ri-sun-line", label: "Fixed Rooftop / Ground Solar", desc: "Optimally tilted and oriented. Largest array of any setup type \u2014 1\u20135kW common.", common: true },
      { id: "inverter-charger", icon: "ri-flashlight-line", label: "Inverter-Charger", desc: "Manages battery charging from solar and generator. Provides 240V AC to the cabin.", common: true },
      { id: "generator", icon: "ri-gas-station-line", label: "Generator (Backup)", desc: "Petrol or diesel backup for extended low-sun periods. Auto-start inverter-chargers available.", common: true },
      { id: "wind", icon: "ri-windy-line", label: "Wind Turbine", desc: "Effective in exposed locations with consistent wind. 400\u20131000W turbines can provide night-time charging.", common: false },
      { id: "hydro", icon: "ri-water-flash-line", label: "Micro-Hydro (if available)", desc: "Stream or creek on property? Micro-hydro provides 24/7 baseload \u2014 transforms system economics.", common: false },
    ],
    mountTypes: [
      { id: "roof-fixed", label: "Roof-Mounted Fixed" },
      { id: "ground-fixed", label: "Ground-Mounted Fixed" },
      { id: "ground-tracking", label: "Ground-Mounted Tracking" },
    ],
    defaultMount: "elevated",
    defaultTilt: 35,
    defaultRoofDirection: 0,
    panelTilt: "Latitude \u00b1 10\u00b0 \u2014 optimise for worst-case winter sun angle",
    panelAzimuth: "True North (Southern Hemisphere) or True South (Northern Hemisphere) \u2014 fixed permanently",
    shadeRisk: "Low if sited correctly. Avoid trees to the north/south. Morning/evening shade from terrain is common.",
    panelNotes: "Tilt angle matters most here. A cabin at 35\u00b0 latitude should mount panels at 35\u201345\u00b0 tilt \u2014 every degree counts for winter yield. Always leave 4\u20136\" (100\u2013150mm) clearance under roof-mounted panels for airflow. Panels lose ~0.4% output per 1\u00b0C above 25\u00b0C (77\u00b0F) \u2014 a panel at 70\u00b0C is losing 18% before any other losses. Ground mounts allow easy cleaning, optimal angle, and better natural cooling \u2014 worth the extra cost.",
    seasons: [
      { id: "summer", season: "Summer", icon: "ri-sun-fill", sunHoursBase: 7.5, sunHoursMin: 6, sunHoursMax: 9, color: "#f97316", notes: "Excellent yield. Battery may reach full charge by midday \u2014 consider dump loads or water heating." },
      { id: "autumn", season: "Autumn", icon: "ri-leaf-line", sunHoursBase: 5, sunHoursMin: 4, sunHoursMax: 6, color: "#eab308", notes: "Good yield. Start monitoring battery state of charge more closely." },
      { id: "winter", season: "Winter", icon: "ri-snowy-line", sunHoursBase: 3.5, sunHoursMin: 2, sunHoursMax: 5, color: "#38bdf8", notes: "Design your system for this season. Generator runtime increases. Snow on panels is a real issue at altitude." },
      { id: "spring", season: "Spring", icon: "ri-plant-line", sunHoursBase: 6, sunHoursMin: 5, sunHoursMax: 7, color: "#22c55e", notes: "Recovering yield. Good time to service batteries and check connections." },
    ],
    keyConsiderations: [
      "Design for worst-case winter sun hours at your latitude",
      "24V system recommended \u2014 reduces cable losses on longer runs significantly",
      "Battery bank sizing \u2014 aim for 3\u20135 days autonomy without solar",
      "Generator auto-start integration \u2014 Victron MultiPlus handles this natively",
      "Earthing and lightning protection \u2014 critical for fixed installations",
      "Cable runs can be long \u2014 voltage drop calculation is essential",
    ],
    typicalLoads: [
      { icon: "ri-fridge-line", label: "Refrigerator (240V)", watts: "100\u2013200W avg" },
      { icon: "ri-temp-hot-line", label: "Electric Hot Water (heat pump)", watts: "500\u20131000W" },
      { icon: "ri-lightbulb-line", label: "LED Lighting (whole cabin)", watts: "50\u2013150W" },
      { icon: "ri-computer-line", label: "Computers / Office", watts: "100\u2013300W" },
      { icon: "ri-water-flash-line", label: "Water Pump", watts: "300\u2013750W" },
      { icon: "ri-t-shirt-line", label: "Washing Machine", watts: "500\u20132000W" },
    ],
  },
  // ── CAMPER TRAILER ──────────────────────────────────────────────────────────
  {
    id: "camper_trailer",
    label: "Camper Trailer",
    icon: "ri-roadster-line",
    tagline: "Purpose-built for adventure \u2014 tow it, unhitch it, live in it",
    color: "#f59e0b",
    image: "https://readdy.ai/api/search-image?query=rugged%20camper%20trailer%20unhitched%20at%20remote%20Australian%20outback%20campsite%20with%20solar%20panel%20on%20roof%2C%20red%20dirt%20track%2C%20spinifex%20grass%2C%20dramatic%20sunset%20sky%2C%204WD%20adventure%20camping%2C%20photorealistic%20wide%20angle&width=800&height=500&seq=setup-camper-trailer-01&orientation=landscape",
    overview: "Camper trailers are purpose-built for off-grid adventure \u2014 they come with a factory electrical system already installed. Your job is to understand what you have, know its limits, and upgrade strategically. Most factory setups use a single 100Ah AGM battery and a 160-200W panel \u2014 adequate for a night or two but marginal for extended trips with a fridge. The good news: the platform is already wired and ready. A lithium battery swap is usually the single biggest improvement you can make, doubling usable capacity without touching anything else.",
    voltageOptions: ["12V"],
    defaultVoltage: "12V",
    voltageNote: "12V is universal for camper trailers \u2014 all factory wiring and appliances are 12V.",
    batteryChemistry: "AGM from factory \u2014 lithium upgrade is the #1 improvement for most models",
    typicalCapacity: "100\u2013200Ah (12V) \u00b7 1.2\u20132.4kWh",
    chargingOptions: [
      { id: "b2b", icon: "ri-refresh-line", label: "DC-DC Charger (B2B)", desc: "Charges trailer battery from tow vehicle alternator while driving. Most factory setups include this.", common: true },
      { id: "solar-roof", icon: "ri-sun-line", label: "Rooftop Solar", desc: "Panel on the trailer roof or lid. 160-200W is typical from factory. Easy to add a second panel.", common: true },
      { id: "shore", icon: "ri-plug-2-line", label: "Shore Power", desc: "240V inlet for powered sites. Not always included from factory \u2014 popular aftermarket addition.", common: false },
    ],
    mountTypes: [
      { id: "lid-flat", label: "Lid-Mounted (Flat)" },
      { id: "roof-rack", label: "Roof Rack" },
      { id: "portable", label: "Portable / Foldable" },
    ],
    defaultMount: "bracket",
    defaultTilt: 0,
    defaultRoofDirection: 0,
    panelTilt: "0\u201310\u00b0 (flat or slight tilt) \u2014 limited by lid geometry",
    panelAzimuth: "Fixed to trailer orientation \u2014 varies at camp",
    shadeRisk: "Medium \u2014 trees, awning, lid structure. Shade-tolerant panels recommended.",
    panelNotes: "Camper trailer lids get hot in summer \u2014 leave clearance under panels for airflow. Most factory panels are basic units; upgrading to a half-cut monocrystalline panel improves shade tolerance significantly.",
    seasons: [
      { id: "summer", season: "Summer", icon: "ri-sun-fill", sunHoursBase: 6.5, sunHoursMin: 5, sunHoursMax: 8, color: "#f97316", notes: "Peak yield. Fridge loads increase. Lid gets very hot \u2014 check panel temp derating." },
      { id: "autumn", season: "Autumn", icon: "ri-leaf-line", sunHoursBase: 4.5, sunHoursMin: 3.5, sunHoursMax: 5.5, color: "#eab308", notes: "Good yield. Ideal touring season for most of Australia." },
      { id: "winter", season: "Winter", icon: "ri-snowy-line", sunHoursBase: 2.5, sunHoursMin: 1.5, sunHoursMax: 3.5, color: "#38bdf8", notes: "Driving to camp keeps battery topped up. Shorter days mean less solar recovery." },
      { id: "spring", season: "Spring", icon: "ri-plant-line", sunHoursBase: 5.5, sunHoursMin: 4.5, sunHoursMax: 6.5, color: "#22c55e", notes: "Excellent touring season. Good solar yield with mild temperatures." },
    ],
    keyConsiderations: [
      "Know your factory spec \u2014 most owners don\u2019t know what\u2019s actually installed",
      "AGM gives ~50% usable capacity \u2014 lithium gives ~95%",
      "DC-DC charger is usually factory-fitted \u2014 check it\u2019s sized correctly for your alternator",
      "Shore power inlet is a popular upgrade \u2014 opens up powered sites",
      "Fuse within 150mm of battery positive \u2014 check factory installation",
      "Lid-mounted panels can\u2019t be tilted \u2014 accept the flat-mount yield penalty",
    ],
    typicalLoads: [
      { icon: "ri-temp-cold-line", label: "12V Compressor Fridge (40L)", watts: "45W avg \u00b7 24h" },
      { icon: "ri-lightbulb-line", label: "LED Camp Lights", watts: "15W \u00b7 4h/day" },
      { icon: "ri-smartphone-line", label: "USB Charging", watts: "20W \u00b7 3h/day" },
      { icon: "ri-water-flash-line", label: "12V Water Pump", watts: "60W \u00b7 10% duty" },
      { icon: "ri-flashlight-line", label: "LED Spotlights", watts: "50W \u00b7 2h/day" },
      { icon: "ri-signal-tower-line", label: "4G Router / Comms", watts: "15W \u00b7 8h/day" },
    ],
  },
  // ── CARAVAN ──────────────────────────────────────────────────────────────────
  {
    id: "caravan",
    label: "Caravan",
    icon: "ri-caravan-line",
    tagline: "Home away from home \u2014 comfort on the road",
    color: "#10b981",
    image: "https://readdy.ai/api/search-image?query=modern%20white%20caravan%20parked%20in%20scenic%20Australian%20bush%20campsite%20with%20solar%20panels%20on%20roof%2C%20gum%20trees%2C%20late%20afternoon%20golden%20light%2C%20comfortable%20outdoor%20setup%20with%20awning%20extended%2C%20photorealistic%20wide%20angle&width=800&height=500&seq=setup-caravan-01&orientation=landscape",
    overview: "Caravans come with a complete factory electrical system \u2014 battery, solar, inverter, and often shore power. Most are designed primarily for powered sites, with off-grid capability as a secondary consideration. The factory setup is usually adequate for a night or two off-grid, but serious free-camping requires upgrades. The most common factory combination is a single 100Ah AGM, 160-200W panel, and a 1000W inverter. Understanding what you have \u2014 and its limits \u2014 is the first step to getting more nights off-grid.",
    voltageOptions: ["12V", "24V"],
    defaultVoltage: "12V",
    voltageNote: "12V is standard for most caravans. 24V is used in some premium models with larger battery banks.",
    batteryChemistry: "AGM from factory in most models \u2014 lithium upgrade is the most popular improvement",
    typicalCapacity: "100\u2013300Ah (12V) \u00b7 1.2\u20133.6kWh",
    chargingOptions: [
      { id: "shore", icon: "ri-plug-2-line", label: "Shore Power (240V)", desc: "Standard on most caravans. Feeds inverter-charger or AC charger. Primary charging at powered sites.", common: true },
      { id: "solar-roof", icon: "ri-sun-line", label: "Rooftop Solar", desc: "Factory-fitted on most modern caravans. 160-400W typical. Easy to add more panels.", common: true },
      { id: "b2b", icon: "ri-refresh-line", label: "DC-DC Charger (B2B)", desc: "Charges caravan battery from tow vehicle alternator while driving. Often factory-fitted.", common: true },
    ],
    mountTypes: [
      { id: "flush-roof", label: "Flush Roof Mount" },
      { id: "tilt-rack", label: "Tilting Roof Rack" },
      { id: "portable", label: "Portable / Foldable" },
    ],
    defaultMount: "bracket",
    defaultTilt: 0,
    defaultRoofDirection: 0,
    panelTilt: "0\u201315\u00b0 (flat or slight tilt) \u2014 limited by roof profile",
    panelAzimuth: "Fixed to caravan orientation \u2014 manually orient when parked for best yield",
    shadeRisk: "Medium \u2014 trees, awning, roof vents. Shade-tolerant panels recommended.",
    panelNotes: "Caravan roofs are typically aluminium or fibreglass \u2014 panels mount well with standard brackets. Leave clearance for airflow. Roof vents and air conditioning units create shade \u2014 plan panel layout around them.",
    seasons: [
      { id: "summer", season: "Summer", icon: "ri-sun-fill", sunHoursBase: 6.5, sunHoursMin: 5, sunHoursMax: 8, color: "#f97316", notes: "Peak yield. AC loads increase significantly. Size inverter for AC unit surge." },
      { id: "autumn", season: "Autumn", icon: "ri-leaf-line", sunHoursBase: 4.5, sunHoursMin: 3.5, sunHoursMax: 5.5, color: "#eab308", notes: "Good yield. Ideal touring season." },
      { id: "winter", season: "Winter", icon: "ri-snowy-line", sunHoursBase: 3, sunHoursMin: 2, sunHoursMax: 4, color: "#38bdf8", notes: "Shore power becomes important. Heating loads increase." },
      { id: "spring", season: "Spring", icon: "ri-plant-line", sunHoursBase: 5.5, sunHoursMin: 4.5, sunHoursMax: 6.5, color: "#22c55e", notes: "Excellent touring season. Good solar yield." },
    ],
    keyConsiderations: [
      "Know your factory spec \u2014 most owners don\u2019t know what\u2019s actually installed",
      "AGM gives ~50% usable capacity \u2014 lithium gives ~95%",
      "Shore power is your primary charging source at powered sites",
      "Modified sine inverters can damage sensitive electronics \u2014 check yours",
      "Roof AC unit creates shade on panels \u2014 map layout carefully",
      "DC-DC charger sizing \u2014 check it matches your tow vehicle alternator output",
    ],
    typicalLoads: [
      { icon: "ri-temp-cold-line", label: "12V Compressor Fridge (60L)", watts: "55W avg \u00b7 24h" },
      { icon: "ri-lightbulb-line", label: "LED Interior Lighting", watts: "25W \u00b7 5h/day" },
      { icon: "ri-tv-line", label: "TV / Entertainment", watts: "60W \u00b7 3h/day" },
      { icon: "ri-water-flash-line", label: "Water Pump + Hot Water", watts: "100\u20131200W" },
      { icon: "ri-temp-hot-line", label: "Air Conditioner (240V)", watts: "1000W \u00b7 2h/day" },
      { icon: "ri-fire-line", label: "Microwave (240V)", watts: "1000W \u00b7 15min/day" },
      { icon: "ri-smartphone-line", label: "USB Charging", watts: "20W \u00b7 4h/day" },
    ],
  },
  // ── MOTORHOME ────────────────────────────────────────────────────────────────
  {
    id: "motorhome",
    label: "Motorhome / RV",
    icon: "ri-bus-line",
    tagline: "Self-contained living \u2014 everything in one vehicle",
    color: "#8b5cf6",
    image: "https://readdy.ai/api/search-image?query=large%20modern%20motorhome%20self-contained%20RV%20parked%20at%20scenic%20Australian%20coastal%20campsite%20with%20solar%20panels%20on%20roof%2C%20ocean%20view%2C%20blue%20sky%2C%20luxury%20camping%20lifestyle%2C%20photorealistic%20wide%20angle&width=800&height=500&seq=setup-motorhome-01&orientation=landscape",
    overview: "Motorhomes are self-contained \u2014 the house battery system is built into the vehicle. Factory electrical varies widely by manufacturer and price point, from basic 100Ah AGM setups to full Victron ecosystems. The key difference from a caravan is that the chassis alternator charges the house battery directly while driving \u2014 no separate DC-DC charger needed in most cases, though a smart regulator or DC-DC is still recommended for lithium. Roof space is often limited by the AC unit, vents, and skylights.",
    voltageOptions: ["12V", "24V"],
    defaultVoltage: "12V",
    voltageNote: "12V is most common. 24V in some larger motorhomes with significant DC loads.",
    batteryChemistry: "AGM from factory in most models \u2014 lithium upgrade is popular for full-timers",
    typicalCapacity: "200\u2013400Ah (12V) \u00b7 2.4\u20134.8kWh",
    chargingOptions: [
      { id: "alternator", icon: "ri-refresh-line", label: "Chassis Alternator", desc: "Charges house battery while driving. Smart regulator or DC-DC recommended for lithium.", common: true },
      { id: "shore", icon: "ri-plug-2-line", label: "Shore Power (240V)", desc: "Standard on all motorhomes. Inverter-charger handles both AC supply and battery charging.", common: true },
      { id: "solar-roof", icon: "ri-sun-line", label: "Rooftop Solar", desc: "Limited by roof space \u2014 AC unit, vents, and skylights reduce available area.", common: true },
      { id: "generator", icon: "ri-gas-station-line", label: "Generator", desc: "Built-in or portable backup for extended off-grid stays.", common: false },
    ],
    mountTypes: [
      { id: "flush-roof", label: "Flush Roof Mount" },
      { id: "tilt-rack", label: "Tilting Roof Rack" },
    ],
    defaultMount: "bracket",
    defaultTilt: 0,
    defaultRoofDirection: 0,
    panelTilt: "0\u201315\u00b0 fixed \u2014 limited by roof profile and AC unit",
    panelAzimuth: "Fixed to vehicle orientation \u2014 varies constantly while driving",
    shadeRisk: "High \u2014 roof AC unit, vents, skylights all create shade. Map carefully before adding panels.",
    panelNotes: "Motorhome roofs are complex \u2014 AC units, vents, and skylights take up significant space. Map shade patterns carefully before adding panels. The AC unit is often the biggest shade culprit in summer when you need power most.",
    seasons: [
      { id: "summer", season: "Summer", icon: "ri-sun-fill", sunHoursBase: 6.5, sunHoursMin: 5, sunHoursMax: 8, color: "#f97316", notes: "Peak yield but AC loads are highest. Size system for AC demand." },
      { id: "autumn", season: "Autumn", icon: "ri-leaf-line", sunHoursBase: 4.5, sunHoursMin: 3.5, sunHoursMax: 5.5, color: "#eab308", notes: "Good balance. Ideal touring season." },
      { id: "winter", season: "Winter", icon: "ri-snowy-line", sunHoursBase: 3, sunHoursMin: 2, sunHoursMax: 4, color: "#38bdf8", notes: "Shore power and driving charging become important. Heating loads increase." },
      { id: "spring", season: "Spring", icon: "ri-plant-line", sunHoursBase: 5.5, sunHoursMin: 4.5, sunHoursMax: 6.5, color: "#22c55e", notes: "Excellent touring season." },
    ],
    keyConsiderations: [
      "Know your factory spec \u2014 many motorhome owners don\u2019t know what\u2019s installed",
      "Roof AC unit creates significant shade \u2014 map panel layout around it",
      "Chassis alternator charges house battery \u2014 check if smart regulator is fitted for lithium",
      "Shore power is primary charging at powered sites",
      "Weight distribution matters \u2014 battery location affects vehicle handling",
      "Modified sine inverters can damage sensitive electronics \u2014 check yours",
    ],
    typicalLoads: [
      { icon: "ri-temp-cold-line", label: "12V Fridge / Freezer (60L)", watts: "55W avg \u00b7 24h" },
      { icon: "ri-lightbulb-line", label: "LED Interior Lighting", watts: "30W \u00b7 5h/day" },
      { icon: "ri-tv-line", label: "TV / Entertainment", watts: "80W \u00b7 4h/day" },
      { icon: "ri-temp-hot-line", label: "Rooftop Air Conditioner", watts: "1000W \u00b7 2\u20134h/day" },
      { icon: "ri-fire-line", label: "Induction Cooktop (240V)", watts: "2000W \u00b7 20min/day" },
      { icon: "ri-water-flash-line", label: "Water Pump + Hot Water", watts: "100\u20131200W" },
      { icon: "ri-computer-line", label: "Laptops / Devices", watts: "130W \u00b7 4h/day" },
    ],
  },
  // ── SLIDE-ON CAMPER ──────────────────────────────────────────────────────────
  {
    id: "slide_on",
    label: "Slide-On Camper",
    icon: "ri-truck-line",
    tagline: "Ute-mounted living \u2014 remove it, use the ute, put it back",
    color: "#ef4444",
    image: "https://readdy.ai/api/search-image?query=slide-on%20camper%20mounted%20on%20dual-cab%20ute%20parked%20at%20remote%20Australian%20bush%20campsite%2C%20solar%20panel%20on%20roof%2C%20red%20dirt%2C%20eucalyptus%20trees%2C%20adventure%20camping%20setup%2C%20photorealistic%20wide%20angle&width=800&height=500&seq=setup-slide-on-01&orientation=landscape",
    overview: "Slide-on campers mount on a ute tray and can be removed when not needed. Weight is the critical constraint \u2014 every kilogram matters for payload and vehicle dynamics. This makes lithium batteries especially valuable: a 100Ah LiFePO4 weighs ~12kg vs ~28kg for an equivalent AGM. Factory electrical is typically basic \u2014 100Ah AGM and 120-160W panel. The ute alternator charges the camper battery via a DC-DC charger while driving.",
    voltageOptions: ["12V"],
    defaultVoltage: "12V",
    voltageNote: "12V is universal for slide-on campers \u2014 weight constraints make 24V impractical.",
    batteryChemistry: "AGM from factory \u2014 lithium upgrade is especially valuable due to weight savings",
    typicalCapacity: "100\u2013150Ah (12V) \u00b7 1.2\u20131.8kWh",
    chargingOptions: [
      { id: "b2b", icon: "ri-refresh-line", label: "DC-DC Charger (B2B)", desc: "Charges camper battery from ute alternator while driving. Essential \u2014 never direct connect.", common: true },
      { id: "solar-roof", icon: "ri-sun-line", label: "Rooftop Solar", desc: "Panel on the camper roof. 120-200W typical. Weight matters \u2014 lightweight panels preferred.", common: true },
      { id: "shore", icon: "ri-plug-2-line", label: "Shore Power", desc: "240V inlet for powered sites. Not always factory-fitted.", common: false },
    ],
    mountTypes: [
      { id: "roof-flat", label: "Roof-Mounted (Flat)" },
      { id: "portable", label: "Portable / Foldable" },
    ],
    defaultMount: "bracket",
    defaultTilt: 0,
    defaultRoofDirection: 0,
    panelTilt: "0\u201310\u00b0 (flat) \u2014 weight and aerodynamics limit tilt options",
    panelAzimuth: "Fixed to vehicle orientation",
    shadeRisk: "Low to medium \u2014 open roof, minimal obstructions.",
    panelNotes: "Weight is the primary constraint for slide-on solar. Lightweight flexible panels are popular but run hotter than rigid panels \u2014 factor in temperature derating. Rigid panels on standoffs are more efficient but heavier.",
    seasons: [
      { id: "summer", season: "Summer", icon: "ri-sun-fill", sunHoursBase: 6.5, sunHoursMin: 5, sunHoursMax: 8, color: "#f97316", notes: "Peak yield. Roof gets hot \u2014 temperature derating applies." },
      { id: "autumn", season: "Autumn", icon: "ri-leaf-line", sunHoursBase: 4.5, sunHoursMin: 3.5, sunHoursMax: 5.5, color: "#eab308", notes: "Good yield. Ideal touring season." },
      { id: "winter", season: "Winter", icon: "ri-snowy-line", sunHoursBase: 2.5, sunHoursMin: 1.5, sunHoursMax: 3.5, color: "#38bdf8", notes: "Driving to camp keeps battery topped up." },
      { id: "spring", season: "Spring", icon: "ri-plant-line", sunHoursBase: 5.5, sunHoursMin: 4.5, sunHoursMax: 6.5, color: "#22c55e", notes: "Excellent touring season." },
    ],
    keyConsiderations: [
      "Weight is critical \u2014 every kg matters for payload and vehicle dynamics",
      "Lithium saves ~15kg vs AGM for same capacity \u2014 significant in a slide-on",
      "DC-DC charger is essential \u2014 never direct connect to ute alternator",
      "Check ute payload rating before adding heavy batteries",
      "Aerodynamics matter \u2014 low-profile panels preferred",
    ],
    typicalLoads: [
      { icon: "ri-temp-cold-line", label: "12V Compressor Fridge (35L)", watts: "40W avg \u00b7 24h" },
      { icon: "ri-lightbulb-line", label: "LED Camp Lights", watts: "12W \u00b7 4h/day" },
      { icon: "ri-smartphone-line", label: "USB Charging", watts: "20W \u00b7 3h/day" },
      { icon: "ri-water-flash-line", label: "12V Water Pump", watts: "60W \u00b7 10% duty" },
    ],
  },
];

export const SUN_HOUR_REGIONS = [
  { region: "Northern Australia", range: "5.5\u20137.5 hrs/day", base: 6.5, color: "#ef4444", desc: "Excellent year-round solar resource" },
  { region: "Southern Australia / NZ", range: "4.0\u20136.5 hrs/day", base: 5.25, color: "#f97316", desc: "Good summer, moderate winter" },
  { region: "Southern Europe / Mediterranean", range: "4.5\u20136.5 hrs/day", base: 5.5, color: "#f97316", desc: "Excellent summer, good winter" },
  { region: "Northern Europe / UK", range: "2.0\u20134.5 hrs/day", base: 3.25, color: "#eab308", desc: "Moderate summer, poor winter \u2014 size for winter" },
  { region: "Southwest USA / Mexico", range: "5.5\u20137.5 hrs/day", base: 6.5, color: "#ef4444", desc: "Excellent year-round" },
  { region: "Northeast USA / Canada", range: "3.0\u20135.5 hrs/day", base: 4.25, color: "#eab308", desc: "Good summer, challenging winter" },
  { region: "Southeast Asia / Tropics", range: "4.5\u20136.0 hrs/day", base: 5.25, color: "#f97316", desc: "Good year-round, cloud cover varies" },
  { region: "Middle East / North Africa", range: "6.0\u20138.0 hrs/day", base: 7.0, color: "#ef4444", desc: "Outstanding \u2014 among the best globally" },
];
