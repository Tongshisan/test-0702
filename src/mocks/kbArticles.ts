export interface KBArticle {
  id: string;
  title: string;
  problem: string;
  solution: string;
  category: string;
  tags: string[];
  difficulty: string;
  helpful_count: number;
  view_count: number;
  created_at: string;
  source_ticket_id: string | null;
}

export const SEED_ARTICLES: KBArticle[] = [
  {
    id: "seed-1",
    title: "Victron MPPT Error 38 — Panel Voc Too High",
    problem: "Victron MPPT showing Error 38 on the display and in VictronConnect. Solar panels connected but no charging happening.",
    solution: "Error 38 means the panel open-circuit voltage (Voc) exceeds the MPPT's maximum input voltage. Fix: 1) Measure panel Voc with a multimeter on a cold morning. 2) Check your MPPT's max input voltage (usually 75V, 100V, or 150V). 3) If Voc exceeds the limit, rewire panels from series to parallel to reduce voltage. 4) For 2 panels in series at 40V Voc each = 80V — exceeds a 75V MPPT. Rewire in parallel = 40V, well within limits.",
    category: "solar",
    tags: ["Victron", "MPPT", "Error 38", "overvoltage", "series wiring"],
    difficulty: "intermediate",
    helpful_count: 47,
    view_count: 312,
    created_at: new Date(Date.now() - 7 * 86400000).toISOString(),
    source_ticket_id: null,
  },
  {
    id: "seed-2",
    title: "DC-DC Charger Not Charging While Driving",
    problem: "REDARC BCDC or Victron Orion not charging the house battery while driving. Alternator is running, all fuses intact.",
    solution: "Most common causes: 1) Ignition sense wire not connected — the DC-DC needs a 12V signal from the ignition to know the engine is running. Check the ignition sense wire is connected to a switched 12V source (not always-on). 2) Alternator voltage too low — smart alternators on modern vehicles may only output 12.8V at idle. The DC-DC needs >13.2V to activate. Drive at higher RPM to test. 3) Battery already at 100% SOC — the DC-DC won't charge a full battery. 4) Blown fuse on the starter battery side.",
    category: "dcdc",
    tags: ["DC-DC", "REDARC", "Victron Orion", "alternator", "ignition sense"],
    difficulty: "beginner",
    helpful_count: 89,
    view_count: 567,
    created_at: new Date(Date.now() - 14 * 86400000).toISOString(),
    source_ticket_id: null,
  },
  {
    id: "seed-3",
    title: "Inverter Shutting Off Under Load — Voltage Sag",
    problem: "2000W inverter shuts down when running high-draw appliances (kettle, microwave). Works fine with small loads.",
    solution: "This is almost always voltage sag — the battery voltage drops below the inverter's low-voltage cutoff under high current draw. Fix: 1) Check cable size from battery to inverter. A 2000W inverter at 12V draws ~167A — needs 70mm² cable minimum. 2) Check battery terminal connections — loose terminals cause high resistance and voltage drop. 3) Check battery health — an old or degraded battery has high internal resistance and sags badly under load. 4) Measure battery voltage at the inverter terminals (not the battery) while running the load — if it reads below 11.5V, the cable or battery is the problem.",
    category: "inverter",
    tags: ["inverter", "voltage sag", "cable sizing", "low voltage cutoff"],
    difficulty: "intermediate",
    helpful_count: 63,
    view_count: 428,
    created_at: new Date(Date.now() - 21 * 86400000).toISOString(),
    source_ticket_id: null,
  },
  {
    id: "seed-4",
    title: "Battery Monitor Showing Wrong State of Charge",
    problem: "Victron BMV or Renogy battery monitor showing 100% SOC when battery is clearly not full, or dropping to 0% too quickly.",
    solution: "Battery monitors calculate SOC by counting amp-hours in and out. Common causes of wrong readings: 1) Battery capacity not set correctly — set the configured capacity to your actual usable capacity (80% of rated for LiFePO4). 2) Shunt bypass — any device connected directly to battery negative instead of the negative busbar bypasses the shunt. Trace every negative cable. 3) Monitor not synchronised — the monitor needs to see the battery reach full charge (absorption voltage held for the configured time) to reset to 100%. 4) Tail current not set — configure the tail current to 2-4% of battery capacity for accurate full-charge detection.",
    category: "monitoring",
    tags: ["battery monitor", "SOC", "shunt", "BMV", "calibration"],
    difficulty: "intermediate",
    helpful_count: 71,
    view_count: 389,
    created_at: new Date(Date.now() - 28 * 86400000).toISOString(),
    source_ticket_id: null,
  },
];