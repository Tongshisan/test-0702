// ═══════════════════════════════════════════════════════════════════════════════
//  Vehicle Database — 40+ base vehicles with factory electrical + physical dims
//  Used by: Watt autocomplete, progressive rig deduce, auto-populate
// ═══════════════════════════════════════════════════════════════════════════════

export interface VehicleDefaults {
  type: "van" | "rv" | "4x4" | "marine" | "camper";
  make: string;
  model: string;
  years: [number, number];
  baseVoltage: 12 | 24;
  alternatorAmps: number;
  hasDualBattery: boolean;
  maxSolar: number; // W
  typicalBatterySpace: string;
  typicalInverterWattage: number;
  factoryBatteryAh: number;
  commonUpgrades: string[];
  notes: string;
  roofArea: number; // m² approximate
  chassis: string;
  // Physical dimensions
  lengthM: number;
  heightM: number;
  widthM: number;
  payloadKg?: number;
}

export const ALL_VEHICLES: VehicleDefaults[] = [
  // ─── Mercedes-Benz Sprinter ───────────────────────────────────────────
  { type: "van", make: "Mercedes-Benz", model: "Sprinter", years: [2006, 2026], baseVoltage: 12, alternatorAmps: 220, hasDualBattery: true, maxSolar: 600, typicalBatterySpace: "large (under floor or behind rear seat)", typicalInverterWattage: 3000, factoryBatteryAh: 100, commonUpgrades: ["300Ah LFP battery", "400W solar", "DCDC charger", "3000W inverter"], notes: "Most popular van conversion platform. NCV3 (2006-2018), VS30 (2019+). 220A smart alternator on newer models.", roofArea: 8.5, chassis: "FR/RR", lengthM: 5.93, heightM: 2.59, widthM: 1.99, payloadKg: 1200 },
  { type: "van", make: "Mercedes-Benz", model: "Sprinter 4x4", years: [2015, 2026], baseVoltage: 12, alternatorAmps: 220, hasDualBattery: true, maxSolar: 500, typicalBatterySpace: "large", typicalInverterWattage: 2000, factoryBatteryAh: 100, commonUpgrades: ["200Ah LFP", "300W solar", "DCDC charger"], notes: "Factory 4x4 Sprinter. Excellent for off-grid builds. Shorter roof than RWD variant.", roofArea: 7.5, chassis: "4WD", lengthM: 5.93, heightM: 2.59, widthM: 1.99, payloadKg: 1100 },

  // ─── Volkswagen Crafter / Transporter ─────────────────────────────────
  { type: "van", make: "Volkswagen", model: "Crafter", years: [2006, 2026], baseVoltage: 12, alternatorAmps: 180, hasDualBattery: false, maxSolar: 500, typicalBatterySpace: "medium (under seat or side panel)", typicalInverterWattage: 2000, factoryBatteryAh: 95, commonUpgrades: ["200Ah LFP", "300W solar", "2000W inverter"], notes: "Same platform as Sprinter. Very quiet engine. Good headroom in LWB models.", roofArea: 8.0, chassis: "FR", lengthM: 5.99, heightM: 2.59, widthM: 2.04, payloadKg: 1400 },
  { type: "van", make: "Volkswagen", model: "Transporter T6.1", years: [2019, 2026], baseVoltage: 12, alternatorAmps: 220, hasDualBattery: true, maxSolar: 350, typicalBatterySpace: "compact (under front seat)", typicalInverterWattage: 2000, factoryBatteryAh: 75, commonUpgrades: ["100Ah LFP", "250W solar", "DCDC charger"], notes: "Very popular in Europe. California variant has factory kitchen/bed. Roof area limits solar.", roofArea: 5.5, chassis: "FR", lengthM: 4.90, heightM: 1.99, widthM: 1.90, payloadKg: 800 },
  { type: "van", make: "Volkswagen", model: "Transporter T5", years: [2003, 2015], baseVoltage: 12, alternatorAmps: 140, hasDualBattery: false, maxSolar: 300, typicalBatterySpace: "compact", typicalInverterWattage: 1500, factoryBatteryAh: 72, commonUpgrades: ["100Ah AGM", "200W solar"], notes: "Older platform. Many aftermarket parts available. Watch for rust.", roofArea: 5.2, chassis: "FR", lengthM: 4.89, heightM: 1.97, widthM: 1.90, payloadKg: 800 },
  { type: "van", make: "Volkswagen", model: "Grand California", years: [2019, 2026], baseVoltage: 12, alternatorAmps: 220, hasDualBattery: true, maxSolar: 300, typicalBatterySpace: "built-in LFP 5.6kWh", typicalInverterWattage: 3000, factoryBatteryAh: 460, commonUpgrades: ["Solar expansion", "additional 12V outlet"], notes: "Factory camper with built-in 90L fridge, wet bath, and Webasto heating. Very capable stock electrical system.", roofArea: 6.0, chassis: "FR", lengthM: 5.99, heightM: 2.90, widthM: 2.04, payloadKg: 1100 },

  // ─── Ford Transit ───────────────────────────────────────────────────────
  { type: "van", make: "Ford", model: "Transit", years: [2014, 2026], baseVoltage: 12, alternatorAmps: 175, hasDualBattery: false, maxSolar: 600, typicalBatterySpace: "large", typicalInverterWattage: 3000, factoryBatteryAh: 80, commonUpgrades: ["300Ah LFP", "500W solar", "3000W inverter"], notes: "USA's most popular van conversion. EcoBoost 3.5L has 240A alternator. AWD available from 2020.", roofArea: 8.5, chassis: "FR/AWD", lengthM: 5.78, heightM: 2.55, widthM: 2.11, payloadKg: 1600 },
  { type: "van", make: "Ford", model: "Transit AWD", years: [2020, 2026], baseVoltage: 12, alternatorAmps: 240, hasDualBattery: false, maxSolar: 600, typicalBatterySpace: "large", typicalInverterWattage: 3000, factoryBatteryAh: 80, commonUpgrades: ["400Ah LFP", "500W solar", "DCDC charger"], notes: "AWD variant with higher-output EcoBoost. Excellent for ski/terrain builds.", roofArea: 8.5, chassis: "AWD", lengthM: 5.78, heightM: 2.55, widthM: 2.11, payloadKg: 1500 },

  // ─── Toyota ─────────────────────────────────────────────────────────────
  { type: "4x4", make: "Toyota", model: "HiLux", years: [2015, 2026], baseVoltage: 12, alternatorAmps: 130, hasDualBattery: false, maxSolar: 250, typicalBatterySpace: "medium (tray or canopy)", typicalInverterWattage: 2000, factoryBatteryAh: 70, commonUpgrades: ["100Ah LFP", "120W solar canopy", "DCDC charger", "Redarc BCDC"], notes: "Australia's best-selling ute. Canopy conversions very popular. Dual cab tray limits battery size.", roofArea: 3.5, chassis: "4WD", lengthM: 5.33, heightM: 1.86, widthM: 1.90, payloadKg: 1000 },
  { type: "4x4", make: "Toyota", model: "LandCruiser 70 Series", years: [1984, 2026], baseVoltage: 12, alternatorAmps: 130, hasDualBattery: false, maxSolar: 200, typicalBatterySpace: "medium (under bonnet or rear cargo)", typicalInverterWattage: 1500, factoryBatteryAh: 80, commonUpgrades: ["200Ah LFP", "140W solar roof rack", "DCDC charger", "Compressor fridge"], notes: "Iconic Australian outback vehicle. Huge aftermarket support. 2023+ has V8 replaced with V6.", roofArea: 3.0, chassis: "4WD", lengthM: 4.90, heightM: 2.07, widthM: 1.80, payloadKg: 900 },
  { type: "4x4", make: "Toyota", model: "LandCruiser 300 Series", years: [2021, 2026], baseVoltage: 12, alternatorAmps: 190, hasDualBattery: false, maxSolar: 250, typicalBatterySpace: "medium", typicalInverterWattage: 2000, factoryBatteryAh: 80, commonUpgrades: ["100Ah LFP", "120W solar roof", "DCDC charger"], notes: "Luxury 4WD. 190A alternator. Very capable but limited space under bonnet for dual battery.", roofArea: 3.5, chassis: "4WD", lengthM: 5.00, heightM: 1.95, widthM: 1.98, payloadKg: 750 },
  { type: "4x4", make: "Toyota", model: "Prado 150", years: [2009, 2023], baseVoltage: 12, alternatorAmps: 130, hasDualBattery: false, maxSolar: 250, typicalBatterySpace: "medium", typicalInverterWattage: 2000, factoryBatteryAh: 70, commonUpgrades: ["100Ah LFP", "150W solar", "DCDC charger"], notes: "Popular family tourer. Drawer system conversions common. Good roof rack space.", roofArea: 4.0, chassis: "4WD", lengthM: 4.82, heightM: 1.89, widthM: 1.88, payloadKg: 750 },
  { type: "4x4", make: "Toyota", model: "Prado 250", years: [2024, 2026], baseVoltage: 12, alternatorAmps: 150, hasDualBattery: false, maxSolar: 250, typicalBatterySpace: "medium", typicalInverterWattage: 2000, factoryBatteryAh: 70, commonUpgrades: ["100Ah LFP", "150W solar", "DCDC charger"], notes: "New 2.8L turbo diesel. Hybrid mild-hybrid variant available with 48V system.", roofArea: 4.0, chassis: "4WD", lengthM: 4.95, heightM: 1.90, widthM: 1.98, payloadKg: 750 },

  // ─── Ford Ranger ────────────────────────────────────────────────────────
  { type: "4x4", make: "Ford", model: "Ranger", years: [2011, 2026], baseVoltage: 12, alternatorAmps: 150, hasDualBattery: false, maxSolar: 250, typicalBatterySpace: "medium (tray or canopy)", typicalInverterWattage: 2000, factoryBatteryAh: 80, commonUpgrades: ["100Ah LFP", "200W solar canopy", "DCDC charger", "3000W inverter for canopy"], notes: "Best-selling dual cab in Australia. Next-gen (2023+) has huge screen and 800mm wading. Wildtrak popular for touring.", roofArea: 3.8, chassis: "4WD", lengthM: 5.35, heightM: 1.82, widthM: 1.93, payloadKg: 1000 },
  { type: "4x4", make: "Ford", model: "Ranger Raptor", years: [2018, 2026], baseVoltage: 12, alternatorAmps: 150, hasDualBattery: false, maxSolar: 200, typicalBatterySpace: "medium", typicalInverterWattage: 1500, factoryBatteryAh: 80, commonUpgrades: ["100Ah LFP", "DCDC charger"], notes: "High-performance off-road ute. V6 3.0L twin-turbo (2023+). Wide body limits canopy fitment.", roofArea: 3.5, chassis: "4WD", lengthM: 5.38, heightM: 1.92, widthM: 2.03, payloadKg: 900 },
  { type: "4x4", make: "Ford", model: "Everest", years: [2015, 2026], baseVoltage: 12, alternatorAmps: 150, hasDualBattery: false, maxSolar: 250, typicalBatterySpace: "medium (rear cargo)", typicalInverterWattage: 2000, factoryBatteryAh: 80, commonUpgrades: ["100Ah LFP", "200W solar", "DCDC charger"], notes: "SUV based on Ranger platform. Popular family tourer with good internal cargo space.", roofArea: 4.5, chassis: "4WD", lengthM: 4.90, heightM: 1.84, widthM: 1.86, payloadKg: 750 },

  // ─── Isuzu ────────────────────────────────────────────────────────────────
  { type: "4x4", make: "Isuzu", model: "D-MAX", years: [2012, 2026], baseVoltage: 12, alternatorAmps: 110, hasDualBattery: false, maxSolar: 250, typicalBatterySpace: "medium", typicalInverterWattage: 2000, factoryBatteryAh: 65, commonUpgrades: ["100Ah LFP", "150W solar", "DCDC charger"], notes: "Reliable 3.0L diesel. Good value for touring builds. X-Terrain top spec.", roofArea: 3.5, chassis: "4WD", lengthM: 5.29, heightM: 1.81, widthM: 1.86, payloadKg: 1050 },
  { type: "4x4", make: "Isuzu", model: "MU-X", years: [2013, 2026], baseVoltage: 12, alternatorAmps: 110, hasDualBattery: false, maxSolar: 250, typicalBatterySpace: "medium", typicalInverterWattage: 2000, factoryBatteryAh: 65, commonUpgrades: ["100Ah LFP", "200W solar", "DCDC charger"], notes: "7-seat SUV based on D-MAX. Popular for family outback trips.", roofArea: 4.5, chassis: "4WD", lengthM: 4.85, heightM: 1.87, widthM: 1.86, payloadKg: 750 },

  // ─── RAM ────────────────────────────────────────────────────────────────
  { type: "4x4", make: "RAM", model: "1500", years: [2019, 2026], baseVoltage: 12, alternatorAmps: 180, hasDualBattery: false, maxSolar: 300, typicalBatterySpace: "large (tray area)", typicalInverterWattage: 3000, factoryBatteryAh: 95, commonUpgrades: ["200Ah LFP", "300W solar canopy", "3000W inverter"], notes: "Large American ute. 5.7L Hemi or 3.0L EcoDiesel. Huge tray for battery boxes.", roofArea: 4.5, chassis: "4WD", lengthM: 5.82, heightM: 1.92, widthM: 2.08, payloadKg: 1000 },
  { type: "4x4", make: "RAM", model: "2500", years: [2019, 2026], baseVoltage: 12, alternatorAmps: 220, hasDualBattery: false, maxSolar: 350, typicalBatterySpace: "very large", typicalInverterWattage: 3000, factoryBatteryAh: 95, commonUpgrades: ["400Ah LFP", "400W solar", "5000W inverter"], notes: "Heavy duty truck. Cummins 6.7L diesel. Massive electrical capacity.", roofArea: 5.5, chassis: "4WD", lengthM: 6.09, heightM: 1.96, widthM: 2.08, payloadKg: 1700 },

  // ─── Nissan ───────────────────────────────────────────────────────────────
  { type: "4x4", make: "Nissan", model: "Navara", years: [2015, 2026], baseVoltage: 12, alternatorAmps: 130, hasDualBattery: false, maxSolar: 250, typicalBatterySpace: "medium", typicalInverterWattage: 2000, factoryBatteryAh: 70, commonUpgrades: ["100Ah LFP", "150W solar", "DCDC charger"], notes: "Dual cab ute. Coil spring rear for better ride. Pro-4X spec popular.", roofArea: 3.5, chassis: "4WD", lengthM: 5.25, heightM: 1.85, widthM: 1.85, payloadKg: 1000 },
  { type: "4x4", make: "Nissan", model: "Patrol Y62", years: [2010, 2026], baseVoltage: 12, alternatorAmps: 130, hasDualBattery: false, maxSolar: 250, typicalBatterySpace: "medium", typicalInverterWattage: 2000, factoryBatteryAh: 80, commonUpgrades: ["200Ah LFP", "200W solar", "DCDC charger", "3000W inverter"], notes: "5.6L V8 petrol. Huge towing capacity. Very large cargo area. Popular in Middle East and Australia.", roofArea: 4.5, chassis: "4WD", lengthM: 5.17, heightM: 1.94, widthM: 1.99, payloadKg: 800 },

  // ─── Jeep ─────────────────────────────────────────────────────────────────
  { type: "4x4", make: "Jeep", model: "Wrangler JL", years: [2018, 2026], baseVoltage: 12, alternatorAmps: 220, hasDualBattery: false, maxSolar: 150, typicalBatterySpace: "small (rear cargo only)", typicalInverterWattage: 1500, factoryBatteryAh: 80, commonUpgrades: ["100Ah LFP", "120W solar roof", "DCDC charger"], notes: "Iconic off-roader. 220A alternator on newer models. Limited interior space. Overland builds popular.", roofArea: 2.5, chassis: "4WD", lengthM: 4.75, heightM: 1.87, widthM: 1.88, payloadKg: 500 },
  { type: "4x4", make: "Jeep", model: "Gladiator", years: [2020, 2026], baseVoltage: 12, alternatorAmps: 240, hasDualBattery: false, maxSolar: 200, typicalBatterySpace: "medium (tray or canopy)", typicalInverterWattage: 2000, factoryBatteryAh: 80, commonUpgrades: ["100Ah LFP", "200W solar canopy", "DCDC charger"], notes: "Wrangler-based ute. 240A alternator. Tray allows much more battery/solar than Wrangler.", roofArea: 3.0, chassis: "4WD", lengthM: 5.54, heightM: 1.90, widthM: 1.88, payloadKg: 725 },

  // ─── Land Rover / Defender ────────────────────────────────────────────────
  { type: "4x4", make: "Land Rover", model: "Defender L663", years: [2020, 2026], baseVoltage: 12, alternatorAmps: 180, hasDualBattery: true, maxSolar: 300, typicalBatterySpace: "medium (side-mounted pannier)", typicalInverterWattage: 2000, factoryBatteryAh: 90, commonUpgrades: ["100Ah LFP", "200W solar", "DCDC charger"], notes: "Modern Defender. Pivi Pro infotainment. 90/110/130 body styles. Factory has 48V mild-hybrid.", roofArea: 4.0, chassis: "4WD", lengthM: 4.76, heightM: 1.97, widthM: 2.00, payloadKg: 900 },
  { type: "4x4", make: "Land Rover", model: "Defender Td5", years: [1998, 2006], baseVoltage: 12, alternatorAmps: 65, hasDualBattery: false, maxSolar: 150, typicalBatterySpace: "medium", typicalInverterWattage: 1000, factoryBatteryAh: 75, commonUpgrades: ["100Ah AGM", "120W solar", "Battery isolator"], notes: "Classic Defender. Reliable 2.5L 5-cylinder diesel. Low alternator output requires dual battery management.", roofArea: 3.5, chassis: "4WD", lengthM: 4.63, heightM: 2.03, widthM: 1.79, payloadKg: 800 },
  { type: "4x4", make: "Land Rover", model: "Discovery 4", years: [2009, 2016], baseVoltage: 12, alternatorAmps: 150, hasDualBattery: false, maxSolar: 200, typicalBatterySpace: "medium", typicalInverterWattage: 2000, factoryBatteryAh: 80, commonUpgrades: ["100Ah LFP", "150W solar", "DCDC charger"], notes: "Popular touring wagon. TDV6 can have crankshaft issues. Air suspension for self-leveling.", roofArea: 4.0, chassis: "4WD", lengthM: 4.84, heightM: 1.88, widthM: 1.92, payloadKg: 850 },

  // ─── Mitsubishi ───────────────────────────────────────────────────────────
  { type: "4x4", make: "Mitsubishi", model: "Triton", years: [2015, 2026], baseVoltage: 12, alternatorAmps: 90, hasDualBattery: false, maxSolar: 200, typicalBatterySpace: "medium", typicalInverterWattage: 1500, factoryBatteryAh: 60, commonUpgrades: ["100Ah AGM", "120W solar", "DCDC charger"], notes: "Budget-friendly dual cab. Smaller alternator than competitors. Very reliable 2.4L diesel.", roofArea: 3.2, chassis: "4WD", lengthM: 5.28, heightM: 1.79, widthM: 1.81, payloadKg: 900 },
  { type: "4x4", make: "Mitsubishi", model: "Pajero Sport", years: [2015, 2026], baseVoltage: 12, alternatorAmps: 90, hasDualBattery: false, maxSolar: 250, typicalBatterySpace: "medium", typicalInverterWattage: 2000, factoryBatteryAh: 70, commonUpgrades: ["100Ah LFP", "150W solar", "DCDC charger"], notes: "7-seat wagon based on Triton. Good internal cargo with seats folded. Popular budget tourer.", roofArea: 4.0, chassis: "4WD", lengthM: 4.82, heightM: 1.84, widthM: 1.81, payloadKg: 750 },

  // ─── LDV / Maxus ──────────────────────────────────────────────────────────
  { type: "van", make: "LDV", model: "Deliver 9", years: [2020, 2026], baseVoltage: 12, alternatorAmps: 150, hasDualBattery: false, maxSolar: 400, typicalBatterySpace: "medium", typicalInverterWattage: 2000, factoryBatteryAh: 80, commonUpgrades: ["200Ah LFP", "300W solar", "2000W inverter"], notes: "Chinese van gaining popularity. Very affordable. Turbo diesel. Good value for conversions.", roofArea: 7.5, chassis: "FR", lengthM: 5.52, heightM: 2.54, widthM: 2.06, payloadKg: 1200 },
  { type: "van", make: "LDV", model: "Mifa", years: [2022, 2026], baseVoltage: 12, alternatorAmps: 150, hasDualBattery: false, maxSolar: 300, typicalBatterySpace: "medium", typicalInverterWattage: 2000, factoryBatteryAh: 70, commonUpgrades: ["100Ah LFP", "200W solar"], notes: "People mover / van crossover. Electric version also available.", roofArea: 5.5, chassis: "FR", lengthM: 5.18, heightM: 1.92, widthM: 1.90, payloadKg: 800 },

  // ─── Fiat ─────────────────────────────────────────────────────────────────
  { type: "van", make: "Fiat", model: "Ducato", years: [2006, 2026], baseVoltage: 12, alternatorAmps: 180, hasDualBattery: false, maxSolar: 500, typicalBatterySpace: "large", typicalInverterWattage: 3000, factoryBatteryAh: 100, commonUpgrades: ["300Ah LFP", "400W solar", "3000W inverter"], notes: "Europe's most popular motorhome base. Very low floor height. Same as Citroen Jumper / Peugeot Boxer.", roofArea: 8.0, chassis: "FR", lengthM: 5.99, heightM: 2.52, widthM: 2.05, payloadKg: 1500 },

  // ─── Iveco ────────────────────────────────────────────────────────────────
  { type: "van", make: "Iveco", model: "Daily", years: [2014, 2026], baseVoltage: 12, alternatorAmps: 180, hasDualBattery: false, maxSolar: 700, typicalBatterySpace: "very large", typicalInverterWattage: 3000, factoryBatteryAh: 110, commonUpgrades: ["400Ah LFP", "600W solar", "5000W inverter"], notes: "Largest van platform. 7-tonne rating. Huge payload for massive battery banks.", roofArea: 10.0, chassis: "FR", lengthM: 6.20, heightM: 2.75, widthM: 2.05, payloadKg: 3000 },

  // ─── Renault ──────────────────────────────────────────────────────────────
  { type: "van", make: "Renault", model: "Master", years: [2010, 2026], baseVoltage: 12, alternatorAmps: 125, hasDualBattery: false, maxSolar: 400, typicalBatterySpace: "large", typicalInverterWattage: 2000, factoryBatteryAh: 95, commonUpgrades: ["200Ah LFP", "300W solar", "2000W inverter"], notes: "Popular in Europe and Australia. Very reliable 2.3L diesel. Good value conversion base.", roofArea: 7.5, chassis: "FR", lengthM: 5.55, heightM: 2.50, widthM: 2.07, payloadKg: 1400 },

  // ─── Jayco ────────────────────────────────────────────────────────────────
  { type: "rv", make: "Jayco", model: "Expanda", years: [2004, 2026], baseVoltage: 12, alternatorAmps: 0, hasDualBattery: false, maxSolar: 400, typicalBatterySpace: "medium (A-frame or front boot)", typicalInverterWattage: 2000, factoryBatteryAh: 100, commonUpgrades: ["200Ah LFP", "300W solar", "2000W inverter", "Microwave on inverter"], notes: "Australia's best-selling caravan. Pop-top for low towing height. Many floor plans.", roofArea: 7.0, chassis: "caravan", lengthM: 6.30, heightM: 2.60, widthM: 2.46 },
  { type: "rv", make: "Jayco", model: "Journey", years: [2016, 2026], baseVoltage: 12, alternatorAmps: 0, hasDualBattery: false, maxSolar: 400, typicalBatterySpace: "medium", typicalInverterWattage: 2000, factoryBatteryAh: 100, commonUpgrades: ["200Ah LFP", "300W solar", "2000W inverter"], notes: "Pop-top caravan. Lighter than Expanda. Good for smaller tow vehicles.", roofArea: 6.5, chassis: "caravan", lengthM: 5.80, heightM: 2.50, widthM: 2.44 },
  { type: "rv", make: "Jayco", model: "Silverline", years: [2012, 2026], baseVoltage: 12, alternatorAmps: 0, hasDualBattery: false, maxSolar: 600, typicalBatterySpace: "large", typicalInverterWattage: 3000, factoryBatteryAh: 200, commonUpgrades: ["300Ah LFP", "400W solar", "3000W inverter", "Washing machine"], notes: "Premium full-height caravan. Luxury touring. Large battery/solar capacity.", roofArea: 9.0, chassis: "caravan", lengthM: 7.40, heightM: 2.90, widthM: 2.49 },
  { type: "rv", make: "Jayco", model: "Basestation", years: [2018, 2026], baseVoltage: 12, alternatorAmps: 0, hasDualBattery: false, maxSolar: 600, typicalBatterySpace: "large", typicalInverterWattage: 3000, factoryBatteryAh: 200, commonUpgrades: ["400Ah LFP", "500W solar", "3000W inverter"], notes: "Toy hauler caravan. Garage area for motorbikes. Heavy duty off-road.", roofArea: 9.0, chassis: "caravan", lengthM: 7.50, heightM: 2.90, widthM: 2.49 },
  { type: "rv", make: "Jayco", model: "Swan", years: [2000, 2026], baseVoltage: 12, alternatorAmps: 0, hasDualBattery: false, maxSolar: 300, typicalBatterySpace: "medium", typicalInverterWattage: 1500, factoryBatteryAh: 80, commonUpgrades: ["100Ah LFP", "200W solar", "1500W inverter"], notes: "Compact pop-top. Very light. Good for soft-road touring.", roofArea: 5.5, chassis: "caravan", lengthM: 5.40, heightM: 2.40, widthM: 2.35 },
  { type: "rv", make: "Jayco", model: "Conquest", years: [2010, 2016], baseVoltage: 12, alternatorAmps: 0, hasDualBattery: false, maxSolar: 400, typicalBatterySpace: "medium", typicalInverterWattage: 2000, factoryBatteryAh: 100, commonUpgrades: ["200Ah AGM", "300W solar"], notes: "Older model. Pre-Expanda era. Many still on the road.", roofArea: 7.0, chassis: "caravan", lengthM: 6.50, heightM: 2.65, widthM: 2.44 },

  // ─── Airstream ────────────────────────────────────────────────────────────
  { type: "rv", make: "Airstream", model: "Classic", years: [2015, 2026], baseVoltage: 12, alternatorAmps: 0, hasDualBattery: false, maxSolar: 400, typicalBatterySpace: "medium (front trunk)", typicalInverterWattage: 2000, factoryBatteryAh: 80, commonUpgrades: ["200Ah LFP", "300W solar", "2000W inverter"], notes: "Iconic aluminum trailer. 30 and 33 foot models. USA built.", roofArea: 7.5, chassis: "caravan", lengthM: 9.14, heightM: 2.74, widthM: 2.44 },
  { type: "rv", make: "Airstream", model: "Basecamp", years: [2016, 2026], baseVoltage: 12, alternatorAmps: 0, hasDualBattery: false, maxSolar: 200, typicalBatterySpace: "small", typicalInverterWattage: 1000, factoryBatteryAh: 60, commonUpgrades: ["100Ah LFP", "150W solar", "1000W inverter"], notes: "Compact adventure trailer. Towable by small SUVs. Very light.", roofArea: 4.0, chassis: "caravan", lengthM: 4.88, heightM: 2.29, widthM: 2.13 },
  { type: "rv", make: "Airstream", model: "Bambi", years: [2000, 2026], baseVoltage: 12, alternatorAmps: 0, hasDualBattery: false, maxSolar: 250, typicalBatterySpace: "small", typicalInverterWattage: 1000, factoryBatteryAh: 60, commonUpgrades: ["100Ah LFP", "150W solar", "1000W inverter"], notes: "Small single-axle Airstream. 16 to 22 foot lengths.", roofArea: 5.0, chassis: "caravan", lengthM: 6.10, heightM: 2.59, widthM: 2.44 },

  // ─── Winnebago ────────────────────────────────────────────────────────────
  { type: "rv", make: "Winnebago", model: "Travato", years: [2014, 2026], baseVoltage: 12, alternatorAmps: 220, hasDualBattery: true, maxSolar: 300, typicalBatterySpace: "medium (underfloor)", typicalInverterWattage: 2000, factoryBatteryAh: 200, commonUpgrades: ["400Ah LFP", "200W solar", "3000W inverter"], notes: "Ram ProMaster based Class B. Very popular in USA. 59G and 59K floor plans.", roofArea: 6.0, chassis: "FR", lengthM: 6.10, heightM: 2.59, widthM: 2.05, payloadKg: 800 },
  { type: "rv", make: "Winnebago", model: "Revel", years: [2018, 2026], baseVoltage: 12, alternatorAmps: 220, hasDualBattery: true, maxSolar: 300, typicalBatterySpace: "large (garage under bed)", typicalInverterWattage: 2000, factoryBatteryAh: 320, commonUpgrades: ["Lithium expansion", "Solar expansion"], notes: "Sprinter 4x4 based adventure van. Built-in wet bath. Garage for bikes.", roofArea: 5.5, chassis: "4WD", lengthM: 5.93, heightM: 2.80, widthM: 2.02, payloadKg: 700 },
  { type: "rv", make: "Winnebago", model: "Ekko", years: [2021, 2026], baseVoltage: 12, alternatorAmps: 220, hasDualBattery: true, maxSolar: 400, typicalBatterySpace: "large", typicalInverterWattage: 3000, factoryBatteryAh: 320, commonUpgrades: ["Solar expansion", "Additional battery"], notes: "Sprinter AWD based. All-season with insulated tanks. Large battery standard.", roofArea: 6.5, chassis: "AWD", lengthM: 6.09, heightM: 2.80, widthM: 2.06, payloadKg: 800 },

  // ─── Thor ─────────────────────────────────────────────────────────────────
  { type: "rv", make: "Thor Motor Coach", model: "Sequence", years: [2021, 2026], baseVoltage: 12, alternatorAmps: 220, hasDualBattery: true, maxSolar: 250, typicalBatterySpace: "medium", typicalInverterWattage: 2000, factoryBatteryAh: 200, commonUpgrades: ["300Ah LFP", "200W solar"], notes: "Ram ProMaster based Class B. Affordable entry point.", roofArea: 5.5, chassis: "FR", lengthM: 6.10, heightM: 2.59, widthM: 2.05, payloadKg: 750 },
  { type: "rv", make: "Thor Motor Coach", model: "Scope", years: [2023, 2026], baseVoltage: 12, alternatorAmps: 220, hasDualBattery: true, maxSolar: 250, typicalBatterySpace: "medium", typicalInverterWattage: 2000, factoryBatteryAh: 200, commonUpgrades: ["300Ah LFP", "200W solar"], notes: "Updated Sequence with better interior. Pop-top available.", roofArea: 5.5, chassis: "FR", lengthM: 6.10, heightM: 2.59, widthM: 2.05, payloadKg: 750 },

  // ─── Tiffin / Newmar ──────────────────────────────────────────────────────
  { type: "rv", make: "Tiffin", model: "Allegro Bus", years: [2000, 2026], baseVoltage: 12, alternatorAmps: 0, hasDualBattery: false, maxSolar: 800, typicalBatterySpace: "very large", typicalInverterWattage: 5000, factoryBatteryAh: 400, commonUpgrades: ["800Ah LFP", "1000W solar", "8000W inverter"], notes: "Premium diesel pusher. Very large electrical capacity. Residential fridge standard.", roofArea: 15.0, chassis: "rear pusher", lengthM: 12.50, heightM: 3.81, widthM: 2.59 },
  { type: "rv", make: "Newmar", model: "Dutch Star", years: [2000, 2026], baseVoltage: 12, alternatorAmps: 0, hasDualBattery: false, maxSolar: 800, typicalBatterySpace: "very large", typicalInverterWattage: 5000, factoryBatteryAh: 400, commonUpgrades: ["800Ah LFP", "1000W solar", "8000W inverter"], notes: "Luxury diesel pusher. Four-slide models. Massive roof for solar.", roofArea: 15.0, chassis: "rear pusher", lengthM: 12.50, heightM: 3.81, widthM: 2.59 },

  // ─── Hymer / European motorhomes ──────────────────────────────────────────
  { type: "rv", make: "Hymer", model: "B-Class", years: [2015, 2026], baseVoltage: 12, alternatorAmps: 180, hasDualBattery: true, maxSolar: 400, typicalBatterySpace: "large", typicalInverterWattage: 3000, factoryBatteryAh: 200, commonUpgrades: ["300Ah LFP", "400W solar"], notes: "Premium German motorhome. Fiat Ducato or Mercedes base. Very high build quality.", roofArea: 8.0, chassis: "FR", lengthM: 7.49, heightM: 2.95, widthM: 2.30, payloadKg: 800 },
  { type: "rv", make: "Hymer", model: "Exsis", years: [2010, 2026], baseVoltage: 12, alternatorAmps: 180, hasDualBattery: true, maxSolar: 400, typicalBatterySpace: "large", typicalInverterWattage: 2000, factoryBatteryAh: 200, commonUpgrades: ["300Ah LFP", "300W solar"], notes: "Compact motorhome. Under 6m length in Europe.", roofArea: 7.0, chassis: "FR", lengthM: 5.99, heightM: 2.75, widthM: 2.30, payloadKg: 700 },

  // ─── Leisure Travel Vans ─────────────────────────────────────────────────
  { type: "rv", make: "Leisure Travel Vans", model: "Unity", years: [2015, 2026], baseVoltage: 12, alternatorAmps: 220, hasDualBattery: true, maxSolar: 300, typicalBatterySpace: "medium", typicalInverterWattage: 3000, factoryBatteryAh: 200, commonUpgrades: ["300Ah LFP", "300W solar"], notes: "Mercedes Sprinter based Class B+. Canadian built. High quality.", roofArea: 7.0, chassis: "FR", lengthM: 7.32, heightM: 2.87, widthM: 2.30, payloadKg: 800 },
  { type: "rv", make: "Leisure Travel Vans", model: "Wonder", years: [2018, 2026], baseVoltage: 12, alternatorAmps: 220, hasDualBattery: true, maxSolar: 300, typicalBatterySpace: "medium", typicalInverterWattage: 2000, factoryBatteryAh: 200, commonUpgrades: ["300Ah LFP", "300W solar"], notes: "Ford Transit based. Rear twin or murphy bed layouts.", roofArea: 7.0, chassis: "FR", lengthM: 6.71, heightM: 2.77, widthM: 2.30, payloadKg: 800 },

  // ─── Beneteau ─────────────────────────────────────────────────────────────
  { type: "marine", make: "Beneteau", model: "Oceanis 40.1", years: [2020, 2026], baseVoltage: 12, alternatorAmps: 80, hasDualBattery: false, maxSolar: 400, typicalBatterySpace: "medium (lazarette)", typicalInverterWattage: 2000, factoryBatteryAh: 200, commonUpgrades: ["400Ah LFP", "300W solar bimini", "2000W inverter"], notes: "Popular cruising yacht. Good for liveaboard solar. Electric winch option.", roofArea: 4.0, chassis: "monohull", lengthM: 12.87, heightM: 19.80, widthM: 4.18 },
  { type: "marine", make: "Beneteau", model: "Oceanis 51.1", years: [2018, 2026], baseVoltage: 12, alternatorAmps: 100, hasDualBattery: false, maxSolar: 600, typicalBatterySpace: "large", typicalInverterWattage: 3000, factoryBatteryAh: 300, commonUpgrades: ["600Ah LFP", "500W solar", "3000W inverter"], notes: "Large cruising yacht. Massive solar arch potential.", roofArea: 6.0, chassis: "monohull", lengthM: 15.94, heightM: 22.00, widthM: 4.92 },

  // ─── Lagoon ─────────────────────────────────────────────────────────────────
  { type: "marine", make: "Lagoon", model: "40", years: [2018, 2026], baseVoltage: 12, alternatorAmps: 80, hasDualBattery: false, maxSolar: 800, typicalBatterySpace: "very large (bridge deck compartments)", typicalInverterWattage: 3000, factoryBatteryAh: 400, commonUpgrades: ["600Ah LFP", "800W solar bimini + arch", "5000W inverter"], notes: "Most popular cruising catamaran. Huge roof/bimini for solar. Charter and private.", roofArea: 12.0, chassis: "catamaran", lengthM: 11.74, heightM: 19.00, widthM: 6.76 },
  { type: "marine", make: "Lagoon", model: "46", years: [2019, 2026], baseVoltage: 12, alternatorAmps: 100, hasDualBattery: false, maxSolar: 1000, typicalBatterySpace: "very large", typicalInverterWattage: 5000, factoryBatteryAh: 600, commonUpgrades: ["800Ah LFP", "1000W solar", "5000W inverter"], notes: "Premium cruising catamaran. Massive energy capacity for electric cooking.", roofArea: 14.0, chassis: "catamaran", lengthM: 13.99, heightM: 21.00, widthM: 7.78 },

  // ─── Bavaria / Hanse ──────────────────────────────────────────────────────
  { type: "marine", make: "Bavaria", model: "Cruiser 37", years: [2014, 2026], baseVoltage: 12, alternatorAmps: 60, hasDualBattery: false, maxSolar: 250, typicalBatterySpace: "medium", typicalInverterWattage: 2000, factoryBatteryAh: 160, commonUpgrades: ["200Ah LFP", "200W solar", "2000W inverter"], notes: "Popular European cruising yacht. Good for Mediterranean liveaboard.", roofArea: 3.0, chassis: "monohull", lengthM: 11.30, heightM: 17.50, widthM: 3.67 },
  { type: "marine", make: "Hanse", model: "458", years: [2018, 2026], baseVoltage: 12, alternatorAmps: 80, hasDualBattery: false, maxSolar: 300, typicalBatterySpace: "medium", typicalInverterWattage: 2000, factoryBatteryAh: 200, commonUpgrades: ["300Ah LFP", "300W solar", "2000W inverter"], notes: "Modern cruising yacht. Self-tacking jib. Good solar arch setup.", roofArea: 3.5, chassis: "monohull", lengthM: 13.95, heightM: 20.50, widthM: 4.38 },

  // ─── Nordhavn / Selene ────────────────────────────────────────────────────
  { type: "marine", make: "Nordhavn", model: "47", years: [2000, 2026], baseVoltage: 12, alternatorAmps: 200, hasDualBattery: false, maxSolar: 500, typicalBatterySpace: "very large (engine room + lazarette)", typicalInverterWattage: 5000, factoryBatteryAh: 800, commonUpgrades: ["1000Ah LFP", "500W solar", "8000W inverter"], notes: "Bluewater trawler yacht. Very large battery banks standard. Long-range cruiser.", roofArea: 8.0, chassis: "trawler", lengthM: 14.33, heightM: 5.00, widthM: 4.50 },
];

// ═══════════════════════════════════════════════════════════════════════════════
//  Variant / Trim overrides — engine codes, body styles, factory spec diffs
//  Each variant maps to: alternatorAmps override, heightM override, notes
// ═══════════════════════════════════════════════════════════════════════════════

export interface VehicleVariant {
  code: string;          // "315 CDI", "319", "4x4", "LWB", "Hi-Roof"
  make: string;
  model: string;
  alternatorAmps?: number;
  heightM?: number;
  roofArea?: number;
  payloadKg?: number;
  maxSolar?: number;
  notes?: string;
}

export const ALL_VARIANTS: VehicleVariant[] = [
  // Mercedes-Benz Sprinter
  { code: "313 CDI", make: "Mercedes-Benz", model: "Sprinter", alternatorAmps: 150, notes: "Lower output diesel. 150A alternator." },
  { code: "315 CDI", make: "Mercedes-Benz", model: "Sprinter", alternatorAmps: 190, notes: "Mid-output diesel. 190A alternator." },
  { code: "316 CDI", make: "Mercedes-Benz", model: "Sprinter", alternatorAmps: 220, notes: "Standard output diesel. 220A alternator from factory." },
  { code: "319 CDI", make: "Mercedes-Benz", model: "Sprinter", alternatorAmps: 220, notes: "High-output diesel. 220A alternator." },
  { code: "4x4", make: "Mercedes-Benz", model: "Sprinter", heightM: 2.59, roofArea: 7.5, notes: "Factory 4x4. Slightly shorter roof than RWD." },
  { code: "LWB", make: "Mercedes-Benz", model: "Sprinter", lengthM: 6.93, notes: "Long wheelbase. Extra meter of length." },
  { code: "MWB", make: "Mercedes-Benz", model: "Sprinter", lengthM: 5.93, notes: "Medium wheelbase. Standard length." },
  { code: "SWB", make: "Mercedes-Benz", model: "Sprinter", lengthM: 5.26, notes: "Short wheelbase. Compact for city builds." },
  { code: "Hi-Roof", make: "Mercedes-Benz", model: "Sprinter", heightM: 2.80, roofArea: 9.5, notes: "Super high roof. Extra headroom, more solar area." },
  { code: "Low-Roof", make: "Mercedes-Benz", model: "Sprinter", heightM: 2.25, roofArea: 6.5, notes: "Low roof. Limited standing height. Reduced solar area." },

  // Ford Transit
  { code: "EcoBoost", make: "Ford", model: "Transit", alternatorAmps: 240, notes: "3.5L EcoBoost petrol. 240A alternator." },
  { code: "TDCi", make: "Ford", model: "Transit", alternatorAmps: 175, notes: "2.0L diesel. 175A alternator standard." },
  { code: "AWD", make: "Ford", model: "Transit", notes: "All-wheel drive. Good for snow and rough terrain." },
  { code: "High Roof", make: "Ford", model: "Transit", heightM: 2.77, roofArea: 9.0, notes: "High roof variant. More headroom and solar area." },

  // VW Crafter
  { code: "TDI", make: "Volkswagen", model: "Crafter", alternatorAmps: 180, notes: "2.0L diesel. Standard 180A alternator." },
  { code: "4Motion", make: "Volkswagen", model: "Crafter", notes: "Factory AWD. Good for winter builds." },

  // VW Transporter
  { code: "TDI", make: "Volkswagen", model: "Transporter T6.1", alternatorAmps: 220, notes: "2.0L diesel. 220A alternator on newer models." },
  { code: "California", make: "Volkswagen", model: "Transporter T6.1", notes: "Factory camper conversion. Built-in kitchen and bed." },

  // Renault Master
  { code: "dCi 130", make: "Renault", model: "Master", alternatorAmps: 125, notes: "2.3L diesel. Standard 125A alternator." },
  { code: "dCi 150", make: "Renault", model: "Master", alternatorAmps: 150, notes: "Higher output diesel. 150A alternator." },

  // Fiat Ducato
  { code: "Multijet", make: "Fiat", model: "Ducato", alternatorAmps: 180, notes: "2.3L diesel. Standard 180A alternator." },
  { code: "XLWB", make: "Fiat", model: "Ducato", lengthM: 6.36, notes: "Extra long wheelbase. Maximum cargo space." },

  // Iveco Daily
  { code: "3.0L", make: "Iveco", model: "Daily", alternatorAmps: 180, notes: "3.0L diesel. Standard 180A alternator." },
  { code: "Hi-Matic", make: "Iveco", model: "Daily", notes: "8-speed automatic. Smoother driving." },

  // Toyota
  { code: "SR5", make: "Toyota", model: "HiLux", alternatorAmps: 130, notes: "Standard dual cab. 130A alternator." },
  { code: "Rogue", make: "Toyota", model: "HiLux", alternatorAmps: 130, notes: "Premium spec. Same 130A alternator." },
  { code: "GXL", make: "Toyota", model: "LandCruiser 70 Series", alternatorAmps: 130, notes: "Standard spec. 130A alternator." },
  { code: "VX", make: "Toyota", model: "LandCruiser 300 Series", alternatorAmps: 190, notes: "Luxury spec. Same 190A alternator." },
  { code: "Kakadu", make: "Toyota", model: "Prado 150", alternatorAmps: 130, notes: "Top spec Prado. Same 130A alternator." },

  // Ford Ranger
  { code: "Wildtrak", make: "Ford", model: "Ranger", alternatorAmps: 150, notes: "Premium spec. Same 150A alternator." },
  { code: "XLT", make: "Ford", model: "Ranger", alternatorAmps: 150, notes: "Mid spec. Same 150A alternator." },
  { code: "Raptor", make: "Ford", model: "Ranger", alternatorAmps: 150, notes: "High performance. V6 3.0L twin-turbo." },

  // Isuzu
  { code: "LS-U", make: "Isuzu", model: "D-MAX", alternatorAmps: 110, notes: "Mid spec. 110A alternator." },
  { code: "X-Terrain", make: "Isuzu", model: "D-MAX", alternatorAmps: 110, notes: "Top spec. Same 110A alternator." },

  // RAM
  { code: "Rebel", make: "RAM", model: "1500", alternatorAmps: 180, notes: "Off-road spec. Same 180A alternator." },
  { code: "Laramie", make: "RAM", model: "1500", alternatorAmps: 180, notes: "Luxury spec. Same 180A alternator." },
  { code: "Cummins", make: "RAM", model: "2500", alternatorAmps: 220, notes: "6.7L diesel. 220A alternator." },

  // Nissan
  { code: "ST-X", make: "Nissan", model: "Navara", alternatorAmps: 130, notes: "Top spec. Same 130A alternator." },
  { code: "Ti", make: "Nissan", model: "Patrol Y62", alternatorAmps: 130, notes: "Luxury spec. 5.6L V8." },

  // Jeep
  { code: "Rubicon", make: "Jeep", model: "Wrangler JL", alternatorAmps: 220, notes: "Off-road spec. Same 220A alternator." },
  { code: "Sahara", make: "Jeep", model: "Wrangler JL", alternatorAmps: 220, notes: "Luxury off-road. Same 220A alternator." },

  // Land Rover
  { code: "110", make: "Land Rover", model: "Defender L663", alternatorAmps: 180, notes: "Standard 5-door. 180A alternator." },
  { code: "90", make: "Land Rover", model: "Defender L663", alternatorAmps: 180, lengthM: 4.32, notes: "Short 3-door. Compact but still capable." },
  { code: "130", make: "Land Rover", model: "Defender L663", alternatorAmps: 180, lengthM: 5.36, notes: "Long wheelbase. Extra cargo space." },

  // Winnebago
  { code: "59G", make: "Winnebago", model: "Travato", notes: "Twin bed floor plan. Rear bath." },
  { code: "59K", make: "Winnebago", model: "Travato", notes: "Murphy bed floor plan. Front bath." },
];

// ─── Index helpers ──────────────────────────────────────────────────────────

const ALL_MAKES = Array.from(new Set(ALL_VEHICLES.map((v) => v.make)));
const ALL_MODELS = Array.from(new Set(ALL_VEHICLES.map((v) => v.model)));

export function getAllMakes(): string[] { return ALL_MAKES; }
export function getAllModels(): string[] { return ALL_MODELS; }
export function getAllVehicleNames(): string[] {
  return ALL_VEHICLES.map((v) => `${v.make} ${v.model}`);
}

/** Find vehicles by make (exact or partial) */
export function findByMake(makeQuery: string): VehicleDefaults[] {
  const q = makeQuery.toLowerCase();
  return ALL_VEHICLES.filter(
    (v) => v.make.toLowerCase() === q || v.make.toLowerCase().includes(q)
  );
}

/** Find vehicles by model (exact or partial) */
export function findByModel(modelQuery: string): VehicleDefaults[] {
  const q = modelQuery.toLowerCase();
  return ALL_VEHICLES.filter(
    (v) => v.model.toLowerCase() === q || v.model.toLowerCase().includes(q)
  );
}

/** Find a specific make + model match */
export function findExactVehicle(make: string, model: string): VehicleDefaults | undefined {
  return ALL_VEHICLES.find(
    (v) => v.make.toLowerCase() === make.toLowerCase() && v.model.toLowerCase() === model.toLowerCase()
  );
}

/** Get all models for a given make */
export function getModelsByMake(make: string): string[] {
  return ALL_VEHICLES
    .filter((v) => v.make.toLowerCase() === make.toLowerCase())
    .map((v) => v.model);
}

/** Get all makes for a given vehicle type */
export function getMakesByType(type: VehicleDefaults["type"]): string[] {
  return Array.from(
    new Set(ALL_VEHICLES.filter((v) => v.type === type).map((v) => v.make))
  );
}

/** Return year range string for display */
export function getYearRange(vehicle: VehicleDefaults): string {
  const [from, to] = vehicle.years;
  return to >= new Date().getFullYear()
    ? `${from}–present`
    : `${from}–${to}`;
}

/** Check if a year is valid for a vehicle */
export function isValidYear(vehicle: VehicleDefaults, year: number): boolean {
  const [from, to] = vehicle.years;
  return year >= from && year <= to;
}

// ─── Variant / Trim helpers ────────────────────────────────────────────────

/** Get all known variant codes for a make+model */
export function getVariantsByMakeModel(make: string, model: string): VehicleVariant[] {
  return ALL_VARIANTS.filter(
    (v) => v.make.toLowerCase() === make.toLowerCase() && v.model.toLowerCase() === model.toLowerCase()
  );
}

/** Find variant by partial code (e.g. "315" → "315 CDI") */
export function fuzzyFindVariant(query: string, make: string, model: string): VehicleVariant | undefined {
  const q = query.toLowerCase().trim();
  if (!q) return undefined;
  const pool = getVariantsByMakeModel(make, model);
  let best: { variant: VehicleVariant; score: number } | undefined;
  for (const v of pool) {
    const code = v.code.toLowerCase();
    let score = 0;
    if (code === q) score = 100;
    else if (code.startsWith(q)) score = 80;
    else if (code.includes(q)) score = 60;
    // Also match partial codes — "315" should match "315 CDI"
    else {
      const words = code.split(/[\s\-/]+/);
      for (const word of words) {
        if (word.startsWith(q)) { score = 50; break; }
        if (word.includes(q)) { score = 30; break; }
      }
    }
    if (score > 0 && (!best || score > best.score)) best = { variant: v, score };
  }
  return best?.variant;
}

/** Merge a vehicle's base defaults with variant overrides */
export function resolveVehicleWithVariant(
  vehicle: VehicleDefaults,
  variantCode: string | null,
): VehicleDefaults {
  if (!variantCode) return vehicle;
  const variant = fuzzyFindVariant(variantCode, vehicle.make, vehicle.model);
  if (!variant) return vehicle;
  return {
    ...vehicle,
    alternatorAmps: variant.alternatorAmps ?? vehicle.alternatorAmps,
    heightM: variant.heightM ?? vehicle.heightM,
    roofArea: variant.roofArea ?? vehicle.roofArea,
    payloadKg: variant.payloadKg ?? vehicle.payloadKg,
    maxSolar: variant.maxSolar ?? vehicle.maxSolar,
    notes: variant.notes ? `${vehicle.notes} | ${variant.notes}` : vehicle.notes,
  };
}

// ─── VIN / Rego Parser (mock — real app calls NHTSA/RegCheck API) ───────────

const VIN_MAKE_PREFIXES: Record<string, string> = {
  "WDB": "Mercedes-Benz", "WDC": "Mercedes-Benz", "WDD": "Mercedes-Benz",
  "WV1": "Volkswagen", "WV2": "Volkswagen", "WV3": "Volkswagen",
  "1FT": "Ford", "1FME": "Ford", "1FM5": "Ford", "1FT7": "Ford",
  "3AL": "Ford", "8AF": "Ford",
  "JT": "Toyota", "JTE": "Toyota", "JTM": "Toyota", "JTF": "Toyota",
  "ML3": "Toyota", "MR0": "Toyota",
  "1GC": "RAM", "1C6": "RAM", "3C6": "RAM",
  "MNT": "Isuzu", "MP1": "Isuzu",
  "MMB": "Mitsubishi", "JMY": "Mitsubishi", "JMF": "Mitsubishi",
  "JA": "Isuzu", "JA4": "Mitsubishi",
  "SAL": "Land Rover", "SAR": "Land Rover",
  "1J4": "Jeep", "1C4": "Jeep", "3C4": "Jeep",
  "1N4": "Nissan", "3N1": "Nissan", "MNT": "Nissan", "MLH": "Nissan",
  "ZN6": "LDV", "LSV": "LDV",
  "ZFA": "Fiat", "3C3": "Fiat",
  "1GT": "Iveco", "WDZ": "Iveco",
  "VF1": "Renault", "ML4": "Renault",
  "1UJ": "Jayco", "1UJ": "Jayco",
  "1ST": "Airstream",
  "1FB": "Winnebago", "1W9": "Winnebago",
  "5B4": "Thor Motor Coach",
  "1RF": "Tiffin", "1RF": "Newmar",
  "1GT": "Hymer",
  "1G6": "Leisure Travel Vans",
  "1G6": "Nordhavn", "1G6": "Beneteau", // boat HINs vary wildly
};

export interface ParsedVinResult {
  make: string | null;
  model: string | null;
  year: number | null;
  confidence: "high" | "medium" | "low";
  source: "vin_prefix" | "vin_year" | "fuzzy_match" | "unknown";
}

/** Extract year from VIN position 10 (standard ISO 3779) */
function vinYear(vin: string): number | null {
  if (vin.length < 10) return null;
  const c = vin[9].toUpperCase();
  const map: Record<string, number> = {
    A: 2010, B: 2011, C: 2012, D: 2013, E: 2014, F: 2015,
    G: 2016, H: 2017, J: 2018, K: 2019, L: 2020, M: 2021,
    N: 2022, P: 2023, R: 2024, S: 2025, T: 2026, V: 2027,
    W: 1998, X: 1999, Y: 2000, 1: 2001, 2: 2002, 3: 2003,
    4: 2004, 5: 2005, 6: 2006, 7: 2007, 8: 2008, 9: 2009,
  };
  return map[c] ?? null;
}

export function parseVin(vin: string): ParsedVinResult {
  const cleaned = vin.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  if (cleaned.length !== 17 && cleaned.length < 11) {
    return { make: null, model: null, year: null, confidence: "low", source: "unknown" };
  }

  // Try prefix match
  let make: string | null = null;
  for (const [prefix, brand] of Object.entries(VIN_MAKE_PREFIXES)) {
    if (cleaned.startsWith(prefix)) { make = brand; break; }
  }

  const year = vinYear(cleaned);

  if (make && year) {
    // Try fuzzy model match from make + year
    const candidates = ALL_VEHICLES.filter((v) => v.make === make && year >= v.years[0] && year <= v.years[1]);
    if (candidates.length === 1) {
      return { make, model: candidates[0].model, year, confidence: "high", source: "vin_prefix" };
    }
    if (candidates.length > 1) {
      return { make, model: candidates[0].model, year, confidence: "medium", source: "vin_prefix" };
    }
    return { make, model: null, year, confidence: "medium", source: "vin_prefix" };
  }

  if (year) {
    return { make: null, model: null, year, confidence: "low", source: "vin_year" };
  }

  return { make: null, model: null, year: null, confidence: "low", source: "unknown" };
}

/** Simulate OCR extraction from a rego photo — real app uses Claude Vision */
export function extractVehicleFromRegoText(text: string): ParsedVinResult {
  const q = text.toLowerCase();
  // Look for known make mentions
  for (const v of ALL_VEHICLES) {
    if (q.includes(v.make.toLowerCase()) && q.includes(v.model.toLowerCase())) {
      // Try to find a year
      const yearMatch = text.match(/\b(19\d{2}|20\d{2})\b/);
      const year = yearMatch ? parseInt(yearMatch[1], 10) : null;
      return {
        make: v.make,
        model: v.model,
        year,
        confidence: year ? "high" : "medium",
        source: "fuzzy_match",
      };
    }
  }
  // Partial make match
  for (const v of ALL_VEHICLES) {
    if (q.includes(v.make.toLowerCase())) {
      const yearMatch = text.match(/\b(19\d{2}|20\d{2})\b/);
      const year = yearMatch ? parseInt(yearMatch[1], 10) : null;
      return { make: v.make, model: null, year, confidence: "medium", source: "fuzzy_match" };
    }
  }
  return { make: null, model: null, year: null, confidence: "low", source: "unknown" };
}

// ─── Fuzzy matching ───────────────────────────────────────────────────────────

function levenshteinDistance(a: string, b: string): number {
  const matrix: number[][] = [];
  for (let i = 0; i <= b.length; i++) matrix[i] = [i];
  for (let j = 0; j <= a.length; j++) matrix[0][j] = j;
  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      matrix[i][j] =
        b[i - 1] === a[j - 1]
          ? matrix[i - 1][j - 1]
          : Math.min(
              matrix[i - 1][j - 1] + 1,
              matrix[i][j - 1] + 1,
              matrix[i - 1][j] + 1
            );
    }
  }
  return matrix[b.length][a.length];
}

export function fuzzyFindVehicles(query: string, maxResults = 5): Array<{ vehicle: VehicleDefaults; score: number }> {
  const q = query.toLowerCase().trim();
  if (!q) return [];
  const results: Array<{ vehicle: VehicleDefaults; score: number }> = [];
  for (const v of ALL_VEHICLES) {
    const fullName = `${v.make} ${v.model}`.toLowerCase();
    let score = 0;
    // Exact match on full name
    if (fullName === q) score = 100;
    else if (fullName.startsWith(q)) score = 80;
    else if (fullName.includes(q)) score = 60;
    // Partial make + model
    else if (v.make.toLowerCase().includes(q) || v.model.toLowerCase().includes(q)) score = 40;
    // Fuzzy distance
    else {
      const dist = levenshteinDistance(q, fullName);
      if (dist <= 3) score = Math.max(0, 30 - dist * 8);
    }
    if (score > 0) results.push({ vehicle: v, score });
  }
  return results
    .sort((a, b) => b.score - a.score)
    .slice(0, maxResults);
}

export function fuzzyFindMake(query: string): string | undefined {
  const q = query.toLowerCase().trim();
  if (!q) return undefined;
  let best: { make: string; score: number } | undefined;
  for (const make of ALL_MAKES) {
    const mk = make.toLowerCase();
    let score = 0;
    if (mk === q) score = 100;
    else if (mk.startsWith(q)) score = 80;
    else if (mk.includes(q)) score = 50;
    else {
      const dist = levenshteinDistance(q, mk);
      if (dist <= 2) score = Math.max(0, 40 - dist * 15);
    }
    if (score > 0 && (!best || score > best.score)) best = { make, score };
  }
  return best?.make;
}

export function fuzzyFindModel(query: string, make?: string): string | undefined {
  const q = query.toLowerCase().trim();
  if (!q) return undefined;
  const pool = make
    ? ALL_VEHICLES.filter((v) => v.make.toLowerCase() === make.toLowerCase())
    : ALL_VEHICLES;
  let best: { model: string; score: number } | undefined;
  for (const v of pool) {
    const mod = v.model.toLowerCase();
    let score = 0;
    if (mod === q) score = 100;
    else if (mod.startsWith(q)) score = 80;
    else if (mod.includes(q)) score = 50;
    else {
      const dist = levenshteinDistance(q, mod);
      if (dist <= 2) score = Math.max(0, 40 - dist * 15);
    }
    if (score > 0 && (!best || score > best.score)) best = { model: v.model, score };
  }
  return best?.model;
}

// ─── Component database lookup ──────────────────────────────────────────────

export interface ComponentSuggestion {
  brand: string;
  models: string[];
  category: string;
}

export const KNOWN_COMPONENTS: ComponentSuggestion[] = [
  { brand: "Victron", models: ["SmartSolar MPPT 75/15", "SmartSolar MPPT 100/20", "SmartSolar MPPT 100/30", "SmartSolar MPPT 100/50", "SmartSolar MPPT 150/35", "SmartSolar MPPT 150/45", "SmartSolar MPPT 150/60", "SmartSolar MPPT 150/70", "SmartSolar MPPT 250/60", "SmartSolar MPPT 250/70", "SmartSolar MPPT 250/85", "SmartSolar MPPT 250/100", "BlueSolar MPPT 75/15", "BlueSolar MPPT 100/30", "Phoenix Inverter 12/250", "Phoenix Inverter 12/500", "Phoenix Inverter 12/800", "Phoenix Inverter 12/1200", "Phoenix Inverter 12/1600", "Phoenix Inverter 12/2000", "Phoenix Inverter 12/3000", "MultiPlus 12/500", "MultiPlus 12/800", "MultiPlus 12/1200", "MultiPlus 12/1600", "MultiPlus 12/2000", "MultiPlus 12/3000", "MultiPlus-II 12/3000", "MultiPlus-II 24/3000", "Quattro 12/3000", "Quattro 12/5000", "Quattro 24/5000", "Cerbo GX", "Cerbo-S GX", "Touch 50", "Touch 70", "BMV-712", "SmartShunt 500A", "Smart Battery Sense", "VE.Direct Bluetooth", " Orion-Tr Smart 12/12-18A", "Orion-Tr Smart 12/12-30A", "Orion-Tr Smart 12/24-10A", "Orion-Tr Smart 12/24-15A", "Orion-Tr Smart 24/12-20A", "Orion-Tr Smart 24/12-30A", "Orion-Tr Isolated 12/12-9", "Orion-Tr Isolated 12/12-18", "VE.Bus Smart Dongle", "VE.Can Smart Dongle", "Color Control GX", "Venus GX"], category: "Solar & Power" },
  { brand: "Redarc", models: ["BCDC1225D", "BCDC1240D", "BCDC1250D", "BCDC2420", "Manager30", "RedVision", "TVMS1280", "Tow-Pro Elite", "Tow-Pro Classic", "Alpha100", "Alpha150", "Alpha200", "Alpha250", "Alpha300", "The Arc", "Redarc 2000W Inverter", "Redarc 3000W Inverter", "Redarc 12V 25A Battery Charger", "Redarc 12V 40A Battery Charger", "Redarc 24V 20A Battery Charger", "Redarc Solar Regulator 10A", "Redarc Solar Regulator 20A", "Redarc Solar Regulator 30A", "Redarc 25A DCDC Charger", "Redarc 40A DCDC Charger", "Redarc 50A DCDC Charger", "Redarc 12V 100A Isolator", "Redarc 24V 100A Isolator"], category: "Charging & Control" },
  { brand: "Enerdrive", models: ["ePower B-TEC 100Ah", "ePower B-TEC 125Ah", "ePower B-TEC 200Ah", "ePower B-TEC 300Ah", "ePower B-TEC 400Ah", "ePro Plus Battery Monitor", "ePro HV Battery Monitor", "ePower 12V 40A AC Charger", "ePower 12V 60A AC Charger", "ePower 12V 100A AC Charger", "ePower 24V 30A AC Charger", "ePower 2000W Inverter", "ePower 2600W Inverter", "ePower 3000W Inverter", "ePower 3500W Inverter", "ePower 12V 40A DCDC", "ePower 12V 50A DCDC", "ePower 60A MPPT Solar Controller", "ePower 40A MPPT Solar Controller", "ePower 30A MPPT Solar Controller", "ePower 20A MPPT Solar Controller", "ePanel 2000", "ePanel 3000", "ePanel 5000", "eFlex 100W Panel", "eFlex 150W Panel", "eFlex 200W Panel", "eDrive 1600W", "eDrive 2000W"], category: "Batteries & Inverters" },
  { brand: "Battle Born", models: ["Battle Born 100Ah 12V LiFePO4", "Battle Born 50Ah 12V LiFePO4", "Battle Born GC2 100Ah", "Battle Born GC2 270Ah", "Battle Born Heated 100Ah", "Battle Born 270Ah 12V", "Battle Born 8D 270Ah"], category: "Batteries" },
  { brand: "Renogy", models: ["100W 12V Mono Panel", "175W 12V Flexible Panel", "200W 12V Mono Panel", "320W 24V Mono Panel", "400W Starter Kit", "800W Premium Kit", "1200W Cabin Kit", "Rover 20A MPPT", "Rover 40A MPPT", "Rover 60A MPPT", "Rover 100A MPPT", "DCC50S 12V 50A DCDC", "40A DC-DC", "60A DC-DC", "1000W Pure Sine Inverter", "2000W Pure Sine Inverter", "3000W Pure Sine Inverter", "500A Battery Monitor", "200Ah AGM", "100Ah AGM", "170Ah Lithium", "100Ah Lithium", "3000W Inverter Charger", "5000W Inverter Charger", "20A AC Charger", "40A AC Charger", "60A AC Charger", "BT-1 Bluetooth Module", "Battery Shunt 300A", "Battery Shunt 500A"], category: "Solar & Power" },
  { brand: "Goal Zero", models: ["Yeti 150", "Yeti 200X", "Yeti 400", "Yeti 500X", "Yeti 1000X", "Yeti 1500X", "Yeti 3000X", "Yeti 6000X", "Boulder 50", "Boulder 100", "Boulder 100 Briefcase", "Boulder 200", "Nomad 10", "Nomad 20", "Nomad 50", "Sherpa 100AC", "Sherpa 100PD", "Tanker 3000", "Tanker 5000", "Light House 400", "Light House 600", "Light House Mini"], category: "Portable Power" },
  { brand: "Jackery", models: ["Explorer 240", "Explorer 300", "Explorer 500", "Explorer 1000", "Explorer 1000 Plus", "Explorer 1500", "Explorer 2000", "Explorer 2000 Plus", "Explorer 3000", "SolarSaga 100W", "SolarSaga 200W", "SolarSaga 80W", "SolarSaga 40W Mini", "Power Station 1000", "Power Station 2000 Pro", "Power Station 3000 Pro"], category: "Portable Power" },
  { brand: "Bluetti", models: ["EB3A", "EB55", "EB70", "EB70S", "AC50S", "AC100", "AC200", "AC200MAX", "AC200P", "AC300", "AC500", "AC180", "AC60", "EP500", "EP500 Pro", "EP600", "B230", "B300", "PV120", "PV200", "PV350", "PV420"], category: "Portable Power" },
  { brand: "Ctek", models: ["D250SE", "D250SA", "MXS 5.0", "MXS 7.0", "MXS 10", "MXS 25", "PROSmart 12V 24V", "PRO25S", "PRO60", "CS FREE", "CT5 Start/Stop", "CT5 Powersport", "Battery Sense", "Smart Pass 120S", "Smart Pass 120S Duo"], category: "Chargers" },
  { brand: "Projecta", models: ["IC2500", "IC3000", "IC5000", "IDCDC25", "IDCDC45", "IDCDC50", "SC320D", "PP10", "PP15", "PP20", "PP30", "PP40", "Intelli-Charge 12V 7A", "Intelli-Charge 12V 15A", "Intelli-Charge 12V 25A", "Intelli-Charge 12V 35A", "Battery Monitor BM320", "Battery Monitor BM500", "Solar Charge Controller 10A", "Solar Charge Controller 20A", "Solar Charge Controller 30A"], category: "Charging & Control" },
  { brand: "Baintech", models: ["PowerTop", "PowerTop Plus", "12V Power Outlet", "Dual Battery Kit", "Portable Battery Box", "Power Panel 12V", "Anderson Plug Kit", "Fuse Block 6-Way", "Fuse Block 12-Way", "Battery Tray", "Smart Battery Isolator", "Voltage Sensitive Relay"], category: "Accessories" },
  { brand: "CAMEC", models: ["3-Way Fridge", "RV Fridge 90L", "RV Fridge 150L", "RV Fridge 175L", "RV Fridge 220L", "Washing Machine 2.5kg", "Washing Machine 3kg", "RV Air Conditioner", "RV Heater", "RV Water Pump", "Water Tank 59L", "Water Tank 95L", "Toilet Cassette", "Shower Cubicle", "RV Range Hood", "RV Stove", "RV Oven", "Grill"], category: "RV Appliances" },
  { brand: "Dometic", models: ["CRX 50", "CRX 65", "CRX 80", "CRX 110", "CRX 140", "CRX 195", "CRX 219", "CRX 50S", "CRX 65S", "CRX 80S", "CRX 110S", "CFX3 25", "CFX3 35", "CFX3 45", "CFX3 55IM", "CFX3 75DZ", "CFX3 95DZ", "CFX3 100", "CFX3 110", "CFX3 35IC", "CFX3 45IC", "CoolFreeze CF 26", "CoolFreeze CF 35", "CoolFreeze CF 40", "CoolFreeze CF 50", "CoolFreeze CF 80", "CoolFreeze CF 110", "RTS 60", "RTS 80", "RTS 100", "RTS 120", "Penguin II", "Penguin 3", "FreshJet 1100", "FreshJet 1700", "FreshJet 2200", "FreshJet 3200", "FreshJet 2200T", "FreshLight", "Trio 130", "Trio 150", "Saneo", "CTS 4110", "CIE 130", "CIE 150", "Duo 130", "Duo 150", "DOMETIC PLB40", "DOMETIC PBOX 55", "DOMETIC PBOX 75", "DOMETIC PBOX 90", "DOMETIC PBOX 110", "DOMETIC PBOX 150", "PW 1100", "PW 1500", "PW 2200", "FreshWater 10L", "FreshWater 11L", "FreshWater 13L", "FreshWater 14L", "FreshWater 15L", "Waste Tank", "Pump", "CTTW", "CTTM", "Comfort Control", "RV Fridge 80L", "RV Fridge 120L", "RV Fridge 150L", "RV Fridge 190L", "RV Fridge 220L", "RV Fridge 230L"], category: "Refrigeration & Climate" },
  { brand: "Thetford", models: ["Porta Potti 135", "Porta Potti 165", "Porta Potti 365", "Porta Potti 565", "C200", "C220", "C250", "C260", "C400", "C402", "C403", "C250S", "C260S", "C200CS", "C402X", "C263S", "C224", "C223", "C224CW", "C263", "C263CS", "C402C", "C402C X", "C402X", "C250C", "C260C", "C200C", "C220C", "C223C", "C224C", "C250C S", "C260C S", "C223C S", "C224C S", "C263C", "C263C S", "C402X S", "C402C S", "C263C S", "C402C S X", "N112", "N145", "N150", "N175", "N3090", "N4090", "N4141", "N145M", "N150M", "N175M", "N4090M", "N4141M", "N112M", "N145E", "N150E", "N175E", "N4090E", "N4141E", "N112E", "N4090E", "N4141E", "N145A", "N150A", "N175A", "N4090A", "N4141A", "N112A", "N145D", "N150D", "N175D", "N4090D", "N4141D", "N112D", "N145T", "N150T", "N175T", "N4090T", "N4141T", "N112T", "N145V", "N150V", "N175V", "N4090V", "N4141V", "N112V", "N145R", "N150R", "N175R", "N4090R", "N4141R", "N112R", "N145P", "N150P", "N175P", "N4090P", "N4141P", "N112P"], category: "Sanitation" },
  { brand: "Fusion", models: ["MS-RA70", "MS-RA70N", "MS-RA210", "MS-RA770", "MS-RA770N", "MS-RA670", "MS-BB100", "MS-BB300", "MS-AV750", "MS-AB206", "MS-AB207", "MS-AB150", "MS-SRX400", "MS-RA205", "MS-RA55", "MS-RA70NT", "MS-RA210N", "MS-BT100", "MS-BT200", "MS-IP700", "MS-IP700i", "MS-AV755", "MS-AV760", "MS-WB675", "MS-RA670N", "MS-SRX400N", "MS-BB100R", "MS-BB300R", "MS-RA70NSX", "MS-RA770NSX", "MS-RA70S", "MS-RA70NS", "MS-RA210S", "MS-RA210NS", "MS-RA670S", "MS-RA670NS", "MS-RA770S", "MS-RA770NS"], category: "Audio & Entertainment" },
  { brand: "Navman", models: ["Drive Duo 2.0", "Drive Duo SUV", "Drive", "MY Escape", "MY Escape II", "MY670LMT", "MY670LMT Cam", "EZY400LMT", "EZY270LMT", "EZY560LMT", "EZY450LMT", "Mivue 100", "Mivue 130", "Mivue 140", "Mivue 200", "Mivue 300", "Mivue 330", "Mivue 340", "Mivue 500", "Mivue 550", "Mivue 600", "Mivue 700", "Mivue 800", "Mivue 900", "Mivue 1000", "Mivue 1300", "Mivue 1400", "Mivue 500 Cam", "Mivue 600 Cam", "Mivue 700 Cam", "Mivue 800 Cam", "Mivue 900 Cam", "Mivue 1000 Cam", "Mivue 1300 Cam", "Mivue 1400 Cam", "Mivue 500 Dual", "Mivue 600 Dual", "Mivue 700 Dual", "Mivue 800 Dual", "Mivue 900 Dual", "Mivue 1000 Dual", "Mivue 1300 Dual", "Mivue 1400 Dual", "Mivue 500 Super", "Mivue 600 Super", "Mivue 700 Super", "Mivue 800 Super", "Mivue 900 Super", "Mivue 1000 Super", "Mivue 1300 Super", "Mivue 1400 Super", "Mivue 500 GPS", "Mivue 600 GPS", "Mivue 700 GPS", "Mivue 800 GPS", "Mivue 900 GPS", "Mivue 1000 GPS", "Mivue 1300 GPS", "Mivue 1400 GPS"], category: "Navigation" },
];

/** Search known components by partial query */
export function searchComponents(query: string, maxResults = 6): Array<{ brand: string; model: string; category: string; score: number }> {
  const q = query.toLowerCase().trim();
  if (!q || q.length < 2) return [];
  const results: Array<{ brand: string; model: string; category: string; score: number }> = [];
  for (const comp of KNOWN_COMPONENTS) {
    for (const model of comp.models) {
      const full = `${comp.brand} ${model}`.toLowerCase();
      let score = 0;
      if (full === q) score = 100;
      else if (full.startsWith(q)) score = 80;
      else if (full.includes(q)) score = 50;
      else if (model.toLowerCase().includes(q)) score = 40;
      else if (comp.brand.toLowerCase().includes(q)) score = 30;
      else {
        const dist = levenshteinDistance(q, full);
        if (dist <= 4) score = Math.max(0, 25 - dist * 5);
      }
      if (score > 0) results.push({ brand: comp.brand, model, category: comp.category, score });
    }
  }
  return results.sort((a, b) => b.score - a.score).slice(0, maxResults);
}