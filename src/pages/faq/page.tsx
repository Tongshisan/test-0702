import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import PageSEO from "@/components/base/PageSEO";
import LearnSidebar, { type LearnSidebarSection } from "@/components/feature/LearnSidebar";
import LearnSmartSearch from "@/components/feature/LearnSmartSearch";
import RegionAwareLearnBanner from "@/components/feature/RegionAwareLearnBanner";
import { SuggestContentButton } from "@/components/feature/LearnRequestModal";
import SectionFeedback from "@/components/feature/SectionFeedback";
import LearnContinueStrip, { saveLastSection } from "@/components/feature/LearnContinueStrip";
import RelatedTopics from "@/components/feature/RelatedTopics";
import GlossaryTerm from "@/components/feature/GlossaryTerm";
import { usePageHelp } from "@/contexts/PageHelpContext";
import PageShell from "@/components/feature/PageShell";
import { ContentHero } from "@/components/feature/HeroShell";
import type { PageHelpContent } from "@/components/feature/PageHelpDrawer";

const FAQ_HELP: PageHelpContent = {
  title: "FAQ",
  subtitle: "100 questions across 13 categories — beginner to advanced",
  icon: "ri-question-answer-line",
  color: "var(--color-warning)",
  overview: "100 questions answered across 13 categories — from beginner basics to advanced troubleshooting, marine, and component selection.",
  steps: [
    { num: "01", icon: "ri-filter-line", title: "Browse by category", desc: "Use the left sidebar to filter questions by topic — Solar, Battery, Wiring, Regulations, Marine, and more." },
    { num: "02", icon: "ri-search-line", title: "Search any question", desc: "Type a keyword in the search bar to find relevant questions instantly across all categories." },
    { num: "03", icon: "ri-mouse-line", title: "Open a question", desc: "Click any question card to expand the full answer. Each answer includes a link to book a free consultation if you need more detail." },
    { num: "04", icon: "ri-arrow-right-circle-line", title: "Continue learning", desc: "Use the 'Continue Learning' links at the bottom to jump to related guides — Electrical 101, Troubleshooting, Glossary, and more." },
  ],
  tips: [
    { icon: "ri-lightbulb-flash-line", type: "info", text: "Can't find your question? Use the 'Suggest Content' button at the bottom to request it." },
    { icon: "ri-tools-line", type: "info", text: "The Troubleshooting page has step-by-step diagnostic guides for common problems." },
    { icon: "ri-book-open-line", type: "info", text: "The Glossary defines every technical term used in the FAQ answers." },
  ],
  relatedLinks: [
    { label: "Troubleshooting", to: "/troubleshooting", icon: "ri-tools-line" },
    { label: "Glossary", to: "/glossary", icon: "ri-book-open-line" },
    { label: "Electrical Basics", to: "/electrical-basics", icon: "ri-seedling-line" },
  ],
};

const FAQ_CATEGORIES = [
  { id: "all", label: "All Questions", icon: "ri-question-line" },
  { id: "getting-started", label: "Getting Started", icon: "ri-seedling-line" },
  { id: "solar", label: "Solar", icon: "ri-sun-line" },
  { id: "battery", label: "Batteries", icon: "ri-battery-2-charge-line" },
  { id: "inverter", label: "Inverters", icon: "ri-plug-2-line" },
  { id: "wiring", label: "Wiring & Safety", icon: "ri-git-branch-line" },
  { id: "charging", label: "Charging Sources", icon: "ri-charging-pile-line" },
  { id: "monitoring", label: "Monitoring", icon: "ri-dashboard-line" },
  { id: "regulations", label: "Regulations", icon: "ri-shield-check-line" },
  { id: "costs", label: "Costs & Budgeting", icon: "ri-money-dollar-circle-line" },
  { id: "troubleshooting", label: "Troubleshooting", icon: "ri-tools-line" },
  { id: "marine", label: "Marine & Boating", icon: "ri-ship-2-line" },
  { id: "components", label: "Component Selection", icon: "ri-cpu-line" },
];

const FAQS = [
  { id: 1, category: "getting-started", q: "Where do I start when designing an off-grid solar system?", a: "Start with your loads — what do you want to power, and for how long each day? Calculate your daily Watt-hours (Wh). From that number, you can size your battery bank (how much storage you need), your solar array (how much generation you need), and your charge controller and inverter. Our Setup Guide walks you through this step by step." },
  { id: 2, category: "getting-started", q: "What's the difference between 12V and 24V systems?", a: "Both voltages deliver the same power — the difference is in current. Higher voltage = lower current for the same power, which means smaller, cheaper cables. 12V is simplest and most compatible with vehicle accessories. 24V is the sweet spot for most van and cabin builds above 600W. This platform covers 12V and 24V systems — if your requirements point toward 48V, we recommend consulting a qualified off-grid professional." },
  { id: 3, category: "getting-started", q: "How do I calculate how much solar I need?", a: "1) Add up your daily energy use in Watt-hours (Wh). 2) Find your location's average peak sun hours. 3) Divide daily Wh by peak sun hours. 4) Multiply by 1.25 for system losses. That's your minimum solar array size in watts. Example: 2000Wh ÷ 5 hours × 1.25 = 500W of panels." },
  { id: 4, category: "getting-started", q: "Can I build an off-grid system myself?", a: "Yes — DC systems under 50V are generally DIY-permissible in most regions. However, any 240V AC (AU/EU/UK) or 120V AC (USA/CA) wiring — connecting an inverter to shore power, for example — typically requires a licensed electrician. In AU/NZ, ACT, VIC, and QLD require a licensed electrician for all PV work. In the USA, most states require a permit. Always check your local regulations. The DC side — panels, battery, MPPT, DC loads — is well within reach of a careful DIYer." },
  { id: 5, category: "getting-started", q: "What's the most common mistake beginners make?", a: "Undersizing the battery bank. People focus on solar panel wattage but forget that the battery is what powers you at night and on cloudy days. A good rule: size your battery for 2–3 days of autonomy at 80% DoD. The second most common mistake is undersizing cables — always use our Wire Calculator to verify every circuit." },
  { id: 6, category: "getting-started", q: "What tools do I need to install an off-grid system?", a: "Essential: a quality multimeter, cable crimping tool with the right dies for your lug sizes, wire strippers, torque wrench (for terminal bolts), and a clamp meter for measuring current. Nice to have: a thermal camera (for finding hot connections), a battery load tester, and a Bluetooth battery monitor." },
  { id: 7, category: "solar", q: "What's the difference between monocrystalline and polycrystalline panels?", a: "Monocrystalline panels are more efficient (20–23%) and perform better in low light and high temperatures. Polycrystalline panels are slightly cheaper but less efficient (15–17%). For most off-grid applications where space is limited (van roof, cabin roof), monocrystalline is the better choice. The price difference has narrowed significantly — mono is now the default." },
  { id: 8, category: "solar", q: "How much does shading affect solar output?", a: "Dramatically. A single shaded cell in a series string can reduce the entire string's output by 50–80%, because current is limited by the weakest cell. Even partial shading from a vent, antenna, or tree branch at certain times of day can significantly reduce daily yield. Map your shading carefully before finalising panel placement." },
  { id: 9, category: "solar", q: "What angle should I mount my solar panels at?", a: "For fixed installations, the optimal tilt angle equals your latitude. In Australia (latitude 25–45°S), 30–35° is a good starting point. For van and RV roofs, flat mounting is common — you lose some efficiency but gain simplicity and wind resistance. Flat panels in a good location still produce excellent results." },
  { id: 10, category: "solar", q: "Can I mix different solar panels?", a: "In parallel: yes, but only if they have the same Vmp (within ~10%). In series: only if they have the same Isc. Mixing panels in series is generally not recommended — the weakest panel limits the whole string. If you must mix, keep different panels in separate strings and combine at the MPPT." },
  { id: 11, category: "solar", q: "What is NOCT and why does it matter?", a: "NOCT (Nominal Operating Cell Temperature) is the cell temperature under more realistic conditions than STC — 800W/m², 20°C ambient, 1m/s wind. Typical NOCT is 45–50°C. At NOCT, a panel produces about 85–90% of its STC rating. This is a more realistic estimate of real-world output than the headline wattage." },
  { id: 12, category: "battery", q: "How long do LiFePO4 batteries last?", a: "Quality LiFePO4 batteries are rated for 2,000–5,000+ charge cycles at 80% DoD. At one cycle per day, that's 5–14 years. In practice, most off-grid systems don't cycle daily, so the calendar life (typically 10+ years) becomes the limiting factor. This is 5–10× longer than AGM lead-acid." },
  { id: 13, category: "battery", q: "Can I charge LiFePO4 with a standard lead-acid charger?", a: "No — not safely. Lead-acid chargers use different voltage profiles and may apply equalization charges that will damage lithium cells. You need a charger with a LiFePO4 profile (absorption voltage ~3.65V/cell, no equalization). Most modern MPPT controllers and inverter-chargers have a LiFePO4 setting." },
  { id: 14, category: "battery", q: "How many batteries do I need?", a: "Calculate: (Daily Wh × Days of autonomy) ÷ DoD ÷ System voltage = Ah required. Example: (2000Wh × 2 days) ÷ 0.80 ÷ 24V = 208Ah. Round up to the next available size — in this case, 2× 100Ah 24V batteries (or 4× 12V 100Ah in 2S2P configuration)." },
  { id: 15, category: "battery", q: "Can I mix old and new batteries?", a: "No — never mix batteries of different ages, capacities, or chemistries in the same bank. The weaker battery will limit the whole bank's performance and will be stressed by the stronger batteries. If you need to expand capacity, replace the entire bank with matched batteries." },
  { id: 16, category: "battery", q: "What is a BMS and do I need one?", a: "A Battery Management System (BMS) monitors and protects individual cells in a lithium battery pack. It prevents overcharging, over-discharging, over-current, and charging in freezing temperatures. All quality LiFePO4 batteries have a built-in BMS — if a battery doesn't have one, don't buy it. Lead-acid batteries don't need a BMS." },
  { id: 17, category: "battery", q: "Should I store my battery at full charge?", a: "For LiFePO4, no. Long-term storage at 100% SoC accelerates calendar aging. Store at 50–60% SoC if the battery will sit unused for more than a few weeks. For lead-acid, the opposite is true — store fully charged and top up monthly to prevent sulfation." },
  { id: 18, category: "inverter", q: "What size inverter do I need?", a: "Add up the wattage of all AC appliances you might run simultaneously. Add 20% headroom. That's your minimum inverter size. Remember: motors (fridges, pumps, power tools) surge to 3–6× their running wattage at startup — your inverter's surge rating must handle the highest single-load surge." },
  { id: 19, category: "inverter", q: "Pure sine wave vs modified sine wave — does it matter?", a: "Yes, significantly. Modified sine wave inverters are cheaper but can damage sensitive electronics, cause motors to run hot, make transformers buzz, and won't work with some appliances at all. Pure sine wave is the only safe choice for laptops, TVs, medical equipment, and any appliance with a motor. Always buy pure sine wave." },
  { id: 20, category: "inverter", q: "What is an inverter-charger and do I need one?", a: "An inverter-charger combines a pure sine wave inverter, a multi-stage battery charger, and an AC transfer switch in one unit. When shore power (campsite hookup or generator) is available, it charges the battery and passes AC to your loads simultaneously. For full-time van life or cabin use, an inverter-charger is the right choice." },
  { id: 21, category: "inverter", q: "How far should the inverter be from the battery?", a: "As close as possible — ideally within 1 metre. The DC cable between battery and inverter carries very high current (a 3000W inverter at 24V draws 125A). Every extra metre of cable adds resistance and voltage drop. Use the shortest, thickest cable you can practically run." },
  { id: 22, category: "wiring", q: "How do I choose the right cable size?", a: "Use our Wire Calculator — enter the circuit current, cable length, and system voltage, and it calculates the correct cable size for less than 3% voltage drop. As a rough guide: for 12V systems, use at least 6mm² (AWG 10) for runs over 2m at 20A+. Always err on the side of larger cable." },
  { id: 23, category: "wiring", q: "Where should I put the main fuse?", a: "As close to the battery positive terminal as possible — within 300mm (12 inches) is the standard. The fuse protects the cable from the battery to the first distribution point. If there's a fault anywhere in the system, the fuse must clear before the cable can ignite." },
  { id: 24, category: "wiring", q: "What type of fuse should I use for a LiFePO4 battery?", a: "Class T fuse on the main battery cable — mandatory for LiFePO4. LiFePO4 batteries can deliver thousands of amps in a fault condition. ANL fuses are too slow for the main battery cable — the cable can burn before the fuse clears. Class T fuses clear in microseconds and are the only safe choice for the main battery cable on lithium systems. Branch circuits (MPPT, DC-DC, lights, etc.) do NOT need Class T — use MIDI, ANL or blade fuses sized to the cable ampacity. Install the main Class T fuse within 178–300mm of the positive terminal (178mm / 7\" for marine per ABYC E-11, 300mm for land per AS/NZS 3000 / NEC 310)." },
  { id: 25, category: "wiring", q: "Can I use automotive wire for solar panel cables?", a: "No. Solar panel string wiring requires UV-resistant, double-insulated PV cable (PV1-F in EU/AU/NZ, USE-2 in US). Standard automotive wire is not rated for outdoor UV exposure or the voltages involved in PV strings. Using the wrong cable is a fire risk and may void your insurance." },
  { id: 26, category: "wiring", q: "What is voltage drop and why does it matter?", a: "Voltage drop is the loss of voltage along a cable due to its resistance. A 12V fridge that needs 12V but only receives 11.4V (5% drop) will run inefficiently and may not start. Aim for less than 3% voltage drop on any circuit. Use our Wire Calculator to check every run." },
  { id: 27, category: "charging", q: "Can I charge my leisure battery from my vehicle alternator?", a: "Yes, but use a DC-DC charger (B2B charger) — not a VSR (voltage sensitive relay). Modern vehicles have smart alternators that vary output voltage, making VSRs unreliable. A DC-DC charger works with any alternator, provides a proper charge profile for LiFePO4, and limits current to protect the alternator." },
  { id: 28, category: "charging", q: "How long does it take to charge from solar?", a: "Depends on your array size, battery capacity, and sun hours. A 400W array in 5 peak sun hours produces ~1600Wh per day (accounting for losses). A 200Ah 12V battery (2400Wh) would take about 1.5 days of good sun to charge from empty. In practice, you're topping up daily rather than charging from empty." },
  { id: 29, category: "charging", q: "Can I use a generator to charge my battery?", a: "Yes — through an inverter-charger. The inverter-charger's AC input connects to the generator, and it charges the battery at its rated charge current. Size the generator to at least 1.5× the inverter-charger's AC input rating. A Honda EU22i (2200W) is a popular choice for systems up to 3000W inverter-chargers." },
  { id: 30, category: "charging", q: "What is shore power and how does it work?", a: "Shore power is AC power from a campsite hookup, marina, or building. An inverter-charger connects to shore power via its AC input, charges the battery, and passes AC through to your loads simultaneously. When shore power is disconnected, it automatically switches to inverter mode. The switchover is typically less than 20ms." },
  { id: 31, category: "monitoring", q: "Do I need a battery monitor?", a: "Yes — especially with LiFePO4. Unlike lead-acid, lithium batteries have a very flat voltage curve, so you can't tell SoC from voltage alone. A shunt-based monitor (Victron BMV-712 or SmartShunt) tracks every amp in and out and gives you an accurate SoC percentage. It's one of the most important components in the system." },
  { id: 32, category: "monitoring", q: "What is the Victron VRM portal?", a: "VRM (Victron Remote Monitoring) is a free cloud portal that displays real-time and historical data from Victron GX devices (Cerbo GX, Venus GX). You can see battery SoC, solar production, load consumption, and system history from any browser or the VRM app. It's free and requires a Cerbo GX or similar GX device." },
  { id: 33, category: "monitoring", q: "How do I know if my system is working correctly?", a: "A battery monitor showing SoC trending upward during the day and stable or slowly declining at night is the key indicator. Check that your MPPT is producing expected power (compare to panel wattage × sun hours). Verify battery voltage is reaching absorption voltage during charging. Any significant deviation from expected values warrants investigation." },
  { id: 34, category: "regulations", q: "Do I need a permit to install solar panels?", a: "In Australia, solar PV installations on fixed structures (cabins, sheds) require a licensed electrician and may require council approval. On vehicles (vans, caravans), DC systems are generally DIY-permissible. In the US, requirements vary by state and county. Always check with your local authority before starting work." },
  { id: 35, category: "regulations", q: "What electrical standard applies to my van or caravan in Australia?", a: "AS/NZS 3001.2 covers electrical installations in caravans, motorhomes, and transportable structures. DC systems under 50V are generally DIY-permissible. Any 240V AC work must be done by a licensed electrician. The standard requires RCD protection on all AC circuits." },
  { id: 36, category: "regulations", q: "Do I need an RCD on my inverter output?", a: "Yes — in Australia and most of Europe, all AC circuits from an inverter must be protected by an RCD (Residual Current Device). In the US, a GFCI (Ground Fault Circuit Interrupter) is required. This is a safety requirement, not optional. Most quality inverter-chargers have built-in RCD/GFCI protection." },
  { id: 37, category: "costs", q: "How much does a basic van solar system cost?", a: "A basic weekend van system (200Ah LiFePO4, 400W solar, 2000W inverter, MPPT, DC-DC charger, battery monitor) typically costs $2,000–3,500 AUD / $1,400–2,500 USD for quality components. Budget brands can reduce this by 30–40% but with reduced reliability and warranty support." },
  { id: 38, category: "costs", q: "Is LiFePO4 worth the extra cost over AGM?", a: "Almost always yes, when you factor in lifetime cost. LiFePO4 lasts 5–10× longer, has 2× the usable capacity (80% vs 50% DoD), charges faster, and weighs half as much. A 100Ah LiFePO4 effectively replaces a 200Ah AGM. Over 5 years, the total cost of ownership is typically lower for LiFePO4." },
  { id: 39, category: "costs", q: "What's the most cost-effective way to expand an existing system?", a: "Add more solar first — it's the cheapest way to increase daily energy input. Then add battery capacity if you need more autonomy. Upgrading the inverter or MPPT is usually the last step. Never add batteries of a different age or chemistry to an existing bank — replace the whole bank." },
  { id: 40, category: "costs", q: "Are cheap solar panels worth buying?", a: "For panels, mid-tier brands (Renogy, Rich Solar, Victron) offer good value. Ultra-cheap no-name panels often have inflated wattage ratings and poor temperature coefficients. For MPPT controllers and inverters, quality matters more — cheap controllers can damage batteries, and cheap inverters can fail under load. Victron is the gold standard; Renogy and REDARC offer good mid-tier options." },
  { id: 41, category: "troubleshooting", q: "My MPPT is showing less output than expected — what should I check first?", a: "Start with shading — even a small shadow on one cell can cut a series string's output by 50–80%. Then check cable sizing from panels to MPPT (voltage drop reduces harvest). Clean the panels — dust and bird droppings are a common culprit. Finally, check that the MPPT's battery voltage setting matches your actual battery voltage. A 12V-configured MPPT on a 24V bank will stop charging at 14.6V, leaving the battery at ~50% SoC." },
  { id: 42, category: "troubleshooting", q: "My battery isn't reaching 100% SoC — what's wrong?", a: "The most common cause is the wrong absorption voltage in your charger settings. Even 0.2V too low means the battery never fully charges. Check your battery manufacturer's spec sheet and verify every charging source (MPPT, DC-DC charger, inverter-charger) is set to the correct absorption voltage. For LiFePO4 12V: typically 14.2–14.6V. Also check for parasitic loads — something drawing power continuously will prevent the battery from catching up." },
  { id: 43, category: "troubleshooting", q: "My inverter keeps shutting down under load — what's causing it?", a: "The most common cause is voltage sag — the battery voltage drops below the inverter's low-voltage cutoff under load. This is usually caused by undersized DC cables between battery and inverter (high resistance = high voltage drop at high current), or a battery that can't supply the peak current (AGM at 0.2C can only deliver 20A from a 100Ah battery). Measure voltage at the inverter DC terminals under load — if it's dropping below 11V (12V system), the cable or battery is the issue." },
  { id: 44, category: "troubleshooting", q: "My battery monitor is showing incorrect SoC — how do I fix it?", a: "First, verify the shunt is the only path for all negative current — any device connected directly to the battery negative (bypassing the shunt) will cause drift. Second, check the battery capacity setting matches your actual bank. Third, perform a full charge cycle to let the monitor synchronise to 100%. For LiFePO4, set the 'charged voltage' threshold to 13.2V (12V system) and tail current to 4% of capacity. If the monitor never synchronises, the charged voltage threshold may be set too high." },
  { id: 45, category: "troubleshooting", q: "My DC-DC charger isn't charging when the engine is running — why?", a: "Most DC-DC chargers require alternator voltage above ~13.2V to activate. Modern smart alternators can output as low as 11.5V at times — the charger may not trigger. Check input voltage at the charger with a multimeter while the engine is running. If it's below 13V, the alternator is in economy mode. Some chargers require a D+ (ignition) signal wire to know the engine is running — check if this is connected. Also check the input fuse on the start battery side." },
  { id: 46, category: "troubleshooting", q: "My BMS keeps tripping — what should I check?", a: "Connect a Bluetooth BMS app (if available) to see which protection triggered — this tells you exactly what to fix. Common causes: over-current from inverter surge (BMS rating too low for the load), cell imbalance (one cell hitting HVC before the others), low temperature charge protection (correct behaviour below 0°C — don't bypass it), or a loose connection causing a voltage spike. If the BMS trips on discharge, the load is exceeding the BMS continuous current rating." },
  { id: 47, category: "troubleshooting", q: "I have a hot connection — what does that mean and what should I do?", a: "A hot connection means high resistance at that point — the connection is doing work it shouldn't be. Causes: loose terminal bolt (re-torque to spec), poor crimp (remake the lug), corroded contact (clean with contact cleaner and re-torque), or undersized cable (replace with correct gauge). A connection more than 10°C above ambient under load needs attention. Left unchecked, it will get worse — resistance increases as the metal oxidises from heat, creating a thermal runaway that can ignite insulation." },
  { id: 48, category: "troubleshooting", q: "My solar panels are producing zero output — where do I start?", a: "Check MC4 connectors first — they look connected but may not be fully clicked. Push firmly until you hear a click. Then check the string fuse (if you have parallel strings). Measure the array open-circuit voltage with a multimeter — if it reads zero, the issue is in the panel wiring. If it reads correctly, check the MPPT solar input terminals and verify polarity. If the MPPT shows an error code, look it up in the manual — overvoltage (cold Voc exceeding max input) is a common cause." },
  { id: 49, category: "marine", q: "Why do boats need tinned copper cable instead of regular cable?", a: "Salt air causes bare copper to oxidise rapidly at termination points — the oxide layer increases resistance, generates heat, and eventually causes connection failure. Tinned copper has a thin tin coating on each strand that resists oxidation. ABYC E-11 (USA) and AS/NZS 3004 (AU/NZ) both mandate tinned copper for all DC wiring on boats. It costs more but lasts significantly longer in the marine environment." },
  { id: 50, category: "marine", q: "What is a two-wire system and why is it required on boats?", a: "A two-wire system means every circuit has a dedicated positive AND negative conductor — the hull is never used as a return path. On land vehicles, the chassis is commonly used as the negative return. On boats, using the hull as a return conductor causes galvanic corrosion — DC current flowing through seawater accelerates corrosion of underwater metal parts (keel, through-hulls, prop shaft). ABYC E-11 and ISO 10133 both mandate two-wire systems with no hull return." },
  { id: 51, category: "marine", q: "Do I need an RCD on my boat's inverter output?", a: "Yes. AS/NZS 3004 (AU/NZ) requires 30mA RCD protection on all 240V AC circuits on boats, including inverter output circuits. ABYC E-8 (USA) requires GFCI protection on all 120V AC circuits. This is a safety requirement — not optional. Most quality inverter-chargers have built-in RCD/GFCI protection. If yours doesn't, install an external RCD in the AC distribution panel." },
  { id: 52, category: "marine", q: "What is galvanic isolation and why does it matter for shore power?", a: "When you connect to shore power at a marina, you create an electrical connection between your boat and every other boat on the same dock. If there are voltage differences between boats, DC current flows through the water — causing galvanic corrosion on underwater metal parts. A galvanic isolator (or isolation transformer) breaks this DC path while allowing AC power to flow. ABYC E-11 requires galvanic isolation on all shore power connections." },
  { id: 53, category: "marine", q: "How close to the battery must the main fuse be on a boat?", a: "ABYC E-11 requires overcurrent protection within 7 inches (178mm) of the battery positive terminal for main DC conductors on boats. AS/NZS 3004 specifies within 500mm for marine. In practice, install the fuse as close to the battery positive terminal as physically possible — ideally within 178mm (7\") for marine (ABYC E-11) or 300mm for land installations (AS/NZS 3000 / NEC 310). The shorter the unfused cable run, the lower the fire risk in a fault." },
  { id: 54, category: "marine", q: "Can I use a standard van/RV solar system on a boat?", a: "The components are similar but the installation standards are significantly more stringent. You need: tinned copper cable (not standard DC cable), two-wire circuits (no hull return), overcurrent protection within 72 inches of the battery, RCD on all AC circuits, and galvanic isolation on shore power. The MPPT, inverter, and battery can be the same brands — but the wiring, cable types, and protection requirements are different. Consult ABYC E-11 (USA) or AS/NZS 3004 (AU/NZ) before installing." },
  { id: 55, category: "components", q: "Should I build a Victron system or use budget components?", a: "Victron components cost 2–3× more than budget alternatives but offer measurably better MPPT tracking accuracy (5–15% more solar harvest daily), longer product life, better ecosystem integration, and far superior support. For a serious build that needs to work reliably for 5+ years, Victron is usually the right answer. For a weekend experiment or very tight budget, Renogy and similar mid-tier brands work adequately. The MPPT controller is where quality makes the biggest measurable difference to daily harvest." },
  { id: 56, category: "components", q: "What's the difference between a Victron SmartShunt and BMV-712?", a: "Both use the same shunt and have identical measurement accuracy. The SmartShunt has no physical display — all data is via the VictronConnect Bluetooth app on your phone. The BMV-712 adds a physical display showing SoC, voltage, current, and time-to-go at a glance. Choose the SmartShunt if you're happy with phone-based monitoring and want to save money. Choose the BMV-712 if you want a dedicated instrument panel display." },
  { id: 57, category: "components", q: "Do I need a Cerbo GX if I have a Victron MPPT and inverter?", a: "No — the Cerbo GX is optional. Your MPPT and inverter work perfectly without it. The Cerbo GX adds: a unified touchscreen dashboard showing all components, VRM cloud portal logging (remote monitoring from anywhere), and the ability to connect all Victron devices into one system view. It's worth it for complex builds where clean wiring and integrated monitoring matter. For a simple van build, the VictronConnect app via Bluetooth is sufficient." },
  { id: 58, category: "components", q: "What size MPPT controller do I need for my solar array?", a: "Calculate: (Total Panel Watts ÷ Battery Voltage) × 1.25. Round up to the next standard size. Example: 400W ÷ 24V × 1.25 = 20.8A → use a 30A controller. Also check that the controller's maximum input voltage exceeds your array's cold open-circuit voltage (Voc). For 2 panels in series with 40V Voc each, cold Voc might reach 90V — your controller needs a 100V+ input rating." },
  { id: 59, category: "components", q: "What's the difference between an inverter and an inverter-charger?", a: "A standalone inverter converts DC battery power to AC — that's all it does. An inverter-charger adds a multi-stage battery charger and an AC transfer switch. When shore power (campsite hookup) or generator power is available, the inverter-charger charges the battery and passes AC to your loads simultaneously. When shore power disconnects, it switches to inverter mode in under 20ms. For full-time van life or cabin use, an inverter-charger is the right choice. For occasional AC use only, a standalone inverter is simpler and cheaper." },
  { id: 60, category: "components", q: "Is a REDARC DC-DC charger better than a Victron Orion-Tr?", a: "Both are excellent — the choice depends on your priorities. REDARC: higher output current (40–50A vs 30A for Victron), built-in MPPT solar input on some models, IP67 rated, and beloved by Australian installers. Victron Orion-Tr: Bluetooth monitoring via VictronConnect, native Victron ecosystem integration, and slightly lower cost. If you're building a full Victron system, the Orion-Tr integrates better. If you want maximum charge current and local AU/NZ support, REDARC is the better choice." },
  { id: 61, category: "components", q: "What is a Victron Lynx Distributor and do I need one?", a: "The Lynx Distributor is a combined busbar, fuse holder, and shunt in one elegant unit. It replaces separate positive busbar, negative busbar, ANL/Class T fuse holder, and shunt components. It handles up to 1000A and integrates with the Cerbo GX for fuse monitoring. It's worth it for complex Victron builds where clean wiring and integrated monitoring matter. For a simple van build, separate components (busbar + Class T fuse holder + SmartShunt) are cheaper and work just as well." },
  { id: 62, category: "components", q: "Can I mix different brands of solar panels?", a: "In parallel: yes, but only if they have the same Vmp (within ~10%). In series: only if they have the same Isc. Mixing panels in series is generally not recommended — the weakest panel limits the whole string. If you must mix, keep different panels in separate strings and combine at the MPPT. Never mix panels with significantly different Voc values in the same series string — the MPPT will track the lowest common denominator." },
  { id: 63, category: "components", q: "What is a Battle Born battery and why is it so popular?", a: "Battle Born is a US-based LiFePO4 battery brand that became the van life community's favourite through consistent quality, a 10-year warranty, and outstanding customer support. They back their product — if a battery fails within warranty, they replace it without argument. The cells are well-matched, the BMS is reliable, and the build quality is excellent. They're not the cheapest option, but the combination of quality and support makes them worth the premium for full-time builds." },
  { id: 64, category: "components", q: "Do I need a battery heater for cold climates?", a: "If you regularly charge your LiFePO4 battery below 0°C, yes. Charging lithium below 0°C causes metallic lithium plating on the anode — permanent, irreversible capacity loss. Most quality BMS units include a low-temperature charge cutoff, but this just stops charging — it doesn't warm the battery. For sub-zero climates, consider: a battery with a built-in heater (Battle Born, Epoch heated versions), an external battery heater blanket, or insulating the battery compartment to retain heat from the vehicle interior." },
  { id: 65, category: "components", q: "What is a Class T fuse and why is it mandatory for LiFePO4?", a: "A Class T fuse is a fast-blow, current-limiting fuse with an interrupt rating of ~20,000A. LiFePO4 batteries can deliver thousands of amps into a dead short before the BMS trips. Standard ANL fuses (interrupt rating ~6,000A) may not clear fast enough — the fuse element can arc and weld closed, allowing the fault current to continue. Class T fuses clear in microseconds. Littelfuse KLKD series is the most common. Install within 150mm of the battery positive terminal. This is non-negotiable for any LiFePO4 installation." },
  { id: 66, category: "components", q: "What's the best battery monitor for a van build?", a: "The Victron SmartShunt 500A is the best value — same accuracy as the BMV-712 but without the physical display, at a lower price. All data via the VictronConnect Bluetooth app. If you want a physical display showing SoC at a glance, the Victron BMV-712 is the upgrade. Both are shunt-based and work with any battery chemistry. Avoid voltage-only monitors for LiFePO4 — the flat voltage curve makes them useless for accurate SoC tracking." },
  { id: 67, category: "components", q: "How do I choose between 12V and 24V for my system?", a: "12V: simplest, most compatible with vehicle accessories, best for systems under 400W. 24V: the sweet spot for most van and cabin builds above 600W — half the current of 12V means smaller, cheaper cables. The key principle: higher voltage = lower current for the same power = smaller cables. Once you choose a voltage, it's expensive to change — plan ahead. For very large systems that may require 48V, consult a qualified off-grid professional as this is outside the scope of this platform." },
  { id: 68, category: "components", q: "What is an MPPT controller and why is it better than PWM?", a: "An MPPT (Maximum Power Point Tracking) controller continuously adjusts its input to extract the maximum possible power from the solar array — typically 93–98% efficient. A PWM (Pulse Width Modulation) controller forces the panel to operate at battery voltage, wasting the potential power difference — typically 70% efficient. MPPT also handles higher panel voltages, allowing longer cable runs and series-wired panels. For any system above 200W, MPPT is the only sensible choice. The efficiency difference compounds every day over the system's life." },
  { id: 69, category: "regulations", q: "What electrical standard applies to solar systems in Canada?", a: "Canada uses the Canadian Electrical Code (CEC), Part 1 — Section 64 covers renewable energy systems including solar PV. It is closely modelled on the US NEC Article 690 but adopted and amended at the provincial level. Most provinces require an electrical permit for PV installations. For recreational vehicles, CSA Z240 applies. Key cable requirements: USE-2 or RW90 (90°C rated) for outdoor solar string wiring. Always check with your provincial electrical authority (Technical Safety BC, ESA Ontario, Régie du bâtiment Québec, etc.) for local requirements." },
  { id: 70, category: "regulations", q: "Do I need a licensed electrician for solar in Canada?", a: "It depends on your province. In most Canadian provinces, any electrical work connected to the grid or involving AC wiring requires a licensed electrician. For off-grid DC systems in recreational vehicles, DIY is generally permissible for the DC side (panels, battery, MPPT, DC loads). However, any 120V AC wiring — connecting an inverter to shore power, for example — typically requires a licensed electrician and an electrical permit. British Columbia, Ontario, and Quebec have stricter requirements than some other provinces. Always check with your provincial electrical authority before starting work." },
  { id: 71, category: "regulations", q: "What regulations apply to off-grid solar in India?", a: "India's off-grid solar sector is governed by the Ministry of New and Renewable Energy (MNRE) guidelines and the Central Electricity Authority (CEA) regulations. For small off-grid systems (under 10kW), the key standards are: IS 16221 for solar PV modules, IS 16169 for charge controllers, and IS 16046 for inverters. The Bureau of Indian Standards (BIS) certification is required for grid-connected systems. For mobile/vehicle installations, there are no specific national standards — most members follow IEC 62548 (international) as a best practice. AC voltage in India is 230V at 50Hz, same as EU/AU/NZ." },
  { id: 72, category: "regulations", q: "What AC voltage and frequency does India use?", a: "India uses 230V AC at 50Hz — the same as Australia, New Zealand, and most of Europe. This means inverters and appliances rated for AU/EU/UK use will work in India without modification. North American appliances (120V 60Hz) will not work without a transformer and frequency converter. When configuring an inverter in India, set output to 230V 50Hz." },
  { id: 73, category: "getting-started", q: "What is an off-grid solar system and how is it different from grid-tied?", a: "An off-grid solar system operates independently of the electricity grid. It generates power from solar panels, stores it in batteries, and delivers it to your appliances through an inverter. Unlike grid-tied systems (which feed excess power back to the grid and shut down during outages), off-grid systems provide complete energy independence. The trade-off: you must size your system correctly because there is no grid to fall back on when the sun is not shining." },
  { id: 74, category: "getting-started", q: "How do I know if off-grid solar is right for me?", a: "Off-grid solar makes sense if: you are building a van, caravan, boat, or remote cabin without grid access; you want energy independence even when grid-connected; you camp or travel frequently and want to avoid powered sites; or you live in an area with unreliable grid power. Off-grid is not ideal if you have unlimited grid access and primarily want to lower your electricity bill — a grid-tied system with net metering is usually more cost-effective in that scenario." },
  { id: 75, category: "getting-started", q: "What is the difference between DC and AC power in an off-grid system?", a: "DC (Direct Current) flows in one direction and is what solar panels produce and batteries store. AC (Alternating Current) changes direction 50–60 times per second and is what most household appliances use. Your off-grid system is fundamentally a DC system — panels generate DC, batteries store DC, and loads can be either DC (lights, fridge, USB chargers) or AC (microwave, induction cooktop, power tools) through an inverter. The inverter converts DC to AC. Most systems include DC circuits for efficiency and AC circuits for appliance compatibility." },
  { id: 76, category: "solar", q: "How do I clean my solar panels and how often should I do it?", a: "Clean panels with plain water and a soft brush or sponge every 3–6 months, or whenever you notice visible dirt buildup. Bird droppings should be cleaned immediately — they can shade cells and etch the glass if left too long. Never use abrasive cleaners, pressure washers, or clean hot panels (thermal shock can crack the glass). For van roofs, a telescopic brush makes cleaning easy without climbing on the roof. A gentle soap solution is fine for stubborn grime, but rinse thoroughly to avoid residue." },
  { id: 77, category: "solar", q: "Do solar panels work on cloudy days?", a: "Yes, but at reduced output — typically 10–25% of rated power depending on cloud density. Thin cloud cover reduces output by 20–30%, while heavy overcast can cut it to 5–10%. Monocrystalline panels perform slightly better in low light than polycrystalline. This is why battery sizing is so important — you need enough stored energy to ride through multiple consecutive cloudy days without excessive depth of discharge." },
  { id: 78, category: "solar", q: "What is a bifacial solar panel and is it worth it for a van build?", a: "Bifacial panels generate power from both sides — the front from direct sunlight and the back from reflected light. For van and RV roofs where the panel is mounted flat and close to the roof surface, bifacial panels provide minimal benefit because there is no light reaching the back. They excel in ground-mount installations with reflective surfaces (white gravel, snow, light-colored concrete). For most vehicle builds, traditional mono-facial panels are the better value — spend the savings on an additional panel instead." },
  { id: 79, category: "battery", q: "What is battery capacity measured in and what is the difference between Ah and Wh?", a: "Battery capacity is measured in Amp-hours (Ah) at a specific voltage, or Watt-hours (Wh) which is voltage-independent. Amp-hours alone can be misleading — a 100Ah 12V battery stores 1200Wh, while a 100Ah 24V battery stores 2400Wh. Always compare in Watt-hours for apples-to-apples comparisons. To convert: Wh = Ah × Voltage. For example: 200Ah at 12V = 2400Wh, but 200Ah at 24V = 4800Wh — double the energy." },
  { id: 80, category: "battery", q: "How do I monitor individual cell voltages in a LiFePO4 battery?", a: "Most quality LiFePO4 batteries with Bluetooth BMS allow you to view individual cell voltages through the manufacturer's app (VictronConnect for Victron batteries, Overkill Solar app for JBD BMS, etc.). Cell imbalance — where one cell is consistently higher or lower than others — indicates an issue. Cells should stay within 50mV of each other during normal operation. If one cell diverges by more than 100mV, the BMS may not be balancing correctly. Contact the manufacturer if you see persistent imbalance." },
  { id: 81, category: "battery", q: "Can I use a second-hand LiFePO4 battery?", a: "It depends. If you can verify the cycle count, check individual cell voltages, and confirm the BMS is functioning correctly via a Bluetooth app, a used LiFePO4 battery can be a good deal. Ask the seller: how many cycles? Has it ever been over-discharged below 2.5V per cell? Has it been charged below 0°C? If the seller cannot answer these questions, assume the battery has unknown degradation. A capacity test (full charge, controlled discharge, measure Wh) is the only way to know true remaining capacity." },
  { id: 82, category: "inverter", q: "What is inverter idle consumption and how much does it matter?", a: "Every inverter draws power even when nothing is connected — this is called idle or quiescent consumption. Quality inverters (Victron MultiPlus, REDARC) draw 8–15W. Budget inverters can draw 30–50W or more. A 15W idle draw × 24 hours = 360Wh per day — that is nearly 20% of a small 2000Wh battery bank, just keeping the inverter on. If you use AC power only occasionally, turn the inverter off when not needed or use the inverter's eco/search mode which pulses to detect loads and draws under 5W." },
  { id: 83, category: "inverter", q: "How do I wire an inverter safely?", a: "1) Mount the inverter as close to the battery as possible (within 1m). 2) Size DC cables for the inverter's maximum continuous current at less than 1% voltage drop — the Cable & Fuse Checker can calculate this for you. 3) Install a Class T fuse on the positive cable within 300mm of the battery terminal. 4) Use properly crimped lugs — never just wrap wire around a terminal bolt. 5) Ground the inverter chassis to the vehicle or boat chassis per the manufacturer's instructions. 6) Never run AC and DC cables in the same conduit or bundled together. 7) Secure all cables firmly to prevent vibration damage." },
  { id: 84, category: "wiring", q: "What is the difference between a busbar and a terminal block?", a: "A busbar is a solid metal bar designed to carry high currents (100A+) with multiple connection points. It is the central distribution point where all negative or positive cables converge — every circuit's negative returns to the negative busbar, and the battery connects to the positive busbar through the main fuse. A terminal block is for low-current connections (typically under 60A) — used for distributing power to individual circuits like lights, USB chargers, and small DC loads after the fuse panel. For main battery connections, use a busbar rated for at least your system's maximum continuous current." },
  { id: 85, category: "wiring", q: "How do I crimp battery cable lugs properly?", a: "1) Strip exactly enough insulation for the lug barrel — no exposed copper should extend beyond the lug when fully inserted. 2) Insert the cable fully until it bottoms out in the lug barrel. 3) Use a hydraulic crimper with the correct die size — the die size is printed on the lug or available from the manufacturer's spec sheet. 4) Crimp once in the centre of the barrel, applying full pressure until the crimper releases. 5) Tug firmly on the lug — a proper crimp will not budge or rotate. 6) Cover the barrel-to-cable transition with adhesive-lined heat shrink for mechanical support and corrosion protection. Bad crimps are the number one cause of hot connections and electrical fires in DIY systems." },
  { id: 86, category: "wiring", q: "When should I use a double-pole circuit breaker instead of a single-pole?", a: "Use a double-pole breaker when both positive and negative conductors must be interrupted simultaneously. This is required for: circuits that can be fed from two power sources (grid + inverter, two battery banks), floating (ungrounded) DC systems where a single pole breaker would leave the circuit live through the other conductor, and AC circuits in certain jurisdictions where both line and neutral must be switched. In a standard DC system with a common negative, single-pole breakers on the positive side are sufficient for branch circuits — the negative is protected by the common return path through the busbar." },
  { id: 87, category: "charging", q: "What is the difference between bulk, absorption, and float charging stages?", a: "Bulk: the charger delivers maximum constant current at whatever voltage the battery accepts until it reaches the absorption voltage (typically 14.4V for 12V LiFePO4). This is the fastest stage — the battery accepts whatever the charger can deliver. Absorption: the charger holds constant voltage and the current gradually tapers down. For LiFePO4, this stage is brief (30–60 minutes). Float: the charger maintains a lower constant voltage (13.5V for 12V LiFePO4) to prevent self-discharge. Lead-acid batteries need extended absorption (2–4 hours) and regular float. LiFePO4 ideally does not need float — once fully charged, the charger can disconnect entirely." },
  { id: 88, category: "charging", q: "Can I charge my leisure battery with a portable solar blanket?", a: "Yes. A portable or folding solar blanket connects to your MPPT controller just like a fixed panel. Ensure the blanket's open-circuit voltage (Voc) is within your MPPT's input range. Most blankets come with MC4 connectors, but you may need an adapter for your particular setup (e.g. Anderson to MC4). The key benefit: you can park in the shade and place the blanket in the sun, maximizing harvest compared to fixed roof panels. A popular setup is a 200W blanket as a supplement to a 400W fixed roof array for extra harvest on longer stays." },
  { id: 89, category: "monitoring", q: "What is the Victron VE.Smart Network and how do I set it up?", a: "VE.Smart Networking is a free Bluetooth-based communication system between Victron devices. It allows your MPPT controller, battery monitor (BMV or SmartShunt), and temperature sensor to share voltage and temperature data wirelessly. The key benefit: the MPPT uses the battery monitor's more accurate voltage reading (measured at the battery terminals, not at the MPPT) and applies temperature-compensated charging. Setup: open VictronConnect, go to Settings > VE.Smart Networking > Create Network on one device, then join from the others. No cables or Cerbo GX required." },
  { id: 90, category: "monitoring", q: "How do I read my battery monitor's State of Charge accurately?", a: "Your shunt-based battery monitor displays SoC as a percentage. 100% means the battery is fully charged — the monitor synchronizes to 100% when the battery reaches the set charged voltage threshold and the current drops below the tail current threshold. The SoC decreases as you use power and increases as you charge. If SoC seems wrong: 1) verify the battery capacity setting matches your actual bank capacity, 2) check that no loads bypass the shunt (all negative current must go through it), 3) perform a full charge cycle to force synchronization. Small drift of 2–5% between full charges is normal — the monitor will correct itself at the next full charge." },
  { id: 91, category: "regulations", q: "What electrical standards apply to solar installations in New Zealand?", a: "New Zealand follows AS/NZS 3000 (Wiring Rules) and AS/NZS 5033 (Solar PV installations). Key points: DC systems under 120V are generally DIY-permissible. Any 230V AC wiring must be done by a licensed electrical worker registered with the Electrical Workers Registration Board. For caravans and motorhomes, AS/NZS 3001.2 applies with the same DC/AC distinction. WorkSafe NZ oversees electrical safety. All prescribed electrical work (which includes connecting an inverter to a switchboard) requires a Certificate of Compliance from a licensed electrical worker." },
  { id: 92, category: "regulations", q: "What insurance considerations should I know about for my off-grid system?", a: "If your vehicle is insured, notify your insurer about the electrical system installation. Some insurers require: proof that 240V/120V AC work was done by a licensed electrician, that the system complies with relevant standards (AS/NZS 3001.2 for AU/NZ vehicles), and that components are certified (CE, UL, or RCM marks). Failure to disclose modifications can void your policy in the event of a claim — even if the electrical system was not the cause. If your insurer won't cover it, shop around — several Australian insurers specifically cover self-built campervans with DIY electrical systems." },
  { id: 93, category: "costs", q: "How much does a full-time van electrical system cost?", a: "A reliable full-time van system (400Ah LiFePO4, 600W solar, 3000W inverter-charger, MPPT, DC-DC charger, battery monitor, proper cabling and fusing) costs $6,000–10,000 AUD / $4,000–7,000 USD for quality components (Victron, REDARC, Battle Born). Add $1,500–3,000 for professional installation if you are not doing it yourself. Budget brands can reduce component costs by 30–40% but with trade-offs in longevity and support. This is a 7–10 year investment — amortised over that period, it works out to roughly $2–3 per day for complete energy independence." },
  { id: 94, category: "costs", q: "What are the hidden costs of an off-grid system?", a: "Beyond the major components: cable and lugs ($300–800), fuses and circuit breakers ($150–400), busbars ($50–150), battery monitor ($150–300), tools (hydraulic crimper $100–300, quality multimeter $50–150), mounting hardware and brackets ($100–300), and a fire extinguisher rated for electrical fires ($50). If paying for professional installation, labour is typically 30–50% of the hardware cost. Budget an extra 20–30% on top of your component list for the 'everything else' category — the small items add up quickly." },
  { id: 95, category: "troubleshooting", q: "My battery voltage is dropping faster than expected — what could be wrong?", a: "1) There is a parasitic load you have not accounted for — check with a clamp meter on the main battery cable with everything supposedly off. 2) The battery capacity has degraded (less likely with quality LiFePO4 unless it has been abused). 3) The battery monitor is incorrectly calibrated — the capacity setting may be higher than actual capacity. 4) Inverter idle draw is higher than expected. 5) Cold temperatures temporarily reduce usable capacity (LiFePO4 loses ~20% of its effective capacity at 0°C compared to 25°C). Measure actual consumption with your battery monitor over a 24-hour period and compare to your expected loads." },
  { id: 96, category: "troubleshooting", q: "My MPPT keeps restarting or cycling on and off — what is causing it?", a: "This is often caused by the MPPT's over-voltage protection triggering. If your solar array's cold Voc exceeds the MPPT's maximum input voltage rating, the controller will shut down to protect itself — then restart when voltage drops, then shut down again. Solution: reduce the number of panels in series or upgrade to an MPPT with a higher voltage rating. Also check for: loose MC4 connectors causing intermittent connection, a failing panel bypass diode causing erratic behavior on one string, or a faulty MPPT unit (rare but possible). The error code shown in your MPPT app will tell you exactly which protection triggered." },
  { id: 97, category: "marine", q: "What is an isolation transformer and when do I need one for my boat?", a: "An isolation transformer completely separates your boat's AC electrical system from shore power — there is no direct electrical connection, eliminating any path for galvanic corrosion currents. It is the gold standard for corrosion prevention on boats. You should consider one if: your boat has a metal hull (steel or aluminium), you berth in a marina with known stray current issues, or you have expensive underwater metal parts you want to protect. Isolation transformers are heavy (15–30 kg), expensive ($800–2,000+), and consume 20–60W continuously in operation. Most recreational fibreglass boats use a galvanic isolator as a lighter, cheaper alternative that still provides good protection." },
  { id: 98, category: "marine", q: "How do I protect my marine electrical system from salt spray and humidity?", a: "1) Use IP65 or higher rated components — MPPT controllers, DC-DC chargers, and busbars should be marine-rated. 2) Mount electrical components in a dry, ventilated compartment — never in the bilge or directly in the engine room without a sealed enclosure. 3) Apply dielectric grease to all connections after assembly — it prevents moisture ingress and corrosion. 4) Use tinned copper cable exclusively — standard copper will oxidize rapidly in marine environments. 5) Install a small ventilation fan in the electrical compartment if humidity is consistently high. 6) Inspect all connections quarterly for signs of corrosion — green or white powder on copper terminals indicates moisture ingress that needs addressing." },
  { id: 99, category: "components", q: "What is a Victron Orion-Tr Smart and how is it different from the regular Orion-Tr?", a: "The Orion-Tr Smart is Victron's Bluetooth-enabled DC-DC charger, while the earlier Orion-Tr (non-Smart) has no Bluetooth capability. The Smart version allows you to monitor charging in real-time, adjust all settings, and update firmware through the VictronConnect app on your phone. The non-Smart version uses physical DIP switches for configuration — functional but far less flexible. For any new installation, choose the Smart version — the Bluetooth connectivity is invaluable for setup, monitoring, and troubleshooting without needing to access the unit directly." },
  { id: 100, category: "components", q: "What is the difference between a split-phase and single-phase inverter?", a: "Single-phase inverters (common in Australia, New Zealand, UK, and Europe) output 230V AC on one line. Split-phase inverters (common in North America) output 120V AC on each of two lines, with 240V available between them — this powers both standard 120V appliances and high-power 240V appliances like dryers and EV chargers. For a van, caravan, or cabin build outside North America, a single-phase inverter is all you need. Split-phase is primarily for larger residential and commercial installations in 120V/240V regions. Always verify your region's standard AC configuration (voltage and frequency) before purchasing an inverter." },
];

const FAQ_TERM_MAP: { pattern: RegExp; term: string }[] = [
  { pattern: /\bLiFePO4\b/g, term: "LiFePO4" },
  { pattern: /\bMPPT\b/g, term: "MPPT" },
  { pattern: /\bPWM\b/g, term: "PWM" },
  { pattern: /\bBMS\b/g, term: "BMS" },
  { pattern: /\bDoD\b/g, term: "DoD" },
  { pattern: /\bSoC\b/g, term: "SoC" },
  { pattern: /\bAGM\b/g, term: "AGM" },
  { pattern: /\bVoc\b/g, term: "Voc" },
  { pattern: /\bAWG\b/g, term: "AWG" },
  { pattern: /\bRCD\b/g, term: "RCD" },
  { pattern: /\bGFCI\b/g, term: "GFCI" },
  { pattern: /\bClass T\b/g, term: "Class T" },
  { pattern: /\bANL\b/g, term: "ANL" },
  { pattern: /\bAmp-hours?\b/g, term: "Ah" },
  { pattern: /\bWatt-hours?\b/g, term: "Wh" },
  { pattern: /\bC-rate\b/g, term: "C-rate" },
  { pattern: /\bVoltage [Dd]rop\b/g, term: "Voltage Drop" },
  { pattern: /\bampacity\b/gi, term: "Ampacity" },
  { pattern: /\bshunt\b/gi, term: "Shunt" },
];

const CATEGORY_COLORS: Record<string, string> = {
  "getting-started": "text-[var(--color-success)]",
  solar: "text-[var(--color-warning)]",
  battery: "text-[var(--color-info)]",
  inverter: "text-[var(--color-accent)]",
  wiring: "text-[var(--color-danger)]",
  charging: "text-[var(--color-warning)]",
  monitoring: "text-[var(--color-warning)]",
  regulations: "text-[var(--color-ink-muted)]",
  costs: "text-[var(--color-build)]",
  troubleshooting: "text-[var(--color-danger)]",
  marine: "text-[var(--color-info)]",
  components: "text-[var(--color-warning)]",
};

const CATEGORY_BG: Record<string, string> = {
  "getting-started": "bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)] border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]",
  solar: "bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)] border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]",
  battery: "bg-[var(--color-info)]/8 border-[var(--color-info)]/20",
  inverter: "bg-[var(--color-accent)]/8 border-[var(--color-accent)]/20",
  wiring: "bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)] border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]",
  charging: "bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)] border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]",
  monitoring: "bg-[var(--color-warning)]/10 border-[var(--color-warning)]/20",
  regulations: "bg-[var(--color-surface-muted)] border-[var(--color-surface-border)]",
  costs: "bg-[var(--color-build)]/8 border-[var(--color-build)]/20",
  troubleshooting: "bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)] border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]",
  marine: "bg-[var(--color-info)]/8 border-[var(--color-info)]/20",
  components: "bg-[var(--color-warning)]/10 border-[var(--color-warning)]/20",
};

// ── FAQ Answer renderer ──────────────────────────────────────────────────────
function FaqAnswer({ text }: { text: string }) {
  type Segment = { type: "text"; value: string } | { type: "term"; term: string; value: string };
  const segments: Segment[] = [{ type: "text", value: text }];
  for (const { pattern, term } of FAQ_TERM_MAP) {
    const next: Segment[] = [];
    for (const seg of segments) {
      if (seg.type !== "text") { next.push(seg); continue; }
      const parts = seg.value.split(pattern);
      const matches = seg.value.match(pattern) ?? [];
      parts.forEach((part, i) => {
        if (part) next.push({ type: "text", value: part });
        if (matches[i]) next.push({ type: "term", term, value: matches[i] });
      });
    }
    segments.splice(0, segments.length, ...next);
  }
  return (
    <p className="text-sm text-[var(--color-ink-muted)] leading-relaxed">
      {segments.map((seg, i) =>
        seg.type === "term"
          ? <GlossaryTerm key={i} term={seg.term}>{seg.value}</GlossaryTerm>
          : <span key={i}>{seg.value}</span>
      )}
    </p>
  );
}

// ── FAQ tile card ─────────────────────────────────────────────────────────────
function FaqCard({ faq, catLabel, onOpen }: { faq: typeof FAQS[0]; catLabel: string; onOpen: () => void }) {
  const color = CATEGORY_COLORS[faq.category] ?? "text-[var(--color-ink-faint)]";
  const bg = CATEGORY_BG[faq.category] ?? "bg-[var(--color-surface-muted)] border-[var(--color-surface-border)]";
  return (
    <div
      className="bg-[var(--color-card)] border border-[var(--color-surface-border)] rounded-xl p-5 cursor-pointer hover:bg-[var(--color-surface-muted)] transition-all group"
      onClick={onOpen}
    >
      <div className="flex items-start gap-4">
        <div className={`w-10 h-10 flex items-center justify-center ${bg} rounded-xl flex-shrink-0 border`}>
          <i className={`ri-question-line ${color} text-lg`} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 mb-1">
            <h3 className="text-sm font-bold text-[var(--color-ink)] leading-snug group-hover:text-[var(--color-warning)] transition-colors">{faq.q}</h3>
            <i className="ri-arrow-right-line text-[var(--color-ink-faint)] group-hover:text-[var(--color-warning)] transition-colors flex-shrink-0 mt-0.5" />
          </div>
          <p className="text-xs text-[var(--color-ink-muted)] leading-relaxed mt-1 mb-3">
            {(() => {
              const firstSentence = faq.a.split(/(?<=[.!?])\s/)[0] ?? faq.a;
              return firstSentence.length > 120 ? `${firstSentence.slice(0, 117)}…` : firstSentence;
            })()}
          </p>
          <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${bg} ${color}`}>
            {catLabel}
          </span>
        </div>
      </div>
    </div>
  );
}

// ── Detail modal ──────────────────────────────────────────────────────────────
function FaqDetail({ faq, catLabel, onClose }: { faq: typeof FAQS[0]; catLabel: string; onClose: () => void }) {
  const color = CATEGORY_COLORS[faq.category] ?? "text-[var(--color-ink-faint)]";
  const bg = CATEGORY_BG[faq.category] ?? "bg-[var(--color-surface-muted)] border-[var(--color-surface-border)]";

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-stone-900/60 backdrop-blur-sm pt-8 pb-16 px-4">
      <div className="w-full max-w-2xl bg-[var(--color-card)] border border-[var(--color-surface-border)] rounded-2xl overflow-hidden">
        <div className={`${bg.split(" ")[0]} border-b ${bg.split(" ")[1]} px-6 py-5`}>
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className={`w-12 h-12 flex items-center justify-center ${bg} rounded-xl flex-shrink-0 border`}>
                <i className={`ri-question-line ${color} text-xl`} />
              </div>
              <div>
                <h2 className="text-lg font-black text-[var(--color-ink)] mb-2 leading-snug pr-4">{faq.q}</h2>
                <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${bg} ${color}`}>
                  {catLabel}
                </span>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-9 h-9 flex items-center justify-center bg-[var(--color-surface-muted)] hover:bg-[var(--color-surface-border)] rounded-xl text-[var(--color-ink-faint)] hover:text-[var(--color-ink-muted)] transition-all cursor-pointer flex-shrink-0"
            >
              <i className="ri-close-line" />
            </button>
          </div>
        </div>
        <div className="px-6 py-6 space-y-5">
          <div className="bg-[var(--color-surface-muted)] border border-[var(--color-surface-border)] rounded-xl p-5">
            <FaqAnswer text={faq.a} />
          </div>
          <div className="bg-gradient-to-r from-[var(--color-success)]/10 to-transparent border border-[var(--color-success)]/20 rounded-xl p-5 flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <div className="w-10 h-10 flex items-center justify-center bg-[var(--color-success)]/10 rounded-xl flex-shrink-0">
              <i className="ri-user-voice-line text-[var(--color-success)]" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-bold text-[var(--color-ink)] mb-0.5">Need a more detailed answer?</p>
              <p className="text-xs text-[var(--color-ink-muted)]">Book a free consultation — we&apos;ll walk through your specific situation.</p>
            </div>
            <Link to="/support-hub" onClick={onClose} className="flex items-center gap-2 bg-[var(--color-success)] hover:bg-[var(--color-success)] text-white text-xs font-semibold px-4 py-2.5 rounded-full transition-colors cursor-pointer whitespace-nowrap flex-shrink-0">
              Visit Support Hub <i className="ri-arrow-right-line" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Community Ask shortcut ────────────────────────────────────────────────────
function AskCommunityShortcut({ sectionLabel, tag }: { sectionLabel: string; tag: string }) {
  const navigate = useNavigate();
  const handleClick = () => {
    const params = new URLSearchParams({ modal: "ask", prefillTag: tag, prefillBody: `I have a question about ${sectionLabel}...` });
    navigate(`/community?${params.toString()}`);
  };
  return (
    <div className="mt-6 flex items-center gap-4 rounded-xl p-4 border bg-[var(--color-warning)]/10 border-[var(--color-warning)]/20">
      <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0 bg-[var(--color-warning)]/10">
        <i className="ri-question-answer-line text-base text-[var(--color-warning)]" />
      </div>
      <div className="flex-1">
        <p className="text-sm font-semibold text-[var(--color-ink)]">Still have a question about {sectionLabel}?</p>
        <p className="text-xs text-[var(--color-ink-muted)] mt-0.5">Ask the community — real members will answer.</p>
      </div>
      <button
        onClick={handleClick}
        className="flex items-center gap-1.5 bg-[var(--color-warning)]/100 text-white text-xs font-semibold px-4 py-2 rounded-full transition-opacity hover:opacity-80 cursor-pointer whitespace-nowrap flex-shrink-0"
      >
        Ask a Question <i className="ri-arrow-right-line" />
      </button>
    </div>
  );
}

// ── Category section component ────────────────────────────────────────────────
function CategorySection({ catId, faqs, onOpen }: {
  catId: string;
  faqs: typeof FAQS;
  onOpen: (faq: typeof FAQS[0]) => void;
}) {
  const cat = FAQ_CATEGORIES.find(c => c.id === catId);
  if (!cat || faqs.length === 0) return null;
  const color = CATEGORY_COLORS[catId] ?? "text-[var(--color-ink-muted)]";
  const bg = CATEGORY_BG[catId] ?? "bg-[var(--color-surface-muted)] border-[var(--color-surface-border)]";

  return (
    <section id={`cat-${catId}`} className="py-8 border-b border-[var(--color-surface-border)]">
      <div className="flex items-center gap-3 mb-5">
        <div className={`w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0 border ${bg}`}>
          <i className={`${cat.icon} text-base ${color}`} />
        </div>
        <div>
          <h2 className="text-xl font-black text-[var(--color-ink)]">{cat.label}</h2>
          <span className="text-xs text-[var(--color-ink-faint)]">{faqs.length} question{faqs.length !== 1 ? "s" : ""}</span>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {faqs.map((faq) => (
          <FaqCard key={faq.id} faq={faq} catLabel={cat.label} onOpen={() => onOpen(faq)} />
        ))}
      </div>
      <AskCommunityShortcut sectionLabel={cat.label} tag={cat.label} />
    </section>
  );
}

// ── Sidebar sections ──────────────────────────────────────────────────────────
const SIDEBAR_SECTIONS: LearnSidebarSection[] = [
  { id: "all", label: "All Questions", icon: "ri-question-line" },
  { id: "getting-started", label: "Getting Started", icon: "ri-seedling-line" },
  { id: "solar", label: "Solar", icon: "ri-sun-line" },
  { id: "battery", label: "Batteries", icon: "ri-battery-2-charge-line" },
  { id: "inverter", label: "Inverters", icon: "ri-plug-2-line" },
  { id: "wiring", label: "Wiring & Safety", icon: "ri-git-branch-line" },
  { id: "charging", label: "Charging Sources", icon: "ri-charging-pile-line" },
  { id: "monitoring", label: "Monitoring", icon: "ri-dashboard-line" },
  { id: "regulations", label: "Regulations", icon: "ri-shield-check-line" },
  { id: "costs", label: "Costs & Budgeting", icon: "ri-money-dollar-circle-line" },
  { id: "troubleshooting", label: "Troubleshooting", icon: "ri-tools-line" },
  { id: "marine", label: "Marine & Boating", icon: "ri-ship-2-line" },
  { id: "components", label: "Component Selection", icon: "ri-cpu-line" },
];

export default function FAQPage() {
  const [activeCategory, setActiveCategory] = useState("all");
  const [openFaq, setOpenFaq] = useState<typeof FAQS[0] | null>(null);
  const [search, setSearch] = useState("");
  const [readProgress, setReadProgress] = useState(0);
  const { registerHelp, clearHelp } = usePageHelp();

  useEffect(() => { registerHelp(FAQ_HELP, "var(--color-warning)"); return () => clearHelp(); }, [registerHelp, clearHelp]);

  // Schema.org FAQPage
  useEffect(() => {
    const schema = {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      "mainEntity": FAQS.map((faq) => ({
        "@type": "Question",
        "name": faq.q,
        "acceptedAnswer": { "@type": "Answer", "text": faq.a },
      })),
    };
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.id = "faq-schema";
    script.textContent = JSON.stringify(schema);
    const existing = document.getElementById("faq-schema");
    if (existing) existing.remove();
    document.head.appendChild(script);
    return () => { const el = document.getElementById("faq-schema"); if (el) el.remove(); };
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const progress = docHeight > 0 ? Math.min(100, Math.round((scrollTop / docHeight) * 100)) : 0;
      setReadProgress(progress);

      for (let i = FAQ_CATEGORIES.length - 1; i >= 0; i--) {
        const cat = FAQ_CATEGORIES[i];
        if (cat.id === "all") continue;
        const el = document.getElementById(`cat-${cat.id}`);
        if (el && el.getBoundingClientRect().top <= 150) {
          setActiveCategory(cat.id);
          saveLastSection({
            page: "/faq",
            pageLabel: "FAQ",
            sectionId: `cat-${cat.id}`,
            sectionLabel: cat.label,
          });
          return;
        }
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const filtered = FAQS.filter((faq) => {
    const matchCat = activeCategory === "all" || faq.category === activeCategory;
    const matchSearch =
      search === "" ||
      faq.q.toLowerCase().includes(search.toLowerCase()) ||
      faq.a.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch;
  });

  const getCatLabel = (catId: string) =>
    FAQ_CATEGORIES.find((c) => c.id === catId)?.label ?? catId;

  const handleSidebarFilter = (id: string) => {
    setActiveCategory(id);
    if (id === "all") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      const el = document.getElementById(`cat-${id}`);
      if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 100, behavior: "smooth" });
    }
  };

  const issuesByCategory = FAQ_CATEGORIES.filter(c => c.id !== "all").map(cat => ({
    catId: cat.id,
    faqs: filtered.filter(f => f.category === cat.id),
  })).filter(g => g.faqs.length > 0);

  const sidebarSectionsWithCounts: LearnSidebarSection[] = SIDEBAR_SECTIONS.map(s => ({
    ...s,
    count: s.id === "all" ? FAQS.length : FAQS.filter(f => f.category === s.id).length,
  }));

  const hero = (
    <div style={{ borderBottom: "1px solid var(--color-surface-border)" }}>
      <div className="max-w-6xl mx-auto px-4 md:px-6 py-8 md:py-10">
        <ContentHero
          breadcrumbs={[
            { label: "Learn", to: "/electrical-basics" },
            { label: "FAQ" },
          ]}
          title="Frequently Asked Questions"
          subtitle={`${FAQS.length} questions answered — from beginner basics to advanced system design, troubleshooting, marine, and component selection.`}
          badge={{ label: "Reference Guide", icon: "ri-question-answer-line", color: "var(--color-warning)" }}
        />

        {/* Progress bar */}
        <div className="mt-5 h-0.5 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
          <div className="h-full transition-all duration-200" style={{ width: `${readProgress}%`, background: "var(--color-warning)" }} />
        </div>
      </div>
    </div>
  );

  const sidebar = (
    <LearnSidebar
      sections={sidebarSectionsWithCounts}
      pageTitle="FAQ"
      readProgress={readProgress}
      activeFilter={activeCategory}
      onFilterChange={handleSidebarFilter}
      filters={[]}
    />
  );

  return (
    <PageShell
      seoTitle="Off-Grid Solar FAQ — 100 Questions Answered | DIY Off-Grid Advisor"
      seoDescription="100 frequently asked questions about off-grid solar — from beginner basics to advanced system design, troubleshooting, marine, and component selection."
      canonical="/faq"
      hero={hero}
      sidebar={sidebar}
      sidebarPosition="left"
      maxWidth="max-w-7xl"
      contentPadding="py-6"
    >
      <LearnContinueStrip currentPage="/faq" />

      <LearnSmartSearch
        value={search}
        onChange={setSearch}
        placeholder="Search questions — e.g. LiFePO4, inverter size, cable..."
        resultCount={search ? filtered.length : undefined}
        resultLabel="question"
        pageContext="FAQ covering off-grid solar: getting started, batteries, solar panels, inverters, wiring, charging, monitoring, regulations, costs, troubleshooting, marine, and component selection"
      />

      <RegionAwareLearnBanner contentType="measurements" />

      {/* Filter bar */}
      <div className="py-3 border-b border-[var(--color-surface-border)] mb-2 flex items-center justify-between flex-wrap gap-3">
        <p className="text-sm text-[var(--color-ink-muted)]">
          <span className="text-[var(--color-ink)] font-semibold">{filtered.length}</span> question{filtered.length !== 1 ? "s" : ""}
          {activeCategory !== "all" && ` in ${getCatLabel(activeCategory)}`}
        </p>
        {(search || activeCategory !== "all") && (
          <button
            onClick={() => { setSearch(""); setActiveCategory("all"); }}
            className="text-xs text-[var(--color-warning)] hover:text-[var(--color-warning)] cursor-pointer"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* FAQ content */}
      {filtered.length === 0 ? (
        <div className="text-center py-16">
          <div className="w-12 h-12 flex items-center justify-center bg-[var(--color-surface-muted)] rounded-xl mx-auto mb-4">
            <i className="ri-search-line text-[var(--color-ink-faint)] text-xl" />
          </div>
          <p className="text-[var(--color-ink-faint)] text-sm">No questions matching your search</p>
          <button onClick={() => { setSearch(""); setActiveCategory("all"); }} className="mt-3 text-xs text-[var(--color-warning)] hover:text-[var(--color-warning)] cursor-pointer">Clear filters</button>
        </div>
      ) : search ? (
        <div className="py-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filtered.map((faq) => (
              <FaqCard key={faq.id} faq={faq} catLabel={getCatLabel(faq.category)} onOpen={() => setOpenFaq(faq)} />
            ))}
          </div>
        </div>
      ) : activeCategory !== "all" ? (
        <div className="py-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filtered.map((faq) => (
              <FaqCard key={faq.id} faq={faq} catLabel={getCatLabel(faq.category)} onOpen={() => setOpenFaq(faq)} />
            ))}
          </div>
          {filtered.length > 0 && (
            <AskCommunityShortcut sectionLabel={getCatLabel(activeCategory)} tag={getCatLabel(activeCategory)} />
          )}
        </div>
      ) : (
        <div>
          {issuesByCategory.map(({ catId, faqs }) => (
            <CategorySection key={catId} catId={catId} faqs={faqs} onOpen={setOpenFaq} />
          ))}
        </div>
      )}

      {/* Section Feedback */}
      <div className="border-t border-[var(--color-surface-border)] pt-6 mb-2">
        <SectionFeedback page="faq" sectionId="all-faqs" sectionLabel="FAQ — All Questions" />
      </div>

      {/* Bottom links */}
      <div className="border-t border-[var(--color-surface-border)] pt-8">
        <p className="text-xs font-semibold text-[var(--color-ink-faint)] uppercase tracking-wider mb-4">Continue Learning</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {[
            { to: "/electrical-basics", icon: "ri-seedling-line", color: "text-[var(--color-success)]", bg: "bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]", hover: "hover:border-[color-mix(in_srgb,var(--color-success)_30%,transparent)]", label: "Electrical 101", sub: "Start from the basics" },
            { to: "/electrical-deep-dive", icon: "ri-microscope-line", color: "text-[var(--color-success)]", bg: "bg-[var(--color-success)]/10", hover: "hover:border-[var(--color-success)]/30", label: "Deep Dive", sub: "Advanced technical guide" },
            { to: "/troubleshooting", icon: "ri-tools-line", color: "text-[var(--color-danger)]", bg: "bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]", hover: "hover:border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)]", label: "Troubleshooting", sub: "Diagnose a problem" },
            { to: "/glossary", icon: "ri-file-list-3-line", color: "text-[var(--color-warning)]", bg: "bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]", hover: "hover:border-[color-mix(in_srgb,var(--color-warning)_30%,transparent)]", label: "Glossary", sub: "Look up any term" },
            { to: "/buyers-guide", icon: "ri-price-tag-3-line", color: "text-[var(--color-ink-muted)]", bg: "bg-[var(--color-surface-muted)]", hover: "hover:border-[var(--color-surface-border)]", label: "Buyer's Guide", sub: "What to actually buy" },
            { to: "/support-hub", icon: "ri-customer-service-2-line", color: "text-[var(--color-success)]", bg: "bg-[var(--color-success)]/10", hover: "hover:border-[var(--color-success)]/30", label: "Support Hub", sub: "Get help & diagnostics" },
            { to: "/community?modal=ask", icon: "ri-discuss-line", color: "text-[var(--color-build)]", bg: "bg-[var(--color-build)]/8", hover: "hover:border-[var(--color-build)]/30", label: "Ask the Community", sub: "Real builder experiences" },
          ].map((item) => (
            <Link key={item.to} to={item.to} className={`flex flex-col items-center gap-2.5 bg-[var(--color-card)] border border-[var(--color-surface-border)] ${item.hover} rounded-xl p-4 text-center transition-colors cursor-pointer group`}>
              <div className={`w-9 h-9 flex items-center justify-center ${item.bg} rounded-xl`}>
                <i className={`${item.icon} ${item.color}`} />
              </div>
              <div>
                <p className={`text-xs font-semibold text-[var(--color-ink-muted)] group-hover:${item.color} transition-colors`}>{item.label}</p>
                <p className="text-[10px] text-[var(--color-ink-faint)] mt-0.5">{item.sub}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* Suggest Content */}
      <div className="pt-6 pb-4 flex items-center justify-between border-t border-[var(--color-surface-border)] mt-6">
        <p className="text-xs text-[var(--color-ink-faint)]">A question missing from the FAQ?</p>
        <SuggestContentButton page="faq" />
      </div>

      {/* Related topics */}
      <RelatedTopics currentPage="faq" />

      {/* Open FAQ modal */}
      {openFaq && <FaqDetail faq={openFaq} catLabel={getCatLabel(openFaq.category)} onClose={() => setOpenFaq(null)} />}
    </PageShell>
  );
}