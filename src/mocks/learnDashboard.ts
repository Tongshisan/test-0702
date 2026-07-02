/**
 * Mock data for the Learn Dashboard — used when user has no build or is a guest.
 * Provides realistic sample content to demonstrate the full dashboard experience.
 */

export interface LearnModule {
  id: string;
  to: string;
  icon: string;
  label: string;
  sub: string;
  description: string;
  sectionCount: number;
  readTime: string;
  category: "fundamentals" | "reference" | "practical" | "compliance";
  relevanceTags: string[];
}

export const LEARN_MODULES: LearnModule[] = [
  {
    id: "electrical-basics",
    to: "/electrical-basics",
    icon: "ri-seedling-line",
    label: "Electrical 101",
    sub: "Start here",
    description: "Volts, amps, watts, cable sizing, fuse types, battery chemistry, MPPT controllers, and inverters. The complete beginner guide.",
    sectionCount: 17,
    readTime: "18 min",
    category: "fundamentals",
    relevanceTags: ["all"],
  },
  {
    id: "electrical-deep-dive",
    to: "/electrical-deep-dive",
    icon: "ri-microscope-line",
    label: "Deep Dive",
    sub: "Technical reference",
    description: "Wiring standards, BMS configuration, derating factors, insulation types, and advanced system design.",
    sectionCount: 24,
    readTime: "35 min",
    category: "reference",
    relevanceTags: ["all"],
  },
  {
    id: "guides",
    to: "/guides",
    icon: "ri-hammer-line",
    label: "How-To Guides",
    sub: "Step-by-step builds",
    description: "Practical build instructions for van conversions, caravans, cabins, and marine installations.",
    sectionCount: 12,
    readTime: "25 min",
    category: "practical",
    relevanceTags: ["all"],
  },
  {
    id: "troubleshooting",
    to: "/troubleshooting",
    icon: "ri-tools-line",
    label: "Troubleshooting",
    sub: "Diagnose problems",
    description: "Common issues and their solutions — from no charging to inverter faults to battery BMS errors.",
    sectionCount: 15,
    readTime: "20 min",
    category: "practical",
    relevanceTags: ["all"],
  },
  {
    id: "faq",
    to: "/faq",
    icon: "ri-question-answer-line",
    label: "FAQ",
    sub: "72+ questions",
    description: "Quick answers to the most common questions from builders at every experience level.",
    sectionCount: 72,
    readTime: "40 min",
    category: "reference",
    relevanceTags: ["all"],
  },
  {
    id: "buyers-guide",
    to: "/buyers-guide",
    icon: "ri-price-tag-3-line",
    label: "Buyer's Guide",
    sub: "What we recommend",
    description: "Curated product recommendations with real-world performance data and community feedback.",
    sectionCount: 8,
    readTime: "15 min",
    category: "practical",
    relevanceTags: ["all"],
  },
  {
    id: "regulations",
    to: "/regulations",
    icon: "ri-shield-check-line",
    label: "Regulations",
    sub: "AU/NZ, EU, USA, Marine",
    description: "Regional standards and compliance requirements — AS/NZS, BS 7671, NEC, ABYC, and more.",
    sectionCount: 10,
    readTime: "12 min",
    category: "compliance",
    relevanceTags: ["all"],
  },
  {
    id: "glossary",
    to: "/glossary",
    icon: "ri-file-list-3-line",
    label: "Glossary",
    sub: "150+ terms",
    description: "Every technical term you'll encounter, explained in plain language with cross-references.",
    sectionCount: 150,
    readTime: "Reference",
    category: "reference",
    relevanceTags: ["all"],
  },
  {
    id: "resource-hub",
    to: "/electrical-basics",
    icon: "ri-book-2-line",
    label: "Resource Hub",
    sub: "Downloads & tools",
    description: "Wiring diagrams, checklists, cheat sheets, and printable reference cards for your rig.",
    sectionCount: 6,
    readTime: "Reference",
    category: "practical",
    relevanceTags: ["all"],
  },
];

export interface ComponentGuide {
  id: string;
  componentType: string;
  brand: string;
  model: string;
  guideCount: number;
  faqCount: number;
  troubleshootingCount: number;
  icon: string;
  color: string;
}

export const SAMPLE_COMPONENTS: ComponentGuide[] = [
  {
    id: "renogy-rover",
    componentType: "MPPT Controller",
    brand: "Renogy",
    model: "Rover 40A",
    guideCount: 3,
    faqCount: 5,
    troubleshootingCount: 2,
    icon: "ri-cpu-line",
    color: "#22c55e",
  },
  {
    id: "victron-multiplus",
    componentType: "Inverter/Charger",
    brand: "Victron",
    model: "MultiPlus 12/1600",
    guideCount: 4,
    faqCount: 3,
    troubleshootingCount: 1,
    icon: "ri-flashlight-line",
    color: "#38bdf8",
  },
  {
    id: "battleborn-battery",
    componentType: "Battery",
    brand: "Battle Born",
    model: "100Ah LiFePO4",
    guideCount: 2,
    faqCount: 4,
    troubleshootingCount: 3,
    icon: "ri-battery-2-charge-line",
    color: "#f97316",
  },
];

export interface RegulationContext {
  regionCode: string;
  regionLabel: string;
  standardName: string;
  standardCode: string;
  wiringStandard: string;
  cableUnit: string;
  voltage: string;
  frequency: string;
}

export const REGULATION_CONTEXTS: Record<string, RegulationContext> = {
  AU: {
    regionCode: "AU",
    regionLabel: "Australia / New Zealand",
    standardName: "AS/NZS 5033 & 3008.1",
    standardCode: "AS/NZS",
    wiringStandard: "V90/TFX flexible DC, PV1-F solar cable",
    cableUnit: "mm²",
    voltage: "230V",
    frequency: "50Hz",
  },
  UK: {
    regionCode: "UK",
    regionLabel: "United Kingdom",
    standardName: "BS 7671 18th Edition",
    standardCode: "BS 7671",
    wiringStandard: "PV1-F solar cable, flexible DC cable",
    cableUnit: "mm²",
    voltage: "230V",
    frequency: "50Hz",
  },
  US: {
    regionCode: "US",
    regionLabel: "United States",
    standardName: "NEC Article 690",
    standardCode: "NEC",
    wiringStandard: "USE-2 solar cable, THWN-2 conduit",
    cableUnit: "AWG",
    voltage: "120V",
    frequency: "60Hz",
  },
  EU: {
    regionCode: "EU",
    regionLabel: "Europe",
    standardName: "IEC 62548 & 60364",
    standardCode: "IEC",
    wiringStandard: "PV1-F solar cable, H07RN-F flexible",
    cableUnit: "mm²",
    voltage: "230V",
    frequency: "50Hz",
  },
  CA: {
    regionCode: "CA",
    regionLabel: "Canada",
    standardName: "CEC Section 64",
    standardCode: "CEC",
    wiringStandard: "USE-2 solar cable",
    cableUnit: "AWG",
    voltage: "120V",
    frequency: "60Hz",
  },
  ZA: {
    regionCode: "ZA",
    regionLabel: "South Africa",
    standardName: "SANS 10142 & IEC 62548",
    standardCode: "SANS",
    wiringStandard: "PV1-F solar cable, flexible DC",
    cableUnit: "mm²",
    voltage: "230V",
    frequency: "50Hz",
  },
};

export interface RecentRead {
  page: string;
  pageLabel: string;
  sectionId: string;
  sectionLabel: string;
  readAt: string;
}

export const SAMPLE_RECENT_READS: RecentRead[] = [
  { page: "/electrical-basics", pageLabel: "Electrical 101", sectionId: "s2-batteries", sectionLabel: "Batteries", readAt: "2 hours ago" },
  { page: "/electrical-basics", pageLabel: "Electrical 101", sectionId: "s1-cable-sizing", sectionLabel: "Cable Sizing", readAt: "Yesterday" },
  { page: "/guides", pageLabel: "How-To Guides", sectionId: "van-wiring", sectionLabel: "Van Wiring Basics", readAt: "2 days ago" },
  { page: "/faq", pageLabel: "FAQ", sectionId: "lifepo4-charging", sectionLabel: "LiFePO4 Charging", readAt: "3 days ago" },
];

export interface StreakData {
  currentStreak: number;
  longestStreak: number;
  totalSectionsRead: number;
}

export const SAMPLE_STREAK: StreakData = {
  currentStreak: 5,
  longestStreak: 12,
  totalSectionsRead: 23,
};