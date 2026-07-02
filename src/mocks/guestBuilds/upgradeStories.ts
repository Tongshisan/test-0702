/**
 * Upgrade Stories — "6 months later" narratives for each build
 * Adds narrative arc and aspiration to the explorer
 */

export interface UpgradeStory {
  buildId: string;
  monthsLater: number;
  title: string;
  description: string;
  change: {
    component: string;
    from: string;
    to: string;
    why: string;
  };
  result: {
    healthScoreDelta: number;
    dailyWhDelta: number;
    autonomyDelta: number;
  };
  quote: string;
}

export const UPGRADE_STORIES: UpgradeStory[] = [
  // UK builds
  {
    buildId: "uk-van-jamie",
    monthsLater: 6,
    title: "The Winter Realisation",
    description: "After a freezing January weekend in the Lakes, Jamie realised 200Ah wasn't enough when the heater runs 12 hours a day.",
    change: {
      component: "Battery",
      from: "200Ah LiFePO4",
      to: "300Ah LiFePO4",
      why: "Needed 3 days autonomy for winter trips",
    },
    result: { healthScoreDelta: +6, dailyWhDelta: 0, autonomyDelta: +1 },
    quote: "Best upgrade I made. No more battery anxiety in January.",
  },
  {
    buildId: "uk-cabin-sarah",
    monthsLater: 8,
    title: "The Starlink Addition",
    description: "Sarah started working remotely from the cabin. The 4G router couldn't handle video calls in the Peak District hills.",
    change: {
      component: "Internet",
      from: "4G Router (15W)",
      to: "Starlink + 4G backup",
      why: "Reliable video calls for remote work",
    },
    result: { healthScoreDelta: +2, dailyWhDelta: +2400, autonomyDelta: 0 },
    quote: "Starlink changed everything. I can now work full-time from the cabin.",
  },
  {
    buildId: "uk-marine-tom",
    monthsLater: 4,
    title: "The Canal Winter",
    description: "Tom spent his first winter on the canals. The flexible panels were great, but he needed more power for heating.",
    change: {
      component: "Solar",
      from: "4x 170W flexible (680W)",
      to: "6x 170W flexible (1020W)",
      why: "Canal moorings are often shaded — needed more surface area",
    },
    result: { healthScoreDelta: +5, dailyWhDelta: +850, autonomyDelta: 0 },
    quote: "Two extra panels made all the difference on those grey canal days.",
  },
  {
    buildId: "uk-shed-priya",
    monthsLater: 12,
    title: "The Workshop Expansion",
    description: "Priya's shed business grew. She added a CNC machine and needed serious power for 3-hour cutting sessions.",
    change: {
      component: "Inverter",
      from: "3000W MultiPlus-II",
      to: "5000W Quattro + 400Ah battery",
      why: "CNC machine draws 2.2kW continuous",
    },
    result: { healthScoreDelta: +8, dailyWhDelta: +3500, autonomyDelta: +1 },
    quote: "The shed now powers a full workshop. Customers can't believe it's off-grid.",
  },

  // US builds
  {
    buildId: "us-van-tyler",
    monthsLater: 5,
    title: "The PNW Rain Season",
    description: "Tyler loved his Transit, but November in Portland meant 2 hours of sun a day. The 400W array couldn't keep up.",
    change: {
      component: "Solar + DC-DC",
      from: "400W solar + 25A DC-DC",
      to: "600W solar + 40A DC-DC",
      why: "Winter sun in Portland is brutal — needed alternator charging to compensate",
    },
    result: { healthScoreDelta: +7, dailyWhDelta: +600, autonomyDelta: 0 },
    quote: "The bigger DC-DC saved me. I charge while driving to the trailhead now.",
  },
  {
    buildId: "us-cabin-maria",
    monthsLater: 10,
    title: "The Snow Load",
    description: "Maria's first Colorado winter buried her panels in snow. She needed a way to keep them clear and generate power on short winter days.",
    change: {
      component: "Solar + Heating",
      from: "6x 425W panels (2550W)",
      to: "8x 425W panels + steeper tilt mount (3400W)",
      why: "Steeper angle sheds snow, more watts for 9-hour winter days",
    },
    result: { healthScoreDelta: +4, dailyWhDelta: +1700, autonomyDelta: 0 },
    quote: "The steeper tilt was a game-changer. Snow slides right off.",
  },
  {
    buildId: "us-marine-jake",
    monthsLater: 7,
    title: "The Liveaboard Decision",
    description: "Jake moved onto his Catalina full-time. The weekend setup wasn't cutting it for daily life on the Chesapeake.",
    change: {
      component: "Battery + Water",
      from: "300Ah LiFePO4",
      to: "500Ah LiFePO4 + 12V watermaker",
      why: "Full-time living needs more storage and self-sufficiency",
    },
    result: { healthScoreDelta: +6, dailyWhDelta: +1200, autonomyDelta: +1 },
    quote: "I haven't been to a marina in 3 months. Total freedom.",
  },
  {
    buildId: "us-shed-dave",
    monthsLater: 6,
    title: "The Vermont Freeze",
    description: "Dave's first winter in the workshop was rough. The space heater drained his battery in 4 hours.",
    change: {
      component: "Heating + Insulation",
      from: "1500W electric space heater",
      to: "Wood stove + 100W electric backup",
      why: "Wood is free in Vermont, and the shed needed insulation anyway",
    },
    result: { healthScoreDelta: +9, dailyWhDelta: -2000, autonomyDelta: +1 },
    quote: "I went from 4 hours to 3 days autonomy. Wood stove is the real MVP.",
  },

  // EU builds
  {
    buildId: "eu-van-lena",
    monthsLater: 9,
    title: "The Alpine Test",
    description: "Lena took her Sprinter to the Alps. High altitude sun was great, but cold nights killed her battery.",
    change: {
      component: "Battery + Heating",
      from: "200Ah LiFePO4 + diesel heater",
      to: "300Ah LiFePO4 + diesel heater + 12V heated blanket",
      why: "Sleeping at 2000m in October needs serious warmth",
    },
    result: { healthScoreDelta: +5, dailyWhDelta: +300, autonomyDelta: +1 },
    quote: "The heated blanket uses 1/10th the power of heating the whole van.",
  },
  {
    buildId: "eu-cabin-matteo",
    monthsLater: 11,
    title: "The Olive Harvest",
    description: "Matteo's Tuscan cabin became a harvest base. He needed to power tools for pressing olive oil and refrigerate the yield.",
    change: {
      component: "Solar + Storage",
      from: "4x 400W panels + 2x 74Ah batteries",
      to: "6x 400W panels + 3x 74Ah batteries",
      why: "October harvest season needs more power for tools and cold storage",
    },
    result: { healthScoreDelta: +4, dailyWhDelta: +1500, autonomyDelta: 0 },
    quote: "We pressed 200 litres of oil last season. All off-grid.",
  },

  // AU builds
  {
    buildId: "au-ute-mia",
    monthsLater: 4,
    title: "The Red Centre Run",
    description: "Mia drove the HiLux to Uluru. 45°C days, zero shade, and her 150Ah battery couldn't keep the fridge cold.",
    change: {
      component: "Battery + Fridge",
      from: "150Ah LiFePO4 + 45L fridge",
      to: "200Ah LiFePO4 + 60L fridge with insulation blanket",
      why: "Desert heat means fridge works 3x harder — needed more buffer",
    },
    result: { healthScoreDelta: +6, dailyWhDelta: +400, autonomyDelta: +0.5 },
    quote: "The insulation blanket was $30 and saved me $500 in battery upgrades.",
  },
  {
    buildId: "au-caravan-dave",
    monthsLater: 8,
    title: "The Tasmanian Winter",
    description: "Dave chased the aurora to Tasmania. The shorter days and cold nights exposed every weakness in his setup.",
    change: {
      component: "Solar + Battery",
      from: "3x 175W panels + 200Ah AGM",
      to: "4x 200W panels + 300Ah LiFePO4",
      why: "Tasmanian winter: 6-hour days, freezing nights, no room for error",
    },
    result: { healthScoreDelta: +11, dailyWhDelta: +800, autonomyDelta: +1 },
    quote: "LiFePO4 in winter is a different beast. The voltage stays flat until it's flat.",
  },

  // ZA builds
  {
    buildId: "za-ute-sipho",
    monthsLater: 6,
    title: "The Kruger Safari",
    description: "Sipho guided his first safari season. The Land Cruiser needed to power fridges for guests, charge cameras, and run lights until midnight.",
    change: {
      component: "Everything",
      from: "200Ah + 200W solar + 800W inverter",
      to: "300Ah + 400W solar + 2000W inverter + second battery box",
      why: "Safari guiding is a business — reliability is everything",
    },
    result: { healthScoreDelta: +8, dailyWhDelta: +1500, autonomyDelta: +1 },
    quote: "My guests charge their cameras, I charge my laptop, the fridge never stops. Professional.",
  },
  {
    buildId: "za-cabin-thandi",
    monthsLater: 12,
    title: "The Bushveld Rain",
    description: "Thandi's first wet season was a lesson. The thatch roof leaked onto her inverter, and the humidity corroded every connection.",
    change: {
      component: "Protection + Layout",
      from: "Open-air inverter mount",
      to: "Sealed enclosure + desiccant packs + raised platform",
      why: "Bushveld humidity + summer storms = equipment death",
    },
    result: { healthScoreDelta: +3, dailyWhDelta: 0, autonomyDelta: 0 },
    quote: "The sealed box cost R800. Replacing the inverter would have been R12,000.",
  },
];

export function getUpgradeStory(buildId: string): UpgradeStory | null {
  return UPGRADE_STORIES.find((s) => s.buildId === buildId) ?? null;
}