/**
 * Community autonomy mock data — demo of regional rig averages
 * Used in Power step and Results step to show we factor real community data
 */

export interface CommunityRigAverage {
  avgAutonomyDays: number;
  avgBatteryAh: number;
  avgSolarW: number;
  avgDailyWh: number;
  topLoads: string[];
  sampleSize: number;
  percentileLabel: string; // e.g. "top 35%"
  /** What most rigs in this region use — LiFePO4, AGM, etc */
  batteryChemistry: string;
  /** Typical system voltage for this rig type in this region */
  systemVoltage: number;
  /** Human-readable rig type label for display */
  rigTypeLabel?: string;
}

const R = (label: string, data: Omit<CommunityRigAverage, "rigTypeLabel">): CommunityRigAverage => ({ ...data, rigTypeLabel: label });

export const COMMUNITY_RIG_AVERAGES: Record<
  string,
  Partial<Record<string, CommunityRigAverage>>
> = {
  // ── Australia (country-level fallback) ──────────────────────────────────
  AU: {
    van:           R("Van & campervan",       { avgAutonomyDays: 2.4, avgBatteryAh: 200, avgSolarW: 320, avgDailyWh: 950, topLoads: ["fridge", "lights", "laptop"], sampleSize: 312, percentileLabel: "top 40%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    rv:            R("RV & motorhome",        { avgAutonomyDays: 2.1, avgBatteryAh: 280, avgSolarW: 420, avgDailyWh: 1400, topLoads: ["fridge", "tv", "microwave"], sampleSize: 189, percentileLabel: "top 35%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    cabin:         R("Off-grid cabin",        { avgAutonomyDays: 3.2, avgBatteryAh: 400, avgSolarW: 800, avgDailyWh: 2200, topLoads: ["fridge", "washing", "tools"], sampleSize: 87, percentileLabel: "top 45%", batteryChemistry: "LiFePO₄", systemVoltage: 24 }),
    marine:        R("Boat & marine",         { avgAutonomyDays: 2.8, avgBatteryAh: 300, avgSolarW: 400, avgDailyWh: 1200, topLoads: ["fridge", "nav", "autopilot"], sampleSize: 54, percentileLabel: "top 38%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    shed:          R("Off-grid shed",         { avgAutonomyDays: 1.8, avgBatteryAh: 200, avgSolarW: 600, avgDailyWh: 1600, topLoads: ["grinder", "compressor", "lights"], sampleSize: 43, percentileLabel: "top 30%", batteryChemistry: "LiFePO₄", systemVoltage: 24 }),
    ute:           R("Ute & 4WD",            { avgAutonomyDays: 2.0, avgBatteryAh: 120, avgSolarW: 200, avgDailyWh: 480, topLoads: ["fridge", "lights", "uhf"], sampleSize: 156, percentileLabel: "top 42%", batteryChemistry: "AGM", systemVoltage: 12 }),
    camper_trailer:R("Camper trailer",        { avgAutonomyDays: 2.3, avgBatteryAh: 200, avgSolarW: 320, avgDailyWh: 880, topLoads: ["fridge", "lights", "fan"], sampleSize: 98, percentileLabel: "top 40%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    caravan:       R("Caravan",              { avgAutonomyDays: 2.2, avgBatteryAh: 200, avgSolarW: 300, avgDailyWh: 1050, topLoads: ["fridge", "tv", "kettle"], sampleSize: 134, percentileLabel: "top 37%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    motorhome:     R("Motorhome",            { avgAutonomyDays: 2.1, avgBatteryAh: 300, avgSolarW: 420, avgDailyWh: 1500, topLoads: ["fridge", "tv", "microwave"], sampleSize: 76, percentileLabel: "top 36%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    rooftop_tent:  R("Rooftop tent",         { avgAutonomyDays: 1.5, avgBatteryAh: 100, avgSolarW: 150, avgDailyWh: 280, topLoads: ["lights", "phone", "fridge"], sampleSize: 67, percentileLabel: "top 28%", batteryChemistry: "AGM", systemVoltage: 12 }),
    skoolie:       R("Bus conversion",        { avgAutonomyDays: 2.9, avgBatteryAh: 400, avgSolarW: 600, avgDailyWh: 1800, topLoads: ["fridge", "ac", "laptop"], sampleSize: 23, percentileLabel: "top 44%", batteryChemistry: "LiFePO₄", systemVoltage: 24 }),
    tiny_home:     R("Tiny home",            { avgAutonomyDays: 3.1, avgBatteryAh: 400, avgSolarW: 800, avgDailyWh: 2400, topLoads: ["fridge", "washing", "hotwater"], sampleSize: 31, percentileLabel: "top 46%", batteryChemistry: "LiFePO₄", systemVoltage: 24 }),
    truck:         R("Ute & 4WD",            { avgAutonomyDays: 2.0, avgBatteryAh: 120, avgSolarW: 200, avgDailyWh: 480, topLoads: ["fridge", "lights", "uhf"], sampleSize: 156, percentileLabel: "top 42%", batteryChemistry: "AGM", systemVoltage: 12 }),
  },

  // ── Australia — sub-region specific data ───────────────────────────────
  "au-qld": {
    van:           R("Van & campervan · QLD",       { avgAutonomyDays: 3.1, avgBatteryAh: 200, avgSolarW: 360, avgDailyWh: 1100, topLoads: ["fridge", "fan", "lights"], sampleSize: 98, percentileLabel: "top 38%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    rv:            R("RV & motorhome · QLD",        { avgAutonomyDays: 2.8, avgBatteryAh: 280, avgSolarW: 460, avgDailyWh: 1500, topLoads: ["fridge", "ac", "tv"], sampleSize: 72, percentileLabel: "top 36%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    cabin:         R("Off-grid cabin · QLD",        { avgAutonomyDays: 3.8, avgBatteryAh: 400, avgSolarW: 900, avgDailyWh: 2400, topLoads: ["fridge", "fan", "tools"], sampleSize: 31, percentileLabel: "top 44%", batteryChemistry: "LiFePO₄", systemVoltage: 24 }),
    truck:         R("Ute & 4WD · QLD",            { avgAutonomyDays: 2.2, avgBatteryAh: 120, avgSolarW: 220, avgDailyWh: 520, topLoads: ["fridge", "fan", "uhf"], sampleSize: 61, percentileLabel: "top 40%", batteryChemistry: "AGM", systemVoltage: 12 }),
    camper_trailer:R("Camper trailer · QLD",        { avgAutonomyDays: 2.6, avgBatteryAh: 200, avgSolarW: 340, avgDailyWh: 920, topLoads: ["fridge", "fan", "lights"], sampleSize: 44, percentileLabel: "top 38%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    caravan:       R("Caravan · QLD",              { avgAutonomyDays: 2.7, avgBatteryAh: 200, avgSolarW: 340, avgDailyWh: 1150, topLoads: ["fridge", "fan", "ac"], sampleSize: 55, percentileLabel: "top 35%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    rooftop_tent:  R("Rooftop tent · QLD",         { avgAutonomyDays: 1.8, avgBatteryAh: 100, avgSolarW: 160, avgDailyWh: 320, topLoads: ["lights", "fan", "fridge"], sampleSize: 29, percentileLabel: "top 30%", batteryChemistry: "AGM", systemVoltage: 12 }),
  },
  "au-nsw": {
    van:           R("Van & campervan · NSW",       { avgAutonomyDays: 2.5, avgBatteryAh: 200, avgSolarW: 320, avgDailyWh: 960, topLoads: ["fridge", "lights", "laptop"], sampleSize: 87, percentileLabel: "top 40%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    rv:            R("RV & motorhome · NSW",        { avgAutonomyDays: 2.2, avgBatteryAh: 280, avgSolarW: 420, avgDailyWh: 1380, topLoads: ["fridge", "tv", "microwave"], sampleSize: 54, percentileLabel: "top 36%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    cabin:         R("Off-grid cabin · NSW",        { avgAutonomyDays: 3.0, avgBatteryAh: 400, avgSolarW: 800, avgDailyWh: 2100, topLoads: ["fridge", "washing", "tools"], sampleSize: 26, percentileLabel: "top 44%", batteryChemistry: "LiFePO₄", systemVoltage: 24 }),
    truck:         R("Ute & 4WD · NSW",            { avgAutonomyDays: 2.0, avgBatteryAh: 120, avgSolarW: 200, avgDailyWh: 470, topLoads: ["fridge", "lights", "uhf"], sampleSize: 43, percentileLabel: "top 41%", batteryChemistry: "AGM", systemVoltage: 12 }),
    camper_trailer:R("Camper trailer · NSW",        { avgAutonomyDays: 2.2, avgBatteryAh: 200, avgSolarW: 300, avgDailyWh: 860, topLoads: ["fridge", "lights", "fan"], sampleSize: 33, percentileLabel: "top 39%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    caravan:       R("Caravan · NSW",              { avgAutonomyDays: 2.1, avgBatteryAh: 200, avgSolarW: 290, avgDailyWh: 1020, topLoads: ["fridge", "tv", "kettle"], sampleSize: 48, percentileLabel: "top 37%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    rooftop_tent:  R("Rooftop tent · NSW",         { avgAutonomyDays: 1.5, avgBatteryAh: 100, avgSolarW: 150, avgDailyWh: 270, topLoads: ["lights", "phone", "fridge"], sampleSize: 22, percentileLabel: "top 28%", batteryChemistry: "AGM", systemVoltage: 12 }),
  },
  "au-vic": {
    van:           R("Van & campervan · VIC",       { avgAutonomyDays: 2.2, avgBatteryAh: 200, avgSolarW: 280, avgDailyWh: 880, topLoads: ["fridge", "heater", "lights"], sampleSize: 76, percentileLabel: "top 42%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    rv:            R("RV & motorhome · VIC",        { avgAutonomyDays: 1.9, avgBatteryAh: 280, avgSolarW: 380, avgDailyWh: 1320, topLoads: ["fridge", "heater", "tv"], sampleSize: 48, percentileLabel: "top 37%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    cabin:         R("Off-grid cabin · VIC",        { avgAutonomyDays: 2.8, avgBatteryAh: 400, avgSolarW: 700, avgDailyWh: 2000, topLoads: ["fridge", "heater", "tools"], sampleSize: 22, percentileLabel: "top 46%", batteryChemistry: "LiFePO₄", systemVoltage: 24 }),
    truck:         R("Ute & 4WD · VIC",            { avgAutonomyDays: 1.8, avgBatteryAh: 120, avgSolarW: 180, avgDailyWh: 440, topLoads: ["fridge", "heater", "lights"], sampleSize: 38, percentileLabel: "top 43%", batteryChemistry: "AGM", systemVoltage: 12 }),
    camper_trailer:R("Camper trailer · VIC",        { avgAutonomyDays: 2.0, avgBatteryAh: 180, avgSolarW: 260, avgDailyWh: 800, topLoads: ["fridge", "heater", "lights"], sampleSize: 28, percentileLabel: "top 41%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    caravan:       R("Caravan · VIC",              { avgAutonomyDays: 2.0, avgBatteryAh: 200, avgSolarW: 260, avgDailyWh: 980, topLoads: ["fridge", "heater", "tv"], sampleSize: 42, percentileLabel: "top 38%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    rooftop_tent:  R("Rooftop tent · VIC",         { avgAutonomyDays: 1.3, avgBatteryAh: 100, avgSolarW: 130, avgDailyWh: 250, topLoads: ["lights", "heater", "phone"], sampleSize: 18, percentileLabel: "top 30%", batteryChemistry: "AGM", systemVoltage: 12 }),
  },
  "au-wa": {
    van:           R("Van & campervan · WA",        { avgAutonomyDays: 3.2, avgBatteryAh: 200, avgSolarW: 380, avgDailyWh: 1020, topLoads: ["fridge", "fan", "lights"], sampleSize: 64, percentileLabel: "top 37%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    rv:            R("RV & motorhome · WA",         { avgAutonomyDays: 3.0, avgBatteryAh: 280, avgSolarW: 480, avgDailyWh: 1550, topLoads: ["fridge", "fan", "tv"], sampleSize: 41, percentileLabel: "top 34%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    truck:         R("Ute & 4WD · WA",             { avgAutonomyDays: 2.3, avgBatteryAh: 150, avgSolarW: 250, avgDailyWh: 560, topLoads: ["fridge", "fan", "uhf"], sampleSize: 52, percentileLabel: "top 39%", batteryChemistry: "AGM", systemVoltage: 12 }),
    camper_trailer:R("Camper trailer · WA",         { avgAutonomyDays: 2.8, avgBatteryAh: 200, avgSolarW: 360, avgDailyWh: 940, topLoads: ["fridge", "fan", "lights"], sampleSize: 37, percentileLabel: "top 37%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    caravan:       R("Caravan · WA",               { avgAutonomyDays: 2.6, avgBatteryAh: 200, avgSolarW: 340, avgDailyWh: 1100, topLoads: ["fridge", "fan", "tv"], sampleSize: 46, percentileLabel: "top 35%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    rooftop_tent:  R("Rooftop tent · WA",          { avgAutonomyDays: 2.0, avgBatteryAh: 100, avgSolarW: 180, avgDailyWh: 340, topLoads: ["fridge", "fan", "lights"], sampleSize: 24, percentileLabel: "top 27%", batteryChemistry: "AGM", systemVoltage: 12 }),
  },
  "au-sa": {
    van:           R("Van & campervan · SA",        { avgAutonomyDays: 2.8, avgBatteryAh: 200, avgSolarW: 340, avgDailyWh: 990, topLoads: ["fridge", "lights", "fan"], sampleSize: 38, percentileLabel: "top 39%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    rv:            R("RV & motorhome · SA",         { avgAutonomyDays: 2.4, avgBatteryAh: 280, avgSolarW: 440, avgDailyWh: 1430, topLoads: ["fridge", "tv", "fan"], sampleSize: 27, percentileLabel: "top 36%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    truck:         R("Ute & 4WD · SA",             { avgAutonomyDays: 2.1, avgBatteryAh: 120, avgSolarW: 210, avgDailyWh: 490, topLoads: ["fridge", "lights", "uhf"], sampleSize: 31, percentileLabel: "top 40%", batteryChemistry: "AGM", systemVoltage: 12 }),
    caravan:       R("Caravan · SA",               { avgAutonomyDays: 2.3, avgBatteryAh: 200, avgSolarW: 310, avgDailyWh: 1060, topLoads: ["fridge", "tv", "fan"], sampleSize: 34, percentileLabel: "top 37%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
  },
  "au-nt": {
    van:           R("Van & campervan · NT",        { avgAutonomyDays: 3.5, avgBatteryAh: 200, avgSolarW: 400, avgDailyWh: 1150, topLoads: ["fridge", "fan", "lights"], sampleSize: 29, percentileLabel: "top 36%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    truck:         R("Ute & 4WD · NT",             { avgAutonomyDays: 2.5, avgBatteryAh: 150, avgSolarW: 260, avgDailyWh: 580, topLoads: ["fridge", "fan", "uhf"], sampleSize: 34, percentileLabel: "top 38%", batteryChemistry: "AGM", systemVoltage: 12 }),
    camper_trailer:R("Camper trailer · NT",         { avgAutonomyDays: 3.0, avgBatteryAh: 200, avgSolarW: 380, avgDailyWh: 980, topLoads: ["fridge", "fan", "lights"], sampleSize: 22, percentileLabel: "top 36%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    caravan:       R("Caravan · NT",               { avgAutonomyDays: 3.0, avgBatteryAh: 200, avgSolarW: 360, avgDailyWh: 1180, topLoads: ["fridge", "fan", "ac"], sampleSize: 19, percentileLabel: "top 34%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
  },
  "au-act": {
    van:           R("Van & campervan · ACT",       { avgAutonomyDays: 2.1, avgBatteryAh: 200, avgSolarW: 300, avgDailyWh: 900, topLoads: ["fridge", "heater", "lights"], sampleSize: 18, percentileLabel: "top 41%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    rv:            R("RV & motorhome · ACT",        { avgAutonomyDays: 1.9, avgBatteryAh: 280, avgSolarW: 380, avgDailyWh: 1300, topLoads: ["fridge", "heater", "tv"], sampleSize: 12, percentileLabel: "top 38%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    truck:         R("Ute & 4WD · ACT",            { avgAutonomyDays: 1.8, avgBatteryAh: 100, avgSolarW: 180, avgDailyWh: 430, topLoads: ["fridge", "heater", "lights"], sampleSize: 14, percentileLabel: "top 43%", batteryChemistry: "AGM", systemVoltage: 12 }),
  },
  "au-tas": {
    van:           R("Van & campervan · TAS",       { avgAutonomyDays: 1.8, avgBatteryAh: 200, avgSolarW: 260, avgDailyWh: 830, topLoads: ["fridge", "heater", "lights"], sampleSize: 22, percentileLabel: "top 43%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    rv:            R("RV & motorhome · TAS",        { avgAutonomyDays: 1.7, avgBatteryAh: 280, avgSolarW: 340, avgDailyWh: 1250, topLoads: ["fridge", "heater", "tv"], sampleSize: 15, percentileLabel: "top 39%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    truck:         R("Ute & 4WD · TAS",            { avgAutonomyDays: 1.6, avgBatteryAh: 100, avgSolarW: 160, avgDailyWh: 400, topLoads: ["fridge", "heater", "lights"], sampleSize: 11, percentileLabel: "top 45%", batteryChemistry: "AGM", systemVoltage: 12 }),
    caravan:       R("Caravan · TAS",              { avgAutonomyDays: 1.7, avgBatteryAh: 180, avgSolarW: 240, avgDailyWh: 960, topLoads: ["fridge", "heater", "tv"], sampleSize: 13, percentileLabel: "top 40%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
  },

  // ── United States — sub-region data ───────────────────────────────────
  US: {
    van:          R("Van & campervan",       { avgAutonomyDays: 2.6, avgBatteryAh: 210, avgSolarW: 340, avgDailyWh: 920, topLoads: ["fridge", "lights", "laptop"], sampleSize: 428, percentileLabel: "top 42%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    rv:           R("RV & motorhome",        { avgAutonomyDays: 2.3, avgBatteryAh: 300, avgSolarW: 450, avgDailyWh: 1450, topLoads: ["fridge", "tv", "ac"], sampleSize: 356, percentileLabel: "top 38%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    cabin:        R("Off-grid cabin",        { avgAutonomyDays: 3.0, avgBatteryAh: 420, avgSolarW: 850, avgDailyWh: 2100, topLoads: ["fridge", "tools", "hotwater"], sampleSize: 198, percentileLabel: "top 44%", batteryChemistry: "LiFePO₄", systemVoltage: 24 }),
    truck:        R("Truck camper",          { avgAutonomyDays: 2.2, avgBatteryAh: 200, avgSolarW: 320, avgDailyWh: 820, topLoads: ["fridge", "lights", "laptop"], sampleSize: 167, percentileLabel: "top 39%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    skoolie:      R("Bus conversion",        { avgAutonomyDays: 2.8, avgBatteryAh: 420, avgSolarW: 650, avgDailyWh: 1750, topLoads: ["fridge", "ac", "laptop"], sampleSize: 89, percentileLabel: "top 43%", batteryChemistry: "LiFePO₄", systemVoltage: 24 }),
    tiny_home:    R("Tiny home",            { avgAutonomyDays: 3.0, avgBatteryAh: 420, avgSolarW: 850, avgDailyWh: 2350, topLoads: ["fridge", "washing", "hotwater"], sampleSize: 112, percentileLabel: "top 45%", batteryChemistry: "LiFePO₄", systemVoltage: 24 }),
    rooftop_tent: R("Rooftop tent",         { avgAutonomyDays: 1.6, avgBatteryAh: 100, avgSolarW: 160, avgDailyWh: 300, topLoads: ["lights", "phone", "fridge"], sampleSize: 94, percentileLabel: "top 30%", batteryChemistry: "AGM", systemVoltage: 12 }),
    camper_trailer: R("Camper trailer",     { avgAutonomyDays: 2.0, avgBatteryAh: 180, avgSolarW: 280, avgDailyWh: 780, topLoads: ["fridge", "lights", "fan"], sampleSize: 78, percentileLabel: "top 38%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    caravan:      R("Travel trailer",       { avgAutonomyDays: 2.1, avgBatteryAh: 220, avgSolarW: 330, avgDailyWh: 1050, topLoads: ["fridge", "tv", "microwave"], sampleSize: 143, percentileLabel: "top 37%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
  },
  "us-southwest": {
    van:          R("Van · Desert SW",       { avgAutonomyDays: 3.4, avgBatteryAh: 200, avgSolarW: 380, avgDailyWh: 1050, topLoads: ["fridge", "fan", "laptop"], sampleSize: 112, percentileLabel: "top 38%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    rv:           R("RV · Desert SW",        { avgAutonomyDays: 3.0, avgBatteryAh: 300, avgSolarW: 500, avgDailyWh: 1600, topLoads: ["fridge", "ac", "tv"], sampleSize: 87, percentileLabel: "top 35%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    truck:        R("Truck · Desert SW",     { avgAutonomyDays: 2.6, avgBatteryAh: 200, avgSolarW: 360, avgDailyWh: 900, topLoads: ["fridge", "fan", "laptop"], sampleSize: 64, percentileLabel: "top 37%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    caravan:      R("Travel trailer · SW",  { avgAutonomyDays: 2.8, avgBatteryAh: 240, avgSolarW: 400, avgDailyWh: 1200, topLoads: ["fridge", "ac", "microwave"], sampleSize: 53, percentileLabel: "top 35%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
  },
  "us-pacific-nw": {
    van:          R("Van · Pacific NW",      { avgAutonomyDays: 1.8, avgBatteryAh: 200, avgSolarW: 260, avgDailyWh: 840, topLoads: ["fridge", "heater", "laptop"], sampleSize: 89, percentileLabel: "top 44%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    rv:           R("RV · Pacific NW",       { avgAutonomyDays: 1.6, avgBatteryAh: 300, avgSolarW: 380, avgDailyWh: 1350, topLoads: ["fridge", "heater", "tv"], sampleSize: 67, percentileLabel: "top 40%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    cabin:        R("Cabin · Pacific NW",    { avgAutonomyDays: 2.4, avgBatteryAh: 420, avgSolarW: 750, avgDailyWh: 2000, topLoads: ["fridge", "heater", "tools"], sampleSize: 44, percentileLabel: "top 46%", batteryChemistry: "LiFePO₄", systemVoltage: 24 }),
  },
  "us-california": {
    van:          R("Van · California",      { avgAutonomyDays: 3.0, avgBatteryAh: 210, avgSolarW: 360, avgDailyWh: 980, topLoads: ["fridge", "lights", "laptop"], sampleSize: 198, percentileLabel: "top 39%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    rv:           R("RV · California",       { avgAutonomyDays: 2.6, avgBatteryAh: 300, avgSolarW: 460, avgDailyWh: 1500, topLoads: ["fridge", "ac", "tv"], sampleSize: 134, percentileLabel: "top 36%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    cabin:        R("Cabin · California",    { avgAutonomyDays: 3.2, avgBatteryAh: 420, avgSolarW: 900, avgDailyWh: 2200, topLoads: ["fridge", "tools", "hotwater"], sampleSize: 78, percentileLabel: "top 43%", batteryChemistry: "LiFePO₄", systemVoltage: 24 }),
  },
  "us-northeast": {
    van:          R("Van · Northeast",       { avgAutonomyDays: 1.9, avgBatteryAh: 210, avgSolarW: 280, avgDailyWh: 860, topLoads: ["fridge", "heater", "laptop"], sampleSize: 78, percentileLabel: "top 43%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    rv:           R("RV · Northeast",        { avgAutonomyDays: 1.7, avgBatteryAh: 300, avgSolarW: 380, avgDailyWh: 1350, topLoads: ["fridge", "heater", "tv"], sampleSize: 56, percentileLabel: "top 40%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    cabin:        R("Cabin · Northeast",     { avgAutonomyDays: 2.5, avgBatteryAh: 420, avgSolarW: 720, avgDailyWh: 1900, topLoads: ["fridge", "heater", "tools"], sampleSize: 43, percentileLabel: "top 45%", batteryChemistry: "LiFePO₄", systemVoltage: 24 }),
  },
  "us-alaska": {
    van:          R("Van · Alaska",          { avgAutonomyDays: 1.2, avgBatteryAh: 220, avgSolarW: 240, avgDailyWh: 780, topLoads: ["fridge", "heater", "lights"], sampleSize: 18, percentileLabel: "top 48%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    cabin:        R("Cabin · Alaska",        { avgAutonomyDays: 1.8, avgBatteryAh: 480, avgSolarW: 800, avgDailyWh: 2100, topLoads: ["heater", "lights", "router"], sampleSize: 12, percentileLabel: "top 50%", batteryChemistry: "LiFePO₄", systemVoltage: 24 }),
  },

  // ── United Kingdom ────────────────────────────────────────────────────
  UK: {
    van:        R("Van & campervan",  { avgAutonomyDays: 2.2, avgBatteryAh: 200, avgSolarW: 280, avgDailyWh: 850, topLoads: ["fridge", "lights", "heater"], sampleSize: 267, percentileLabel: "top 38%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    caravan:    R("Caravan",         { avgAutonomyDays: 2.0, avgBatteryAh: 200, avgSolarW: 280, avgDailyWh: 980, topLoads: ["fridge", "tv", "kettle"], sampleSize: 312, percentileLabel: "top 36%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    motorhome:  R("Motorhome",       { avgAutonomyDays: 2.1, avgBatteryAh: 280, avgSolarW: 360, avgDailyWh: 1350, topLoads: ["fridge", "tv", "microwave"], sampleSize: 198, percentileLabel: "top 37%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    narrowboat: R("Narrowboat",      { avgAutonomyDays: 2.5, avgBatteryAh: 300, avgSolarW: 380, avgDailyWh: 1100, topLoads: ["fridge", "pump", "heater"], sampleSize: 45, percentileLabel: "top 41%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    cabin:      R("Off-grid cabin",  { avgAutonomyDays: 2.8, avgBatteryAh: 380, avgSolarW: 650, avgDailyWh: 1900, topLoads: ["fridge", "tools", "hotwater"], sampleSize: 56, percentileLabel: "top 43%", batteryChemistry: "LiFePO₄", systemVoltage: 24 }),
    truck:      R("4WD & truck",     { avgAutonomyDays: 1.8, avgBatteryAh: 120, avgSolarW: 180, avgDailyWh: 430, topLoads: ["fridge", "lights", "heater"], sampleSize: 38, percentileLabel: "top 42%", batteryChemistry: "AGM", systemVoltage: 12 }),
    rv:         R("Motorhome",       { avgAutonomyDays: 2.1, avgBatteryAh: 280, avgSolarW: 360, avgDailyWh: 1350, topLoads: ["fridge", "tv", "microwave"], sampleSize: 198, percentileLabel: "top 37%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
  },
  "uk-sct": {
    van:        R("Van · Scotland",   { avgAutonomyDays: 1.7, avgBatteryAh: 200, avgSolarW: 240, avgDailyWh: 800, topLoads: ["fridge", "heater", "lights"], sampleSize: 56, percentileLabel: "top 44%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    caravan:    R("Caravan · Scotland", { avgAutonomyDays: 1.6, avgBatteryAh: 200, avgSolarW: 240, avgDailyWh: 920, topLoads: ["fridge", "heater", "tv"], sampleSize: 67, percentileLabel: "top 41%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    rv:         R("Motorhome · Scotland", { avgAutonomyDays: 1.8, avgBatteryAh: 280, avgSolarW: 320, avgDailyWh: 1250, topLoads: ["fridge", "heater", "tv"], sampleSize: 43, percentileLabel: "top 40%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    marine:     R("Boat · Scotland",  { avgAutonomyDays: 2.1, avgBatteryAh: 300, avgSolarW: 340, avgDailyWh: 1050, topLoads: ["fridge", "nav", "heater"], sampleSize: 24, percentileLabel: "top 43%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
  },
  "uk-eng": {
    van:        R("Van · England",    { avgAutonomyDays: 2.3, avgBatteryAh: 200, avgSolarW: 290, avgDailyWh: 860, topLoads: ["fridge", "lights", "heater"], sampleSize: 156, percentileLabel: "top 37%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    caravan:    R("Caravan · England", { avgAutonomyDays: 2.1, avgBatteryAh: 200, avgSolarW: 290, avgDailyWh: 990, topLoads: ["fridge", "tv", "kettle"], sampleSize: 198, percentileLabel: "top 35%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    rv:         R("Motorhome · England", { avgAutonomyDays: 2.2, avgBatteryAh: 280, avgSolarW: 370, avgDailyWh: 1360, topLoads: ["fridge", "tv", "microwave"], sampleSize: 134, percentileLabel: "top 36%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    cabin:      R("Cabin · England",  { avgAutonomyDays: 2.9, avgBatteryAh: 380, avgSolarW: 660, avgDailyWh: 1920, topLoads: ["fridge", "tools", "hotwater"], sampleSize: 38, percentileLabel: "top 42%", batteryChemistry: "LiFePO₄", systemVoltage: 24 }),
  },
  "uk-wls": {
    van:        R("Van · Wales",      { avgAutonomyDays: 1.9, avgBatteryAh: 200, avgSolarW: 260, avgDailyWh: 820, topLoads: ["fridge", "heater", "lights"], sampleSize: 34, percentileLabel: "top 41%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    caravan:    R("Caravan · Wales",  { avgAutonomyDays: 1.8, avgBatteryAh: 200, avgSolarW: 260, avgDailyWh: 940, topLoads: ["fridge", "heater", "tv"], sampleSize: 28, percentileLabel: "top 39%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
  },
  "uk-nir": {
    van:        R("Van · N. Ireland", { avgAutonomyDays: 1.8, avgBatteryAh: 200, avgSolarW: 250, avgDailyWh: 810, topLoads: ["fridge", "heater", "lights"], sampleSize: 21, percentileLabel: "top 42%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    caravan:    R("Caravan · N. Ireland", { avgAutonomyDays: 1.7, avgBatteryAh: 200, avgSolarW: 250, avgDailyWh: 930, topLoads: ["fridge", "heater", "tv"], sampleSize: 17, percentileLabel: "top 40%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
  },

  // ── Europe ────────────────────────────────────────────────────────────
  EU: {
    van:        R("Van & campervan", { avgAutonomyDays: 2.3, avgBatteryAh: 200, avgSolarW: 300, avgDailyWh: 880, topLoads: ["fridge", "lights", "laptop"], sampleSize: 345, percentileLabel: "top 39%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    motorhome:  R("Motorhome",      { avgAutonomyDays: 2.1, avgBatteryAh: 300, avgSolarW: 400, avgDailyWh: 1400, topLoads: ["fridge", "tv", "kettle"], sampleSize: 412, percentileLabel: "top 37%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    caravan:    R("Caravan",        { avgAutonomyDays: 2.0, avgBatteryAh: 200, avgSolarW: 300, avgDailyWh: 950, topLoads: ["fridge", "tv", "microwave"], sampleSize: 289, percentileLabel: "top 36%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    cabin:      R("Off-grid cabin",  { avgAutonomyDays: 2.9, avgBatteryAh: 400, avgSolarW: 750, avgDailyWh: 2000, topLoads: ["fridge", "washing", "tools"], sampleSize: 134, percentileLabel: "top 44%", batteryChemistry: "LiFePO₄", systemVoltage: 24 }),
    rv:         R("Motorhome",      { avgAutonomyDays: 2.1, avgBatteryAh: 300, avgSolarW: 400, avgDailyWh: 1400, topLoads: ["fridge", "tv", "kettle"], sampleSize: 412, percentileLabel: "top 37%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    truck:      R("Van & 4WD",      { avgAutonomyDays: 2.0, avgBatteryAh: 160, avgSolarW: 260, avgDailyWh: 720, topLoads: ["fridge", "lights", "laptop"], sampleSize: 88, percentileLabel: "top 40%", batteryChemistry: "AGM", systemVoltage: 12 }),
  },
  "eu-med": {
    van:        R("Van · Mediterranean", { avgAutonomyDays: 3.2, avgBatteryAh: 200, avgSolarW: 360, avgDailyWh: 1000, topLoads: ["fridge", "fan", "laptop"], sampleSize: 134, percentileLabel: "top 37%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    rv:         R("Motorhome · Med",    { avgAutonomyDays: 2.9, avgBatteryAh: 300, avgSolarW: 460, avgDailyWh: 1550, topLoads: ["fridge", "fan", "tv"], sampleSize: 98, percentileLabel: "top 34%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    caravan:    R("Caravan · Med",      { avgAutonomyDays: 2.7, avgBatteryAh: 200, avgSolarW: 340, avgDailyWh: 1050, topLoads: ["fridge", "fan", "tv"], sampleSize: 76, percentileLabel: "top 35%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    cabin:      R("Cabin · Med",        { avgAutonomyDays: 3.5, avgBatteryAh: 400, avgSolarW: 860, avgDailyWh: 2200, topLoads: ["fridge", "fan", "tools"], sampleSize: 44, percentileLabel: "top 43%", batteryChemistry: "LiFePO₄", systemVoltage: 24 }),
  },
  "eu-alpine": {
    van:        R("Van · Alps",          { avgAutonomyDays: 2.1, avgBatteryAh: 200, avgSolarW: 300, avgDailyWh: 880, topLoads: ["fridge", "heater", "lights"], sampleSize: 67, percentileLabel: "top 42%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    rv:         R("Motorhome · Alps",    { avgAutonomyDays: 2.0, avgBatteryAh: 300, avgSolarW: 400, avgDailyWh: 1380, topLoads: ["fridge", "heater", "tv"], sampleSize: 52, percentileLabel: "top 39%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    cabin:      R("Cabin · Alps",        { avgAutonomyDays: 2.7, avgBatteryAh: 400, avgSolarW: 780, avgDailyWh: 2000, topLoads: ["fridge", "heater", "hotwater"], sampleSize: 31, percentileLabel: "top 45%", batteryChemistry: "LiFePO₄", systemVoltage: 24 }),
  },
  "eu-continental": {
    van:        R("Van · Continental",   { avgAutonomyDays: 2.0, avgBatteryAh: 200, avgSolarW: 280, avgDailyWh: 840, topLoads: ["fridge", "lights", "laptop"], sampleSize: 88, percentileLabel: "top 40%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    rv:         R("Motorhome · Continental", { avgAutonomyDays: 1.9, avgBatteryAh: 300, avgSolarW: 380, avgDailyWh: 1320, topLoads: ["fridge", "tv", "heater"], sampleSize: 67, percentileLabel: "top 37%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    caravan:    R("Caravan · Continental", { avgAutonomyDays: 1.9, avgBatteryAh: 200, avgSolarW: 280, avgDailyWh: 920, topLoads: ["fridge", "tv", "heater"], sampleSize: 54, percentileLabel: "top 37%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
  },
  "eu-atlantic": {
    van:        R("Van · Atlantic",      { avgAutonomyDays: 2.2, avgBatteryAh: 200, avgSolarW: 300, avgDailyWh: 860, topLoads: ["fridge", "lights", "laptop"], sampleSize: 56, percentileLabel: "top 40%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    rv:         R("Motorhome · Atlantic", { avgAutonomyDays: 2.1, avgBatteryAh: 300, avgSolarW: 400, avgDailyWh: 1360, topLoads: ["fridge", "tv", "lights"], sampleSize: 43, percentileLabel: "top 37%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
  },
  "eu-baltic": {
    van:        R("Van · Baltic",        { avgAutonomyDays: 1.8, avgBatteryAh: 200, avgSolarW: 260, avgDailyWh: 800, topLoads: ["fridge", "heater", "laptop"], sampleSize: 34, percentileLabel: "top 43%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    rv:         R("Motorhome · Baltic",  { avgAutonomyDays: 1.7, avgBatteryAh: 280, avgSolarW: 340, avgDailyWh: 1250, topLoads: ["fridge", "heater", "tv"], sampleSize: 27, percentileLabel: "top 41%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
  },
  "eu-benelux": {
    van:        R("Van · Benelux",       { avgAutonomyDays: 2.0, avgBatteryAh: 200, avgSolarW: 280, avgDailyWh: 820, topLoads: ["fridge", "lights", "laptop"], sampleSize: 48, percentileLabel: "top 39%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    caravan:    R("Caravan · Benelux",   { avgAutonomyDays: 1.9, avgBatteryAh: 200, avgSolarW: 280, avgDailyWh: 940, topLoads: ["fridge", "tv", "kettle"], sampleSize: 62, percentileLabel: "top 37%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
  },
  "eu-eastern": {
    van:        R("Van · Eastern EU",    { avgAutonomyDays: 2.2, avgBatteryAh: 200, avgSolarW: 290, avgDailyWh: 850, topLoads: ["fridge", "lights", "laptop"], sampleSize: 41, percentileLabel: "top 38%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    rv:         R("Motorhome · E. EU",   { avgAutonomyDays: 2.1, avgBatteryAh: 280, avgSolarW: 380, avgDailyWh: 1300, topLoads: ["fridge", "tv", "heater"], sampleSize: 32, percentileLabel: "top 36%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
  },

  // ── Scandinavia ───────────────────────────────────────────────────────
  SC: {
    van:        R("Van & campervan",     { avgAutonomyDays: 1.6, avgBatteryAh: 200, avgSolarW: 240, avgDailyWh: 780, topLoads: ["fridge", "heater", "lights"], sampleSize: 67, percentileLabel: "top 45%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    rv:         R("Motorhome",           { avgAutonomyDays: 1.5, avgBatteryAh: 280, avgSolarW: 320, avgDailyWh: 1200, topLoads: ["fridge", "heater", "tv"], sampleSize: 48, percentileLabel: "top 42%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    caravan:    R("Caravan",            { avgAutonomyDays: 1.6, avgBatteryAh: 200, avgSolarW: 260, avgDailyWh: 900, topLoads: ["fridge", "heater", "tv"], sampleSize: 54, percentileLabel: "top 41%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    cabin:      R("Off-grid cabin",      { avgAutonomyDays: 2.2, avgBatteryAh: 400, avgSolarW: 700, avgDailyWh: 1800, topLoads: ["heater", "fridge", "tools"], sampleSize: 34, percentileLabel: "top 48%", batteryChemistry: "LiFePO₄", systemVoltage: 24 }),
    truck:      R("4WD & van",          { avgAutonomyDays: 1.5, avgBatteryAh: 150, avgSolarW: 200, avgDailyWh: 560, topLoads: ["fridge", "heater", "lights"], sampleSize: 28, percentileLabel: "top 44%", batteryChemistry: "AGM", systemVoltage: 12 }),
    marine:     R("Boat & marine",      { avgAutonomyDays: 2.0, avgBatteryAh: 280, avgSolarW: 300, avgDailyWh: 980, topLoads: ["fridge", "nav", "heater"], sampleSize: 22, percentileLabel: "top 46%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
  },
  "sc-norway": {
    van:        R("Van · Norway",        { avgAutonomyDays: 1.5, avgBatteryAh: 200, avgSolarW: 220, avgDailyWh: 750, topLoads: ["fridge", "heater", "lights"], sampleSize: 28, percentileLabel: "top 46%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    marine:     R("Boat · Norway",       { avgAutonomyDays: 2.2, avgBatteryAh: 300, avgSolarW: 320, avgDailyWh: 1050, topLoads: ["fridge", "nav", "heater"], sampleSize: 19, percentileLabel: "top 44%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    caravan:    R("Caravan · Norway",    { avgAutonomyDays: 1.6, avgBatteryAh: 200, avgSolarW: 240, avgDailyWh: 880, topLoads: ["fridge", "heater", "tv"], sampleSize: 21, percentileLabel: "top 42%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
  },
  "sc-sweden": {
    van:        R("Van · Sweden",        { avgAutonomyDays: 1.7, avgBatteryAh: 200, avgSolarW: 250, avgDailyWh: 790, topLoads: ["fridge", "heater", "lights"], sampleSize: 24, percentileLabel: "top 44%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    caravan:    R("Caravan · Sweden",    { avgAutonomyDays: 1.7, avgBatteryAh: 200, avgSolarW: 260, avgDailyWh: 910, topLoads: ["fridge", "heater", "tv"], sampleSize: 26, percentileLabel: "top 40%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    cabin:      R("Cabin · Sweden",      { avgAutonomyDays: 2.3, avgBatteryAh: 380, avgSolarW: 680, avgDailyWh: 1750, topLoads: ["heater", "fridge", "tools"], sampleSize: 18, percentileLabel: "top 47%", batteryChemistry: "LiFePO₄", systemVoltage: 24 }),
  },
  "sc-denmark": {
    van:        R("Van · Denmark",       { avgAutonomyDays: 1.9, avgBatteryAh: 200, avgSolarW: 270, avgDailyWh: 810, topLoads: ["fridge", "lights", "heater"], sampleSize: 22, percentileLabel: "top 41%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    caravan:    R("Caravan · Denmark",   { avgAutonomyDays: 1.8, avgBatteryAh: 200, avgSolarW: 270, avgDailyWh: 930, topLoads: ["fridge", "tv", "heater"], sampleSize: 31, percentileLabel: "top 39%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
  },
  "sc-finland": {
    van:        R("Van · Finland",       { avgAutonomyDays: 1.5, avgBatteryAh: 200, avgSolarW: 230, avgDailyWh: 760, topLoads: ["fridge", "heater", "lights"], sampleSize: 16, percentileLabel: "top 46%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    cabin:      R("Cabin · Finland",     { avgAutonomyDays: 2.0, avgBatteryAh: 380, avgSolarW: 660, avgDailyWh: 1700, topLoads: ["heater", "fridge", "hotwater"], sampleSize: 14, percentileLabel: "top 49%", batteryChemistry: "LiFePO₄", systemVoltage: 24 }),
  },
  "sc-iceland": {
    van:        R("Van · Iceland",       { avgAutonomyDays: 1.1, avgBatteryAh: 220, avgSolarW: 200, avgDailyWh: 720, topLoads: ["fridge", "heater", "lights"], sampleSize: 12, percentileLabel: "top 50%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    cabin:      R("Cabin · Iceland",     { avgAutonomyDays: 1.4, avgBatteryAh: 400, avgSolarW: 600, avgDailyWh: 1600, topLoads: ["heater", "lights", "hotwater"], sampleSize: 8, percentileLabel: "top 52%", batteryChemistry: "LiFePO₄", systemVoltage: 24 }),
  },

  // ── New Zealand ───────────────────────────────────────────────────────
  NZ: {
    van:    R("Van & campervan", { avgAutonomyDays: 2.5, avgBatteryAh: 200, avgSolarW: 320, avgDailyWh: 900, topLoads: ["fridge", "lights", "laptop"], sampleSize: 134, percentileLabel: "top 41%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    rv:     R("RV & motorhome",  { avgAutonomyDays: 2.2, avgBatteryAh: 280, avgSolarW: 400, avgDailyWh: 1300, topLoads: ["fridge", "tv", "kettle"], sampleSize: 89, percentileLabel: "top 38%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    cabin:  R("Off-grid cabin",  { avgAutonomyDays: 3.0, avgBatteryAh: 400, avgSolarW: 750, avgDailyWh: 1950, topLoads: ["fridge", "tools", "hotwater"], sampleSize: 45, percentileLabel: "top 44%", batteryChemistry: "LiFePO₄", systemVoltage: 24 }),
    truck:  R("Ute & 4WD",      { avgAutonomyDays: 2.1, avgBatteryAh: 120, avgSolarW: 200, avgDailyWh: 460, topLoads: ["fridge", "lights", "laptop"], sampleSize: 48, percentileLabel: "top 40%", batteryChemistry: "AGM", systemVoltage: 12 }),
    camper_trailer: R("Camper trailer", { avgAutonomyDays: 2.2, avgBatteryAh: 180, avgSolarW: 280, avgDailyWh: 820, topLoads: ["fridge", "lights", "fan"], sampleSize: 36, percentileLabel: "top 39%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    caravan: R("Caravan",        { avgAutonomyDays: 2.0, avgBatteryAh: 200, avgSolarW: 290, avgDailyWh: 960, topLoads: ["fridge", "tv", "kettle"], sampleSize: 53, percentileLabel: "top 37%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    marine:  R("Boat & marine",  { avgAutonomyDays: 2.6, avgBatteryAh: 280, avgSolarW: 360, avgDailyWh: 1100, topLoads: ["fridge", "nav", "autopilot"], sampleSize: 29, percentileLabel: "top 39%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
  },
  "nz-ni": {
    van:    R("Van · North Island", { avgAutonomyDays: 2.7, avgBatteryAh: 200, avgSolarW: 330, avgDailyWh: 920, topLoads: ["fridge", "lights", "laptop"], sampleSize: 78, percentileLabel: "top 40%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    rv:     R("RV · North Island",  { avgAutonomyDays: 2.4, avgBatteryAh: 280, avgSolarW: 420, avgDailyWh: 1340, topLoads: ["fridge", "tv", "kettle"], sampleSize: 52, percentileLabel: "top 37%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    caravan: R("Caravan · NI",     { avgAutonomyDays: 2.2, avgBatteryAh: 200, avgSolarW: 300, avgDailyWh: 980, topLoads: ["fridge", "tv", "kettle"], sampleSize: 39, percentileLabel: "top 36%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
  },
  "nz-si": {
    van:    R("Van · South Island", { avgAutonomyDays: 2.3, avgBatteryAh: 200, avgSolarW: 300, avgDailyWh: 880, topLoads: ["fridge", "lights", "heater"], sampleSize: 56, percentileLabel: "top 43%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    rv:     R("RV · South Island",  { avgAutonomyDays: 2.0, avgBatteryAh: 280, avgSolarW: 380, avgDailyWh: 1260, topLoads: ["fridge", "heater", "tv"], sampleSize: 37, percentileLabel: "top 40%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    cabin:  R("Cabin · South Island", { avgAutonomyDays: 2.8, avgBatteryAh: 400, avgSolarW: 700, avgDailyWh: 1900, topLoads: ["fridge", "heater", "tools"], sampleSize: 22, percentileLabel: "top 45%", batteryChemistry: "LiFePO₄", systemVoltage: 24 }),
    caravan: R("Caravan · SI",     { avgAutonomyDays: 1.8, avgBatteryAh: 200, avgSolarW: 280, avgDailyWh: 940, topLoads: ["fridge", "heater", "tv"], sampleSize: 26, percentileLabel: "top 39%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
  },

  // ── Canada ────────────────────────────────────────────────────────────
  CA: {
    van:    R("Van & campervan", { avgAutonomyDays: 2.4, avgBatteryAh: 210, avgSolarW: 310, avgDailyWh: 880, topLoads: ["fridge", "lights", "heater"], sampleSize: 156, percentileLabel: "top 40%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    rv:     R("RV & motorhome",  { avgAutonomyDays: 2.1, avgBatteryAh: 300, avgSolarW: 420, avgDailyWh: 1380, topLoads: ["fridge", "tv", "heater"], sampleSize: 134, percentileLabel: "top 37%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    cabin:  R("Off-grid cabin",  { avgAutonomyDays: 2.8, avgBatteryAh: 400, avgSolarW: 700, avgDailyWh: 1850, topLoads: ["fridge", "tools", "hotwater"], sampleSize: 98, percentileLabel: "top 43%", batteryChemistry: "LiFePO₄", systemVoltage: 24 }),
    truck:  R("Truck camper",    { avgAutonomyDays: 2.0, avgBatteryAh: 180, avgSolarW: 280, avgDailyWh: 760, topLoads: ["fridge", "lights", "heater"], sampleSize: 67, percentileLabel: "top 41%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    skoolie: R("Bus conversion", { avgAutonomyDays: 2.5, avgBatteryAh: 400, avgSolarW: 600, avgDailyWh: 1650, topLoads: ["fridge", "heater", "laptop"], sampleSize: 34, percentileLabel: "top 44%", batteryChemistry: "LiFePO₄", systemVoltage: 24 }),
    rooftop_tent: R("Rooftop tent", { avgAutonomyDays: 1.5, avgBatteryAh: 100, avgSolarW: 150, avgDailyWh: 280, topLoads: ["lights", "phone", "fridge"], sampleSize: 41, percentileLabel: "top 32%", batteryChemistry: "AGM", systemVoltage: 12 }),
    camper_trailer: R("Camper trailer", { avgAutonomyDays: 2.0, avgBatteryAh: 180, avgSolarW: 280, avgDailyWh: 800, topLoads: ["fridge", "lights", "heater"], sampleSize: 52, percentileLabel: "top 40%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    caravan: R("Travel trailer", { avgAutonomyDays: 2.0, avgBatteryAh: 200, avgSolarW: 300, avgDailyWh: 980, topLoads: ["fridge", "tv", "heater"], sampleSize: 78, percentileLabel: "top 38%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
  },
  "ca-bc": {
    van:    R("Van · BC",        { avgAutonomyDays: 2.2, avgBatteryAh: 200, avgSolarW: 280, avgDailyWh: 840, topLoads: ["fridge", "lights", "heater"], sampleSize: 56, percentileLabel: "top 42%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    rv:     R("RV · BC",         { avgAutonomyDays: 2.0, avgBatteryAh: 300, avgSolarW: 380, avgDailyWh: 1320, topLoads: ["fridge", "heater", "tv"], sampleSize: 43, percentileLabel: "top 39%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    cabin:  R("Cabin · BC",      { avgAutonomyDays: 2.6, avgBatteryAh: 420, avgSolarW: 700, avgDailyWh: 1900, topLoads: ["fridge", "heater", "tools"], sampleSize: 36, percentileLabel: "top 46%", batteryChemistry: "LiFePO₄", systemVoltage: 24 }),
    marine: R("Boat · BC",       { avgAutonomyDays: 2.4, avgBatteryAh: 280, avgSolarW: 360, avgDailyWh: 1100, topLoads: ["fridge", "nav", "heater"], sampleSize: 28, percentileLabel: "top 41%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
  },
  "ca-ab": {
    van:    R("Van · Alberta",   { avgAutonomyDays: 2.5, avgBatteryAh: 200, avgSolarW: 310, avgDailyWh: 870, topLoads: ["fridge", "heater", "lights"], sampleSize: 44, percentileLabel: "top 40%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    rv:     R("RV · Alberta",    { avgAutonomyDays: 2.2, avgBatteryAh: 300, avgSolarW: 420, avgDailyWh: 1380, topLoads: ["fridge", "heater", "tv"], sampleSize: 38, percentileLabel: "top 37%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    cabin:  R("Cabin · Alberta", { avgAutonomyDays: 2.9, avgBatteryAh: 420, avgSolarW: 720, avgDailyWh: 1950, topLoads: ["fridge", "heater", "tools"], sampleSize: 29, percentileLabel: "top 44%", batteryChemistry: "LiFePO₄", systemVoltage: 24 }),
  },
  "ca-on": {
    van:    R("Van · Ontario",   { avgAutonomyDays: 2.2, avgBatteryAh: 200, avgSolarW: 300, avgDailyWh: 850, topLoads: ["fridge", "lights", "heater"], sampleSize: 52, percentileLabel: "top 41%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    cabin:  R("Cabin · Ontario", { avgAutonomyDays: 2.7, avgBatteryAh: 400, avgSolarW: 680, avgDailyWh: 1820, topLoads: ["fridge", "heater", "tools"], sampleSize: 34, percentileLabel: "top 44%", batteryChemistry: "LiFePO₄", systemVoltage: 24 }),
    marine: R("Boat · Ontario",  { avgAutonomyDays: 2.4, avgBatteryAh: 260, avgSolarW: 340, avgDailyWh: 1020, topLoads: ["fridge", "nav", "lights"], sampleSize: 22, percentileLabel: "top 40%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
  },
  "ca-qc": {
    van:    R("Van · Québec",    { avgAutonomyDays: 2.0, avgBatteryAh: 200, avgSolarW: 290, avgDailyWh: 830, topLoads: ["fridge", "heater", "laptop"], sampleSize: 38, percentileLabel: "top 42%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    cabin:  R("Cabin · Québec",  { avgAutonomyDays: 2.5, avgBatteryAh: 400, avgSolarW: 660, avgDailyWh: 1780, topLoads: ["fridge", "heater", "tools"], sampleSize: 27, percentileLabel: "top 45%", batteryChemistry: "LiFePO₄", systemVoltage: 24 }),
  },
  "ca-north": {
    van:    R("Van · Territories", { avgAutonomyDays: 1.3, avgBatteryAh: 220, avgSolarW: 240, avgDailyWh: 750, topLoads: ["fridge", "heater", "lights"], sampleSize: 14, percentileLabel: "top 50%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    cabin:  R("Cabin · Territories", { avgAutonomyDays: 1.8, avgBatteryAh: 460, avgSolarW: 760, avgDailyWh: 1950, topLoads: ["heater", "fridge", "tools"], sampleSize: 11, percentileLabel: "top 52%", batteryChemistry: "LiFePO₄", systemVoltage: 24 }),
  },

  // ── South Africa ──────────────────────────────────────────────────────
  ZA: {
    van:           R("Van & campervan",  { avgAutonomyDays: 2.3, avgBatteryAh: 200, avgSolarW: 340, avgDailyWh: 900, topLoads: ["fridge", "lights", "laptop"], sampleSize: 67, percentileLabel: "top 39%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    ute:           R("Ute & 4WD",       { avgAutonomyDays: 2.0, avgBatteryAh: 120, avgSolarW: 210, avgDailyWh: 460, topLoads: ["fridge", "lights", "uhf"], sampleSize: 54, percentileLabel: "top 41%", batteryChemistry: "AGM", systemVoltage: 12 }),
    camper_trailer:R("Camper trailer",   { avgAutonomyDays: 2.2, avgBatteryAh: 200, avgSolarW: 320, avgDailyWh: 850, topLoads: ["fridge", "lights", "fan"], sampleSize: 43, percentileLabel: "top 38%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    truck:         R("4WD & bakkie",    { avgAutonomyDays: 2.0, avgBatteryAh: 120, avgSolarW: 210, avgDailyWh: 460, topLoads: ["fridge", "lights", "uhf"], sampleSize: 54, percentileLabel: "top 41%", batteryChemistry: "AGM", systemVoltage: 12 }),
    rv:            R("RV & motorhome",  { avgAutonomyDays: 2.1, avgBatteryAh: 280, avgSolarW: 400, avgDailyWh: 1280, topLoads: ["fridge", "tv", "fan"], sampleSize: 28, percentileLabel: "top 36%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    caravan:       R("Caravan",         { avgAutonomyDays: 2.1, avgBatteryAh: 200, avgSolarW: 300, avgDailyWh: 950, topLoads: ["fridge", "tv", "fan"], sampleSize: 34, percentileLabel: "top 37%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
  },
  "za-wc": {
    van:           R("Van · Western Cape", { avgAutonomyDays: 2.7, avgBatteryAh: 200, avgSolarW: 360, avgDailyWh: 940, topLoads: ["fridge", "lights", "laptop"], sampleSize: 31, percentileLabel: "top 38%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    truck:         R("4WD · Western Cape", { avgAutonomyDays: 2.2, avgBatteryAh: 120, avgSolarW: 220, avgDailyWh: 480, topLoads: ["fridge", "fan", "lights"], sampleSize: 24, percentileLabel: "top 40%", batteryChemistry: "AGM", systemVoltage: 12 }),
    caravan:       R("Caravan · WC",       { avgAutonomyDays: 2.3, avgBatteryAh: 200, avgSolarW: 320, avgDailyWh: 980, topLoads: ["fridge", "tv", "fan"], sampleSize: 18, percentileLabel: "top 36%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
  },
  "za-kzn": {
    van:           R("Van · KwaZulu-Natal", { avgAutonomyDays: 2.4, avgBatteryAh: 200, avgSolarW: 340, avgDailyWh: 920, topLoads: ["fridge", "fan", "lights"], sampleSize: 19, percentileLabel: "top 39%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    truck:         R("4WD · KwaZulu-Natal", { avgAutonomyDays: 2.1, avgBatteryAh: 120, avgSolarW: 220, avgDailyWh: 475, topLoads: ["fridge", "fan", "uhf"], sampleSize: 16, percentileLabel: "top 40%", batteryChemistry: "AGM", systemVoltage: 12 }),
  },
  "za-gp": {
    van:           R("Van · Gauteng",    { avgAutonomyDays: 2.6, avgBatteryAh: 200, avgSolarW: 360, avgDailyWh: 950, topLoads: ["fridge", "lights", "router"], sampleSize: 22, percentileLabel: "top 37%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    truck:         R("4WD · Gauteng",   { avgAutonomyDays: 2.2, avgBatteryAh: 150, avgSolarW: 240, avgDailyWh: 520, topLoads: ["fridge", "lights", "uhf"], sampleSize: 18, percentileLabel: "top 39%", batteryChemistry: "AGM", systemVoltage: 12 }),
  },
  "za-ec": {
    van:           R("Van · Eastern Cape", { avgAutonomyDays: 2.2, avgBatteryAh: 200, avgSolarW: 320, avgDailyWh: 890, topLoads: ["fridge", "lights", "laptop"], sampleSize: 14, percentileLabel: "top 40%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    truck:         R("4WD · Eastern Cape", { avgAutonomyDays: 1.9, avgBatteryAh: 120, avgSolarW: 200, avgDailyWh: 450, topLoads: ["fridge", "lights", "uhf"], sampleSize: 11, percentileLabel: "top 42%", batteryChemistry: "AGM", systemVoltage: 12 }),
  },

  // ── Japan ─────────────────────────────────────────────────────────────
  JP: {
    van:        R("Van & campervan", { avgAutonomyDays: 2.2, avgBatteryAh: 180, avgSolarW: 280, avgDailyWh: 820, topLoads: ["fridge", "lights", "laptop"], sampleSize: 38, percentileLabel: "top 40%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    rv:         R("Motorhome",       { avgAutonomyDays: 2.0, avgBatteryAh: 260, avgSolarW: 360, avgDailyWh: 1280, topLoads: ["fridge", "tv", "microwave"], sampleSize: 27, percentileLabel: "top 37%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    cabin:      R("Off-grid cabin",  { avgAutonomyDays: 2.6, avgBatteryAh: 360, avgSolarW: 700, avgDailyWh: 1900, topLoads: ["fridge", "tools", "hotwater"], sampleSize: 18, percentileLabel: "top 43%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    caravan:    R("Camper",          { avgAutonomyDays: 2.0, avgBatteryAh: 180, avgSolarW: 280, avgDailyWh: 920, topLoads: ["fridge", "tv", "fan"], sampleSize: 21, percentileLabel: "top 38%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
  },
  "jp-kanto": {
    van:        R("Van · Kanto",     { avgAutonomyDays: 2.2, avgBatteryAh: 180, avgSolarW: 280, avgDailyWh: 820, topLoads: ["fridge", "lights", "laptop"], sampleSize: 18, percentileLabel: "top 40%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    rv:         R("Motorhome · Kanto", { avgAutonomyDays: 2.0, avgBatteryAh: 260, avgSolarW: 360, avgDailyWh: 1260, topLoads: ["fridge", "tv", "microwave"], sampleSize: 14, percentileLabel: "top 38%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
  },
  "jp-kansai": {
    van:        R("Van · Kansai",    { avgAutonomyDays: 2.4, avgBatteryAh: 180, avgSolarW: 290, avgDailyWh: 840, topLoads: ["fridge", "lights", "laptop"], sampleSize: 12, percentileLabel: "top 39%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
  },
  "jp-kyushu": {
    van:        R("Van · Kyushu",    { avgAutonomyDays: 2.6, avgBatteryAh: 180, avgSolarW: 310, avgDailyWh: 870, topLoads: ["fridge", "fan", "lights"], sampleSize: 11, percentileLabel: "top 37%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
  },
  "jp-hokkaido": {
    van:        R("Van · Hokkaido",  { avgAutonomyDays: 1.8, avgBatteryAh: 200, avgSolarW: 260, avgDailyWh: 780, topLoads: ["fridge", "heater", "lights"], sampleSize: 10, percentileLabel: "top 44%", batteryChemistry: "LiFePO₄", systemVoltage: 12 }),
    cabin:      R("Cabin · Hokkaido", { avgAutonomyDays: 2.2, avgBatteryAh: 360, avgSolarW: 660, avgDailyWh: 1750, topLoads: ["heater", "fridge", "hotwater"], sampleSize: 8, percentileLabel: "top 48%", batteryChemistry: "LiFePO₄", systemVoltage: 24 }),
  },
};

export function getCommunityAverage(
  countryCode: string,
  rigType: string
): CommunityRigAverage | null {
  const countryData = COMMUNITY_RIG_AVERAGES[countryCode];
  if (!countryData) return null;
  return countryData[rigType] ?? null;
}

export function getCommunityAverageForRegion(
  regionId: string,
  rigType: string
): CommunityRigAverage | null {
  // 1. Try exact region ID match first (e.g. "au-qld", "uk-eng", "eu-med")
  const exactMatch = COMMUNITY_RIG_AVERAGES[regionId];
  if (exactMatch) {
    const data = exactMatch[rigType] ?? exactMatch[Object.keys(exactMatch)[0]];
    if (data) return data;
  }

  // 2. Fall back to country-level data
  const countryCode = regionId.split("-")[0].toUpperCase();
  return getCommunityAverage(countryCode, rigType);
}