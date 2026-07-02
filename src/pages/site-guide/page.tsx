import { useState } from "react";
import { Link } from "react-router-dom";
import PageShell from "@/components/feature/PageShell";
import { ContentHero } from "@/components/feature/HeroShell";
import { useRegisterPageHelp } from "@/contexts/PageHelpContext";
import { pageHelpContent } from "@/lib/pageHelpContent";

type JourneyId = "new" | "mid" | "specific" | "community";

const JOURNEYS: Record<
  JourneyId,
  {
    icon: string;
    color: string;
    label: string;
    tagline: string;
    steps: {
      icon: string;
      title: string;
      desc: string;
      to: string;
      cta: string;
      time?: string;
    }[];
  }
> = {
  new: {
    icon: "ri-seedling-line",
    color: "var(--color-success)",
    label: "I'm brand new to off-grid",
    tagline:
      "Start here. We'll walk you through everything — no prior knowledge needed.",
    steps: [
      {
        icon: "ri-book-open-line",
        title: "Read Electrical 101",
        desc: "18 chapters of plain-language theory. Volts, amps, watts, batteries, solar, fuses — everything you need to understand before you spend a cent. No jargon, no assumptions.",
        to: "/electrical-basics",
        cta: "Start Electrical 101",
        time: "~45 min",
      },
      {
        icon: "ri-settings-3-line",
        title: "Create your first build",
        desc: "Set up your build in My Rig — vehicle type, voltage, and any equipment you already own. This becomes the foundation everything else builds on.",
        to: "/new-rig",
        cta: "Open My Rig",
        time: "~3 min",
      },
      {
        icon: "ri-map-pin-line",
        title: "Add your location",
        desc: "Enter your camping region for real peak sun hours data. PSH is the single most important number — it determines your panel count and battery size.",
        to: "/locations",
        cta: "Add Location",
        time: "~3 min",
      },
      {
        icon: "ri-plug-2-line",
        title: "Add your loads in Load Planner",
        desc: "List every appliance you want to run. Fridge, lights, phone charger, coffee machine — all of it. Your daily Wh total drives every sizing calculation downstream.",
        to: "/rigs",
        cta: "Open Load Planner",
        time: "~10 min",
      },
      {
        icon: "ri-stack-line",
        title: "Size your components",
        desc: "The Component Wizard uses your system, location, and loads to recommend the right battery, solar panels, MPPT, and inverter — from a real product database of 1,500+ items.",
        to: "/component-wizard",
        cta: "Open Component Wizard",
        time: "~15 min",
      },
      {
        icon: "ri-git-branch-line",
        title: "Check your cables",
        desc: "Size every cable run for voltage drop and ampacity. Get the right wire gauge and fuse rating for each circuit — the #1 thing beginners get wrong.",
        to: "/cable-checker",
        cta: "Check Cables",
        time: "~5 min",
      },
      {
        icon: "ri-shield-check-line",
        title: "Follow the wiring guide",
        desc: "Step-by-step commissioning checklist. Cable-by-cable verification, fuse placement rules, and first power-on sequence — everything between buying gear and flicking the switch.",
        to: "/installation",
        cta: "Wire Guide",
        time: "~20 min",
      },
    ],
  },
  mid: {
    icon: "ri-tools-line",
    color: "var(--color-warning)",
    label: "I'm mid-build or upgrading",
    tagline:
      "Pick up where you are. Everything you need to finish or improve your build.",
    steps: [
      {
        icon: "ri-arrow-up-circle-line",
        title: "Upgrade Planner",
        desc: "Planning to go 12V → 24V, AGM → LiFePO4, or add more solar? The Upgrade Planner shows exactly what's compatible and what needs replacing — before you buy anything.",
        to: "/upgrade-planner",
        cta: "Open Upgrade Planner",
      },
      {
        icon: "ri-stack-line",
        title: "Component Wizard — Upgrade Mode",
        desc: "Lock in the gear you're keeping, and the wizard sizes only what you're replacing or adding. Handles mixed old/new systems.",
        to: "/component-wizard",
        cta: "Size What's Missing",
      },
      {
        icon: "ri-sun-line",
        title: "Panel Compatibility Checker",
        desc: "Adding panels to an existing array? Check VOC overload, mismatch losses, and get the best series/parallel wiring config for your MPPT.",
        to: "/panel-checker",
        cta: "Check Panels",
      },
      {
        icon: "ri-git-branch-line",
        title: "Cable & Fuse Checker",
        desc: "Any new component means new cables. Size any DC cable run and get the correct gauge (AWG/mm²) and fuse rating instantly.",
        to: "/cable-checker",
        cta: "Check Cables",
      },
      {
        icon: "ri-shield-check-line",
        title: "Rules Registry",
        desc: "Expert-validated electrical rules — fuse placement, cable bundling, terminal torque, busbar sizing. The stuff inspection fails you on.",
        to: "/rules",
        cta: "Check the Rules",
      },
      {
        icon: "ri-bar-chart-horizontal-line",
        title: "Compare Products",
        desc: "Compare up to 3 products side by side. Inverters, batteries, MPPTs — every spec visible at once. Make data-backed decisions.",
        to: "/compare",
        cta: "Compare Products",
      },
      {
        icon: "ri-tools-line",
        title: "Troubleshooting Guide",
        desc: "Battery not reaching full charge? BMS tripping? Inverter faulting? Step-by-step diagnosis for the most common problems.",
        to: "/troubleshooting",
        cta: "Troubleshoot",
      },
      {
        icon: "ri-heart-pulse-line",
        title: "System Health Check",
        desc: "Run a diagnostic on your existing rig. Catch mismatched components, undersized cables, missing fuses, and configuration errors.",
        to: "/diagnose",
        cta: "Run Health Check",
      },
    ],
  },
  specific: {
    icon: "ri-question-line",
    color: "var(--color-accent)",
    label: "I have a specific question",
    tagline: "Find the answer fast. Search, ask, or browse.",
    steps: [
      {
        icon: "ri-sparkling-line",
        title: "Ask the AI Assistant",
        desc: "Ask anything in plain English. The AI searches the entire platform — guides, tools, glossary, FAQ — and returns an answer with links to the exact page you need.",
        to: "/watt",
        cta: "Ask AI",
      },
      {
        icon: "ri-question-answer-line",
        title: "Community Q&A",
        desc: "Real answers from real members who've built real systems. Search first — your question has probably been answered. If not, ask and get answers within hours.",
        to: "/community",
        cta: "Ask the Community",
      },
      {
        icon: "ri-file-list-3-line",
        title: "Glossary",
        desc: "150+ terms defined and searchable. From Ah to Zener diode — if you've seen a term you don't understand, look it up here.",
        to: "/glossary",
        cta: "Search Glossary",
      },
      {
        icon: "ri-question-answer-line",
        title: "FAQ",
        desc: "100+ questions answered — battery sizing, solar wiring, fuse types, inverter selection, marine standards, and more.",
        to: "/faq",
        cta: "Read FAQ",
      },
      {
        icon: "ri-microscope-line",
        title: "Electrical Deep Dive",
        desc: "Full technical reference. Interrupt ratings, datasheet reading, derating factors, BMS protection functions, and three complete worked build examples.",
        to: "/electrical-deep-dive",
        cta: "Read Deep Dive",
      },
      {
        icon: "ri-shield-check-line",
        title: "Regulations & Compliance",
        desc: "AU/NZ (AS/NZS 3001.2), USA (NEC 690), marine (ABYC E-11), EU standards. What's required, what's recommended, and what inspectors look for.",
        to: "/regulations",
        cta: "Read Regulations",
      },
      {
        icon: "ri-calendar-line",
        title: "Book a Consultation",
        desc: "Free 30-minute session with an expert. We'll review your load list, component choices, and wiring plan before you spend a cent.",
        to: "/support-hub",
        cta: "Get Free Help",
      },
    ],
  },
  community: {
    icon: "ri-group-line",
    color: "var(--color-info)",
    label: "I want to connect with others",
    tagline:
      "You're not building alone. The community makes the platform smarter for everyone.",
    steps: [
      {
        icon: "ri-group-line",
        title: "Community Q&A",
        desc: "Ask questions, answer others, vote on the best answers. Your reputation grows with every helpful contribution — and unlocks early access to new features.",
        to: "/community",
        cta: "Join the Q&A",
      },
      {
        icon: "ri-share-line",
        title: "Community Builds",
        desc: "Browse real builds from members with similar rigs. See what gear they chose, how they wired it, and what they'd do differently. Use any build as a template for your own.",
        to: "/community-rigs",
        cta: "Browse Builds",
      },
      {
        icon: "ri-price-tag-3-line",
        title: "Price Tracker",
        desc: "Real prices paid by real members. No MSRP fiction — see what gear actually costs in your region. Submit your own purchases to help others.",
        to: "/price-tracker",
        cta: "Track Prices",
      },
      {
        icon: "ri-shopping-bag-line",
        title: "Marketplace",
        desc: "Buy, sell, and trade used off-grid gear. List your upgrades, find bargains on pre-loved equipment, and connect with local sellers.",
        to: "/marketplace",
        cta: "Browse Marketplace",
      },
      {
        icon: "ri-book-2-line",
        title: "Build Journal",
        desc: "Document your entire build — notes, photos, milestones, wiring decisions. A private log you'll thank yourself for when troubleshooting later.",
        to: "/build-journal",
        cta: "Start Journal",
      },
      {
        icon: "ri-calendar-event-line",
        title: "Events & Meetups",
        desc: "Builder meetups, group camping trips, and online workshops. Connect with members in person or virtually.",
        to: "/events",
        cta: "See Events",
      },
      {
        icon: "ri-notification-line",
        title: "Stay in the Loop",
        desc: "Sign up to get notified when new features launch, new guides are published, and when the mobile app goes live.",
        to: "/signup",
        cta: "Sign Up Free",
      },
    ],
  },
};

const PLATFORM_SECTIONS = [
  {
    id: "learn",
    icon: "ri-book-open-line",
    color: "var(--color-success)",
    label: "Learn",
    tagline: "From zero to confident",
    desc: "Everything you need to understand off-grid electrical — before you touch a wire.",
    tools: [
      {
        icon: "ri-seedling-line",
        label: "Electrical 101",
        desc: "Start here if you're new — 18 chapters",
        to: "/electrical-basics",
        badge: "Start Here",
      },
      {
        icon: "ri-microscope-line",
        label: "Electrical Deep Dive",
        desc: "Full technical reference & worked builds",
        to: "/electrical-deep-dive",
        badge: "Technical",
      },
      {
        icon: "ri-hammer-line",
        label: "How-To Guides",
        desc: "Crimping, MC4, busbars, commissioning",
        to: "/guides",
        badge: "Practical",
      },
      {
        icon: "ri-tools-line",
        label: "Troubleshooting",
        desc: "Diagnose common problems step by step",
        to: "/troubleshooting",
        badge: "Diagnose",
      },
      {
        icon: "ri-file-list-3-line",
        label: "Glossary",
        desc: "150+ terms defined and searchable",
        to: "/glossary",
        badge: "Reference",
      },
      {
        icon: "ri-question-answer-line",
        label: "FAQ",
        desc: "100+ questions answered",
        to: "/faq",
        badge: "Quick Answers",
      },
      {
        icon: "ri-shield-check-line",
        label: "Regulations",
        desc: "AU/NZ, USA, EU, marine standards",
        to: "/regulations",
        badge: "Compliance",
      },
      {
        icon: "ri-price-tag-3-line",
        label: "Buyer's Guide",
        desc: "Curated product recommendations",
        to: "/buyers-guide",
        badge: "Buying",
      },
      {
        icon: "ri-error-warning-line",
        label: "Fault Codes",
        desc: "Decode error codes from any device",
        to: "/fault-codes",
        badge: "Reference",
      },
    ],
  },
  {
    id: "build",
    icon: "ri-settings-3-line",
    color: "var(--color-warning)",
    label: "Design & Build",
    tagline: "Design your system right — free tools that do the hard maths",
    desc: "Every calculation is sized from your real conditions — location sun hours, actual loads, temperature derating — not generic estimates.",
    tools: [
      {
        icon: "ri-settings-3-line",
        label: "My Rig",
        desc: "Create and manage your builds",
        to: "/new-rig",
        badge: "Start Here",
      },
      {
        icon: "ri-map-pin-line",
        label: "Locations",
        desc: "Real peak sun hours for your spots",
        to: "/locations",
        badge: "Solar Data",
      },
      {
        icon: "ri-plug-2-line",
        label: "Load Planner",
        desc: "Add appliances, get daily Wh",
        to: "/rigs",
        badge: "Core Tool",
      },
      {
        icon: "ri-stack-line",
        label: "Component Wizard",
        desc: "Size battery, solar, MPPT, inverter",
        to: "/component-wizard",
        badge: "Core Tool",
      },
      {
        icon: "ri-git-branch-line",
        label: "Cable & Fuse Checker",
        desc: "Size any DC cable run instantly",
        to: "/cable-checker",
        badge: "No Account",
      },
      {
        icon: "ri-shield-check-line",
        label: "Wire Guide",
        desc: "Step-by-step wiring checklist",
        to: "/installation",
        badge: "Essential",
      },
      {
        icon: "ri-shield-check-line",
        label: "Rules Registry",
        desc: "Expert-validated electrical rules",
        to: "/rules",
        badge: "New",
      },
      {
        icon: "ri-sun-line",
        label: "Panel Checker",
        desc: "Panel compatibility & string sizing",
        to: "/panel-checker",
        badge: "No Account",
      },
      {
        icon: "ri-cpu-line",
        label: "MPPT Sizer",
        desc: "Match controller to solar array",
        to: "/mppt-sizer",
        badge: "Calculator",
      },
      {
        icon: "ri-flashlight-line",
        label: "Inverter Sizer",
        desc: "Size inverter from AC loads",
        to: "/inverter-sizer",
        badge: "Calculator",
      },
      {
        icon: "ri-car-line",
        label: "DC-DC Sizer",
        desc: "Size alternator charger",
        to: "/dcdc-sizer",
        badge: "Calculator",
      },
      {
        icon: "ri-battery-2-charge-line",
        label: "Battery Bank Config",
        desc: "Bank wiring & capacity",
        to: "/battery-bank",
        badge: "Calculator",
      },
      {
        icon: "ri-arrow-up-circle-line",
        label: "Voltage Upgrade",
        desc: "12V → 24V planning",
        to: "/voltage-upgrade",
        badge: "Calculator",
      },
      {
        icon: "ri-battery-2-charge-line",
        label: "Lithium Upgrade",
        desc: "AGM → LiFePO4",
        to: "/lithium-upgrade",
        badge: "Calculator",
      },
      {
        icon: "ri-bar-chart-horizontal-line",
        label: "Compare Products",
        desc: "Side-by-side specs",
        to: "/compare",
        badge: "Research",
      },
      {
        icon: "ri-heart-pulse-line",
        label: "Health Check",
        desc: "Diagnose system issues",
        to: "/diagnose",
        badge: "Diagnose",
      },
    ],
  },
  {
    id: "travel",
    icon: "ri-road-map-line",
    color: "var(--color-info)",
    label: "Travel",
    tagline: "Using your rig in the real world",
    desc: "Trip planning, campsite finding, solar forecasting, and live monitoring — everything you need once the build is done.",
    tools: [
      {
        icon: "ri-map-2-line",
        label: "Trip Planner",
        desc: "Multi-stop route planning",
        to: "/trip-planner",
        badge: "Popular",
      },
      {
        icon: "ri-road-map-line",
        label: "Trip Mode",
        desc: "Will my system cope?",
        to: "/trip-mode",
        badge: "Popular",
      },
      {
        icon: "ri-tent-line",
        label: "Campsite Finder",
        desc: "Solar-scored campsites",
        to: "/campsites",
        badge: "Essential",
      },
      {
        icon: "ri-sun-cloudy-line",
        label: "Solar Forecast",
        desc: "Location-based yield prediction",
        to: "/solar-forecast",
        badge: "Planning",
      },
      {
        icon: "ri-dashboard-3-line",
        label: "Live Dashboard",
        desc: "Real-time SOC & monitoring",
        to: "/live-monitoring",
        badge: "Pro",
      },
      {
        icon: "ri-route-line",
        label: "Travel Hub",
        desc: "Adventure pins & journal",
        to: "/travel-hub",
        badge: "Social",
      },
      {
        icon: "ri-gas-station-line",
        label: "Trip Cost Estimator",
        desc: "Fuel, fees, campsite costs",
        to: "/trip-cost",
        badge: "Planning",
      },
      {
        icon: "ri-download-cloud-line",
        label: "Offline Packs",
        desc: "Download for remote use",
        to: "/offline-packs",
        badge: "Pro",
      },
      {
        icon: "ri-bar-chart-2-line",
        label: "Monitoring Setup",
        desc: "Connect your battery monitor",
        to: "/monitoring-selector",
        badge: "Setup",
      },
    ],
  },
  {
    id: "community",
    icon: "ri-group-line",
    color: "var(--color-accent)",
    label: "Community",
    tagline: "You're not building alone",
    desc: "The campfire — real members, real builds, real prices. Every contribution makes the platform smarter for the next person.",
    tools: [
      {
        icon: "ri-group-line",
        label: "Community Hub",
        desc: "Feed, Q&A, leaderboard, rituals",
        to: "/community-hub",
        badge: "Central",
      },
      {
        icon: "ri-question-answer-line",
        label: "Q&A Forum",
        desc: "Ask questions, get answers",
        to: "/community",
        badge: "Active",
      },
      {
        icon: "ri-share-line",
        label: "Community Builds",
        desc: "Browse real rigs as templates",
        to: "/community-rigs",
        badge: "Inspiring",
      },
      {
        icon: "ri-shopping-bag-line",
        label: "Marketplace",
        desc: "Buy, sell & trade used gear",
        to: "/marketplace",
        badge: "Trade",
      },
      {
        icon: "ri-price-tag-3-line",
        label: "Price Tracker",
        desc: "Community-driven real prices",
        to: "/price-tracker",
        badge: "Community",
      },
      {
        icon: "ri-calendar-event-line",
        label: "Events",
        desc: "Builder meetups & workshops",
        to: "/events",
        badge: "Social",
      },
      {
        icon: "ri-map-pin-user-line",
        label: "Installer Finder",
        desc: "Verified professionals near you",
        to: "/installer-hub",
        badge: "Support",
      },
      {
        icon: "ri-calendar-line",
        label: "Book a Consultation",
        desc: "Free 30-min 1-on-1 session",
        to: "/support-hub",
        badge: "Free",
      },
      {
        icon: "ri-book-2-line",
        label: "Build Journal",
        desc: "Document your build journey",
        to: "/build-journal",
        badge: "Personal",
      },
    ],
  },
];

const WORKFLOW = [
  {
    num: "01",
    icon: "ri-settings-3-line",
    color: "var(--color-warning)",
    title: "Create Your Build",
    desc: "Name it, set voltage, declare existing gear",
    to: "/new-rig",
    time: "~3 min",
  },
  {
    num: "02",
    icon: "ri-map-pin-line",
    color: "var(--color-info)",
    title: "Add Your Location",
    desc: "GPS coordinates, sun hours, climate zone",
    to: "/locations",
    time: "~3 min",
  },
  {
    num: "03",
    icon: "ri-plug-2-line",
    color: "var(--color-success)",
    title: "Calculate Your Loads",
    desc: "Every appliance, hours per day, daily Wh",
    to: "/rigs",
    time: "~10 min",
  },
  {
    num: "04",
    icon: "ri-stack-line",
    color: "var(--color-accent)",
    title: "Size Your Components",
    desc: "Battery, solar, MPPT, inverter — all sized",
    to: "/component-wizard",
    time: "~15 min",
  },
  {
    num: "05",
    icon: "ri-git-branch-line",
    color: "var(--color-warning)",
    title: "Check Your Cables",
    desc: "Wire gauge, fuse rating, voltage drop",
    to: "/cable-checker",
    time: "~5 min",
  },
];

const FAQS = [
  {
    q: "Do I need an account to use the tools?",
    a: "No. All calculators and checkers work without an account. Creating a free account lets you save your builds, load profiles, and wiring plans so they sync across devices and you never lose your work.",
  },
  {
    q: "Where do I start if I'm completely new to off-grid?",
    a: "Read Electrical 101 first — 18 chapters of plain-language theory covering volts, amps, watts, batteries, solar, fuses, and cables. Then follow the 5-step workflow. Pick the 'I'm brand new' journey above and follow the steps in order.",
  },
  {
    q: "I already own some gear. Can I still use this?",
    a: "Absolutely. In the Component Wizard, switch to Upgrade mode. Declare what you already have, lock the components you're keeping, and the wizard only sizes what you're replacing or adding. The Upgrade Planner also helps you plan system changes.",
  },
  {
    q: "How accurate are the sizing calculations?",
    a: "Very accurate when your input data is complete. The system uses real peak sun hours for your GPS coordinates (ERA5 satellite data), applies temperature and shade derating, accounts for your actual load profile, and uses verified product specs from the database — not marketing claims.",
  },
  {
    q: "Can I use this for a boat, cabin, or 4WD — not just a van?",
    a: "Yes. The platform supports van/camper, caravan, 4WD/ute, boat, cabin/shed, truck, and skoolie. Each applies different wiring standards — ABYC for marine, AS/NZS 3001.2 for caravans, NEC for US cabins, etc.",
  },
  {
    q: "Are the products in the database real things I can buy?",
    a: "Yes. The product database contains 1,500+ real products from brands like Victron, Renogy, Battle Born, Enerdrive, REDARC, and more — with verified specs and community-reported prices.",
  },
  {
    q: "How do I get help with my specific setup?",
    a: "Four ways: (1) Ask the AI assistant at /watt — it searches the entire platform. (2) Post in Community Q&A — real members answer within hours. (3) Browse the Troubleshooting guide. (4) Book a free 30-minute 1-on-1 consultation with an expert.",
  },
  {
    q: "I'm planning a trip — can the platform help?",
    a: "Yes. The Trip Planner handles multi-stop routes with solar viability checks. Trip Mode tells you if your battery can handle the expected cloudy days at your destination. The Campsite Finder shows solar-scored sites with real member reviews.",
  },
  {
    q: "What's new since the last time I visited?",
    a: "The Changelog page lists everything — new tools, guides, features, and community updates. Check it for the latest: Rules Registry (expert-validated electrical rules), Wire Guide (step-by-step commissioning), and expanded Travel section.",
  },
];

export default function SiteGuidePage() {
  const [activeJourney, setActiveJourney] = useState<JourneyId>("new");
  const [activePlatformSection, setActivePlatformSection] = useState("learn");
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  useRegisterPageHelp(pageHelpContent.siteGuide, "var(--color-learn)");

  const journey = JOURNEYS[activeJourney];
  const platformSection =
    PLATFORM_SECTIONS.find((s) => s.id === activePlatformSection) ??
    PLATFORM_SECTIONS[0];

  return (
    <PageShell
      seoTitle="Site Guide — How to Use DIY Off-Grid Advisor | Platform Walkthrough"
      seoDescription="Complete platform walkthrough. Find your path through guides, calculators, component wizard, trip planner, community Q&A, and more. Organised by where you are in your off-grid solar build."
      canonical="/site-guide"
      hero={
        <ContentHero
          breadcrumbs={[{ label: "Home", to: "/" }, { label: "Site Guide" }]}
          title="Everything You Need. In the Right Order."
          subtitle="Guides, calculators, a component wizard, trip planner, community Q&A, marketplace, and more. This page is your map — find exactly what you need based on where you are right now."
          badge={{
            label: "Platform Walkthrough",
            color: "var(--color-learn)",
            icon: "ri-compass-3-line",
          }}
        />
      }
    >
      {/* Cross-link banner to AI Help */}
      <section
        className="border-b"
        style={{
          borderColor: "var(--color-surface-border)",
          background: "var(--color-surface)",
        }}
      >
        <div className="max-w-6xl mx-auto px-6 py-3">
          <Link
            to="/watt"
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs transition-all cursor-pointer w-fit"
            style={{
              borderColor: "var(--color-surface-border)",
              background: "var(--color-surface-alt)",
              color: "var(--color-ink-muted)",
            }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLElement).style.color =
                "var(--color-ink)";
              (e.currentTarget as HTMLElement).style.borderColor =
                "var(--color-learn)";
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLElement).style.color =
                "var(--color-ink-muted)";
              (e.currentTarget as HTMLElement).style.borderColor =
                "var(--color-surface-border)";
            }}
          >
            <i
              className="ri-sparkling-line text-sm"
              style={{ color: "var(--color-learn)" }}
            />
            <span className="font-semibold">Have a specific question?</span>
            <span>Ask the AI assistant — instant answers &rarr;</span>
          </Link>
        </div>
      </section>

      {/* ── Quick stats strip ── */}
      <section
        className="border-y"
        style={{
          background: "var(--color-surface-muted)",
          borderColor: "var(--color-surface-border)",
        }}
      >
        <div className="max-w-6xl mx-auto px-6 py-5">
          <div className="flex flex-wrap items-center gap-6 md:gap-10 justify-center md:justify-start">
            {[
              {
                icon: "ri-book-open-line",
                color: "var(--color-success)",
                value: "18",
                label: "chapters in Electrical 101",
              },
              {
                icon: "ri-hammer-line",
                color: "var(--color-success)",
                value: "25+",
                label: "practical how-to guides",
              },
              {
                icon: "ri-settings-3-line",
                color: "var(--color-warning)",
                value: "15+",
                label: "free design & travel tools",
              },
              {
                icon: "ri-database-2-line",
                color: "var(--color-info)",
                value: "1,500+",
                label: "verified products",
              },
              {
                icon: "ri-group-line",
                color: "var(--color-accent)",
                value: "Free",
                label: "everything, always",
              },
            ].map((s) => (
              <div key={s.label} className="flex items-center gap-2.5">
                <div
                  className="w-8 h-8 flex items-center justify-center rounded-lg"
                  style={{
                    background: `oklch(var(--color-success) / 0.12)`,
                  }}
                >
                  <i
                    className={`${s.icon} text-sm`}
                    style={{ color: s.color }}
                  />
                </div>
                <div>
                  <span
                    className="font-extrabold text-sm"
                    style={{ color: "var(--color-ink)" }}
                  >
                    {s.value}
                  </span>
                  <span
                    className="text-xs ml-1.5"
                    style={{ color: "var(--color-ink-muted)" }}
                  >
                    {s.label}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Journey selector ── */}
      <section
        className="py-20 px-6 border-b"
        style={{ borderColor: "var(--color-surface-border)" }}
      >
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <div
              className="inline-flex items-center gap-2 text-xs font-bold px-4 py-1.5 rounded-full mb-5 tracking-widest uppercase"
              style={{
                background: "var(--color-surface-muted)",
                border: "1px solid var(--color-surface-border)",
                color: "var(--color-ink-faint)",
              }}
            >
              <i className="ri-route-line" />
              Your Path
            </div>
            <h2
              className="text-3xl md:text-4xl font-extrabold mb-4"
              style={{ color: "var(--color-ink)" }}
            >
              Where are you right now?
            </h2>
            <p
              className="text-base max-w-xl mx-auto leading-relaxed"
              style={{ color: "var(--color-ink-muted)" }}
            >
              Pick the option that best describes where you are. We'll show you
              exactly what to do next — no guessing, no overwhelm.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-10">
            {(
              Object.entries(JOURNEYS) as [
                JourneyId,
                (typeof JOURNEYS)[JourneyId],
              ][]
            ).map(([id, j]) => (
              <button
                key={id}
                onClick={() => setActiveJourney(id)}
                className="text-left rounded-2xl p-5 border transition-all duration-200 cursor-pointer"
                style={{
                  background:
                    activeJourney === id
                      ? `oklch(var(--color-surface-muted) / 0.8)`
                      : "var(--color-surface)",
                  borderColor:
                    activeJourney === id
                      ? j.color
                      : "var(--color-surface-border)",
                }}
              >
                <div
                  className="w-10 h-10 flex items-center justify-center rounded-xl mb-3"
                  style={{
                    background: `oklch(${j.color} / 0.12)`,
                    border: `1px solid oklch(${j.color} / 0.2)`,
                  }}
                >
                  <i
                    className={`${j.icon} text-lg`}
                    style={{ color: j.color }}
                  />
                </div>
                <p
                  className="font-bold text-sm mb-1 leading-snug"
                  style={{ color: "var(--color-ink)" }}
                >
                  {j.label}
                </p>
                <p
                  className="text-xs leading-relaxed"
                  style={{ color: "var(--color-ink-muted)" }}
                >
                  {j.tagline}
                </p>
                {activeJourney === id && (
                  <div className="flex items-center gap-1 mt-3" style={{ color: j.color }}>
                    <i className="ri-arrow-down-line text-xs" />
                    <span className="text-[10px] font-bold">
                      Your path is below
                    </span>
                  </div>
                )}
              </button>
            ))}
          </div>

          <div
            key={activeJourney}
            className="rounded-2xl border overflow-hidden"
            style={{
              borderColor: `oklch(${journey.color} / 0.25)`,
              animation: "fadeSlideIn 0.25s ease-out",
              background: "var(--color-surface)",
            }}
          >
            <div
              className="px-6 py-5 border-b flex items-center gap-4"
              style={{
                borderColor: `oklch(${journey.color} / 0.15)`,
                background: `oklch(${journey.color} / 0.06)`,
              }}
            >
              <div
                className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
                style={{
                  background: `oklch(${journey.color} / 0.12)`,
                  border: `1px solid oklch(${journey.color} / 0.2)`,
                }}
              >
                <i
                  className={`${journey.icon} text-lg`}
                  style={{ color: journey.color }}
                />
              </div>
              <div>
                <p
                  className="font-bold text-base"
                  style={{ color: "var(--color-ink)" }}
                >
                  {journey.label}
                </p>
                <p
                  className="text-xs mt-0.5"
                  style={{ color: "var(--color-ink-muted)" }}
                >
                  {journey.tagline}
                </p>
              </div>
            </div>
            <div
              className="divide-y"
              style={{ borderColor: "var(--color-surface-border)" }}
            >
              {journey.steps.map((step, i) => (
                <div
                  key={i}
                  className="flex items-start gap-5 px-6 py-5 hover:bg-[var(--color-surface-muted)] transition-colors group"
                >
                  <div
                    className="w-8 h-8 flex items-center justify-center rounded-full text-xs font-black flex-shrink-0 mt-0.5"
                    style={{
                      background: `oklch(${journey.color} / 0.12)`,
                      border: `1px solid oklch(${journey.color} / 0.2)`,
                      color: journey.color,
                    }}
                  >
                    {String(i + 1).padStart(2, "0")}
                  </div>
                  <div
                    className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0 mt-0.5"
                    style={{
                      background: "var(--color-surface-muted)",
                      border: "1px solid var(--color-surface-border)",
                    }}
                  >
                    <i
                      className={`${step.icon} text-sm`}
                      style={{ color: "var(--color-ink-faint)" }}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <p
                        className="font-bold text-sm"
                        style={{ color: "var(--color-ink)" }}
                      >
                        {step.title}
                      </p>
                      {step.time && (
                        <span
                          className="text-[9px] font-bold px-2 py-0.5 rounded-full"
                          style={{
                            background: "var(--color-surface-muted)",
                            color: "var(--color-ink-faint)",
                            border: "1px solid var(--color-surface-border)",
                          }}
                        >
                          {step.time}
                        </span>
                      )}
                    </div>
                    <p
                      className="text-sm leading-relaxed"
                      style={{ color: "var(--color-ink-muted)" }}
                    >
                      {step.desc}
                    </p>
                  </div>
                  <Link
                    to={step.to}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex-shrink-0 mt-0.5 hover:opacity-80"
                    style={{
                      background: `oklch(${journey.color} / 0.12)`,
                      border: `1px solid oklch(${journey.color} / 0.2)`,
                      color: journey.color,
                    }}
                  >
                    {step.cta}
                    <i className="ri-arrow-right-line text-[10px]" />
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── The 5-step workflow ── */}
      <section
        className="py-20 px-6 border-b"
        style={{
          background: "var(--color-surface-muted)",
          borderColor: "var(--color-surface-border)",
        }}
      >
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <div
              className="inline-flex items-center gap-2 text-xs font-bold px-4 py-1.5 rounded-full mb-5 tracking-widest uppercase"
              style={{
                background: "var(--color-surface)",
                border: "1px solid var(--color-surface-border)",
                color: "var(--color-ink-faint)",
              }}
            >
              <i className="ri-route-line" />
              The Core Workflow
            </div>
            <h2
              className="text-3xl md:text-4xl font-extrabold mb-4"
              style={{ color: "var(--color-ink)" }}
            >
              The 5-Step Build Workflow
            </h2>
            <p
              className="text-base max-w-xl mx-auto leading-relaxed"
              style={{ color: "var(--color-ink-muted)" }}
            >
              Each step builds on the last. Do them in order — the Component
              Wizard needs your system data and loads before it can size
              anything. Skip ahead and you'll get inaccurate results.
            </p>
          </div>
          <div className="relative">
            <div
              className="absolute top-10 left-0 right-0 h-px hidden lg:block"
              style={{
                left: "10%",
                right: "10%",
                background: "var(--color-surface-border)",
              }}
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {WORKFLOW.map((step, i) => (
                <Link
                  key={step.num}
                  to={step.to}
                  className="relative flex flex-col items-center text-center group cursor-pointer"
                >
                  {i < WORKFLOW.length - 1 && (
                    <div className="absolute top-9 -right-2 z-10 hidden lg:flex items-center justify-center w-4 h-4">
                      <i
                        className="ri-arrow-right-s-line text-sm"
                        style={{ color: "var(--color-ink-faint)" }}
                      />
                    </div>
                  )}
                  <div
                    className="relative w-20 h-20 flex items-center justify-center rounded-2xl mb-4 transition-all group-hover:scale-105"
                    style={{
                      border: `2px solid oklch(${step.color} / 0.3)`,
                      background: "var(--color-surface)",
                    }}
                  >
                    <i
                      className={`${step.icon} text-2xl`}
                      style={{ color: step.color }}
                    />
                    <div
                      className="absolute -top-2 -right-2 w-6 h-6 flex items-center justify-center rounded-full text-[9px] font-black text-white"
                      style={{ background: step.color }}
                    >
                      {step.num}
                    </div>
                  </div>
                  <p
                    className="font-bold text-sm mb-1 leading-snug"
                    style={{ color: "var(--color-ink)" }}
                  >
                    {step.title}
                  </p>
                  <p
                    className="text-xs leading-relaxed mb-2"
                    style={{ color: "var(--color-ink-muted)" }}
                  >
                    {step.desc}
                  </p>
                  <span
                    className="text-[9px] font-bold px-2 py-0.5 rounded-full"
                    style={{
                      background: `oklch(${step.color} / 0.12)`,
                      color: step.color,
                    }}
                  >
                    {step.time}
                  </span>
                </Link>
              ))}
            </div>
          </div>
          <div
            className="mt-10 flex flex-col sm:flex-row items-center justify-between gap-4 border rounded-2xl px-6 py-5"
            style={{
              borderColor: "var(--color-surface-border)",
              background: "var(--color-surface)",
            }}
          >
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 flex items-center justify-center rounded-xl"
                style={{
                  background: "var(--color-surface-muted)",
                  border: "1px solid var(--color-surface-border)",
                }}
              >
                <i
                  className="ri-time-line text-lg"
                  style={{ color: "var(--color-learn)" }}
                />
              </div>
              <div>
                <p
                  className="font-bold text-sm"
                  style={{ color: "var(--color-ink)" }}
                >
                  Total time: ~35 minutes
                </p>
                <p
                  className="text-xs"
                  style={{ color: "var(--color-ink-muted)" }}
                >
                  From zero to a complete, sized system design — with real
                  product recommendations
                </p>
              </div>
            </div>
            <Link
              to="/new-rig"
              className="inline-flex items-center gap-2 text-white font-bold text-sm px-6 py-3 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
              style={{ background: "var(--color-learn)" }}
            >
              <i className="ri-play-circle-line" /> Start the Workflow
            </Link>
          </div>
        </div>
      </section>

      {/* ── Platform map ── */}
      <section
        className="py-20 px-6 border-b"
        style={{ borderColor: "var(--color-surface-border)" }}
      >
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <div
              className="inline-flex items-center gap-2 text-xs font-bold px-4 py-1.5 rounded-full mb-5 tracking-widest uppercase"
              style={{
                background: "var(--color-surface-muted)",
                border: "1px solid var(--color-surface-border)",
                color: "var(--color-ink-faint)",
              }}
            >
              <i className="ri-apps-line" />
              Platform Map
            </div>
            <h2
              className="text-3xl md:text-4xl font-extrabold mb-4"
              style={{ color: "var(--color-ink)" }}
            >
              Everything on the Platform
            </h2>
            <p
              className="text-base max-w-xl mx-auto leading-relaxed"
              style={{ color: "var(--color-ink-muted)" }}
            >
              Four pillars. Every tool, guide, and resource — organised by what
              you're trying to do.
            </p>
          </div>

          <div
            className="flex gap-2 mb-8 rounded-2xl p-1.5 w-fit mx-auto flex-wrap justify-center"
            style={{
              background: "var(--color-surface-muted)",
              border: "1px solid var(--color-surface-border)",
            }}
          >
            {PLATFORM_SECTIONS.map((s) => (
              <button
                key={s.id}
                onClick={() => setActivePlatformSection(s.id)}
                className="flex items-center gap-2.5 px-5 py-2.5 rounded-xl text-sm font-bold transition-all duration-200 cursor-pointer whitespace-nowrap"
                style={
                  activePlatformSection === s.id
                    ? {
                        background: "var(--color-surface)",
                        border: `1px solid oklch(${s.color} / 0.3)`,
                        color: s.color,
                      }
                    : {
                        color: "var(--color-ink-muted)",
                        border: "1px solid transparent",
                        background: "transparent",
                      }
                }
              >
                <div className="w-5 h-5 flex items-center justify-center">
                  <i
                    className={`${s.icon} text-sm`}
                    style={{
                      color:
                        activePlatformSection === s.id
                          ? s.color
                          : "currentColor",
                    }}
                  />
                </div>
                {s.label}
              </button>
            ))}
          </div>

          <div
            key={platformSection.id}
            style={{ animation: "fadeSlideIn 0.2s ease-out" }}
          >
            <div
              className="flex items-start gap-5 mb-6 border rounded-2xl p-5"
              style={{
                borderColor: "var(--color-surface-border)",
                background: "var(--color-surface)",
              }}
            >
              <div
                className="w-12 h-12 flex items-center justify-center rounded-xl flex-shrink-0"
                style={{
                  background: `oklch(${platformSection.color} / 0.12)`,
                  border: `1px solid oklch(${platformSection.color} / 0.2)`,
                }}
              >
                <i
                  className={`${platformSection.icon} text-xl`}
                  style={{ color: platformSection.color }}
                />
              </div>
              <div>
                <p
                  className="font-extrabold text-lg mb-1"
                  style={{ color: "var(--color-ink)" }}
                >
                  {platformSection.label}
                </p>
                <p
                  className="text-xs font-bold uppercase tracking-widest mb-2"
                  style={{ color: platformSection.color }}
                >
                  {platformSection.tagline}
                </p>
                <p
                  className="text-sm leading-relaxed"
                  style={{ color: "var(--color-ink-muted)" }}
                >
                  {platformSection.desc}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {platformSection.tools.map((tool) => (
                <Link
                  key={tool.to}
                  to={tool.to}
                  className="flex items-start gap-3 p-4 rounded-xl border hover:border-[var(--color-surface-border)] hover:shadow-sm transition-all cursor-pointer group"
                  style={{
                    borderColor: "var(--color-surface-border)",
                    background: "var(--color-surface)",
                  }}
                >
                  <div
                    className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0 mt-0.5"
                    style={{
                      background: `oklch(${platformSection.color} / 0.1)`,
                      border: `1px solid oklch(${platformSection.color} / 0.2)`,
                    }}
                  >
                    <i
                      className={`${tool.icon} text-sm`}
                      style={{ color: platformSection.color }}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <p
                        className="text-sm font-bold leading-snug"
                        style={{ color: "var(--color-ink)" }}
                      >
                        {tool.label}
                      </p>
                      <span
                        className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                        style={{
                          background: `oklch(${platformSection.color} / 0.12)`,
                          color: platformSection.color,
                        }}
                      >
                        {tool.badge}
                      </span>
                    </div>
                    <p
                      className="text-xs leading-relaxed"
                      style={{ color: "var(--color-ink-muted)" }}
                    >
                      {tool.desc}
                    </p>
                  </div>
                  <div className="w-5 h-5 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <i
                      className="ri-arrow-right-line text-xs transition-colors"
                      style={{ color: "var(--color-ink-faint)" }}
                    />
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── FAQ ── */}
      <section
        className="py-20 px-6 border-b"
        style={{
          background: "var(--color-surface-muted)",
          borderColor: "var(--color-surface-border)",
        }}
      >
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-12">
            <div
              className="inline-flex items-center gap-2 text-xs font-bold px-4 py-1.5 rounded-full mb-5 tracking-widest uppercase"
              style={{
                background: "var(--color-surface)",
                border: "1px solid var(--color-surface-border)",
                color: "var(--color-ink-faint)",
              }}
            >
              <i className="ri-question-answer-line" />
              FAQ
            </div>
            <h2
              className="text-3xl md:text-4xl font-extrabold mb-4"
              style={{ color: "var(--color-ink)" }}
            >
              Common Questions
            </h2>
            <p
              className="text-base max-w-xl mx-auto leading-relaxed"
              style={{ color: "var(--color-ink-muted)" }}
            >
              Everything you need to know about using the platform — from your
              first visit to your tenth build.
            </p>
          </div>
          <div className="flex flex-col gap-3">
            {FAQS.map((faq, i) => {
              const isOpen = openFaq === i;
              return (
                <div
                  key={i}
                  className="border rounded-2xl overflow-hidden transition-all duration-200"
                  style={{
                    borderColor: isOpen
                      ? "var(--color-surface-border)"
                      : "var(--color-surface-border)",
                    background: "var(--color-surface)",
                  }}
                >
                  <button
                    onClick={() => setOpenFaq(isOpen ? null : i)}
                    className="w-full flex items-center justify-between gap-4 px-6 py-5 text-left cursor-pointer hover:bg-[var(--color-surface-muted)] transition-colors"
                  >
                    <span
                      className="font-semibold text-sm leading-snug"
                      style={{ color: "var(--color-ink)" }}
                    >
                      {faq.q}
                    </span>
                    <div
                      className="w-7 h-7 flex items-center justify-center rounded-full flex-shrink-0 transition-all duration-200"
                      style={{
                        background: isOpen
                          ? "var(--color-surface-muted)"
                          : "var(--color-surface)",
                      }}
                    >
                      <i
                        className={`text-sm ${
                          isOpen ? "ri-subtract-line" : "ri-add-line"
                        }`}
                        style={{
                          color: isOpen
                            ? "var(--color-ink)"
                            : "var(--color-ink-faint)",
                        }}
                      />
                    </div>
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5">
                      <p
                        className="text-sm leading-relaxed border-t pt-4"
                        style={{
                          color: "var(--color-ink-muted)",
                          borderColor: "var(--color-surface-border)",
                        }}
                      >
                        {faq.a}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <style>{`@keyframes fadeSlideIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }`}</style>
    </PageShell>
  );
}