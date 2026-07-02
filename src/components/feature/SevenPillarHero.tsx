/**
 * SevenPillarHero — v5: Per-pillar story pools + forest/earth background
 */

import { useState, useEffect, useRef, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useWatt } from "@/contexts/WattContext";
import Badge from "@/components/base/Badge";

interface PillarCard {
  id: string;
  num: string;
  label: string;
  problem: string;
  solution: string;
  icon: string;
  colorVar: string;
  image: string;
  cta: string;
  ctaPath: string;
  badge?: string;
  dominant?: boolean;
}

// ── Per-pillar story pools — rotate on every intent click ────────────────────
interface PillarStory {
  person: string;
  detail: string;
  outcome: string;
}

const PILLAR_STORIES: Record<string, PillarStory[]> = {
  planning: [
    { person: "Sarah", detail: "had a spreadsheet with 47 tabs and still didn't know if 200Ah was enough", outcome: "had her full system spec in 12 minutes" },
    { person: "Tom", detail: "was about to spend £4,200 on a system that wouldn't have powered his kettle", outcome: "caught it before he ordered a single thing" },
    { person: "Priya", detail: "got 12 different answers on Reddit — none matched her actual rig", outcome: "sized her system against her real loads in one session" },
    { person: "Marcus", detail: "didn't know if 400W of solar was overkill or not enough for a UK winter", outcome: "got a region-adjusted answer in under 5 minutes" },
    { person: "Yuki", detail: "was planning a Japan road trip and had no idea how to account for winter sun angles", outcome: "got a season-adjusted solar estimate before she bought a single panel" },
    { person: "Brendan", detail: "had three different YouTube videos telling him three different battery sizes", outcome: "ran his actual loads through the calculator and got one definitive answer" },
    { person: "Chloe", detail: "nearly bought a 200Ah AGM when her fridge alone needed 120Ah overnight", outcome: "switched to LiFePO4 and saved herself a dead battery on night one" },
    { person: "Hamish", detail: "was sizing for summer but planning to live in his van through a Scottish winter", outcome: "got a worst-case winter estimate that changed his whole panel count" },
  ],
  building: [
    { person: "Dave M.", detail: "had been running 6mm² cable on a 30A MPPT output for 312 days — warm to the touch", outcome: "ordered the right cable before it became a fire" },
    { person: "Jess", detail: "was about to crimp her earth cable to the chassis without a fuse", outcome: "caught it on the safety checklist before she switched anything on" },
    { person: "Rob", detail: "had his MPPT and battery wired in the wrong order — would have killed the controller on first charge", outcome: "fixed it before he connected the panels" },
    { person: "Callum", detail: "was running a 2000W inverter on 6mm² DC cable — it would have melted under load", outcome: "upsized to 35mm² before his first trip" },
    { person: "Nina", detail: "had no idea her 40A fuse was protecting a 6mm² cable that could only handle 32A", outcome: "swapped the fuse before her first charge cycle" },
    { person: "Ollie", detail: "had wired his shunt on the wrong side of the battery — his SOC readings were completely wrong", outcome: "rewired it in 20 minutes after Watt spotted the issue" },
    { person: "Tara", detail: "was about to mount her lithium battery on its side — the BMS vents were blocked", outcome: "caught it in the install guide before she bolted it down" },
    { person: "Finn", detail: "had his solar panels in series when his MPPT was rated for parallel only", outcome: "rewired before he fried a £280 controller" },
  ],
  living: [
    { person: "Dave", detail: "thought his batteries were fine — they were at 73% health and degrading fast", outcome: "replaced them before they failed mid-winter in the Highlands" },
    { person: "Ange", detail: "kept waking up to a flat battery with no idea why — turned out her fridge was cycling at 3am", outcome: "fixed the load schedule and hasn't had a flat battery since" },
    { person: "Pete", detail: "drove 600km to a campsite that had 2h of usable sun — his system needed 5h", outcome: "now checks solar viability before every trip" },
    { person: "Mel", detail: "had 400W of panels facing east — losing 40% of her yield every afternoon", outcome: "reoriented one panel and gained back 180Wh a day" },
    { person: "Rach", detail: "had no idea her alternator was barely charging her lithium — the voltage was too low", outcome: "added a DC-DC charger and doubled her daily charge input" },
    { person: "Seb", detail: "was running his inverter 24/7 in standby — draining 18Ah a day doing nothing", outcome: "put it on a timer and got back 3 days of autonomy" },
    { person: "Lena", detail: "drove into a valley for a week and her panels got 40 minutes of direct sun a day", outcome: "now checks the solar forecast before she commits to a spot" },
    { person: "Craig", detail: "had a mystery 4A parasitic drain that had been killing his battery every 3 days", outcome: "Watt traced it to a forgotten inverter remote wire in under 10 minutes" },
  ],
};

// Watt story pool — intent-matched, rotates on every click
interface WattStory {
  quote: string;
  context: string;
}

// Planning — the questions planners actually ask before they buy anything
const WATT_STORIES_PLANNING: WattStory[] = [
  { quote: "Your fridge is 60W running 24h. That's 1,440Wh a day. With 5h of sun you need at least 360W of panels just to break even on the fridge alone.", context: "Watt to Sarah, planning her first van build" },
  { quote: "That MPPT is rated 40A output. At 12V that's 480W max. Your 600W panel array will clip every clear day. You need a bigger controller.", context: "Watt to Marcus, comparing MPPT options" },
  { quote: "Those panels are 48V Voc in series. Your MPPT input is rated to 50V. One cold morning and you'll exceed it. Wire them in parallel instead.", context: "Watt to Tom, pre-purchase panel check" },
  { quote: "200Ah AGM at 50% DoD gives you 100Ah usable. Your daily load is 94Ah. You have one day of autonomy. For two days you need 400Ah AGM or 200Ah LiFePO4.", context: "Watt to Priya, battery sizing session" },
  { quote: "That cable run is 4.2m one-way. At 40A on 12V you need 16mm² to keep voltage drop under 3%. 6mm² will get warm and lose 8% of your power.", context: "Watt to Callum, planning his cable runs" },
  { quote: "A 30A fuse on a 6mm² cable is wrong. 6mm² is rated to 32A — the fuse should blow before the cable. Drop to a 25A fuse.", context: "Watt to Nina, reviewing her fuse spec" },
  { quote: "Your inverter is 2000W. At 12V that's 167A peak draw. Your battery cables need to handle that. 35mm² minimum — 50mm² if the run is over 1m.", context: "Watt to Brendan, inverter cable sizing" },
  { quote: "UK winter in Scotland averages 1.8h of usable sun. Your system needs 4.2h to break even. You'll need shore power or a DC-DC charger as backup.", context: "Watt to Hamish, planning a winter build" },
];

// Building — mid-build safety and wiring questions
const WATT_STORIES_BUILDING: WattStory[] = [
  { quote: "That cable run is 3.2m. At 30A you need 10mm², not 6mm². Change it before you switch on.", context: "Watt to Jess, mid-build, Bristol" },
  { quote: "That fuse is rated 40A but your cable is only good for 32A. The cable will fail before the fuse. Swap the fuse.", context: "Watt to Nina, pre-commissioning check" },
  { quote: "Your shunt is on the wrong side of the battery. Every reading you've had for 3 months has been wrong.", context: "Watt to Ollie, after a confused SOC reading" },
  { quote: "Your panels are in series but your MPPT is rated for parallel input only. Wire them in parallel before you connect the battery.", context: "Watt to Finn, pre-commissioning check" },
  { quote: "Your earth cable goes to the chassis but there's no fuse within 300mm of the battery. That's a fire risk. Add a fuse before anything else.", context: "Watt to Rob, safety checklist review" },
  { quote: "Your MPPT is wired battery-first, then panels. That's correct. But your battery fuse is on the negative — it needs to be on the positive within 300mm of the terminal.", context: "Watt to Tara, wiring review" },
  { quote: "Your inverter remote wire is live even when the inverter is off. It's drawing 0.3A constantly. That's 7.2Ah a day doing nothing.", context: "Watt to Callum, parasitic drain check" },
  { quote: "Your BMS has a low-temp cutoff at 5°C. If you're in Scotland in winter, your battery will stop charging on cold mornings. You need a self-heating cell or insulation.", context: "Watt to Hamish, cold-weather build review" },
];

// Living — real-world monitoring and trip questions
const WATT_STORIES_LIVING: WattStory[] = [
  { quote: "Your fridge is drawing 4A more than it should at that ambient temperature. Either the door seal is failing or the compressor is working too hard.", context: "Watt to Dave, 11pm, somewhere in the Cairngorms" },
  { quote: "You've got 2.1 days of autonomy at your current loads. The forecast shows 3 cloudy days. You might want to cut the kettle.", context: "Watt to Pete, Nullarbor Plain" },
  { quote: "Your SOC has dropped 8% overnight with everything off. Something's drawing power. Check your inverter standby.", context: "Watt to Seb, 6am, Bavarian Alps" },
  { quote: "The campsite you're heading to gets 2.8h of usable sun in October. Your system needs 4.2h to break even. Take a backup plan.", context: "Watt to Ange, planning a Pembrokeshire trip" },
  { quote: "You've been running your alternator as your primary charge source. At 14.1V it's barely touching your lithium. You need a DC-DC.", context: "Watt to Rach, after a 6-hour drive with 12% charge gain" },
  { quote: "Your panels are in partial shade from 2pm. You're losing about 35% of afternoon yield. One panel is dragging the whole string.", context: "Watt to Mel, parked in a forest in New Zealand" },
  { quote: "Your battery health has dropped 4% in 6 weeks. That's faster than normal for LiFePO4. Worth checking your charge voltage.", context: "Watt to Sarah, 3 months into van life" },
  { quote: "You've got 6 days of data now. Your average daily consumption is 94Ah. Your battery is 200Ah. You have 2.1 days real-world autonomy.", context: "Watt to Brendan, first week of van life" },
];

const WATT_STORIES_BY_INTENT: Record<string, WattStory[]> = {
  planning: WATT_STORIES_PLANNING,
  building: WATT_STORIES_BUILDING,
  living:   WATT_STORIES_LIVING,
};

// Rotate story on every click — advance index each time
function getNextStory<T>(stories: T[], storageKey: string): T {
  try {
    const last = parseInt(localStorage.getItem(storageKey) ?? "-1", 10);
    const next = (last + 1) % stories.length;
    localStorage.setItem(storageKey, String(next));
    return stories[next];
  } catch {
    return stories[0];
  }
}

// ── Pillar-matched CTA labels ─────────────────────────────────────────────────
const PILLAR_CTA: Record<string, { label: string; icon: string }> = {
  planning: { label: "Size my system", icon: "ri-calculator-line" },
  building: { label: "Check my build", icon: "ri-shield-check-line" },
  living:   { label: "Audit my rig",   icon: "ri-pulse-line" },
};

const INTENT_PATHS = [
  {
    id: "planning",
    label: "Planning my system",
    icon: "ri-tools-line",
    desc: "Size your solar, battery, and wiring before you spend a cent",
    color: "var(--color-build)",
    ctaPath: "/rigs",
  },
  {
    id: "building",
    label: "Building right now",
    icon: "ri-hammer-line",
    desc: "Wiring, safety checks, progress tracking while your hands are dirty",
    color: "var(--color-learn)",
    ctaPath: "/build-hub",
  },
  {
    id: "living",
    label: "Living with it",
    icon: "ri-map-2-line",
    desc: "Trips, monitoring, and daily life off-grid in your van or motorhome",
    color: "var(--color-connect)",
    ctaPath: "/trip-planner",
  },
];

// ── Problem → Solution pillar sets ───────────────────────────────────────────

const PLANNING_PILLARS: PillarCard[] = [
  {
    id: "size-it",
    num: "01",
    label: "Size It",
    problem: "You don't know how much battery or solar you actually need",
    solution: "Load calculator, solar sizing, and battery bank — all interconnected. Change one thing and the whole plan updates instantly.",
    icon: "ri-calculator-line",
    colorVar: "var(--color-build)",
    image: "https://readdy.ai/api/search-image?query=middle%20aged%20man%20in%20his%2050s%20sitting%20at%20a%20wooden%20workshop%20desk%20carefully%20studying%20hand-drawn%20solar%20system%20diagrams%20and%20planning%20notes%2C%20warm%20natural%20light%20from%20window%2C%20reading%20glasses%20on%2C%20focused%20and%20confident%2C%20earthy%20warm%20tones%2C%20authentic%20real%20person%2C%20brown%20and%20cream%20tones&width=600&height=400&seq=plan-size-v4&orientation=landscape",
    cta: "Open load calculator",
    ctaPath: "/rigs",
    dominant: true,
    badge: "Start here",
  },
  {
    id: "check-it",
    num: "02",
    label: "Check It",
    problem: "You're not sure if your cable sizes and fuse ratings are right",
    solution: "Cable checker verifies every run against your actual components — before you crimp a single lug.",
    icon: "ri-shield-check-line",
    colorVar: "var(--color-build)",
    image: "https://readdy.ai/api/search-image?query=close%20up%20of%20electrical%20cable%20sizing%20chart%20and%20wire%20gauge%20reference%20guide%20on%20a%20workbench%2C%20multimeter%20nearby%2C%20technical%20documentation%2C%20warm%20workshop%20lighting%2C%20earthy%20tones%2C%20no%20people%2C%20flat%20lay%20style&width=600&height=400&seq=plan-check-v4&orientation=landscape",
    cta: "Check my cables",
    ctaPath: "/cable-checker",
  },
  {
    id: "understand-it",
    num: "03",
    label: "Understand It",
    problem: "There's too much conflicting info online — you don't know who to trust",
    solution: "18 chapters, no jargon. Skill-aware guides that adapt to your level — from Ohm's Law to MPPT programming.",
    icon: "ri-book-open-line",
    colorVar: "var(--color-learn)",
    image: "https://readdy.ai/api/search-image?query=man%20in%20his%2040s%20reading%20a%20technical%20guide%20at%20a%20workbench%20in%20a%20garage%20workshop%2C%20natural%20daylight%20from%20window%2C%20worn%20notebook%20with%20pencil%20sketches%2C%20genuine%20working%20environment%2C%20earthy%20tones%2C%20forest%20green%20and%20brown%20earth%20tones&width=600&height=400&seq=plan-understand-v4&orientation=landscape",
    cta: "Start learning",
    ctaPath: "/electrical-basics",
  },
  {
    id: "get-it-right",
    num: "04",
    label: "Get It Right",
    problem: "You don't know what needs a licensed electrician vs what you can DIY",
    solution: "Regulations by country — AU, UK, US, EU. What's legal, what voids insurance, and what you can safely do yourself.",
    icon: "ri-government-line",
    colorVar: "var(--color-connect)",
    image: "https://readdy.ai/api/search-image?query=open%20electrical%20compliance%20handbook%20and%20safety%20regulations%20document%20on%20a%20clean%20desk%2C%20pen%20marking%20important%20sections%2C%20warm%20natural%20light%2C%20professional%20but%20approachable%2C%20earthy%20warm%20tones%2C%20no%20people&width=600&height=400&seq=plan-regs-v4&orientation=landscape",
    cta: "Check regulations",
    ctaPath: "/regulations",
  },
  {
    id: "ask-community",
    num: "05",
    label: "Ask the Community",
    problem: "Reddit gives you 12 opinions — none specific to your rig",
    solution: "10,000+ members. Ask with your actual build attached. Filter by van type, battery chemistry, budget — see real builds, real costs.",
    icon: "ri-group-line",
    colorVar: "var(--color-connect)",
    image: "https://readdy.ai/api/search-image?query=collection%20of%20campervan%20and%20motorhome%20solar%20build%20photos%20pinned%20to%20a%20cork%20board%2C%20handwritten%20notes%20and%20specs%2C%20community%20feel%2C%20warm%20earthy%20tones%2C%20natural%20light%2C%20no%20people%20visible%2C%20flat%20lay%20overhead&width=600&height=400&seq=plan-community-v4&orientation=landscape",
    cta: "Browse builds",
    ctaPath: "/community-rigs",
  },
];

const BUILDING_PILLARS: PillarCard[] = [
  {
    id: "wire-it",
    num: "01",
    label: "Wire It",
    problem: "Generic wiring diagrams don't match your actual components",
    solution: "Auto-generated wiring diagram for your exact battery, panels, MPPT, and inverter. Not a template — your rig.",
    icon: "ri-git-branch-line",
    colorVar: "var(--color-build)",
    image: "https://readdy.ai/api/search-image?query=man%20in%20his%2040s%20carefully%20connecting%20red%20and%20black%20battery%20cables%20to%20a%20lithium%20battery%20in%20a%20van%20conversion%2C%20crimping%20tool%20nearby%2C%20warm%20workshop%20light%2C%20organized%20wiring%20loom%2C%20professional%20but%20DIY%20craftsmanship%2C%20photorealistic%2C%20earthy%20warm%20tones&width=600&height=400&seq=build-wire-v4&orientation=landscape",
    cta: "View wiring guide",
    ctaPath: "/solar-wiring",
    dominant: true,
    badge: "Most used",
  },
  {
    id: "check-safety",
    num: "02",
    label: "Check Safety",
    problem: "You don't know if your system is safe before you switch it on",
    solution: "Step-by-step safety checklist — fuse sizing, earthing, isolation — all checked against your actual components.",
    icon: "ri-fire-line",
    colorVar: "var(--color-build)",
    image: "https://readdy.ai/api/search-image?query=electrical%20safety%20checklist%20on%20clipboard%20next%20to%20a%20van%20electrical%20panel%20installation%2C%20fuse%20box%20visible%2C%20safety%20equipment%20nearby%2C%20warm%20workshop%20lighting%2C%20earthy%20tones%2C%20professional%20DIY%20atmosphere%2C%20no%20people&width=600&height=400&seq=build-safety-v4&orientation=landscape",
    cta: "Safety checklist",
    ctaPath: "/build-hub",
  },
  {
    id: "track-progress",
    num: "03",
    label: "Track Progress",
    problem: "You're losing track of what's installed, what it cost, and what's left",
    solution: "Rig journal, photos, and milestones in one place. Your rig history becomes your troubleshooting reference later.",
    icon: "ri-camera-line",
    colorVar: "var(--color-learn)",
    image: "https://readdy.ai/api/search-image?query=build%20journal%20open%20on%20a%20workbench%20with%20photos%20of%20van%20conversion%20progress%2C%20handwritten%20notes%2C%20component%20receipts%2C%20warm%20natural%20light%2C%20organised%20chaos%20of%20a%20real%20build%2C%20earthy%20tones%2C%20no%20people&width=600&height=400&seq=build-track-v4&orientation=landscape",
    cta: "Open rig journal",
    ctaPath: "/build-journal",
  },
  {
    id: "troubleshoot",
    num: "04",
    label: "Troubleshoot",
    problem: "Something's not working and you can't find a straight answer",
    solution: "Fault code library, common wiring mistakes, and a community that's seen your exact problem before. Usually answered in hours.",
    icon: "ri-bug-line",
    colorVar: "var(--color-connect)",
    image: "https://readdy.ai/api/search-image?query=man%20using%20a%20multimeter%20to%20test%20electrical%20connections%20in%20a%20van%20conversion%2C%20diagnostic%20tools%20spread%20on%20floor%2C%20focused%20troubleshooting%20atmosphere%2C%20warm%20workshop%20light%2C%20earthy%20tones%2C%20authentic%20DIY%20scene&width=600&height=400&seq=build-trouble-v4&orientation=landscape",
    cta: "Find fault codes",
    ctaPath: "/fault-codes",
  },
  {
    id: "ask-watt",
    num: "05",
    label: "Ask Watt",
    problem: "You need an answer right now — while your hands are full",
    solution: "Watt knows your battery chemistry, your cable runs, your MPPT model. Not a generic chatbot — your system, your answers.",
    icon: "ri-robot-2-line",
    colorVar: "var(--color-learn)",
    image: "https://readdy.ai/api/search-image?query=smartphone%20showing%20an%20AI%20assistant%20chat%20interface%20propped%20against%20a%20toolbox%20in%20a%20van%20conversion%20workshop%2C%20tools%20and%20components%20visible%20in%20background%2C%20warm%20workshop%20lighting%2C%20earthy%20tones%2C%20authentic%20build%20environment&width=600&height=400&seq=build-watt-v4&orientation=landscape",
    cta: "Ask Watt",
    ctaPath: "/support-hub",
  },
];

const LIVING_PILLARS: PillarCard[] = [
  {
    id: "plan-trip",
    num: "01",
    label: "Plan My Trip",
    problem: "You don't know if your system will cope with the route before you leave",
    solution: "Trip planner checks your battery against the destination's solar hours and your daily loads. No nasty surprises 400km from anywhere.",
    icon: "ri-map-2-line",
    colorVar: "var(--color-connect)",
    image: "https://readdy.ai/api/search-image?query=couple%20in%20their%2050s%20sitting%20outside%20their%20campervan%20at%20a%20remote%20scenic%20coastal%20campsite%2C%20man%20and%20woman%20relaxed%20and%20happy%2C%20camp%20chairs%2C%20coffee%20mugs%2C%20golden%20hour%20light%2C%20solar%20panels%20visible%20on%20van%20roof%2C%20authentic%20off-grid%20lifestyle%2C%20earthy%20warm%20tones&width=600&height=400&seq=live-trip-v4&orientation=landscape",
    cta: "Plan a trip",
    ctaPath: "/trip-planner",
    dominant: true,
    badge: "Most popular",
  },
  {
    id: "monitor",
    num: "02",
    label: "Monitor It",
    problem: "Once it's built, you're flying blind — no idea what's actually happening",
    solution: "SOC tracking, anomaly detection, morning briefings. Watt knows what's normal for YOUR rig and tells you when something's off.",
    icon: "ri-pulse-line",
    colorVar: "var(--color-connect)",
    image: "https://readdy.ai/api/search-image?query=man%20in%20his%2050s%20checking%20solar%20monitoring%20app%20on%20phone%20inside%20a%20cozy%20motorhome%20interior%2C%20warm%20morning%20light%20through%20windows%2C%20battery%20gauge%20showing%20healthy%20charge%2C%20relaxed%20off-grid%20living%2C%20earthy%20warm%20interior%20tones&width=600&height=400&seq=live-monitor-v4&orientation=landscape",
    cta: "View dashboard",
    ctaPath: "/rigs",
  },
  {
    id: "find-campsites",
    num: "03",
    label: "Find Campsites",
    problem: "You can't find sites that actually work for your rig and battery size",
    solution: "Community-rated sites with solar viability scores. Filter by your battery size, van type, and how many days you need to recharge.",
    icon: "ri-map-pin-line",
    colorVar: "var(--color-learn)",
    image: "https://readdy.ai/api/search-image?query=motorhome%20parked%20at%20a%20beautiful%20remote%20bush%20campsite%20with%20clear%20sky%2C%20solar%20panels%20on%20roof%20catching%20afternoon%20sun%2C%20peaceful%20off-grid%20camping%20scene%2C%20golden%20hour%2C%20earthy%20warm%20tones%2C%20Australian%20outback%20or%20forest%20setting&width=600&height=400&seq=live-camps-v4&orientation=landscape",
    cta: "Find campsites",
    ctaPath: "/campsites",
  },
  {
    id: "upgrade",
    num: "04",
    label: "Upgrade It",
    problem: "You want to upgrade but don't know what to change first or if it's worth it",
    solution: "Upgrade planner shows the ROI of adding panels, going lithium, or adding a DC-DC charger — based on your actual usage data.",
    icon: "ri-arrow-up-circle-line",
    colorVar: "var(--color-build)",
    image: "https://readdy.ai/api/search-image?query=new%20lithium%20battery%20being%20installed%20in%20a%20van%20conversion%20next%20to%20existing%20setup%2C%20upgrade%20in%20progress%2C%20clean%20professional%20installation%2C%20warm%20workshop%20light%2C%20earthy%20tones%2C%20before%20and%20after%20feel%2C%20no%20people&width=600&height=400&seq=live-upgrade-v4&orientation=landscape",
    cta: "Plan an upgrade",
    ctaPath: "/upgrade-planner",
  },
  {
    id: "community-living",
    num: "05",
    label: "Community",
    problem: "You want to know what others with the same rig are actually doing",
    solution: "Filter community builds by van type, battery size, and travel style. Real people, real data, real answers from the road.",
    icon: "ri-group-line",
    colorVar: "var(--color-connect)",
    image: "https://readdy.ai/api/search-image?query=group%20of%20campervans%20and%20motorhomes%20parked%20together%20at%20a%20scenic%20remote%20campsite%2C%20community%20gathering%20feel%2C%20solar%20panels%20visible%20on%20roofs%2C%20golden%20hour%20light%2C%20earthy%20warm%20tones%2C%20adventure%20lifestyle%2C%20no%20faces%20visible&width=600&height=400&seq=live-community-v4&orientation=landscape",
    cta: "Browse community",
    ctaPath: "/community-rigs",
  },
];

const PILLAR_SETS: Record<string, PillarCard[]> = {
  planning: PLANNING_PILLARS,
  building: BUILDING_PILLARS,
  living: LIVING_PILLARS,
};

// ── Monthly winner photo — becomes the hero background ───────────────────────
// This is updated when a new winner is selected. The winning dream photo
// replaces the default background for the entire month.
const MONTHLY_WINNER = {
  photoUrl: "https://readdy.ai/api/search-image?query=breathtaking%20sunrise%20over%20misty%20Scottish%20highlands%20valley%2C%20golden%20light%20breaking%20through%20low%20clouds%20illuminating%20ancient%20heather%20moorland%2C%20dramatic%20sky%20with%20rays%20of%20light%2C%20no%20people%2C%20no%20vehicles%2C%20pure%20wilderness%20solitude%2C%20cinematic%20landscape%20photography%2C%20rich%20amber%20and%20purple%20tones%2C%20photorealistic&width=1920&height=900&seq=dream-scotland-sunrise-v9&orientation=landscape",
  why: "First morning with no alarm, no commute, nowhere to be.",
  person: "Sarah T.",
  location: "Cairngorms, Scotland",
  month: "April 2026",
};

export default function SevenPillarHero() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { openWatt } = useWatt();
  const [hovered, setHovered] = useState<string | null>(null);
  const [hasGuestPreview, setHasGuestPreview] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);
  const [activeIntent, setActiveIntent] = useState<string | null>("planning");
  const carouselRef = useRef<HTMLDivElement>(null);
  const pillarSectionRef = useRef<HTMLDivElement>(null);

  // Stories rotate on every intent click
  const [currentStory, setCurrentStory] = useState<PillarStory>(() =>
    getNextStory(PILLAR_STORIES.planning, "hero_story_planning")
  );
  const [wattStory, setWattStory] = useState<WattStory>(() =>
    getNextStory(WATT_STORIES_PLANNING, "hero_watt_story_planning")
  );

  // Keep useMemo for backwards compat but we use currentStory now
  const sessionStories = useMemo(() => ({
    planning: PILLAR_STORIES.planning[0],
    building: PILLAR_STORIES.building[0],
    living:   PILLAR_STORIES.living[0],
  }), []);
  void sessionStories;

  useEffect(() => {
    try {
      setHasGuestPreview(sessionStorage.getItem("watt_preview_data") !== null);
    } catch {
      setHasGuestPreview(false);
    }
    const t = setTimeout(() => setMounted(true), 50);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const el = carouselRef.current;
    if (!el) return;
    const onScroll = () => {
      const idx = Math.round(el.scrollLeft / (el.clientWidth * 0.85));
      setActiveSlide(Math.min(idx, 4));
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  // Unified CTA — non-logged-in always opens Watt FTUE
  const handleGetStarted = () => {
    if (user) { navigate("/rigs"); return; }
    // Always open Watt for guests — pass active intent so it opens with the right story
    openWatt({ page: "onboarding", context: { intent: activeIntent ?? "planning" } });
  };

  const activePillars = activeIntent ? PILLAR_SETS[activeIntent] : null;
  const activeIntentData = INTENT_PATHS.find((p) => p.id === activeIntent);
  const activeCta = activeIntent ? PILLAR_CTA[activeIntent] : null;

  // Rotate story + watt story on every intent click
  const handleIntentClick = (intentId: string) => {
    const isActive = activeIntent === intentId;
    if (isActive) {
      setActiveIntent(null);
      return;
    }
    setActiveIntent(intentId);
    // Advance to next community story for this intent
    const next = getNextStory(PILLAR_STORIES[intentId] ?? PILLAR_STORIES.planning, `hero_story_${intentId}`);
    setCurrentStory(next);
    // Advance to next Watt story — intent-matched pool
    const wattPool = WATT_STORIES_BY_INTENT[intentId] ?? WATT_STORIES_PLANNING;
    const nextWatt = getNextStory(wattPool, `hero_watt_story_${intentId}`);
    setWattStory(nextWatt);
  };

  const ctaLabel = hasGuestPreview
    ? "Continue Your Preview"
    : user
      ? "Go to My Rigs"
      : activeCta?.label ?? "Get Started — Free";

  const ctaIcon = hasGuestPreview
    ? "ri-dashboard-3-line"
    : user
      ? "ri-dashboard-3-line"
      : activeCta?.icon ?? "ri-rocket-2-line";

  return (
    <section id="hero" className="relative overflow-hidden" style={{ minHeight: "520px" }}>

      {/* ── Monthly winner background — the dream that won ─────────── */}
      <div className="absolute inset-0 overflow-hidden">
        <img
          src={MONTHLY_WINNER.photoUrl}
          alt={`Dream of the Month — ${MONTHLY_WINNER.why}`}
          className="w-full h-full object-cover object-center"
          style={{ animation: "kenBurns 24s ease-in-out infinite alternate" }}
        />
        {/* Forest/earth overlay — warm dark green, not cold grey */}
        <div
          className="absolute inset-0"
          style={{ background: "linear-gradient(to bottom, rgba(8,20,10,0.60) 0%, rgba(8,20,10,0.30) 45%, rgba(8,20,10,0.78) 100%)" }}
        />
        {/* Dream attribution — bottom left, subtle */}
        <div className="absolute bottom-4 left-6 z-20 hidden md:flex items-center gap-2">
          <div
            className="flex items-center gap-2 px-3 py-1.5 rounded-full text-[10px]"
            style={{ background: "color-mix(in srgb, #000 45%, transparent)", border: "1px solid rgba(255,215,0,0.25)", backdropFilter: "blur(8px)" }}
          >
            <i className="ri-trophy-fill text-[9px]" style={{ color: "#ffd700" }} />
            <span style={{ color: "rgba(255,255,255,0.75)" }}>
              Dream of the Month — <span className="font-bold text-white">{MONTHLY_WINNER.person}</span>, {MONTHLY_WINNER.location}
            </span>
            <a
              href="/community-rigs"
              className="font-bold cursor-pointer transition-colors"
              style={{ color: "rgba(255,215,0,0.85)" }}
            >
              Vote →
            </a>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes kenBurns {
          from { transform: scale(1.0) translate(0%, 0%); }
          to   { transform: scale(1.08) translate(-1.5%, -1%); }
        }
        @keyframes heroFadeUp {
          from { opacity: 0; transform: translateY(20px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .hero-fade-up { animation: heroFadeUp 0.6s ease-out forwards; opacity: 0; }
        .hero-fade-up-d1 { animation-delay: 0.05s; }
        .hero-fade-up-d2 { animation-delay: 0.12s; }
        .hero-fade-up-d3 { animation-delay: 0.20s; }
        .hero-fade-up-d4 { animation-delay: 0.28s; }
        .hero-fade-up-d5 { animation-delay: 0.36s; }

        .pillar-carousel {
          display: flex;
          overflow-x: auto;
          scroll-snap-type: x mandatory;
          -webkit-overflow-scrolling: touch;
          scrollbar-width: none;
          gap: 12px;
          padding-bottom: 4px;
        }
        .pillar-carousel::-webkit-scrollbar { display: none; }
        .pillar-carousel-item {
          scroll-snap-align: start;
          flex-shrink: 0;
          width: 85%;
        }
        @media (min-width: 768px) {
          .pillar-grid {
            display: grid;
            grid-template-columns: repeat(5, 1fr);
            gap: 8px;
          }
          .pillar-card .pillar-image { height: 110px; }
          .pillar-card .pillar-problem { font-size: 11px; }
          .pillar-card .pillar-solution {
            font-size: 10px;
            display: -webkit-box;
            -webkit-line-clamp: 3;
            -webkit-box-orient: vertical;
            overflow: hidden;
          }
        }
        @keyframes intentIn {
          from { opacity: 0; transform: translateY(8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .intent-animate { animation: intentIn 0.35s ease-out forwards; }

        @keyframes pillarsReveal {
          from { opacity: 0; transform: translateY(12px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .pillars-reveal { animation: pillarsReveal 0.4s ease-out forwards; }

        @keyframes storyFadeIn {
          from { opacity: 0; transform: translateY(6px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .story-fade-in { animation: storyFadeIn 0.4s ease-out forwards; }

        @keyframes scrollBounce {
          0%, 100% { transform: translateY(0); }
          50%       { transform: translateY(5px); }
        }
        .scroll-bounce { animation: scrollBounce 1.8s ease-in-out infinite; }
      `}</style>

      {/* ── Hero text area ─────────────────────────────────────────────── */}
      <div className="relative z-10 max-w-6xl mx-auto px-6 py-16 md:py-20 w-full">
        <div className={`text-center mb-6 md:mb-8 ${mounted ? "hero-fade-up hero-fade-up-d1" : "opacity-0"}`}>

          {/* Badge */}
          <div
            className="inline-flex items-center gap-2 text-[10px] font-black px-4 py-1.5 rounded-full mb-5 tracking-widest uppercase"
            style={{ background: "rgba(168,213,181,0.15)", border: "1px solid rgba(168,213,181,0.35)", color: "rgba(168,213,181,0.95)" }}
          >
            <i className="ri-home-3-line" />
            Home of Off-Grid
          </div>

          <h1 className="text-4xl md:text-6xl font-black leading-tight mb-4 text-white">
            The life you&apos;re building
            <br />
            <span style={{ color: "rgba(168,213,181,0.95)" }}>starts with the right system.</span>
          </h1>
          <p className="text-sm md:text-base max-w-xl mx-auto mb-8" style={{ color: "rgba(255,255,255,0.70)" }}>
            For van builders, motorhome owners, and 4x4 adventurers. Plan, build, monitor, and travel — all context-aware, all interconnected.
          </p>

          {/* ── 3-path intent picker ─────────────────────────────────── */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2 mb-6">
            {INTENT_PATHS.map((intent) => {
              const isActive = activeIntent === intent.id;
              return (
                <button
                  key={intent.id}
                  onClick={() => handleIntentClick(intent.id)}
                  className="flex items-center justify-center gap-2.5 px-5 py-3 rounded-2xl text-sm font-bold transition-all cursor-pointer whitespace-nowrap w-full sm:w-48"
                  style={isActive
                    ? { background: intent.color, color: "#fff", border: `2px solid ${intent.color}` }
                    : { background: "rgba(255,255,255,0.12)", color: "rgba(255,255,255,0.90)", border: "2px solid rgba(255,255,255,0.25)", backdropFilter: "blur(8px)" }
                  }
                >
                  <div className="w-4 h-4 flex items-center justify-center">
                    <i className={`${intent.icon} text-sm`} style={{ color: isActive ? "#fff" : "rgba(168,213,181,0.9)" }} />
                  </div>
                  {intent.label}
                </button>
              );
            })}
          </div>

          {/* Prompt when no intent selected */}
          {!activeIntent && (
            <p className="text-xs mb-4" style={{ color: "rgba(255,255,255,0.45)" }}>
              Pick your path above to see what&apos;s relevant to you
            </p>
          )}

          {/* Primary CTA — pillar-matched label */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-8">
            <button
              onClick={handleGetStarted}
              className="flex items-center gap-2 px-7 py-3.5 rounded-2xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all"
              style={{ background: "var(--color-learn)", boxShadow: "0 4px 20px color-mix(in srgb, #000 25%, transparent)" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.opacity = "0.88"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}
            >
              <i className={ctaIcon} />
              {ctaLabel}
            </button>
            {!user && (
              <button
                onClick={() => navigate("/auth")}
                className="flex items-center gap-2 px-7 py-3.5 rounded-2xl text-sm font-bold cursor-pointer whitespace-nowrap transition-all"
                style={{ background: "rgba(255,255,255,0.12)", color: "rgba(255,255,255,0.90)", border: "1px solid rgba(255,255,255,0.25)", backdropFilter: "blur(8px)" }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.20)"; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.12)"; }}
              >
                <i className="ri-user-line" />
                Sign in
              </button>
            )}
          </div>

          {/* ── Story strip — overlaid on the hero photo ─────────────── */}
          {activeIntent && currentStory && wattStory && (
            <div
              key={`${activeIntent}-${currentStory.person}-${wattStory.context}`}
              className="story-fade-in w-full max-w-2xl mx-auto rounded-2xl overflow-hidden text-left"
              style={{
                background: "color-mix(in srgb, #000, transparent 42%)",
                border: "1px solid rgba(168,213,181,0.18)",
                backdropFilter: "blur(16px)",
              }}
            >
              <div className="flex flex-col sm:flex-row">
                {/* Community story — left */}
                <div className="flex items-start gap-3 px-4 py-3 flex-1 min-w-0" style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                  <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: "rgba(168,213,181,0.15)" }}>
                    <i className="ri-user-smile-line text-[10px]" style={{ color: "rgba(168,213,181,0.9)" }} />
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: "rgba(255,255,255,0.78)" }}>
                    <span className="font-bold text-white">{currentStory.person}</span>
                    {" "}{currentStory.detail} —{" "}
                    <span style={{ color: "rgba(168,213,181,0.95)" }}>{currentStory.outcome}.</span>
                  </p>
                </div>
                {/* Vertical divider — desktop only */}
                <div className="hidden sm:block w-px self-stretch" style={{ background: "rgba(255,255,255,0.07)" }} />
                {/* Watt quote — right */}
                <div className="flex items-start gap-3 px-4 py-3 flex-1 min-w-0">
                  <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: "rgba(255,255,255,0.07)" }}>
                    <i className="ri-robot-2-line text-[10px]" style={{ color: "rgba(255,255,255,0.65)" }} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold leading-relaxed mb-0.5" style={{ color: "rgba(255,255,255,0.88)" }}>
                      &ldquo;{wattStory.quote}&rdquo;
                    </p>
                    <p className="text-[10px]" style={{ color: "rgba(255,255,255,0.38)" }}>
                      — Watt, {wattStory.context}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Scroll nudge — inside hero, below story strip */}
          <div className="flex flex-col items-center gap-2 mt-6">
            <button
              className="flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold cursor-pointer transition-all scroll-bounce"
              style={{ background: "rgba(255,255,255,0.12)", color: "rgba(255,255,255,0.85)", border: "1px solid rgba(255,255,255,0.22)", backdropFilter: "blur(8px)" }}
              onClick={() => {
                pillarSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.20)"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.12)"; }}
            >
              <i className="ri-tools-line text-xs" />
              See your tools
              <i className="ri-arrow-down-line text-xs" />
            </button>
            <p className="text-[9px] tracking-widest uppercase" style={{ color: "rgba(255,255,255,0.30)" }}>
              Load calc &nbsp;·&nbsp; Cable checker &nbsp;·&nbsp; Build guide &nbsp;·&nbsp; Trip planner
            </p>
          </div>

        </div>
      </div>

      {/* ── Pillar section — light background below image ──────────────── */}
      <div ref={pillarSectionRef} className="relative z-10 w-full" style={{ background: "#f8f6f1" }}>
        <div className="max-w-6xl mx-auto px-6 pb-12 md:pb-16 pt-8">

          {/* No intent selected — locked/blurred placeholder */}
          {!activePillars && (
            <div className={`${mounted ? "hero-fade-up hero-fade-up-d2" : "opacity-0"}`}>
              <div className="relative">
                {/* Blurred placeholder grid */}
                <div className="hidden md:grid grid-cols-5 gap-2 select-none pointer-events-none" style={{ filter: "blur(3px)", opacity: 0.35 }}>
                  {[1,2,3,4,5].map((n) => (
                    <div key={n} className="rounded-2xl border overflow-hidden" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
                      <div className="h-[110px]" style={{ background: "linear-gradient(135deg, #e8e4dc 0%, #d8d4cc 100%)" }} />
                      <div className="p-3">
                        <div className="h-3 rounded mb-2" style={{ background: "#d0cbc0", width: "60%" }} />
                        <div className="h-2 rounded mb-1" style={{ background: "#e0dbd0", width: "90%" }} />
                        <div className="h-2 rounded mb-3" style={{ background: "#e0dbd0", width: "75%" }} />
                        <div className="h-7 rounded-xl" style={{ background: "#e8e4dc" }} />
                      </div>
                    </div>
                  ))}
                </div>
                {/* Mobile placeholder */}
                <div className="md:hidden flex gap-3 overflow-hidden select-none pointer-events-none" style={{ filter: "blur(3px)", opacity: 0.35 }}>
                  {[1,2].map((n) => (
                    <div key={n} className="rounded-2xl border overflow-hidden flex-shrink-0" style={{ background: "#fff", borderColor: "#e0dbd0", width: "85%" }}>
                      <div className="h-36" style={{ background: "linear-gradient(135deg, #e8e4dc 0%, #d8d4cc 100%)" }} />
                      <div className="p-4">
                        <div className="h-3 rounded mb-2" style={{ background: "#d0cbc0", width: "60%" }} />
                        <div className="h-2 rounded mb-1" style={{ background: "#e0dbd0", width: "90%" }} />
                        <div className="h-8 rounded-xl mt-3" style={{ background: "#e8e4dc" }} />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Overlay prompt */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <div
                    className="flex flex-col items-center gap-3 px-8 py-6 rounded-2xl text-center"
                    style={{ background: "rgba(248,246,241,0.95)", border: "1px solid #e0dbd0" }}
                  >
                    <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "color-mix(in srgb, var(--color-build) 10%, transparent)" }}>
                      <i className="ri-cursor-line text-lg" style={{ color: "var(--color-build)" }} />
                    </div>
                    <div>
                      <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Where are you right now?</p>
                      <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>Pick your stage to see the problems we solve for you</p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      {INTENT_PATHS.map((intent) => (
                        <button
                          key={intent.id}
                          onClick={() => setActiveIntent(intent.id)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
                          style={{ background: `color-mix(in srgb, ${intent.color} 10%, transparent)`, color: intent.color, border: `1px solid color-mix(in srgb, ${intent.color} 25%, transparent)` }}
                        >
                          <i className={`${intent.icon} text-xs`} />
                          {intent.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Active intent — show its pillar set */}
          {activePillars && (
            <div className="pillars-reveal">
              {/* Intent label */}
              <div className="flex items-center gap-2 mb-4">
                <div
                  className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold"
                  style={{ background: `color-mix(in srgb, ${activeIntentData!.color} 10%, transparent)`, color: activeIntentData!.color, border: `1px solid color-mix(in srgb, ${activeIntentData!.color} 25%, transparent)` }}
                >
                  <i className={`${activeIntentData!.icon} text-xs`} />
                  {activeIntentData!.label}
                </div>
                <span className="text-xs" style={{ color: "var(--color-ink-faint)" }}>— problems we solve</span>
                <button
                  onClick={() => setActiveIntent(null)}
                  className="ml-auto text-xs cursor-pointer transition-colors"
                  style={{ color: "var(--color-ink-faint)" }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-ink-muted)"; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-ink-faint)"; }}
                >
                  Change path
                </button>
              </div>

              {/* DESKTOP: 5-column grid */}
              <div className="hidden md:block pillar-grid mb-6">
                {activePillars.map((p) => {
                  const isHovered = hovered === p.id;
                  return (
                    <button
                      key={p.id}
                      onClick={() => navigate(p.ctaPath)}
                      onMouseEnter={() => setHovered(p.id)}
                      onMouseLeave={() => setHovered(null)}
                      className="pillar-card relative flex flex-col text-left rounded-2xl border-2 overflow-hidden transition-all cursor-pointer"
                      style={{
                        background: isHovered ? `color-mix(in srgb, ${p.colorVar} 6%, white)` : "#ffffff",
                        borderColor: p.dominant
                          ? isHovered ? p.colorVar : `color-mix(in srgb, ${p.colorVar} 60%, transparent)`
                          : isHovered ? `color-mix(in srgb, ${p.colorVar} 50%, transparent)` : "#e0dbd0",
                        borderWidth: p.dominant ? "2px" : "1px",
                        transform: isHovered ? "translateY(-3px)" : "translateY(0)",
                        transition: "transform 0.2s ease, border-color 0.2s ease, background 0.2s ease",
                      }}
                    >
                      {/* Number + badge */}
                      <div className="absolute top-2 left-2 z-10 flex items-center gap-1">
                        <Badge variant="info" size="sm">{p.num}</Badge>
                        {p.dominant && p.badge && <Badge variant="new" size="sm">{p.badge}</Badge>}
                      </div>

                      {/* Image */}
                      <div className="pillar-image relative overflow-hidden" style={{ height: "110px" }}>
                        <img
                          src={p.image}
                          alt={p.label}
                          className="w-full h-full object-cover object-top transition-transform duration-500"
                          style={{ transform: isHovered ? "scale(1.06)" : "scale(1)" }}
                          loading="lazy"
                        />
                        <div className="absolute inset-0" style={{ background: `linear-gradient(to top, color-mix(in srgb, ${p.colorVar} 50%, black) 0%, transparent 60%)` }} />
                        <div
                          className="absolute bottom-2 left-2 flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold text-white"
                          style={{ background: `color-mix(in srgb, ${p.colorVar} 80%, black)`, backdropFilter: "blur(4px)" }}
                        >
                          <i className={`${p.icon} text-xs`} />
                          {p.label}
                        </div>
                      </div>

                      {/* Content — problem → solution */}
                      <div className="flex-1 p-3 flex flex-col">
                        {/* Problem */}
                        <p className="pillar-problem font-extrabold mb-1.5 leading-snug" style={{ color: "var(--color-ink)", fontSize: "11px" }}>
                          &ldquo;{p.problem}&rdquo;
                        </p>
                        {/* Divider */}
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <div className="h-px flex-1" style={{ background: `color-mix(in srgb, ${p.colorVar} 20%, transparent)` }} />
                          <i className="ri-arrow-down-line text-[9px]" style={{ color: p.colorVar }} />
                          <div className="h-px flex-1" style={{ background: `color-mix(in srgb, ${p.colorVar} 20%, transparent)` }} />
                        </div>
                        {/* Solution */}
                        <p className="pillar-solution leading-relaxed mb-3 flex-1" style={{ color: "var(--color-ink-muted)", fontSize: "10px" }}>
                          {p.solution}
                        </p>
                        <div
                          className="flex items-center justify-center gap-1 py-1.5 rounded-xl text-xs font-bold transition-all mt-auto"
                          style={p.dominant
                            ? { background: p.colorVar, color: "white" }
                            : { background: `color-mix(in srgb, ${p.colorVar} 10%, transparent)`, color: p.colorVar, border: `1px solid color-mix(in srgb, ${p.colorVar} 25%, transparent)` }
                          }
                        >
                          {p.cta}
                          <i className="ri-arrow-right-line text-xs" />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* MOBILE: horizontal scroll snap */}
              <div className="md:hidden mb-4">
                <div ref={carouselRef} className="pillar-carousel">
                  {activePillars.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => navigate(p.ctaPath)}
                      className="pillar-carousel-item flex flex-col text-left rounded-2xl border-2 overflow-hidden cursor-pointer relative"
                      style={{
                        background: "#ffffff",
                        borderColor: p.dominant ? p.colorVar : "#e0dbd0",
                        borderWidth: p.dominant ? "2px" : "1px",
                      }}
                    >
                      <div className="absolute top-2 left-2 z-10 flex items-center gap-1">
                        <Badge variant="info" size="sm">{p.num}</Badge>
                        {p.dominant && p.badge && <Badge variant="new" size="sm">{p.badge}</Badge>}
                      </div>
                      <div className="relative h-40 overflow-hidden">
                        <img src={p.image} alt={p.label} className="w-full h-full object-cover object-top" loading="lazy" />
                        <div className="absolute inset-0" style={{ background: `linear-gradient(to top, color-mix(in srgb, ${p.colorVar} 50%, black) 0%, transparent 60%)` }} />
                        <div className="absolute bottom-2 left-2 flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold text-white" style={{ background: `color-mix(in srgb, ${p.colorVar} 80%, black)` }}>
                          <i className={`${p.icon} text-xs`} />
                          {p.label}
                        </div>
                      </div>
                      <div className="p-4 flex flex-col">
                        <p className="text-sm font-extrabold mb-1.5 leading-snug" style={{ color: "var(--color-ink)" }}>
                          &ldquo;{p.problem}&rdquo;
                        </p>
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <div className="h-px flex-1" style={{ background: `color-mix(in srgb, ${p.colorVar} 20%, transparent)` }} />
                          <i className="ri-arrow-down-line text-[9px]" style={{ color: p.colorVar }} />
                          <div className="h-px flex-1" style={{ background: `color-mix(in srgb, ${p.colorVar} 20%, transparent)` }} />
                        </div>
                        <p className="text-xs leading-relaxed mb-3" style={{ color: "var(--color-ink-muted)" }}>{p.solution}</p>
                        <div
                          className="flex items-center justify-center gap-1 py-2 rounded-xl text-xs font-bold mt-auto"
                          style={p.dominant
                            ? { background: p.colorVar, color: "white" }
                            : { background: `color-mix(in srgb, ${p.colorVar} 10%, transparent)`, color: p.colorVar, border: `1px solid color-mix(in srgb, ${p.colorVar} 25%, transparent)` }
                          }
                        >
                          {p.cta}
                          <i className="ri-arrow-right-line text-xs" />
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
                <div className="flex items-center justify-center gap-1.5 mt-3">
                  {activePillars.map((_, i) => (
                    <div
                      key={i}
                      className="rounded-full transition-all duration-200"
                      style={{
                        width: activeSlide === i ? "20px" : "6px",
                        height: "6px",
                        background: activeSlide === i ? "var(--color-build)" : "#d0cbc0",
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ── Trust strip ─────────────────────────────────────────────── */}
          <div className={`flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-xs mt-8 ${mounted ? "hero-fade-up hero-fade-up-d4" : "opacity-0"}`}>
            {[
              { icon: "ri-shield-check-line", color: "var(--color-learn)", text: "Scout tier — no credit card" },
              { icon: "ri-global-line", color: "var(--color-build)", text: "AU · UK · US · CA · EU · ZA" },
              { icon: "ri-group-line", color: "var(--color-connect)", text: "10,000+ van, motorhome & 4x4 members" },
            ].map((item) => (
              <span key={item.text} className="flex items-center gap-1.5">
                <i className={`${item.icon} text-sm`} style={{ color: item.color }} />
                <span style={{ color: "var(--color-ink-muted)" }}>{item.text}</span>
              </span>
            ))}
          </div>

          {/* No rig yet nudge — guests only */}
          {!user && (
            <div className={`mt-6 text-center ${mounted ? "hero-fade-up hero-fade-up-d5" : "opacity-0"}`}>
              <div
                className="inline-flex items-center gap-3 px-5 py-3 rounded-2xl border cursor-pointer transition-all"
                style={{
                  background: "color-mix(in srgb, var(--color-build) 5%, white)",
                  borderColor: "color-mix(in srgb, var(--color-build) 20%, transparent)",
                }}
                onClick={handleGetStarted}
              >
                <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }}>
                  <i className="ri-lightbulb-line text-sm" style={{ color: "var(--color-build)" }} />
                </div>
                <div className="text-left">
                  <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                    Size your system in 60 seconds — no sign-up needed
                  </p>
                  <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
                    Tell us your rig type, your region, and what you want to run
                  </p>
                </div>
                <i className="ri-arrow-right-line text-sm flex-shrink-0" style={{ color: "var(--color-build)" }} />
              </div>
            </div>
          )}

        </div>
      </div>
    </section>
  );
}
