import { useState, useCallback, useEffect, useMemo } from "react";
import PageHelpDrawer, { type PageHelpContent } from "@/components/feature/PageHelpDrawer";
import type { WizardShellStep } from "./WizardShell";

// ── Dynamic per-step help content generator ─────────────────────────────────

export interface WizardHelpContext {
  regionLabel?: string;
  systemType?: string;
  seasonCount?: number;
  loadCount?: number;
  activeSeasonLabel?: string;
  worstCasePsh?: number;
  autonomyDays?: number;
  lifestyleLabel?: string;
  /** Total daily Wh in the worst-case season (derived from active loads + edits) */
  totalDailyWh?: number;
  /** Peak concurrent wattage across all active loads */
  peakLoadWatts?: number;
  /** Computed battery Ah for the worst-case scenario */
  batteryAh?: number;
  /** Computed real-world solar Watts */
  solarW?: number;
  /** Peak discharge current in Amps (peakWatts / voltage) */
  maxDischargeA?: number;
  /** System voltage (12V / 24V) */
  voltage?: number;
  /** Real-world system efficiency as a decimal (0.45–0.90) */
  systemEfficiency?: number;
  /** Actual worst-case peak sun hours used for solar sizing */
  sunHours?: number;
  /** Name of the single biggest load by Wh/day */
  biggestLoadName?: string;
  /** Wh/day of the single biggest load */
  biggestLoadWh?: number;
}

export const WIZARD_HELP_CONTENT = (
  step: WizardShellStep,
  ctx: WizardHelpContext = {}
): PageHelpContent => {
  const region = ctx.regionLabel ?? "your region";
  const rig = ctx.systemType ? ctx.systemType.replace(/_/g, " ") : "rig";
  const loads = ctx.loadCount ?? 0;
  const psh = ctx.worstCasePsh ?? 5;
  const autoDays = ctx.autonomyDays ?? 2;
  const lifeLabel = ctx.lifestyleLabel ?? "weekend trips";
  const totalWh = ctx.totalDailyWh ?? 0;
  const peakW = ctx.peakLoadWatts ?? 0;
  const volts = ctx.voltage ?? 12;
  const batAh = ctx.batteryAh ?? 0;
  const solW = ctx.solarW ?? 0;

  const totalWhRounded = Math.round(totalWh);
  const peakWRounded = Math.round(peakW);

  switch (step) {
    /* ──────────────────────────────── triad ────────────────────────────── */
    case "triad":
      return {
        title: "Choose your path",
        subtitle: "Wizard — Step 0",
        icon: "ri-road-map-line",
        color: "#6b9a5e",
        overview:
          "This is just triage. We\u2019re figuring out which wizard path you land on. Pick the option closest to your actual situation \u2014 don\u2019t overthink it. You can change everything later.",
        steps: [
          {
            num: "1",
            icon: "ri-question-line",
            title: "Be honest about what you have",
            desc: "\u201CNothing yet\u201D if you\u2019re starting from scratch. \u201CSome gear\u201D if you\u2019ve already bought a few things. \u201CFactory-built\u201D if it came from a manufacturer. Don\u2019t pretend you have more than you do \u2014 the wizard adjusts based on this.",
          },
          {
            num: "2",
            icon: "ri-focus-3-line",
            title: "Pick your actual goal",
            desc: "Designing a new build? Auditing gear you already own? Verifying a factory spec? Each path shows different steps. If you\u2019re just curious, pick \u201Cdesign\u201D \u2014 that\u2019s the full experience.",
          },
          {
            num: "3",
            icon: "ri-play-line",
            title: "You\u2019ll land in the right flow",
            desc: "Hit start and you\u2019re in. The wizard remembers your starting point and only shows relevant steps. You won\u2019t see prebuilt stuff if you chose scratch-build, and vice versa.",
          },
        ],
        tips: [
          {
            icon: "ri-lightbulb-line",
            text: "\u201CDesign from scratch\u201D means the wizard recommends everything for you. If you already own a battery, solar panel, or inverter, pick \u201CSome gear\u201D or \u201CFactory-built\u201D \u2014 you\u2019ll get the component step where you can add your existing equipment.",
            type: "success",
          },
        ],
      };

    /* ──────────────────────────── location ─────────────────────────────── */
    case "location":
      return {
        title: "Pick your worst-case location",
        subtitle: "Wizard — Location Step",
        icon: "ri-map-pin-line",
        color: "#5a7a96",
        overview:
          `This is where beginners make their first expensive mistake. You need to pick the place with the WORST sun \u2014 not where you camp most, not your dream destination. If you split time between ${region}\u2019s sunny north and cloudy south, pick the cloudy one. We size for the hardest day, because that\u2019s when your rig actually fails. Nobody ever complained about having too much solar on a sunny day.`,
        steps: [
          {
            num: "1",
            icon: "ri-global-line",
            title: "Find the cloudiest place you camp",
            desc: `Browse the region cards. Each shows peak sun hours (PSH) \u2014 the usable solar energy per day. ${region} might show 5.5h/day now, but if you also camp somewhere with 3.2h/day, pick that one. The difference between 3h and 5h doubles your panel requirement.`,
          },
          {
            num: "2",
            icon: "ri-sun-line",
            title: "Understand what PSH actually means",
            desc: "PSH is NOT how many hours the sun is up. It accounts for cloud cover, sun angle, and atmospheric diffusion. Even in summer, most places only get 4\u20136 PSH. Winter in high latitudes? You\u2019re looking at 1\u20133 PSH. That\u2019s why winter rigs need 2-3x more solar than summer rigs.",
          },
          {
            num: "3",
            icon: "ri-arrow-right-line",
            title: "Check the climate zone data",
            desc: "After selecting a region, the climate zone banner shows ERA5 satellite data for every season. If winter shows 1.8h PSH and you\u2019re planning a winter trip, that number is going to drive everything downstream \u2014 battery size, panel count, and whether you even need a DC-DC charger backup.",
          },
        ],
        tips: [
          {
            icon: "ri-error-warning-line",
            text: "The number one sizing mistake: picking your summer camping spot then wondering why the rig dies in winter. If you camp in multiple regions, ALWAYS pick the one with the lowest PSH. Size for the worst, enjoy the best.",
            type: "warning",
          },
          {
            icon: "ri-information-line",
            text: "PSH of 3.0 means a 100W panel produces roughly 300Wh per day in real conditions. At 5.0 PSH, that same panel produces ~500Wh. The gap is massive \u2014 this single number changes your entire system cost.",
            type: "info",
          },
          {
            icon: "ri-lightbulb-line",
            text: "Can\u2019t find your exact spot? Pick the closest region. The climate zone banner adapts using real satellite data for your coordinates. Even \u201CSomewhere else\u201D gets ERA5 data based on your climate zone.",
            type: "success",
          },
        ],
        relatedLinks: [
          {
            label: "How solar sizing works",
            to: "/learn-hub",
            icon: "ri-book-open-line",
          },
        ],
      };

    /* ──────────────────── season (standalone) ──────────────────────────── */
    case "season":
      return {
        title: "When do you actually travel?",
        subtitle: "Wizard — Season Step",
        icon: "ri-calendar-line",
        color: "#c8860a",
        overview:
          `Be honest about your travel seasons. If you\u2019re summer-only, don\u2019t tick winter \u201Cjust in case\u201D \u2014 you\u2019ll end up with a battery twice the size you need and panels you\u2019ll never use. But if you do ANY winter camping at all, even one trip, tick it. One freezing weekend with a dead battery at 3am teaches this lesson the hard way \u2014 and it\u2019s a lesson you only need to learn once.`,
        steps: [
          {
            num: "1",
            icon: "ri-checkbox-multiple-line",
            title: "Tick every season you camp in",
            desc: "Each season gets different load defaults. Winter adds the diesel heater and more lighting. Summer adds fans. Spring/autumn sit in the middle. If you camp across all four, sign up for per-season load profiles.",
          },
          {
            num: "2",
            icon: "ri-time-line",
            title: "Trip length drives battery sizing",
            desc: "A weekend warrior who plugs in at home needs 1 day of autonomy. A week-long trip with no shore power needs 2\u20133 days. Full-time off-grid? You need 3\u20134+ days and a backup charging strategy. Each season can have a different trip length.",
          },
          {
            num: "3",
            icon: "ri-sun-foggy-line",
            title: "We automatically find your worst sun month",
            desc: "ERA5 satellite data pulls the lowest PSH month across your selected seasons. Winter is almost always the bottleneck \u2014 short days, low sun angle, more clouds. That\u2019s the number we size solar for.",
          },
        ],
        tips: [
          {
            icon: "ri-error-warning-line",
            text: "Winter camping in cold regions is the hardest case by a huge margin: batteries lose 20\u201330% capacity below 10\u00b0C, heaters run constantly, lights are on longer, and you get half the solar you\u2019d get in summer. Design for this or it WILL fail you.",
            type: "warning",
          },
          {
            icon: "ri-information-line",
            text: "For full-time liveaboards who never plug in: tick all four seasons and set autonomy to 3+ days. You need a system that survives multiple consecutive overcast days with zero solar input.",
            type: "info",
          },
        ],
      };

    /* ──────────────────── seasonLifestyle (merged) ─────────────────────── */
    case "seasonLifestyle":
      return {
        title: "Seasons & trip length",
        subtitle: "Wizard — Seasons + Lifestyle",
        icon: "ri-calendar-line",
        color: "#c8860a",
        overview:
          "This is the most consequential page in the wizard. Your season picks AND your trip length together determine your battery size, panel count, and whether your rig survives a cloudy stretch. Most people underestimate how much worse winter is \u2014 shorter days mean less solar AND more load (heater, lights). That double-hit is what kills poorly-sized systems.",
        steps: [
          {
            num: "1",
            icon: "ri-checkbox-multiple-line",
            title: "Tick your real seasons, not your dream seasons",
            desc: "Each season you tick adds load defaults and affects solar sizing. Winter adds heater + extended lighting. Summer adds fans. If you\u2019re a fair-weather camper, don\u2019t tick winter \u2014 your battery will be needlessly oversized. But if you do even ONE cold trip, tick winter. You can\u2019t add capacity in the bush.",
          },
          {
            num: "2",
            icon: "ri-time-line",
            title: "Trip duration = autonomy days",
            desc: "Weekend trips (1\u20132 days off-grid) need 1 day of battery reserve. Week-long trips need 2\u20133 days to survive a stretch of cloud. Full-time off-grid needs 3\u20134+ days plus a backup plan (DC-DC charger from alternator or a generator). The Custom option lets you set exact autonomy days if none of the presets fit.",
          },
          {
            num: "3",
            icon: "ri-star-line",
            title: "One season always drives everything",
            desc: "The season with your longest trip AND worst sun becomes the design case. Usually that\u2019s winter with full-time duration. The summary bar at the top shows which season is driving your battery size in real time as you adjust durations.",
          },
        ],
        tips: [
          {
            icon: "ri-error-warning-line",
            text: "Common mistake: setting winter duration to \u201Cweekend\u201D when you actually do a 7-day Christmas trip. That single long winter trip is what sizes your entire system. Be accurate.",
            type: "warning",
          },
          {
            icon: "ri-information-line",
            text: "Autonomy days = how many consecutive zero-solar days your battery can handle before hitting 20% charge. 1 day is fine for weekenders with a drive home. 3+ days is essential for remote off-grid camping where help is hours away.",
            type: "info",
          },
          {
            icon: "ri-lightbulb-line",
            text: "The Review panel that appears before you continue is there on purpose \u2014 it forces you to check each season\u2019s duration before locking in. If something looks wrong, hit Edit. It\u2019s much easier to fix now than after you\u2019ve bought gear.",
            type: "success",
          },
        ],
      };

    /* ──────────────────────────── rigType ──────────────────────────────── */
    case "rigType":
      return {
        title: "Pick your rig type",
        subtitle: "Wizard — Rig Type Step",
        icon: "ri-car-line",
        color: "#6b8e5a",
        overview:
          `Your ${rig} choice does more than pick a picture. It sets your system voltage, pre-selects the right starter loads, and applies installation rules. A van gets flat-roof panel mount defaults with heat penalty. A boat gets ABYC marine wiring standards. A cabin defaults to 24V because cable runs are longer. Getting this right saves you from redoing half the wizard later.`,
        steps: [
          {
            num: "1",
            icon: "ri-check-line",
            title: "Match your actual vehicle or structure",
            desc: "If you have a 4WD with a rooftop tent, pick 4WD, not caravan. The load profile and voltage recommendation adapt. Truck campers and slide-ons are different beasts from full caravans \u2014 different loads, different roof space, different shading patterns.",
          },
          {
            num: "2",
            icon: "ri-flashlight-line",
            title: "Voltage is the most expensive decision you\u2019ll make",
            desc: "12V works for most vans and 4WDs with inverters under 2,000W. 24V is better for large caravans, boats with big loads, cabins, and skoolies. Changing voltage later means replacing your inverter, MPPT, DC-DC charger, and possibly your battery BMS. Get it right now. At 24V, your cables are half the thickness for the same power \u2014 significant cost saving on long runs.",
          },
        ],
        tips: [
          {
            icon: "ri-error-warning-line",
            text: "If you picked a boat: you NEED tinned copper cable, a galvanic isolator on any shore power connection, and IP67+ rated connections everywhere. Standard copper corrodes in months in a marine environment. The wizard flags this but it\u2019s on you to buy the right gear.",
            type: "warning",
          },
          {
            icon: "ri-information-line",
            text: "Cabin / tiny home builds: go 24V unless your total load is under 1,000W. Cable runs in fixed structures are longer, and voltage drop at 12V over 10+ metres becomes a real problem. 24V halves your current and quarters your voltage drop.",
            type: "info",
          },
          {
            icon: "ri-lightbulb-line",
            text: "The community popularity strip at the top shows you what other members in your region are using. If 70% of people in Tasmania are running caravans, that\u2019s useful signal \u2014 those people have already made the mistakes you don\u2019t need to.",
            type: "success",
          },
        ],
      };

    /* ──────────────────── lifestyle (standalone) ───────────────────────── */
    case "lifestyle":
      return {
        title: "How you actually live in your rig",
        subtitle: "Wizard — Lifestyle Step",
        icon: "ri-user-heart-line",
        color: "#8b6239",
        overview:
          `Your ${lifeLabel} pattern determines how many days your battery must survive without solar input. A weekender who plugs into shore power at home needs 1 day of autonomy. A full-timer boondocking for weeks in cloudy weather needs 3\u20134+ days. This single choice can double your battery requirement \u2014 don\u2019t guess.`,
        steps: [
          {
            num: "1",
            icon: "ri-calendar-check-line",
            title: "Match your real trip length",
            desc: "If your longest trip is 3 days, pick weekend \u2014 you\u2019re never more than 1 cloudy day from driving home. If you do 5\u20137 day stretches, pick week \u2014 you need 2\u20133 days of battery buffer. Full-time means you live in it and can\u2019t just \u201Cdrive home to charge.\u201D",
          },
          {
            num: "2",
            icon: "ri-plug-line",
            title: "Do you use shore power?",
            desc: "Full-timers who plug in at caravan parks every few days can size smaller. Those who boondock exclusively need larger batteries. If you have a DC-DC charger from the alternator, that counts as daily charging \u2014 you can reduce autonomy days.",
          },
        ],
        tips: [
          {
            icon: "ri-information-line",
            text: "Autonomy isn\u2019t just about clouds. It covers rain, shade from trees, parking orientation, and snow covering panels. A 1-day buffer means you survive ONE bad solar day. 3 days means you survive a solid stretch of terrible weather.",
            type: "info",
          },
          {
            icon: "ri-lightbulb-line",
            text: "If you drive every day (road trip style), your alternator charges your battery. You can probably reduce autonomy by 1\u20132 days. The wizard accounts for this in the components step when you add a DC-DC charger.",
            type: "success",
          },
        ],
      };

    /* ────────────────────────── loads / pluggedIn ──────────────────────── */
    case "quickLoads":
    case "loads":
    case "pluggedIn": {
      return {
        title: "Your electrical loads — this IS your system",
        subtitle: "Wizard — Loads Step",
        icon: "ri-plug-line",
        color: "#6b9a5e",
        overview:
          `Every number in this wizard traces back to what you put on this page. ${loads > 0 ? `Right now you\u2019ve got ${loads} load${loads !== 1 ? "s" : ""} totalling ${totalWhRounded.toLocaleString()}Wh/day.` : "Start by reviewing the pre-selected loads and adding anything missing."} The fridge is almost always your biggest daily draw. A compressor fridge runs 30\u201350W for 8\u201312 hours a day \u2014 if your numbers look wildly different, something\u2019s off. Be meticulous here because garbage in equals garbage out.`,
        steps: [
          {
            num: "1",
            icon: "ri-check-double-line",
            title: "Start in Power Consumption view",
            desc: "The Power Consumption tab shows all your loads organised by season. Review the always-on essentials first: fridge, lights, phone chargers — these run every day regardless of season. They're pre-selected based on your rig type. Toggle off anything you don't have. Don't skip this review — a fridge you don't own adding 500Wh/day will inflate your battery by 50Ah.",
          },
          {
            num: "2",
            icon: "ri-sun-cloudy-line",
            title: "Seasonal loads are where sizing gets real",
            desc: "Diesel heater in winter: 10\u201315A startup (glow plug) for 3\u20135 minutes, then drops to steady 1\u20133A. That startup spike is what kills undersized cables, not the running draw. Fan in summer: 1\u20135A depending on speed. These seasonal loads disappear when you switch to a different season tab \u2014 check each tab.",
          },
          {
            num: "3",
            icon: "ri-bar-chart-grouped-line",
            title: "Peak concurrent load — check Power Planner",
            desc: `Your realistic peak is ${peakWRounded > 0 ? peakWRounded.toLocaleString() + "W" : "calculated from your loads"} — the maximum that could be running at the same time. Switch to the Power Planner tab to see your loads on an hourly timeline and spot which appliances overlap. This number directly sizes your inverter. Common sizes: 1,500W, 2,000W, 3,000W. At ${volts}V, a 2,000W inverter draws ${Math.round(2000 / volts)}A${volts === 12 ? " — that's thick 1/0 B&S cable territory" : " — manageable with standard cable"}.`,
          },
          {
            num: "4",
            icon: "ri-drag-move-line",
            title: "Stagger loads in Power Planner — it's free inverter downsizing",
            desc: "Not running the kettle and microwave at the same time can halve your peak draw. In the Power Planner tab, shift loads around the hourly timeline. Moving the toaster from 7am to 7:15am while the coffee machine finishes? That's 1,000W off your peak right there. Hit the Auto-Stagger button to have the system do this automatically. The timeline preview updates in real-time as you drag loads.",
          },
          {
            num: "5",
            icon: "ri-add-line",
            title: "Add anything we missed",
            desc: "Browse the database or add a custom load. Coffee machines matter more than you think: a pod machine runs ~1 min per shot (tiny Wh but high W), a drip filter takes 10 mins (moderate Wh), an espresso machine runs 5\u20136 mins (high W, short time). The variant selector on each card lets you pick the right one.",
          },
        ],
        tips: [
          {
            icon: "ri-error-warning-line",
            text: peakWRounded > 0
              ? `Your peak load is ${peakWRounded.toLocaleString()}W. Inductive loads (fridge compressor startup, microwave, power tools) can spike 3\u20137x their rated draw for a fraction of a second. Your inverter and BMS must handle these surges. A 2,000W inverter typically handles 4,000W surge for 2\u20135 seconds \u2014 check the specs.`
              : "Peak load data appears once you add loads. Remember: inductive loads (fridge, microwave, power tools) spike 3\u20137x their rated watts at startup. Your inverter surge rating must cover this.",
            type: "warning",
          },
          {
            icon: "ri-information-line",
            text: "AC loads draw ~10% extra through the inverter due to conversion losses. We apply this automatically to your total. A 1,000W microwave actually pulls ~1,100W from the battery.",
            type: "info",
          },
          {
            icon: "ri-information-line",
            text: "Water pump defaults: 3 uses/day (morning wash, lunch dishes, evening rinse) at 4 min each = ~12 mins total. If you have a full shower, switch to the Shower + Sink variant. Shower-only ~5 min, sink-only ~2 min. These small differences add up over a week.",
            type: "info",
          },
          {
            icon: "ri-lightbulb-line",
            text: "Press 1\u20139 on your keyboard to toggle loads. The calendar icon on each card switches between year-round and seasonal. A solid calendar means year-round (counts in all seasons), an outline means seasonal (only counts when assigned).",
            type: "success",
          },
          {
            icon: "ri-error-warning-line",
            text: "If a load disappears when you switch season tabs, it\u2019s seasonal by design. Check every tab to make sure your profile matches reality. The worst-case season tab (usually Winter) is what sizes your battery.",
            type: "warning",
          },
        ],
        relatedLinks: [
          {
            label: "Full loads calculator",
            to: "/rigs",
            icon: "ri-calculator-line",
          },
        ],
      };
    }

    /* ─────────────────── components / rigComponents ────────────────────── */
    case "components":
    case "rigComponents": {
      return {
        title: "Picking your actual gear",
        subtitle: "Wizard — Components Step",
        icon: "ri-search-line",
        color: "#8b6239",
        overview:
          "The wizard has already sized what you need from your loads. This step is about choosing real products from our database that match those requirements. Three rules from someone who\u2019s seen a lot of failed installs: 1) Your MPPT must handle panel VOC at coldest temp (add 15\u201320% to rated VOC for cold mornings), 2) Your battery BMS must handle your peak discharge current (peak watts \u00F7 voltage), 3) Fuse EVERY positive cable within 7 inches of the battery terminal \u2014 no exceptions.",
        steps: [
          {
            num: "1",
            icon: "ri-search-line",
            title: "Search by brand or model number",
            desc: "Type \u201CVictron\u201D, \u201CRenogy\u201D, or a specific model like \u201CSmartSolar 100/30\u201D into the search. Results come from our verified database with real specs \u2014 not marketing claims, but tested numbers from community members and manufacturers.",
          },
          {
            num: "2",
            icon: "ri-filter-line",
            title: "Use brand and category filters",
            desc: "Sticking to one ecosystem (all Victron or all Renogy)? Tap a brand chip to filter. The category chips (Battery, Solar, Inverting, Charging, Monitoring) pre-filter for you. DC-only button skips the inverter requirement if you have no AC loads.",
          },
          {
            num: "3",
            icon: "ri-battery-2-charge-line",
            title: "Configure batteries and panels properly",
            desc: "When you pick a battery or solar panel, a config panel opens. Set quantity, series/parallel wiring, mount type, and tilt BEFORE adding to the list. These settings drive real-world output calculations. Series wiring adds voltage, parallel adds current \u2014 know which you\u2019re doing.",
          },
          {
            num: "4",
            icon: "ri-error-warning-line",
            title: "Watch the compatibility banner",
            desc: "The banner at the top of your gear list updates automatically. Red means something is incompatible and blocks saving. Amber means review before continuing. Green means everything matches. Check it after every addition.",
          },
          {
            num: "5",
            icon: "ri-tools-line",
            title: "Can\u2019t find your gear? Add it manually",
            desc: "Older or niche gear might not be in the database. Use the manual entry to add brand, model, and specs directly. The wizard will still calculate with those specs \u2014 they just won\u2019t have community data backing them up.",
          },
        ],
        tips: [
          {
            icon: "ri-error-warning-line",
            text: "MPPT VOC rule: if your panel\u2019s VOC is 22V and you wire 2 in series, that\u2019s 44V at 25\u00b0C. On a 0\u00b0C morning, add ~20% \u2014 now you\u2019re at 52.8V. Your MPPT must handle that. Victron 100/30 is fine (100V max). A cheap 50V controller will die on the first cold morning.",
            type: "warning",
          },
          {
            icon: "ri-information-line",
            text: "Battery BMS discharge limit: your peak load in watts \u00F7 system voltage = peak discharge amps. A 2,000W inverter at 12V draws ~167A. Most 100Ah LiFePO4 batteries have a 100A BMS limit. You\u2019d need 2 in parallel for that load. We check this automatically in the outcome step.",
            type: "info",
          },
          {
            icon: "ri-error-warning-line",
            text: "Fuse placement rule: fuse within 7 inches (175mm) of the battery positive terminal. Not at the distribution board. Not \u201Cclose enough.\u201D At the battery. A short on an unfused cable run WILL start a fire \u2014 lithium batteries push enough current to weld steel.",
            type: "warning",
          },
          {
            icon: "ri-lightbulb-line",
            text: "The solar gap panel after adding panels shows exactly how much Wh your array produces vs your daily need, and how much a DC-DC charger or shore power would need to cover the shortfall. This is your system\u2019s energy balance \u2014 check it before continuing.",
            type: "success",
          },
          {
            icon: "ri-information-line",
            text: "Brand preferences are saved from your profile. They filter across the whole site \u2014 community Q&A, marketplace, learning content. Update them any time in your Profile settings.",
            type: "info",
          },
        ],
        relatedLinks: [
          {
            label: "Battery bank calculator",
            to: "/battery-bank",
            icon: "ri-calculator-line",
          },
          {
            label: "MPPT sizer",
            to: "/mppt-sizer",
            icon: "ri-calculator-line",
          },
        ],
      };
    }

    /* ──────────────────────────── outcome ──────────────────────────────── */
    case "outcome": {
      return {
        title: "Review before you commit",
        subtitle: "Wizard — System Summary",
        icon: "ri-shield-check-line",
        color: "#6b9a5e",
        overview:
          "This is your system summary \u2014 everything the wizard calculated from your inputs. Before you finalize, check three things: 1) Your worst-case battery depth of discharge should stay above 20% (ideally above 30%) in your hardest season, 2) Your solar array should recover the battery to full in 3\u20134 hours of good sun, 3) Your inverter must handle your peak concurrent load with margin for surge. If any of those look wrong, go back and adjust now \u2014 it\u2019s much easier than after you\u2019ve bought the gear.",
        steps: [
          {
            num: "1",
            icon: "ri-eye-line",
            title: "Check your daily energy balance",
            desc: `The Plan Summary card shows your total daily Wh (${totalWhRounded.toLocaleString()}Wh) and your solar production. If production is less than consumption, you\u2019ll slowly drain the battery over multiple days \u2014 even with good sun. You need production >= consumption, ideally with 10\u201320% margin.`,
          },
          {
            num: "2",
            icon: "ri-battery-charge-line",
            title: "Battery sizing \u2014 the most common regret",
            desc: `Your battery is sized for ${autoDays} day${autoDays !== 1 ? "s" : ""} of autonomy at ${totalWhRounded.toLocaleString()}Wh/day. That\u2019s ${batAh > 0 ? batAh.toLocaleString() + "Ah" : "calculated from your loads"} at ${volts}V. Check the C-rate \u2014 if your peak discharge exceeds 0.5C (50A per 100Ah), your battery will run hot and degrade faster. The C-rate check card flags this automatically.`,
          },
          {
            num: "3",
            icon: "ri-sun-line",
            title: "Solar adequacy \u2014 can you recover?",
            desc: `Your solar array produces ${solW > 0 ? solW.toLocaleString() + "W" : "calculated from your panel selection"} under real conditions. In your worst season with ${psh}h PSH, that\u2019s about ${solW > 0 ? Math.round(solW * psh).toLocaleString() + "Wh/day" : "calculated automatically"}. If that\u2019s less than your ${totalWhRounded.toLocaleString()}Wh daily consumption, you\u2019ll need alternator charging or shore power to stay topped up.`,
          },
          {
            num: "4",
            icon: "ri-pencil-line",
            title: "Name your rig",
            desc: "Give it a name you\u2019ll recognise in Rig Hub \u2014 \u201CWork Sprinter 2023\u201D, \u201CBeach Van\u201D, \u201COff-Grid Caravan\u201D. You\u2019ll thank yourself when you have multiple rigs. You can change it any time.",
          },
          {
            num: "5",
            icon: "ri-save-3-line",
            title: "Finalize and save",
            desc: "Hit Finalize to save your rig to your account. This makes it available in Rig Hub, Trip Planner, and every tool on the platform. If you\u2019re a guest, you\u2019ll be prompted to sign up \u2014 your wizard progress is preserved.",
          },
        ],
        tips: [
          {
            icon: "ri-error-warning-line",
            text: "If your battery DoD drops below 20% in the worst-case season, you\u2019re undersized. Add another battery or reduce loads. Running lithium below 20% regularly cuts cycle life dramatically \u2014 from 3,000+ cycles to maybe 500.",
            type: "warning",
          },
          {
            icon: "ri-information-line",
            text: "The Compatibility Report checks your gear against known issues: voltage mismatch, MPPT over-current, BMS discharge limits, and inverter compatibility. Red items block saving. Fix these before finalizing.",
            type: "info",
          },
          {
            icon: "ri-lightbulb-line",
            text: "Defaults Applied shows every auto-filled value the wizard used. If your fridge hours or heater wattage look wrong, go back to the Loads step and edit the specific load. The wizard uses smart defaults but they\u2019re not perfect for everyone.",
            type: "success",
          },
          {
            icon: "ri-information-line",
            text: "After saving, your rig appears in Rig Hub where you can monitor it, plan trips with trip-aware solar forecasts, and get maintenance reminders. This wizard is just the beginning \u2014 the real value is in the ongoing tools.",
            type: "info",
          },
        ],
      };
    }

    /* ─────────────────── brand (prebuilt) ──────────────────────────────── */
    case "brand":
      return {
        title: "Find your manufacturer",
        subtitle: "Wizard — Prebuilt: Brand Selection",
        icon: "ri-building-line",
        color: "#6b8e5a",
        overview:
          "We have factory electrical specs for many popular caravans, RVs, and prebuilt van conversions. If yours is listed, you\u2019ll skip a lot of manual entry. If not, no problem \u2014 you can build from scratch.",
        steps: [
          {
            num: "1",
            icon: "ri-search-line",
            title: "Find your brand",
            desc: "The list is filtered by your rig type and region. Australian brands show for AU regions, US brands for US, etc.",
          },
          {
            num: "2",
            icon: "ri-arrow-right-line",
            title: "Factory specs aren\u2019t gospel",
            desc: "Almost every factory spec we\u2019ve seen is optimistic. Batteries quoted at 100% DoD (you get 50% usable for AGM), solar at perfect lab conditions (you get 70\u201380% real world). We correct for this automatically, but verify the numbers match your actual unit \u2014 especially if a previous owner upgraded things.",
          },
        ],
        tips: [
          {
            icon: "ri-error-warning-line",
            text: "If your unit has been modified by a previous owner, don\u2019t trust the factory spec. Choose \u2018build from scratch\u2019 instead or edit every value in the confirmation step. The most common mods are battery upgrades and solar additions.",
            type: "warning",
          },
        ],
      };

    /* ─────────────────── model (prebuilt) ──────────────────────────────── */
    case "model":
      return {
        title: "Select your model year",
        subtitle: "Wizard — Prebuilt: Model Selection",
        icon: "ri-file-list-3-line",
        color: "#6b8e5a",
        overview:
          "Factory specs changed by model year \u2014 sometimes dramatically. A 2019 model might have AGM batteries while the 2023 version shipped with lithium. Pick the right year for accuracy, especially for battery chemistry and solar controller type.",
        steps: [
          {
            num: "1",
            icon: "ri-check-line",
            title: "Pick your exact model and year",
            desc: "If your year isn\u2019t listed, pick the closest one and you\u2019ll be able to edit the spec in the next step.",
          },
          {
            num: "2",
            icon: "ri-edit-line",
            title: "Review the factory spec",
            desc: "The next step shows exactly what the manufacturer claims \u2014 battery Ah, solar W, controller type, inverter size. You can confirm or correct each item.",
          },
        ],
        tips: [],
      };

    /* ───────────────── confirmSpec (prebuilt) ──────────────────────────── */
    case "confirmSpec":
      return {
        title: "Confirm your factory spec",
        subtitle: "Wizard — Prebuilt: Spec Check",
        icon: "ri-shield-check-line",
        color: "#6b8e5a",
        overview:
          "This is the manufacturer\u2019s claimed spec for your rig. It\u2019s probably optimistic. Check each item against what\u2019s actually installed in your unit. If a previous owner added solar or swapped batteries, edit the numbers to match reality.",
        steps: [
          {
            num: "1",
            icon: "ri-eye-line",
            title: "Check the battery claim first",
            desc: "Factory battery specs are almost always stated at 100% DoD. Real usable capacity for AGM is 50%, for LiFePO4 is 95%. We apply this correction automatically, but if the factory spec says \u201C200Ah AGM\u201D you\u2019re really getting 100Ah usable.",
          },
          {
            num: "2",
            icon: "ri-pencil-line",
            title: "Correct anything that\u2019s different",
            desc: "Added a second panel? Upgraded to lithium? Swapped the PWM controller for MPPT? Edit each field. The wizard\u2019s sizing calculations downstream depend on these numbers being accurate.",
          },
        ],
        tips: [
          {
            icon: "ri-error-warning-line",
            text: "PWM solar controllers on factory rigs are a red flag. They waste 20\u201330% of panel output compared to MPPT. If your rig has a PWM controller and you haven\u2019t upgraded it, the wizard will flag this as a recommended upgrade.",
            type: "warning",
          },
          {
            icon: "ri-information-line",
            text: "After confirming, you\u2019ll go straight to load selection \u2014 because factory electrical specs only tell half the story. What you actually run (loads) determines whether the spec is adequate or dangerously undersized.",
            type: "info",
          },
        ],
      };

    /* ──────────────────────── confirmName ──────────────────────────────── */
    case "confirmName":
      return {
        title: "Name your rig",
        subtitle: "Wizard — Final Step",
        icon: "ri-pencil-line",
        color: "#6b9a5e",
        overview:
          "Give it a name you\u2019ll recognise. This shows up in Rig Hub, Trip Planner, monitoring, and anywhere you interact with your rig on the platform. Descriptive names work best \u2014 you\u2019ll have more than one rig eventually and \u201CRig 1\u201D is useless.",
        steps: [
          {
            num: "1",
            icon: "ri-edit-line",
            title: "Something descriptive",
            desc: "\u201CWork Sprinter 2023\u201D, \u201CBeach Patrol\u201D, \u201COff-Grid Caravan\u201D, \u201CTassie Winter Rig\u201D. Include the vehicle or purpose. You can change it any time from Rig Hub.",
          },
        ],
        tips: [],
      };

    /* ──────────────────────────── saving ───────────────────────────────── */
    case "saving":
      return {
        title: "Saving your rig",
        subtitle: "Almost done",
        icon: "ri-save-3-line",
        color: "#6b9a5e",
        overview:
          "We\u2019re crunching your numbers and saving your rig. This takes a second. Your rig will appear in Rig Hub where every tool on the platform can use it \u2014 trip planning with solar forecasts, maintenance tracking, and community comparisons.",
        steps: [],
        tips: [],
      };

    /* ──────────────────────────── default ──────────────────────────────── */
    default:
      return {
        title: "Help",
        subtitle: "Wizard",
        icon: "ri-question-line",
        color: "#6b9a5e",
        overview:
          "Walk through each step and fill in the details. The wizard sizes your system based on your real answers \u2014 be honest about where you camp, when you travel, and what you actually run. The most accurate system comes from accurate inputs.",
        steps: [],
        tips: [],
      };
  }
};

// ── Standalone help tab for pages outside WizardShell ─────────────────────────

export interface StandaloneHelpTabProps {
  content: PageHelpContent;
}

export function StandaloneHelpTab({ content }: StandaloneHelpTabProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [hasPulsed, setHasPulsed] = useState(false);

  useEffect(() => {
    try {
      const seen = localStorage.getItem("wizardHelpPulseSeen");
      if (!seen) {
        const timer = setTimeout(() => setHasPulsed(true), 200);
        const settle = setTimeout(() => {
          setHasPulsed(false);
          localStorage.setItem("wizardHelpPulseSeen", "1");
        }, 3200);
        return () => {
          clearTimeout(timer);
          clearTimeout(settle);
        };
      }
    } catch {
      // localStorage unavailable — skip pulse
    }
  }, []);

  const handleOpen = useCallback(() => {
    setDrawerOpen(true);
  }, []);

  return (
    <>
      {/* Desktop: side tab */}
      <div className="hidden md:flex fixed right-0 top-1/2 -translate-y-1/2 z-30 items-center">
        <button
          onClick={handleOpen}
          onMouseEnter={() => setExpanded(true)}
          onMouseLeave={() => setExpanded(false)}
          className={`group flex items-center gap-2 py-3 pl-3 rounded-l-xl cursor-pointer transition-all duration-200 whitespace-nowrap ${hasPulsed ? "animate-help-pulse" : ""}`}
          style={{
            background: "var(--color-card)",
            borderLeft: `3px solid ${content.color}`,
            borderTop: "1px solid var(--color-border)",
            borderBottom: "1px solid var(--color-border)",
            borderRight: "none",
            color: "var(--color-ink)",
            paddingRight: expanded ? "14px" : "10px",
            minWidth: expanded ? "90px" : "40px",
            boxShadow: "0 2px 12px rgba(0,0,0,0.08)",
          }}
          title="How to use this step"
          aria-label="Help for this step"
        >
          <div
            className="w-5 h-5 flex items-center justify-center flex-shrink-0 rounded-full"
            style={{ background: `${content.color}18` }}
          >
            <i
              className="ri-question-line text-sm"
              style={{ color: content.color }}
            />
          </div>
          {expanded && (
            <span className="text-xs font-bold whitespace-nowrap flex items-center gap-1">
              Help
              <i className="ri-arrow-left-s-line text-xs" style={{ color: content.color }} />
            </span>
          )}
        </button>
      </div>

      {/* Mobile: bottom-right FAB */}
      <div className="flex md:hidden fixed bottom-20 right-4 z-30">
        <button
          onClick={handleOpen}
          className={`w-12 h-12 flex items-center justify-center rounded-full cursor-pointer transition-all duration-200 shadow-lg ${hasPulsed ? "animate-help-pulse-mobile" : ""}`}
          style={{
            background: content.color,
            boxShadow: `0 4px 16px ${content.color}44`,
          }}
          title="Help"
          aria-label="Help"
        >
          <i className="ri-question-line text-white text-lg" />
        </button>
      </div>

      <PageHelpDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        content={content}
      />
    </>
  );
}

// ── Wizard-integrated help tab ──────────────────────────────────────────────

interface WizardHelpTabProps {
  step: WizardShellStep;
  context?: WizardHelpContext;
}

export default function WizardHelpTab({
  step,
  context,
}: WizardHelpTabProps) {
  const content = useMemo(() => WIZARD_HELP_CONTENT(step, context), [step, context]);
  return <StandaloneHelpTab content={content} />;
}