// ── Marketplace Mock Data ───────────────────────────────────────────────────
// Realistic off-grid equipment listings for demo / pre-Supabase state

export interface MarketplaceListing {
  id: string;
  seller_id: string;
  seller_name: string;
  seller_avatar: string;
  seller_community_points: number;
  seller_rig_count: number;
  title: string;
  description: string;
  price: number;
  currency: string;
  condition: ListingCondition;
  category: ListingCategory;
  brand: string;
  model: string;
  voltage: string;
  wattage?: number;
  capacity_ah?: number;
  year_purchased?: number;
  hours_used?: number;
  photos: string[];
  location: string;
  handover_suburb: string;
  handover_state: string;
  shipping_options: string[];
  status: "active" | "sold" | "expired" | "paused";
  linked_rig_id?: string;
  linked_product_id?: string;
  rig_correlation_score: number;
  view_count: number;
  offer_count: number;
  message_count: number;
  question_count: number;
  created_at: string;
  updated_at: string;
  sold_at?: string;
  expires_at: string;
  featured: boolean;
  from_verified_build: boolean;
  condition_grade: ConditionGrade;
  origin_story: string;
  questions: ListingQuestion[];
}

export interface ListingQuestion {
  id: string;
  asker_name: string;
  asker_avatar: string;
  question: string;
  answer?: string;
  answered_at?: string;
  created_at: string;
}

export type ListingCondition =
  | "new_in_box"
  | "installed_working"
  | "tested_working"
  | "untested"
  | "for_parts";

export type ConditionGrade =
  | "New in box — never installed"
  | "Installed, working — removed from a build"
  | "Tested working — bench tested after removal"
  | "Untested — removed, not tested since"
  | "For parts / not working — known fault disclosed";

export type ListingCategory =
  | "solar_panels"
  | "charge_controllers"
  | "inverters"
  | "dc_dc_chargers"
  | "batteries"
  | "monitoring"
  | "wiring"
  | "mounting"
  | "water_systems"
  | "appliances"
  | "tools"
  | "complete_systems"
  | "accessories";

export const CATEGORY_LABELS: Record<ListingCategory, string> = {
  solar_panels: "Solar Panels",
  charge_controllers: "Charge Controllers",
  inverters: "Inverters",
  dc_dc_chargers: "DC-DC Chargers",
  batteries: "Batteries",
  monitoring: "Monitoring",
  wiring: "Wiring & Fuses",
  mounting: "Mounting Hardware",
  water_systems: "Water Systems",
  appliances: "12V/24V Appliances",
  tools: "Tools",
  complete_systems: "Complete Systems",
  accessories: "Accessories",
};

export const CATEGORY_ICONS: Record<ListingCategory, string> = {
  solar_panels: "ri-sun-line",
  charge_controllers: "ri-cpu-line",
  inverters: "ri-plug-2-line",
  dc_dc_chargers: "ri-battery-charge-line",
  batteries: "ri-battery-2-charge-line",
  monitoring: "ri-bar-chart-2-line",
  wiring: "ri-git-branch-line",
  mounting: "ri-hammer-line",
  water_systems: "ri-drop-line",
  appliances: "ri-fridge-line",
  tools: "ri-tools-line",
  complete_systems: "ri-stack-line",
  accessories: "ri-shopping-bag-line",
};

export const CONDITION_LABELS: Record<ListingCondition, string> = {
  new_in_box: "New in box",
  installed_working: "Installed, working",
  tested_working: "Tested working",
  untested: "Untested",
  for_parts: "For parts",
};

export const CONDITION_GRADES: Record<ListingCondition, ConditionGrade> = {
  new_in_box: "New in box — never installed",
  installed_working: "Installed, working — removed from a build",
  tested_working: "Tested working — bench tested after removal",
  untested: "Untested — removed, not tested since",
  for_parts: "For parts / not working — known fault disclosed",
};

export const CONDITION_COLORS: Record<ListingCondition, string> = {
  new_in_box: "var(--color-success)",
  installed_working: "var(--color-success)",
  tested_working: "var(--color-success)",
  untested: "var(--color-warning)",
  for_parts: "var(--color-danger)",
};

// ── Mock Listings ───────────────────────────────────────────────────────────
export const MOCK_LISTINGS: MarketplaceListing[] = [
  {
    id: "lst-001",
    seller_id: "usr-001",
    seller_name: "SolarSarah_WA",
    seller_avatar: "https://readdy.ai/api/search-image?query=professional%20headshot%20of%20a%20woman%20in%20her%2030s%20with%20short%20brown%20hair%2C%20warm%20smile%2C%20outdoor%20natural%20light%2C%20neutral%20background%2C%20friendly%20approachable%20expression&width=100&height=100&seq=avatar-sarah&orientation=squarish",
    seller_community_points: 847,
    seller_rig_count: 3,
    title: "Victron SmartSolar MPPT 100/30 — 12V/24V",
    description: "Upgrading to a 50A controller so this 30A is up for grabs. Was in my Sprinter build for 18 months, never missed a beat. All original packaging included. Firmware updated to latest. Perfect for a 200-400W panel setup on 12V.",
    price: 185,
    currency: "AUD",
    condition: "installed_working",
    category: "charge_controllers",
    brand: "Victron",
    model: "SmartSolar MPPT 100/30",
    voltage: "12V/24V",
    wattage: 30,
    year_purchased: 2023,
    hours_used: 8760,
    photos: [
      "https://readdy.ai/api/search-image?query=Victron%20SmartSolar%20MPPT%20100%2F30%20charge%20controller%20on%20clean%20white%20background%2C%20product%20photography%2C%20professional%20lighting%2C%20showing%20LED%20display%20and%20terminals%2C%20no%20text%20overlays&width=600&height=400&seq=mppt-001&orientation=landscape",
      "https://readdy.ai/api/search-image?query=Victron%20MPPT%20charge%20controller%20installed%20in%20a%20van%20electrical%20system%2C%20close%20up%20showing%20wiring%20connections%2C%20clean%20cable%20management%2C%20warm%20natural%20light&width=600&height=400&seq=mppt-002&orientation=landscape",
    ],
    location: "Fremantle, WA",
    handover_suburb: "Fremantle",
    handover_state: "WA",
    shipping_options: ["local_pickup", "post"],
    status: "active",
    linked_rig_id: "rig-sprinter-001",
    rig_correlation_score: 95,
    view_count: 47,
    offer_count: 3,
    message_count: 2,
    question_count: 1,
    created_at: "2026-04-20T08:00:00Z",
    updated_at: "2026-04-20T08:00:00Z",
    expires_at: "2026-05-20T08:00:00Z",
    featured: true,
    from_verified_build: true,
    condition_grade: "Installed, working — removed from a rig",
    origin_story: "From my rig",
    questions: [
      {
        id: "q-001",
        asker_name: "VanLifeDave",
        asker_avatar: "",
        question: "Does this include the VE.Direct cable?",
        answer: "Yes, original VE.Direct cable and Bluetooth dongle both included.",
        answered_at: "2026-04-21T10:00:00Z",
        created_at: "2026-04-21T09:00:00Z",
      },
    ],
  },
  {
    id: "lst-002",
    seller_id: "usr-002",
    seller_name: "CabinBuilder_SA",
    seller_avatar: "https://readdy.ai/api/search-image?query=professional%20headshot%20of%20a%20man%20in%20his%2040s%20with%20a%20beard%2C%20wearing%20a%20flannel%20shirt%2C%20warm%20smile%2C%20outdoor%20natural%20light%2C%20neutral%20background&width=100&height=100&seq=avatar-cabin&orientation=squarish",
    seller_community_points: 1243,
    seller_rig_count: 2,
    title: "200W Renogy Rigid Solar Panel — Monocrystalline",
    description: "Bought two for my cabin but only needed one. Still in original packaging, never opened. Perfect condition. 12V system compatible. Includes mounting brackets and MC4 cables.",
    price: 220,
    currency: "AUD",
    condition: "new_in_box",
    category: "solar_panels",
    brand: "Renogy",
    model: "200W Monocrystalline",
    voltage: "12V",
    wattage: 200,
    year_purchased: 2025,
    photos: [
      "https://readdy.ai/api/search-image?query=Renogy%20200W%20monocrystalline%20solar%20panel%20in%20original%20cardboard%20packaging%2C%20clean%20white%20background%2C%20product%20photography%2C%20professional%20lighting%2C%20showing%20panel%20through%20packaging%20window&width=600&height=400&seq=panel-001&orientation=landscape",
    ],
    location: "Adelaide Hills, SA",
    handover_suburb: "Aldgate",
    handover_state: "SA",
    shipping_options: ["local_pickup"],
    status: "active",
    rig_correlation_score: 88,
    view_count: 32,
    offer_count: 1,
    message_count: 0,
    question_count: 0,
    created_at: "2026-04-18T10:00:00Z",
    updated_at: "2026-04-18T10:00:00Z",
    expires_at: "2026-05-18T10:00:00Z",
    featured: false,
    from_verified_build: false,
    condition_grade: "New in box — never installed",
    origin_story: "Bought for project, never used",
    questions: [],
  },
  {
    id: "lst-003",
    seller_id: "usr-003",
    seller_name: "MarineMax_QLD",
    seller_avatar: "https://readdy.ai/api/search-image?query=professional%20headshot%20of%20a%20man%20in%20his%2050s%20with%20grey%20hair%2C%20wearing%20a%20polo%20shirt%2C%20confident%20smile%2C%20outdoor%20natural%20light%2C%20neutral%20background&width=100&height=100&seq=avatar-marine&orientation=squarish",
    seller_community_points: 2100,
    seller_rig_count: 4,
    title: "Victron MultiPlus 12/1600/70 Inverter/Charger",
    description: "Parting out my liveaboard catamaran system. This MultiPlus served me for 3 years flawlessly. 1600VA continuous, 70A charger. Some cosmetic wear on the case but functionally perfect. Includes remote panel and temperature sensor.",
    price: 850,
    currency: "AUD",
    condition: "tested_working",
    category: "inverters",
    brand: "Victron",
    model: "MultiPlus 12/1600/70",
    voltage: "12V",
    wattage: 1600,
    year_purchased: 2022,
    hours_used: 26280,
    photos: [
      "https://readdy.ai/api/search-image?query=Victron%20MultiPlus%20inverter%20charger%20unit%20on%20clean%20workbench%2C%20product%20photography%2C%20showing%20front%20panel%20with%20LED%20indicators%2C%20some%20minor%20cosmetic%20wear%20on%20metal%20case%2C%20professional%20lighting&width=600&height=400&seq=inv-001&orientation=landscape",
      "https://readdy.ai/api/search-image?query=Victron%20MultiPlus%20installed%20in%20marine%20electrical%20locker%2C%20close%20up%20showing%20wiring%20and%20mounting%2C%20salt-air%20environment%20but%20clean%2C%20warm%20natural%20light&width=600&height=400&seq=inv-002&orientation=landscape",
    ],
    location: "Gold Coast, QLD",
    handover_suburb: "Southport",
    handover_state: "QLD",
    shipping_options: ["local_pickup", "post"],
    status: "active",
    linked_rig_id: "rig-cat-001",
    rig_correlation_score: 92,
    view_count: 89,
    offer_count: 5,
    message_count: 4,
    question_count: 2,
    created_at: "2026-04-15T06:00:00Z",
    updated_at: "2026-04-15T06:00:00Z",
    expires_at: "2026-05-15T06:00:00Z",
    featured: true,
    from_verified_build: true,
    condition_grade: "Tested working — bench tested after removal",
    origin_story: "From my rig",
    questions: [
      {
        id: "q-002",
        asker_name: "OffGridOllie",
        asker_avatar: "",
        question: "Has this been exposed to salt air? Any corrosion on terminals?",
        answer: "It was in a sealed electrical locker on the boat. Terminals are clean, no corrosion. I can send close-up photos if needed.",
        answered_at: "2026-04-16T08:00:00Z",
        created_at: "2026-04-16T07:00:00Z",
      },
      {
        id: "q-003",
        asker_name: "VanLifeDave",
        asker_avatar: "",
        question: "Would this work for a 12V van with 400Ah lithium?",
        answer: "Absolutely. I ran it with 300Ah LiFePO4 and it was perfect. The 70A charger will charge your 400Ah bank in about 6 hours from shore power.",
        answered_at: "2026-04-17T09:00:00Z",
        created_at: "2026-04-16T14:00:00Z",
      },
    ],
  },
  {
    id: "lst-004",
    seller_id: "usr-004",
    seller_name: "UteTraveller_NT",
    seller_avatar: "https://readdy.ai/api/search-image?query=professional%20headshot%20of%20a%20young%20man%20in%20his%20late%2020s%20with%20sun-bleached%20hair%2C%20wearing%20a%20cap%2C%20friendly%20smile%2C%20outdoor%20natural%20light%2C%20neutral%20background&width=100&height=100&seq=avatar-ute&orientation=squarish",
    seller_community_points: 356,
    seller_rig_count: 1,
    title: "Redarc BCDC1225D DC-DC Charger — 12V 25A",
    description: "Selling because I upgraded to a 40A model. Works perfectly, all cables included. Was in my Hilux for 2 years. Great for charging a secondary battery from your alternator while driving.",
    price: 280,
    currency: "AUD",
    condition: "installed_working",
    category: "dc_dc_chargers",
    brand: "Redarc",
    model: "BCDC1225D",
    voltage: "12V",
    wattage: 25,
    year_purchased: 2023,
    hours_used: 10500,
    photos: [
      "https://readdy.ai/api/search-image?query=Redarc%20BCDC1225D%20DC-DC%20charger%20on%20clean%20white%20background%2C%20product%20photography%2C%20professional%20lighting%2C%20showing%20unit%20and%20wiring%20harness%2C%20no%20text%20overlays&width=600&height=400&seq=dcdc-001&orientation=landscape",
    ],
    location: "Darwin, NT",
    handover_suburb: "Darwin",
    handover_state: "NT",
    shipping_options: ["local_pickup", "post"],
    status: "active",
    linked_rig_id: "rig-hilux-001",
    rig_correlation_score: 90,
    view_count: 23,
    offer_count: 1,
    message_count: 1,
    question_count: 0,
    created_at: "2026-04-22T12:00:00Z",
    updated_at: "2026-04-22T12:00:00Z",
    expires_at: "2026-05-22T12:00:00Z",
    featured: false,
    from_verified_build: true,
    condition_grade: "Installed, working — removed from a rig",
    origin_story: "From my rig",
    questions: [],
  },
  {
    id: "lst-005",
    seller_id: "usr-005",
    seller_name: "BatteryTech_VIC",
    seller_avatar: "https://readdy.ai/api/search-image?query=professional%20headshot%20of%20a%20man%20in%20his%2030s%20with%20glasses%2C%20wearing%20a%20plain%20t-shirt%2C%20thoughtful%20expression%2C%20outdoor%20natural%20light%2C%20neutral%20background&width=100&height=100&seq=avatar-battery&orientation=squarish",
    seller_community_points: 567,
    seller_rig_count: 2,
    title: "100Ah LiFePO4 Battery — 12V with BMS",
    description: "Upgrading to 200Ah so this needs a new home. 2 years old, about 300 cycles. Still holding voltage perfectly. Built-in BMS with low-temp cut-off. Can show voltage readings on pickup. Local pickup only — too heavy to post safely.",
    price: 450,
    currency: "AUD",
    condition: "tested_working",
    category: "batteries",
    brand: "PowerQueen",
    model: "100Ah LiFePO4",
    voltage: "12V",
    capacity_ah: 100,
    year_purchased: 2023,
    hours_used: 0,
    photos: [
      "https://readdy.ai/api/search-image?query=12V%20100Ah%20LiFePO4%20battery%20on%20clean%20white%20background%2C%20product%20photography%2C%20professional%20lighting%2C%20showing%20battery%20terminals%20and%20BMS%20display%2C%20no%20text%20overlays&width=600&height=400&seq=batt-001&orientation=landscape",
      "https://readdy.ai/api/search-image?query=Close%20up%20of%20LiFePO4%20battery%20terminals%20showing%20clean%20copper%20connections%2C%20no%20corrosion%2C%20professional%20product%20photography%2C%20clean%20background&width=600&height=400&seq=batt-002&orientation=landscape",
    ],
    location: "Melbourne, VIC",
    handover_suburb: "Footscray",
    handover_state: "VIC",
    shipping_options: ["local_pickup"],
    status: "active",
    linked_rig_id: "rig-van-002",
    rig_correlation_score: 85,
    view_count: 67,
    offer_count: 4,
    message_count: 3,
    question_count: 1,
    created_at: "2026-04-19T09:00:00Z",
    updated_at: "2026-04-19T09:00:00Z",
    expires_at: "2026-05-19T09:00:00Z",
    featured: true,
    from_verified_build: true,
    condition_grade: "Tested working — bench tested after removal",
    origin_story: "From my rig",
    questions: [
      {
        id: "q-004",
        asker_name: "SolarSarah_WA",
        asker_avatar: "",
        question: "What's the lowest voltage you've seen this drop to under load?",
        answer: "Never below 12.8V under normal load. I can bring my multimeter and show you a load test on pickup.",
        answered_at: "2026-04-20T11:00:00Z",
        created_at: "2026-04-19T16:00:00Z",
      },
    ],
  },
  {
    id: "lst-006",
    seller_id: "usr-006",
    seller_name: "WiringWizard_NSW",
    seller_avatar: "https://readdy.ai/api/search-image?query=professional%20headshot%20of%20a%20woman%20in%20her%2040s%20with%20blonde%20hair%20tied%20back%2C%20wearing%20a%20work%20shirt%2C%20confident%20smile%2C%20outdoor%20natural%20light%2C%20neutral%20background&width=100&height=100&seq=avatar-wire&orientation=squarish",
    seller_community_points: 920,
    seller_rig_count: 3,
    title: "Complete 12V Wiring Kit — Fuse Box, Busbars, Cable",
    description: "Leftovers from a big build. 6-way fuse box with LEDs, 2x 4-way busbars (pos/neg), 10m of 6mm twin core, 5m of 4mm, assorted lugs and heat shrink. Everything new, never used. Perfect for someone starting their first build.",
    price: 95,
    currency: "AUD",
    condition: "new_in_box",
    category: "wiring",
    brand: "Mixed",
    model: "12V Starter Kit",
    voltage: "12V",
    year_purchased: 2025,
    photos: [
      "https://readdy.ai/api/search-image?query=12V%20electrical%20wiring%20kit%20laid%20out%20on%20workbench%2C%20showing%20fuse%20box%2C%20busbars%2C%20cable%20rolls%2C%20lugs%20and%20heat%20shrink%2C%20clean%20product%20photography%2C%20warm%20natural%20light&width=600&height=400&seq=wire-001&orientation=landscape",
    ],
    location: "Byron Bay, NSW",
    handover_suburb: "Byron Bay",
    handover_state: "NSW",
    shipping_options: ["local_pickup", "post"],
    status: "active",
    rig_correlation_score: 75,
    view_count: 41,
    offer_count: 2,
    message_count: 1,
    question_count: 0,
    created_at: "2026-04-21T14:00:00Z",
    updated_at: "2026-04-21T14:00:00Z",
    expires_at: "2026-05-21T14:00:00Z",
    featured: false,
    from_verified_build: false,
    condition_grade: "New in box — never installed",
    origin_story: "Bought for project, never used",
    questions: [],
  },
  {
    id: "lst-007",
    seller_id: "usr-007",
    seller_name: "PanelPro_TAS",
    seller_avatar: "https://readdy.ai/api/search-image?query=professional%20headshot%20of%20a%20man%20in%20his%2060s%20with%20grey%20beard%2C%20wearing%20a%20beanie%2C%20warm%20smile%2C%20outdoor%20natural%20light%2C%20neutral%20background&width=100&height=100&seq=avatar-tas&orientation=squarish",
    seller_community_points: 145,
    seller_rig_count: 1,
    title: "Dometic CFX3 35L Fridge — 12V/24V/240V",
    description: "Selling my van, so the fridge has to go. 2 years old, works perfectly on all three power sources. Some minor scratches on the lid from camping but nothing major. Compressor is quiet and efficient.",
    price: 650,
    currency: "AUD",
    condition: "installed_working",
    category: "appliances",
    brand: "Dometic",
    model: "CFX3 35",
    voltage: "12V/24V/240V",
    year_purchased: 2023,
    hours_used: 8760,
    photos: [
      "https://readdy.ai/api/search-image?query=Dometic%20CFX3%2035L%20portable%20fridge%20freezer%20on%20clean%20white%20background%2C%20product%20photography%2C%20professional%20lighting%2C%20showing%20control%20panel%20and%20interior%2C%20minor%20scratches%20on%20lid%20visible&width=600&height=400&seq=fridge-001&orientation=landscape",
    ],
    location: "Hobart, TAS",
    handover_suburb: "Hobart",
    handover_state: "TAS",
    shipping_options: ["local_pickup"],
    status: "active",
    linked_rig_id: "rig-van-003",
    rig_correlation_score: 70,
    view_count: 28,
    offer_count: 0,
    message_count: 0,
    question_count: 0,
    created_at: "2026-04-23T08:00:00Z",
    updated_at: "2026-04-23T08:00:00Z",
    expires_at: "2026-05-23T08:00:00Z",
    featured: false,
    from_verified_build: true,
    condition_grade: "Installed, working — removed from a rig",
    origin_story: "From my rig",
    questions: [],
  },
  {
    id: "lst-008",
    seller_id: "usr-008",
    seller_name: "ToolCollector_QLD",
    seller_avatar: "https://readdy.ai/api/search-image?query=professional%20headshot%20of%20a%20man%20in%20his%2030s%20with%20short%20dark%20hair%2C%20wearing%20a%20high-vis%20vest%2C%20friendly%20smile%2C%20outdoor%20natural%20light%2C%20neutral%20background&width=100&height=100&seq=avatar-tool&orientation=squarish",
    seller_community_points: 234,
    seller_rig_count: 1,
    title: "Hydraulic Crimper + Lug Kit — 6mm² to 50mm²",
    description: "Bought for one build, don't need it anymore. Hydraulic crimper with all dies from 6mm² to 50mm². Includes 50 assorted copper lugs and heat shrink. Used maybe 20 times. Perfect for battery cable and solar wiring.",
    price: 120,
    currency: "AUD",
    condition: "tested_working",
    category: "tools",
    brand: "Generic",
    model: "Hydraulic Crimper Set",
    voltage: "N/A",
    year_purchased: 2024,
    photos: [
      "https://readdy.ai/api/search-image?query=Hydraulic%20cable%20crimper%20tool%20set%20on%20clean%20workbench%2C%20showing%20crimper%20body%2C%20dies%2C%20copper%20lugs%20and%20heat%20shrink%20tubing%2C%20product%20photography%2C%20professional%20lighting&width=600&height=400&seq=tool-001&orientation=landscape",
    ],
    location: "Brisbane, QLD",
    handover_suburb: "West End",
    handover_state: "QLD",
    shipping_options: ["local_pickup", "post"],
    status: "active",
    rig_correlation_score: 60,
    view_count: 19,
    offer_count: 1,
    message_count: 0,
    question_count: 0,
    created_at: "2026-04-24T10:00:00Z",
    updated_at: "2026-04-24T10:00:00Z",
    expires_at: "2026-05-24T10:00:00Z",
    featured: false,
    from_verified_build: false,
    condition_grade: "Tested working — bench tested after removal",
    origin_story: "Bought for project, never used",
    questions: [],
  },
  {
    id: "lst-009",
    seller_id: "usr-001",
    seller_name: "SolarSarah_WA",
    seller_avatar: "https://readdy.ai/api/search-image?query=professional%20headshot%20of%20a%20woman%20in%20her%2030s%20with%20short%20brown%20hair%2C%20warm%20smile%2C%20outdoor%20natural%20light%2C%20neutral%20background%2C%20friendly%20approachable%20expression&width=100&height=100&seq=avatar-sarah&orientation=squarish",
    seller_community_points: 847,
    seller_rig_count: 3,
    title: "Complete 12V Starter System — Panel + Controller + Battery",
    description: "Parting out my old system. Everything you need to get started: 150W panel, Victron 75/15 MPPT, 100Ah AGM battery, all wiring and fuses. Was in my van for 2 years, everything works. Perfect first system for someone starting out.",
    price: 650,
    currency: "AUD",
    condition: "installed_working",
    category: "complete_systems",
    brand: "Mixed",
    model: "12V Starter Bundle",
    voltage: "12V",
    wattage: 150,
    capacity_ah: 100,
    year_purchased: 2023,
    hours_used: 17520,
    photos: [
      "https://readdy.ai/api/search-image?query=Complete%2012V%20off-grid%20solar%20system%20components%20laid%20out%20on%20workbench%2C%20showing%20solar%20panel%2C%20charge%20controller%2C%20battery%2C%20wiring%20and%20fuses%2C%20clean%20product%20photography%2C%20warm%20natural%20light&width=600&height=400&seq=bundle-001&orientation=landscape",
    ],
    location: "Fremantle, WA",
    handover_suburb: "Fremantle",
    handover_state: "WA",
    shipping_options: ["local_pickup"],
    status: "active",
    linked_rig_id: "rig-sprinter-001",
    rig_correlation_score: 98,
    view_count: 56,
    offer_count: 2,
    message_count: 1,
    question_count: 1,
    created_at: "2026-04-17T07:00:00Z",
    updated_at: "2026-04-17T07:00:00Z",
    expires_at: "2026-05-17T07:00:00Z",
    featured: true,
    from_verified_build: true,
    condition_grade: "Installed, working — removed from a rig",
    origin_story: "From my rig",
    questions: [
      {
        id: "q-005",
        asker_name: "NewBuilder_NSW",
        asker_avatar: "",
        question: "Would this power a 12V fridge and lights for a weekend?",
        answer: "Easily. I ran a 35L Dometic, LED lights, phone charging and a fan for 3 days without driving. The 150W panel will top it up each day.",
        answered_at: "2026-04-18T08:00:00Z",
        created_at: "2026-04-17T20:00:00Z",
      },
    ],
  },
  {
    id: "lst-010",
    seller_id: "usr-009",
    seller_name: "MonitorFan_ACT",
    seller_avatar: "https://readdy.ai/api/search-image?query=professional%20headshot%20of%20a%20woman%20in%20her%2020s%20with%20long%20dark%20hair%2C%20wearing%20a%20hoodie%2C%20friendly%20smile%2C%20outdoor%20natural%20light%2C%20neutral%20background&width=100&height=100&seq=avatar-monitor&orientation=squarish",
    seller_community_points: 178,
    seller_rig_count: 1,
    title: "Victron BMV-712 Smart Battery Monitor",
    description: "Upgraded to the new SmartShunt so this is spare. BMV-712 with Bluetooth, shunt included. Was in my van for a year. Works perfectly, all cables included. Great for keeping an eye on your battery state of charge.",
    price: 145,
    currency: "AUD",
    condition: "installed_working",
    category: "monitoring",
    brand: "Victron",
    model: "BMV-712 Smart",
    voltage: "12V/24V",
    year_purchased: 2024,
    hours_used: 4380,
    photos: [
      "https://readdy.ai/api/search-image?query=Victron%20BMV-712%20battery%20monitor%20display%20unit%20on%20clean%20white%20background%2C%20product%20photography%2C%20professional%20lighting%2C%20showing%20LCD%20screen%20and%20mounting%20bracket%2C%20no%20text%20overlays&width=600&height=400&seq=mon-001&orientation=landscape",
    ],
    location: "Canberra, ACT",
    handover_suburb: "Braddon",
    handover_state: "ACT",
    shipping_options: ["local_pickup", "post"],
    status: "active",
    linked_rig_id: "rig-van-004",
    rig_correlation_score: 93,
    view_count: 34,
    offer_count: 2,
    message_count: 1,
    question_count: 0,
    created_at: "2026-04-25T09:00:00Z",
    updated_at: "2026-04-25T09:00:00Z",
    expires_at: "2026-05-25T09:00:00Z",
    featured: false,
    from_verified_build: true,
    condition_grade: "Installed, working — removed from a rig",
    origin_story: "From my rig",
    questions: [],
  },
];

// ── Mock "My Listings" for demo ────────────────────────────────────────────
export const MOCK_MY_LISTINGS: MarketplaceListing[] = MOCK_LISTINGS.filter(
  (l) => l.seller_id === "usr-001"
);

// ── Distance tiers ─────────────────────────────────────────────────────────
export const DISTANCE_TIERS = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 170, 180, 190, 200];

// ── Suburb centroid lookup (simplified for demo) ─────────────────────────
export const SUBURB_CENTROIDS: Record<string, { lat: number; lng: number }> = {
  "Fremantle": { lat: -32.056, lng: 115.743 },
  "Perth": { lat: -31.953, lng: 115.857 },
  "Aldgate": { lat: -34.957, lng: 138.733 },
  "Adelaide": { lat: -34.928, lng: 138.600 },
  "Southport": { lat: -27.967, lng: 153.417 },
  "Gold Coast": { lat: -28.017, lng: 153.400 },
  "Darwin": { lat: -12.463, lng: 130.844 },
  "Footscray": { lat: -37.800, lng: 144.900 },
  "Melbourne": { lat: -37.813, lng: 144.963 },
  "Byron Bay": { lat: -28.647, lng: 153.602 },
  "Hobart": { lat: -42.882, lng: 147.327 },
  "West End": { lat: -27.481, lng: 153.012 },
  "Brisbane": { lat: -27.470, lng: 153.021 },
  "Braddon": { lat: -35.272, lng: 149.133 },
  "Canberra": { lat: -35.280, lng: 149.130 },
  "Balcatta": { lat: -31.863, lng: 115.812 },
  "Busselton": { lat: -33.647, lng: 115.345 },
  "Exmouth": { lat: -21.931, lng: 114.128 },
  "Snowy Mountains": { lat: -36.500, lng: 148.300 },
  "Whitsundays": { lat: -20.267, lng: 148.717 },
};

// ── Haversine distance in km ───────────────────────────────────────────────
export function haversineDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

// ── Get distance between two suburbs ───────────────────────────────────────
export function getSuburbDistance(suburbA: string, suburbB: string): number {
  const a = SUBURB_CENTROIDS[suburbA];
  const b = SUBURB_CENTROIDS[suburbB];
  if (!a || !b) return 999;
  return haversineDistance(a.lat, a.lng, b.lat, b.lng);
}

// ── Mock buyer location (for demo) ─────────────────────────────────────────
export const MOCK_BUYER_SUBURB = "Perth";
export const MOCK_BUYER_STATE = "WA";

// ── Filter listings by distance ────────────────────────────────────────────
export function filterListingsByDistance(
  listings: MarketplaceListing[],
  buyerSuburb: string,
  maxKm: number
): MarketplaceListing[] {
  return listings
    .map((l) => ({
      ...l,
      _distance: getSuburbDistance(buyerSuburb, l.handover_suburb),
    }))
    .filter((l) => (l as MarketplaceListing & { _distance: number })._distance <= maxKm)
    .sort((a, b) => (a as unknown as { _distance: number })._distance - (b as unknown as { _distance: number })._distance);
}

// ── Get next tier count ────────────────────────────────────────────────────
export function getNextTierCount(
  listings: MarketplaceListing[],
  buyerSuburb: string,
  currentKm: number
): { count: number; nextKm: number } | null {
  const currentIdx = DISTANCE_TIERS.indexOf(currentKm);
  if (currentIdx === -1 || currentIdx >= DISTANCE_TIERS.length - 1) return null;
  const nextKm = DISTANCE_TIERS[currentIdx + 1];
  const count = listings.filter((l) => {
    const d = getSuburbDistance(buyerSuburb, l.handover_suburb);
    return d > currentKm && d <= nextKm;
  }).length;
  return count > 0 ? { count, nextKm } : null;
}