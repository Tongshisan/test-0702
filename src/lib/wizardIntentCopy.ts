/**
 * wizardIntentCopy — Intent-aware messaging for all 7 intents across all wizard steps
 *
 * Every step tells the user WHY this question matters for THEIR specific intent.
 * No generic copy. Everything is contextual to the path they chose at the triad.
 *
 * 7 Intents:
 *   Guest:     build_new_rig | plan_trip | get_help | upgrade_existing
 *   Member:    plan_from_scratch | already_have_gear | prebuilt_kit
 */

export type GuestIntent =
  | "build_new_rig"
  | "plan_trip"
  | "get_help"
  | "upgrade_existing";

export type MemberIntent =
  | "plan_from_scratch"
  | "already_have_gear"
  | "prebuilt_kit";

export type WizardIntent = GuestIntent | MemberIntent;

export interface IntentStepCopy {
  /** Step heading — the H2 title */
  title: string;
  /** Step subheading — the paragraph under the title */
  subtitle: string;
  /** Context card: one-line banner (bold, colored) */
  contextBanner: string;
  /** Context card: detailed explanation */
  contextDetail: string;
  /** Context card: trust line (small, bottom of card) */
  contextTrust: string;
  /** Next button CTA text (optional, falls back to "Next") */
  nextCta?: string;
  /** Starter coaching card title (optional, e.g. Loads step) */
  starterTitle?: string;
  /** Starter coaching card body (optional) */
  starterBody?: string;
}

/* ────────────────────────────────────────────────────────────────────────── */
/*  INTENT STEP COPY CONFIGURATION                                            */
/* ────────────────────────────────────────────────────────────────────────── */

export const INTENT_STEP_COPY: Record<
  WizardIntent,
  Partial<Record<string, IntentStepCopy>>
> = {
  /* ════════════════════════════════════════════════════════════════════════
     1. BUILD A NEW RIG  (guest, mode=plan)
     ════════════════════════════════════════════════════════════════════════ */
  build_new_rig: {
    location: {
      title: "Where will you travel?",
      subtitle:
        "Your latitude is the #1 factor in solar sizing. A rig built for Queensland won't survive a Scottish winter.",
      contextBanner:
        "Your location drives every number in your power system",
      contextDetail:
        "Sun hours, temperature derating, and even the best panel tilt all come from where you are. This single answer changes your battery, solar, and autonomy estimates. It also feeds into your rig profile so every tool on the platform gives you region-smart advice.",
      contextTrust:
        "Saved to your rig profile — used across solar forecasts, trip planning, and Watt AI",
    },
    seasonLifestyle: {
      title: "When do you travel?",
      subtitle:
        "Pick every season you camp in, then how long you stay. We size for the worst combination so you're covered year-round.",
      contextBanner:
        "A rig sized for summer weekends will die in winter full-time",
      contextDetail:
        "Summer gives you max solar but cooling loads spike. Winter has short days and heater drain. By picking every season and your longest trip type in each, we size your battery for the worst-case scenario — so you never get caught short.",
      contextTrust:
        "Your seasonal profile powers automatic derating and trip forecasts",
    },
    rigType: {
      title: "What rig are you building?",
      subtitle:
        "Voltage, pre-selected loads, and typical sizing all change based on your build type.",
      contextBanner:
        "Your rig type sets every default in your permanent profile",
      contextDetail:
        "Battery voltage, pre-selected loads, typical solar sizing, and even the language we use — all chosen based on what you select here. A van needs 12V and compact loads. A cabin needs 24V and household appliances. You can change anything later, but starting with the right rig saves you a lot of tweaking.",
      contextTrust:
        "Saved to your rig profile — used across all wizard paths",
    },
    loads: {
      title: "What do you want to power?",
      subtitle:
        "Your loads become your permanent daily energy profile. Tap to add or remove — rough guesses are fine, you'll refine later.",
      contextBanner:
        "Your loads drive every number in your power system",
      contextDetail:
        "Every appliance you add changes your battery size, solar wattage, and inverter rating. We handle duty cycles (fridge cycling on/off), inverter overhead, and seasonal derating automatically. Start with what you think you'll run — you'll fine-tune actual hours once your rig is saved.",
      contextTrust:
        "Saved to your rig profile — used for solar forecasting and trip planning",
      starterTitle: "Start with common builder loads",
      starterBody: "We've pre-selected what most members run. Tap appliances to add or remove — your preview updates instantly.",
    },
    components: {
      title: "Your starting point",
      subtitle:
        "Here's what most members start with for this rig type. Tap any value to adjust it before we size everything.",
      contextBanner:
        "This sets your baseline for the full sizing calculation",
      contextDetail:
        "You can always change this later in your full rig profile. For now, this gives us a realistic starting point so the load matching and gap analysis are accurate from day one.",
      contextTrust:
        "Editable anytime in your rig hub after saving",
      nextCta: "Size my rig",
    },
    confirmName: {
      title: "Your rig is sized!",
      subtitle: "Review your headline numbers and give it a name.",
      contextBanner: "Free account unlocks the full picture",
      contextDetail:
        "Your preview shows the headline sizing. A free account unlocks exact component models, cable and fuse sizes, trip planner integration, Watt AI that knows your exact setup, community comparison, and what-if scenario testing.",
      contextTrust:
        "No credit card required — your preview data carries over instantly",
      nextCta: "Save my rig — free account",
    },
  },

  /* ════════════════════════════════════════════════════════════════════════
     2. PLAN A TRIP  (guest, mode=plan)
     ════════════════════════════════════════════════════════════════════════ */
  plan_trip: {
    location: {
      title: "Where are you going?",
      subtitle:
        "Destination sun hours tell us how long you can stay off-grid. Pick where you're heading — or where you travel most often.",
      contextBanner:
        "A trip to the tropics in summer needs very different planning than a winter mountain run",
      contextDetail:
        "We need your destination's real sun hours to calculate your power budget. A summer beach trip might give you 6+ hours of sun. A winter mountain trip might give you 2. That difference changes whether you can last 2 days or 5 days between charges.",
      contextTrust:
        "Location feeds into your trip planner and autonomy forecasts",
    },
    seasonLifestyle: {
      title: "When is your trip?",
      subtitle:
        "Season determines sun hours at your destination. A winter trip needs very different planning than summer.",
      contextBanner:
        "Winter trips have 30–50% less solar than summer",
      contextDetail:
        "If you're planning a winter trip, we factor in shorter days, lower sun angles, and heavier heating loads. If it's summer, we account for peak cooling demand. The season sets your realistic power budget for this specific trip.",
      contextTrust:
        "Trip season drives your power budget and stop-length recommendations",
    },
    rigType: {
      title: "What are you driving?",
      subtitle:
        "We need to know your rig type to check its capacity against your trip's energy demands.",
      contextBanner:
        "Your rig's physical capacity determines how far you can go",
      contextDetail:
        "A motorhome has space for a big battery bank and roof for lots of solar. A rooftop tent rig has neither. Your rig type sets the baseline capacity we use when forecasting how long you can stay off-grid at each destination.",
      contextTrust:
        "Saved to your rig profile — all trip calculations use this baseline",
    },
    loads: {
      title: "What will you need on this trip?",
      subtitle:
        "We factor in everything from fridge duty cycles to inverter overhead. More accurate = better trip forecast.",
      contextBanner:
        "These loads power your trip's energy budget",
      contextDetail:
        "Every appliance you select gets multiplied by realistic daily hours and duty cycles. The total tells us how many days you can stay off-grid at each stop. Overestimate and you'll cut trips short. Underestimate and you'll be fine — but we want accuracy.",
      contextTrust:
        "Trip-mode loads are saved separately — your base profile stays untouched",
      starterTitle: "Travel essentials pre-selected",
      starterBody: "We've ticked the stuff most people actually use on the road. Add anything else you're bringing — the trip forecast updates instantly.",
    },
    components: {
      title: "Your rig's capacity",
      subtitle:
        "This is what your system can deliver. We'll compare it against your trip's energy needs.",
      contextBanner:
        "If your battery + solar can't cover the trip, we'll flag it before you leave",
      contextDetail:
        "We start with typical sizing for your rig type. Adjust battery, solar, or inverter if you already know your specs. If your capacity is too low for the trip duration, we'll warn you and suggest what to upgrade before you hit the road.",
      contextTrust:
        "Trip viability checks use these numbers for every destination",
      nextCta: "Check my trip",
    },
    confirmName: {
      title: "Your trip check is ready!",
      subtitle:
        "Review your power budget and how long you can stay off-grid.",
      contextBanner: "Free account unlocks trip planning tools",
      contextDetail:
        "Your preview shows the headline power budget. A free account unlocks the full trip planner with route-aware stop recommendations, campsite matching, weather-integrated autonomy forecasts, and Watt AI that knows your exact setup.",
      contextTrust:
        "No credit card required — your trip preview carries over instantly",
      nextCta: "Save & plan my trip — free account",
    },
  },

  /* ════════════════════════════════════════════════════════════════════════
     3. GET HELP  (guest, mode=plan)
     ════════════════════════════════════════════════════════════════════════ */
  get_help: {
    location: {
      title: "Where are you based?",
      subtitle:
        "Local climate changes the diagnosis. Same problem, completely different root cause in different regions.",
      contextBanner:
        "'Battery dies overnight' means different things in Queensland vs. Scotland",
      contextDetail:
        "In tropical regions, overnight drain usually means your fridge is working too hard or your solar isn't keeping up with AC loads. In northern Europe, it's usually insufficient solar for the season or a heater drawing too much. Your location tells Watt which diagnosis path to take first.",
      contextTrust:
        "Watt uses your region to prioritise the most likely causes",
    },
    seasonLifestyle: {
      title: "When is the problem happening?",
      subtitle:
        "Seasonal changes often trigger electrical issues. Winter = shorter days + heater drain. Summer = peak loads.",
      contextBanner:
        "Season is the #1 clue for most electrical issues",
      contextDetail:
        "Winter problems are usually solar shortfall or heater overload. Summer problems are usually AC loads exceeding capacity or overheating components. Shoulder-season problems are often battery degradation showing up in marginal conditions. Tell us the season and Watt narrows the cause fast.",
      contextTrust:
        "Watt cross-references your season with our fault pattern database",
    },
    rigType: {
      title: "What rig needs help?",
      subtitle:
        "Watt asks completely different questions for a van vs. a boat vs. a cabin. Let's get the right context.",
      contextBanner:
        "Rig-specific troubleshooting gets you accurate answers faster",
      contextDetail:
        "A narrowboat's 230V shore power setup is completely different from a van's 12V DC system. Watt knows that and skips irrelevant questions. Your rig type means Watt asks the right follow-ups and gets to the fix faster — usually in 2-3 questions instead of 10.",
      contextTrust:
        "Watt's diagnostic tree adapts to your rig type automatically",
    },
    loads: {
      title: "What runs on your rig?",
      subtitle:
        "A 'battery drains overnight' complaint means completely different things with vs. without a fridge. Let's narrow it down.",
      contextBanner:
        "Knowing what's on your rig helps Watt diagnose in 2–3 questions",
      contextDetail:
        "We've pre-selected the minimal essentials — fridge, lights, phone. Add anything else that's relevant to your problem. If your inverter trips when the kettle runs, Watt needs to know you have a kettle. If your battery dies overnight and you have a diesel heater, that's the first thing Watt checks.",
      contextTrust:
        "Watt uses your load profile to calculate realistic drain scenarios",
      starterTitle: "Essentials pre-selected for diagnosis",
      starterBody: "Add anything relevant to your issue. If your inverter trips when the kettle runs, Watt needs to know you have a kettle.",
    },
    components: {
      title: "What do you currently have?",
      subtitle:
        "Knowing your battery, solar, and inverter helps Watt spot the issue faster. Tap any value to adjust.",
      contextBanner:
        "Watt calculates whether your setup can realistically support your loads",
      contextDetail:
        "If you have a 100Ah battery but your loads need 150Ah/day, Watt knows the problem before asking another question. If your panels are undersized for your region, that's flagged immediately. The more accurate your setup, the faster the diagnosis.",
      contextTrust:
        "Watt runs 40+ compatibility rules against your setup instantly",
      nextCta: "Ask Watt",
    },
    confirmName: {
      title: "Here's what we found",
      subtitle:
        "Your setup analysis is ready. Create a free account and Watt can give you targeted troubleshooting.",
      contextBanner: "Free account unlocks Watt AI for your exact setup",
      contextDetail:
        "Your preview shows the compatibility check and likely causes. A free account unlocks Watt AI that remembers your exact setup, gives targeted step-by-step fixes, and connects you with community members who have the same rig and solved the same problem.",
      contextTrust:
        "No credit card required — your diagnostic context carries over instantly",
      nextCta: "Get help from Watt — free account",
    },
  },

  /* ════════════════════════════════════════════════════════════════════════
     4. UPGRADE EXISTING  (guest, mode=gear)
     ════════════════════════════════════════════════════════════════════════ */
  upgrade_existing: {
    location: {
      title: "Where do you travel?",
      subtitle:
        "Sun hours tell us what your current panels actually produce — and whether adding more panels is even the right move.",
      contextBanner:
        "In high-sun regions, your problem is usually battery size. In low-sun regions, you need more panels.",
      contextDetail:
        "If you're in Arizona with 6+ sun hours, your solar is probably fine and your battery is the bottleneck. If you're in Scotland with 2.8 sun hours, you likely need more panels before a bigger battery helps. Location decides which upgrade gives you the biggest improvement for the least money.",
      contextTrust:
        "Upgrade priority is ranked by regional solar yield",
    },
    seasonLifestyle: {
      title: "When do you use your rig?",
      subtitle:
        "Your worst season + longest trip is your real bottleneck. That's what we size upgrades for.",
      contextBanner:
        "If your battery drains during your longest winter trip, that's your real gap",
      contextDetail:
        "Most people upgrade based on summer use, then get disappointed in winter. We look at your longest trip type in your worst season — usually a week-long winter trip — and size upgrades so you never hit that wall again. That's the smart way to spend money.",
      contextTrust:
        "Upgrade sizing uses your worst-case season, not your best",
    },
    rigType: {
      title: "What rig are you upgrading?",
      subtitle:
        "A skoolie can fit 800W of solar. A rooftop tent can't. We filter upgrades to what's actually possible.",
      contextBanner:
        "Your rig type tells us physical limits — roof space, weight, battery bay size",
      contextDetail:
        "There's no point recommending 400W of panels if your roof only fits 200W. Or a 300Ah battery if your battery box maxes at 200Ah. Your rig type filters our upgrade suggestions to what's physically possible, so you don't waste time on options that won't fit.",
      contextTrust:
        "Upgrade suggestions are filtered by rig-type constraints",
    },
    loads: {
      title: "What do you currently run?",
      subtitle:
        "We'll compare your loads against your current battery and solar, then flag what's actually draining you.",
      contextBanner:
        "Most 'battery problems' are actually load problems in disguise",
      contextDetail:
        "People add appliances over time and forget to recalculate. That air fryer you added last month might be the real reason your battery dies now. We compare your total load profile against your current setup and show exactly where the gap is — and the smartest way to close it.",
      contextTrust:
        "Load-vs-setup gap analysis shows the exact upgrade needed",
      starterTitle: "Add everything you run now",
      starterBody: "That air fryer you added last month might be the real reason your battery dies. We compare your total loads against your setup to find the gap.",
    },
    components: {
      title: "What do you already have?",
      subtitle:
        "Log your battery, panels, inverter, DC-DC — then we'll check compatibility and fill in the gaps.",
      contextBanner:
        "We'll spot mismatches like a 50A MPPT trying to handle 600W of panels",
      contextDetail:
        "Common issues we catch: MPPT too small for panel wattage, battery voltage mismatch, inverter undersized for your AC loads, DC-DC charging faster than your battery likes. We check 40+ compatibility rules and show you exactly what's wrong and what to swap.",
      contextTrust:
        "Compatibility alerts are instant — no guessing required",
      nextCta: "Check my upgrade gaps",
    },
    confirmName: {
      title: "Your upgrade plan is ready",
      subtitle:
        "Review your current setup vs. what you actually need.",
      contextBanner: "Free account unlocks exact upgrade recommendations",
      contextDetail:
        "Your preview shows the gap analysis. A free account unlocks exact part recommendations with model numbers, compatibility checks, upgrade sequence (what to do first, second, third), cost estimates, and community reviews from members with the same rig.",
      contextTrust:
        "No credit card required — your upgrade plan carries over instantly",
      nextCta: "Save my upgrade plan — free account",
    },
  },

  /* ════════════════════════════════════════════════════════════════════════
     5. PLAN FROM SCRATCH  (member, mode=plan)
     ════════════════════════════════════════════════════════════════════════ */
  plan_from_scratch: {
    location: {
      title: "Where will you travel?",
      subtitle:
        "Your latitude is the #1 factor in solar sizing. A rig built for Queensland won't survive a Scottish winter.",
      contextBanner:
        "Your location drives every number in your power system",
      contextDetail:
        "Sun hours, temperature derating, and even the best panel tilt all come from where you are. This single answer changes your battery, solar, and autonomy estimates. It feeds into your rig profile so every platform tool gives you region-smart advice.",
      contextTrust:
        "Saved to your rig profile — used across solar forecasts, trip planning, and Watt AI",
    },
    seasonLifestyle: {
      title: "When do you travel?",
      subtitle:
        "Pick every season you camp in, then how long you stay. We size for the worst combination so you're covered year-round.",
      contextBanner:
        "A rig sized for summer weekends will die in winter full-time",
      contextDetail:
        "Summer gives you max solar but cooling loads spike. Winter has short days and heater drain. By picking every season and your longest trip type in each, we size your battery for the worst-case scenario — so you never get caught short.",
      contextTrust:
        "Your seasonal profile powers automatic derating and trip forecasts",
    },
    rigType: {
      title: "What rig are you setting up?",
      subtitle:
        "Voltage, pre-selected loads, and typical sizing all change based on your build type.",
      contextBanner:
        "Your rig type sets every default in your permanent profile",
      contextDetail:
        "Battery voltage, pre-selected loads, typical solar sizing, and even the terminology we use — all chosen based on what you select here. You can change anything later in your rig hub, but starting with the right rig saves you a lot of tweaking.",
      contextTrust:
        "Saved to your rig profile — used across all platform tools",
    },
    loads: {
      title: "What do you want to power?",
      subtitle:
        "Your loads become your permanent daily energy profile. Tap to add or remove — rough guesses are fine, you'll refine later.",
      contextBanner:
        "Your loads drive every number in your power system",
      contextDetail:
        "Every appliance you add changes your battery size, solar wattage, and inverter rating. We handle duty cycles, inverter overhead, and seasonal derating automatically. Start with what you think you'll run — you'll fine-tune actual hours in your rig hub.",
      contextTrust:
        "Saved to your rig profile — used for solar forecasting and trip planning",
      starterTitle: "Start with common builder loads",
      starterBody: "We've pre-selected what most builders run for this rig type and region. Tap to adjust — you'll fine-tune hours after saving.",
    },
    components: {
      title: "Your starting point",
      subtitle:
        "Here's what most members start with for this rig type. Tap any value to adjust it before we size everything.",
      contextBanner:
        "This sets your baseline for the full sizing calculation",
      contextDetail:
        "You can always change this later in your rig hub. For now, this gives us a realistic starting point so the load matching and component recommendations are accurate from day one.",
      contextTrust:
        "Editable anytime in your rig hub after saving",
      nextCta: "Size my rig",
    },
    confirmName: {
      title: "Your rig is ready",
      subtitle: "Review your full system sizing, seasonal analysis, and next steps.",
      contextBanner: "Full system analysis with community comparison",
      contextDetail:
        "You get the complete picture: system flow diagram, seasonal load analysis, worst-month sizing, component recommendations, community comparison, and what-if scenarios. All saved to your rig hub for ongoing refinement.",
      contextTrust: "All data saved to your rig hub — accessible anytime",
      nextCta: "Create my rig",
    },
  },

  /* ════════════════════════════════════════════════════════════════════════
     6. I ALREADY HAVE GEAR  (member, mode=gear)
     ════════════════════════════════════════════════════════════════════════ */
  already_have_gear: {
    location: {
      title: "Where do you travel?",
      subtitle:
        "Sun hours determine if your existing panels are enough, or if you need more to cover your loads.",
      contextBanner:
        "Your location tells us if your current solar is undersized or oversized",
      contextDetail:
        "In high-sun regions, your existing panels might actually be fine and the issue is battery capacity or load management. In low-sun regions, even a big panel array might not harvest enough. Location is the baseline for every compatibility check we run.",
      contextTrust:
        "Solar yield calculations use your region's real sun-hour data",
    },
    seasonLifestyle: {
      title: "When do you travel?",
      subtitle:
        "If your battery drains during your longest trip in the worst season, that's your real gap.",
      contextBanner:
        "We size compatibility checks for your worst-case season",
      contextDetail:
        "Your gear might handle summer weekends fine but struggle on winter week-long trips. By knowing your actual travel pattern, we check whether your existing setup can cover your longest trip in your worst season — the true test of off-grid readiness.",
      contextTrust:
        "Seasonal analysis flags which months push your gear hardest",
    },
    rigType: {
      title: "What rig do you have?",
      subtitle:
        "Your rig type sets realistic baselines for what components you probably have and what's physically possible.",
      contextBanner:
        "Rig type filters our compatibility checks to what's realistic",
      contextDetail:
        "A 4WD ute can't fit a 400Ah battery. A skoolie can. Your rig type tells us the physical constraints so our compatibility alerts are realistic — we won't flag a battery as 'too big' if it actually fits your build.",
      contextTrust:
        "Compatibility rules adapt to your rig type automatically",
    },
    loads: {
      title: "What do you run?",
      subtitle:
        "Tell us your loads so we can check if your existing gear can actually handle them.",
      contextBanner:
        "Load-vs-gear matching is the core of our compatibility check",
      contextDetail:
        "We add up your daily Wh requirement and compare it to what your logged battery, solar, and charging can actually deliver. If your loads exceed your gear's capacity, we show exactly by how much and which upgrade closes the gap smartest.",
      contextTrust:
        "Daily Wh is calculated with realistic duty cycles and inverter overhead",
      starterTitle: "Be honest about your actual usage",
      starterBody: "Many people underestimate their real loads. We need accurate numbers to check if your existing gear can actually handle them.",
    },
    components: {
      title: "Log your gear",
      subtitle:
        "Search our database or enter manually. We'll check compatibility and fill gaps.",
      contextBanner:
        "We check 40+ compatibility rules against your logged components",
      contextDetail:
        "Voltage mismatches, undersized MPPTs, inverter overloads, charging rates too high for your battery chemistry — we catch all of it. Log every component you have and we give you a complete compatibility report plus upgrade suggestions for anything that's missing or mismatched.",
      contextTrust:
        "Brand and model details unlock part-specific compatibility alerts",
      nextCta: "Check compatibility",
    },
    confirmName: {
      title: "Your gear check is complete",
      subtitle:
        "Review your compatibility report and upgrade suggestions.",
      contextBanner: "Full compatibility report with upgrade roadmap",
      contextDetail:
        "You get the complete analysis: what's working, what's mismatched, what's missing, and a prioritised upgrade roadmap. Everything is saved to your rig hub so you can track upgrades over time and share your build with the community.",
      contextTrust: "All data saved to your rig hub — update as you upgrade",
      nextCta: "Save to my rig hub",
    },
  },

  /* ════════════════════════════════════════════════════════════════════════
     7. PRE-BUILT KIT  (member, mode=prebuilt)
     ════════════════════════════════════════════════════════════════════════ */
  prebuilt_kit: {
    location: {
      title: "Where will you use this rig?",
      subtitle:
        "Your region affects which factory specs need tweaking — AC units for hot climates, heating for cold ones.",
      contextBanner:
        "Factory specs are built for 'average' use — your region might need adjustments",
      contextDetail:
        "Manufacturers size their standard battery and solar for moderate climates. If you're in tropical Queensland, you might need more cooling capacity. If you're in the Scottish Highlands, you need more heating and battery for short winter days. Your location tells us which factory specs to question first.",
      contextTrust:
        "Region-specific factory spec recommendations based on 2000+ member rigs",
    },
    seasonLifestyle: {
      title: "When will you use it?",
      subtitle:
        "Factory specs assume average use. Your actual seasons and trip length might need bigger battery or more solar.",
      contextBanner:
        "A factory spec sized for weekend summer use will struggle in winter full-time",
      contextDetail:
        "Most factory specs assume 2-day weekend trips in mild weather. If you're planning week-long winter trips, you likely need a bigger battery bank. If you're full-time, you probably need more solar. We compare the factory spec against your actual lifestyle and flag any gaps.",
      contextTrust:
        "Lifestyle gap analysis shows where factory specs fall short",
    },
    rigType: {
      title: "What type of prebuilt?",
      subtitle:
        "We show brands and models that match your rig category, filtered to your region.",
      contextBanner:
        "Brands are filtered by region — no Australian-only brands shown to UK buyers",
      contextDetail:
        "Different brands dominate different markets. Jayco and Bushwakka are popular in Australia. Bailey and Swift are common in the UK. We filter the brand list to what's actually available and serviced in your region, so you don't waste time on rigs you can't buy or get parts for.",
      contextTrust:
        "Brand availability is verified against regional dealer networks",
    },
    brand: {
      title: "Pick your manufacturer",
      subtitle:
        "Showing brands available in your region. Pick one to see their known models.",
      contextBanner:
        "Regional filtering means you only see brands you can actually buy and service",
      contextDetail:
        "Each brand has different regional availability, warranty networks, and factory spec accuracy. We prioritise brands with strong dealer networks in your region and verified factory specs from community member submissions.",
      contextTrust:
        "Brand recommendations ranked by regional availability and spec accuracy",
    },
    model: {
      title: "Pick your model",
      subtitle:
        "We'll show the known factory electrical spec for confirmation. Pick the closest match.",
      contextBanner:
        "Factory specs are crowd-verified by community members who own these rigs",
      contextDetail:
        "Our database combines manufacturer datasheets with real-world measurements from community members. If 20 owners report that the factory battery is actually 100Ah not 120Ah, we show the real number. You can still edit anything that doesn't match your exact unit.",
      contextTrust:
        "Specs are community-verified and updated monthly",
    },
    confirmSpec: {
      title: "Confirm factory spec",
      subtitle:
        "Tap any item to edit if yours is different from the factory default.",
      contextBanner:
        "Factory specs are a starting point — your actual unit might differ",
      contextDetail:
        "Manufacturers sometimes change specs mid-year or offer options. Dealers sometimes upgrade batteries before sale. If your unit has a different battery, more panels, or an added inverter, tap the row and adjust it. We size everything based on YOUR actual spec, not the brochure.",
      contextTrust:
        "Every field is editable — nothing is locked to factory defaults",
    },
    loads: {
      title: "Confirm your loads",
      subtitle:
        "Factory specs include default loads. Adjust these to match what you'll actually run.",
      contextBanner:
        "Factory load assumptions might not match your actual lifestyle",
      contextDetail:
        "Manufacturers assume typical use: fridge, lights, phone, maybe a TV. If you work remotely with a laptop 6 hours a day, or you can't live without your air fryer, add those here. We recalculate the sizing based on YOUR loads, not the factory's guess.",
      contextTrust:
        "Load adjustments instantly update battery and solar recommendations",
      starterTitle: "Factory defaults loaded — adjust for reality",
      starterBody: "Manufacturers assume typical use. If you work remotely or can't live without your air fryer, add those here.",
    },
    confirmName: {
      title: "Your prebuilt spec is imported",
      subtitle:
        "Review your full system analysis with factory spec adjustments.",
      contextBanner: "Full system analysis with factory-to-reality adjustments",
      contextDetail:
        "You get the complete picture: factory spec summary, your adjustments, load-matched sizing, seasonal analysis, and a gap report showing where the factory spec meets your needs and where it falls short. All saved to your rig hub for tracking.",
      contextTrust: "All data saved to your rig hub — update as you modify the rig",
      nextCta: "Import to my rig hub",
    },
  },
};

/* ────────────────────────────────────────────────────────────────────────── */
/*  HELPER: Get copy for a specific intent + step                             */
/* ────────────────────────────────────────────────────────────────────────── */

export function getIntentStepCopy(
  intent: WizardIntent | null,
  step: string,
): IntentStepCopy | null {
  if (!intent) return null;
  const copy = INTENT_STEP_COPY[intent]?.[step];
  if (!copy) return null;
  return copy;
}

/** Fallback helper: returns copy if available, otherwise returns the provided defaults */
export function useIntentCopy(
  intent: WizardIntent | null,
  step: string,
  defaults: IntentStepCopy,
): IntentStepCopy {
  const copy = getIntentStepCopy(intent, step);
  if (!copy) return defaults;
  return {
    title: copy.title ?? defaults.title,
    subtitle: copy.subtitle ?? defaults.subtitle,
    contextBanner: copy.contextBanner ?? defaults.contextBanner,
    contextDetail: copy.contextDetail ?? defaults.contextDetail,
    contextTrust: copy.contextTrust ?? defaults.contextTrust,
    nextCta: copy.nextCta ?? defaults.nextCta,
    starterTitle: copy.starterTitle ?? defaults.starterTitle,
    starterBody: copy.starterBody ?? defaults.starterBody,
  };
}