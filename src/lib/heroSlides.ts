/**
 * Regional + build-type hero slide system
 *
 * Each palette has its own slide set. Within each set, slides are tagged
 * with one or more build types so the HeroBanner can weight the user's
 * active setup type to the front.
 *
 * Fallback chain:
 *   1. Regional slides for active palette, weighted by active setup type
 *   2. Generic slides (sa-aus / outback) if no regional set exists
 *
 * Journey slides (JOURNEY_SLIDES) are used in the anonymous sequence to
 * tell the full product story: learn → tools → planner → community →
 * dashboard → bad wiring (the problem) → payoff.
 *
 * Feature slides (FEATURE_SLIDES) are used to tease locked features to
 * users who don't have the right license tier.
 */

export interface HeroSlide {
  src: string;
  label: string;
  icon: string;
  buildTypes: string[]; // matches saved_systems.system_type values
  /** Optional: journey stage tag for anonymous sequence ordering */
  journeyTag?: "learn" | "tools" | "planner" | "community" | "dashboard" | "problem" | "payoff" | "upgrade";
  /** Optional: feature gate tag — shown as teaser to users missing this feature */
  featureTag?: "trip-mode" | "wire-diagram" | "health-score" | "pdf-export" | "build-journal" | "usage-tracker" | "upgrade-planner" | "publish-build";
}

// ── Journey slides — tell the full product story (anonymous sequence) ─────────
export const JOURNEY_SLIDES: HeroSlide[] = [
  // LEARN
  {
    src: "https://readdy.ai/api/search-image?query=person%20sitting%20at%20a%20wooden%20desk%20in%20a%20cozy%20off-grid%20cabin%20studying%20solar%20energy%20diagrams%20and%20electrical%20schematics%20on%20a%20laptop%2C%20warm%20lamp%20light%2C%20notebooks%20and%20technical%20drawings%20spread%20out%2C%20learning%20atmosphere%2C%20photorealistic%2C%20warm%20amber%20tones%2C%20simple%20rustic%20cabin%20interior%20background%2C%20educational%20and%20focused%20mood&width=1920&height=1080&seq=journey-learn-desk-01&orientation=landscape",
    label: "Learn — 18 chapters, zero jargon",
    icon: "ri-book-open-line",
    buildTypes: [],
    journeyTag: "learn",
  },
  {
    src: "https://readdy.ai/api/search-image?query=close%20up%20of%20hands%20drawing%20electrical%20wiring%20diagrams%20on%20paper%20with%20pencil%2C%20solar%20panel%20schematic%2C%20battery%20bank%20layout%2C%20technical%20drawings%20on%20a%20wooden%20workbench%2C%20warm%20workshop%20light%2C%20photorealistic%2C%20learning%20and%20planning%20mood%2C%20simple%20wooden%20workbench%20background&width=1920&height=1080&seq=journey-learn-drawing-01&orientation=landscape",
    label: "Learn — understand before you spend",
    icon: "ri-book-open-line",
    buildTypes: [],
    journeyTag: "learn",
  },
  // TOOLS
  {
    src: "https://readdy.ai/api/search-image?query=modern%20laptop%20screen%20showing%20a%20clean%20dark-themed%20solar%20system%20calculator%20app%20interface%20with%20load%20calculator%2C%20battery%20sizing%20tool%2C%20component%20wizard%20panels%2C%20professional%20UI%20design%2C%20sitting%20on%20a%20wooden%20desk%20in%20a%20van%20or%20cabin%2C%20warm%20ambient%20light%2C%20photorealistic%2C%20simple%20dark%20desk%20background&width=1920&height=1080&seq=journey-tools-laptop-01&orientation=landscape",
    label: "Tools — size your system from real data",
    icon: "ri-settings-3-line",
    buildTypes: [],
    journeyTag: "tools",
  },
  {
    src: "https://readdy.ai/api/search-image?query=person%20using%20a%20multimeter%20and%20cable%20sizing%20tools%20on%20a%20workbench%20with%20solar%20components%20laid%20out%2C%20MPPT%20controller%2C%20battery%20terminals%2C%20cable%20reels%2C%20professional%20off-grid%20installation%20tools%2C%20photorealistic%2C%20warm%20workshop%20light%2C%20simple%20workbench%20background%2C%20hands-on%20technical%20work&width=1920&height=1080&seq=journey-tools-workbench-01&orientation=landscape",
    label: "Tools — cable sizer, Load Planner, component wizard",
    icon: "ri-tools-line",
    buildTypes: [],
    journeyTag: "tools",
  },
  // PLANNER
  {
    src: "https://readdy.ai/api/search-image?query=aerial%20view%20of%20a%20map%20with%20a%20planned%20off-grid%20route%20marked%2C%20solar%20irradiance%20data%20overlay%2C%20weather%20forecast%20panels%2C%20trip%20planning%20on%20a%20tablet%20screen%2C%20photorealistic%2C%20planning%20and%20adventure%20mood%2C%20simple%20map%20and%20data%20background%2C%20warm%20tones&width=1920&height=1080&seq=journey-planner-map-01&orientation=landscape",
    label: "Planner — know your solar before you go",
    icon: "ri-map-2-line",
    buildTypes: [],
    journeyTag: "planner",
  },
  {
    src: "https://readdy.ai/api/search-image?query=person%20planning%20a%20road%20trip%20on%20a%20large%20paper%20map%20spread%20on%20a%20van%20floor%2C%20solar%20forecast%20data%20on%20phone%20screen%20beside%20the%20map%2C%20adventure%20planning%20mood%2C%20photorealistic%2C%20warm%20afternoon%20light%20inside%20a%20campervan%2C%20simple%20van%20interior%20background&width=1920&height=1080&seq=journey-planner-van-01&orientation=landscape",
    label: "Planner — trip mode, destination solar forecast",
    icon: "ri-route-line",
    buildTypes: [],
    journeyTag: "planner",
  },
  // COMMUNITY
  {
    src: "https://readdy.ai/api/search-image?query=group%20of%20off-grid%20enthusiasts%20gathered%20around%20a%20campfire%20at%20dusk%2C%20vans%20and%20caravans%20parked%20in%20background%20with%20solar%20panels%20visible%2C%20community%20gathering%2C%20warm%20firelight%2C%20photorealistic%2C%20social%20and%20community%20mood%2C%20simple%20campfire%20and%20dusk%20sky%20background&width=1920&height=1080&seq=journey-community-fire-01&orientation=landscape",
    label: "Community — people who know your system",
    icon: "ri-group-line",
    buildTypes: [],
    journeyTag: "community",
  },
  {
    src: "https://readdy.ai/api/search-image?query=two%20people%20looking%20at%20a%20solar%20panel%20installation%20together%2C%20one%20explaining%20to%20the%20other%2C%20outdoor%20setting%2C%20off-grid%20property%2C%20collaborative%20and%20helpful%20mood%2C%20photorealistic%2C%20warm%20afternoon%20light%2C%20simple%20outdoor%20background%20with%20solar%20panels&width=1920&height=1080&seq=journey-community-help-01&orientation=landscape",
    label: "Community — ask a question, get a real answer",
    icon: "ri-question-answer-line",
    buildTypes: [],
    journeyTag: "community",
  },
  // DASHBOARD
  {
    src: "https://readdy.ai/api/search-image?query=close%20up%20of%20a%20tablet%20screen%20showing%20a%20beautiful%20dark-themed%20off-grid%20system%20dashboard%20with%20battery%20state%20of%20charge%20gauge%2C%20solar%20input%20wattage%2C%20daily%20energy%20usage%20chart%2C%20system%20health%20score%2C%20modern%20clean%20UI%20design%2C%20sitting%20on%20a%20van%20dashboard%2C%20photorealistic%2C%20warm%20ambient%20light&width=1920&height=1080&seq=journey-dashboard-tablet-01&orientation=landscape",
    label: "Dashboard — your system at a glance",
    icon: "ri-dashboard-line",
    buildTypes: [],
    journeyTag: "dashboard",
  },
  {
    src: "https://readdy.ai/api/search-image?query=person%20checking%20their%20off-grid%20system%20monitoring%20app%20on%20a%20smartphone%20while%20sitting%20outside%20their%20campervan%2C%20solar%20panels%20visible%20on%20van%20roof%2C%20battery%20percentage%20shown%20on%20screen%2C%20relaxed%20and%20confident%20mood%2C%20photorealistic%2C%20warm%20outdoor%20light%2C%20simple%20van%20and%20nature%20background&width=1920&height=1080&seq=journey-dashboard-phone-01&orientation=landscape",
    label: "Dashboard — live system monitoring",
    icon: "ri-bar-chart-line",
    buildTypes: [],
    journeyTag: "dashboard",
  },
  // PROBLEM — the bad wiring hook
  {
    src: "https://readdy.ai/api/search-image?query=close%20up%20of%20a%20chaotic%20mess%20of%20electrical%20wiring%20in%20a%20van%20or%20caravan%2C%20tangled%20cables%2C%20mismatched%20wire%20gauges%2C%20poorly%20connected%20terminals%2C%20no%20fusing%20visible%2C%20dangerous%20DIY%20electrical%20work%2C%20photorealistic%2C%20harsh%20workshop%20light%20revealing%20the%20problem%2C%20simple%20dark%20background%20emphasising%20the%20wiring%20chaos&width=1920&height=1080&seq=journey-problem-wiring-01&orientation=landscape",
    label: "The problem — rats nest wiring",
    icon: "ri-error-warning-line",
    buildTypes: [],
    journeyTag: "problem",
  },
  {
    src: "https://readdy.ai/api/search-image?query=person%20looking%20confused%20and%20frustrated%20at%20a%20complex%20solar%20system%20wiring%20diagram%2C%20scratching%20head%2C%20papers%20spread%20everywhere%2C%20overwhelmed%20expression%2C%20photorealistic%2C%20warm%20indoor%20light%2C%20simple%20desk%20and%20paper%20background%2C%20relatable%20problem%20moment&width=1920&height=1080&seq=journey-problem-confused-01&orientation=landscape",
    label: "The problem — where do I even start?",
    icon: "ri-question-line",
    buildTypes: [],
    journeyTag: "problem",
  },
  // PAYOFF
  {
    src: "https://readdy.ai/api/search-image?query=person%20sitting%20outside%20their%20beautifully%20converted%20campervan%20at%20sunset%2C%20solar%20panels%20gleaming%20on%20roof%2C%20laptop%20open%2C%20coffee%20in%20hand%2C%20completely%20relaxed%20and%20self-sufficient%2C%20golden%20hour%20light%2C%20photorealistic%2C%20payoff%20and%20freedom%20mood%2C%20simple%20sunset%20and%20nature%20background&width=1920&height=1080&seq=journey-payoff-van-01&orientation=landscape",
    label: "The payoff — fully self-sufficient",
    icon: "ri-sun-line",
    buildTypes: [],
    journeyTag: "payoff",
  },
  {
    src: "https://readdy.ai/api/search-image?query=off-grid%20cabin%20at%20dusk%20with%20warm%20glowing%20windows%2C%20solar%20panels%20on%20roof%2C%20completely%20self-sufficient%2C%20surrounded%20by%20wilderness%2C%20peaceful%20and%20accomplished%20mood%2C%20photorealistic%2C%20golden%20dusk%20light%2C%20simple%20wilderness%20and%20dusk%20sky%20background%2C%20freedom%20and%20achievement&width=1920&height=1080&seq=journey-payoff-cabin-01&orientation=landscape",
    label: "The payoff — living off-grid",
    icon: "ri-leaf-line",
    buildTypes: [],
    journeyTag: "payoff",
  },
  // UPGRADE PATH
  {
    src: "https://readdy.ai/api/search-image?query=person%20carefully%20inspecting%20existing%20solar%20wiring%20in%20a%20caravan%20or%20van%2C%20using%20a%20torch%20to%20examine%20connections%2C%20methodical%20and%20diagnostic%20mood%2C%20photorealistic%2C%20warm%20workshop%20light%2C%20simple%20van%20interior%20background%2C%20upgrade%20and%20assessment%20mood&width=1920&height=1080&seq=journey-upgrade-inspect-01&orientation=landscape",
    label: "Upgrade — let's make sense of what you've got",
    icon: "ri-search-eye-line",
    buildTypes: [],
    journeyTag: "upgrade",
  },
];

// ── Generic / SA-AUS fallback ─────────────────────────────────────────────────
const GENERIC_SLIDES: HeroSlide[] = [
  {
    src: "https://readdy.ai/api/search-image?query=aerial%20birds%20eye%20view%20of%20lush%20dense%20green%20forest%20with%20a%20small%20rustic%20off-grid%20cabin%20visible%20through%20the%20tree%20canopy%2C%20solar%20panels%20on%20cabin%20roof%20catching%20warm%20morning%20light%2C%20misty%20mountains%20in%20background%2C%20peaceful%20and%20serene%2C%20photorealistic%2C%20golden%20morning%20light%20filtering%20through%20forest%20canopy%2C%20green%20and%20earthy%20tones%2C%20simple%20natural%20background&width=1920&height=1080&seq=hero-forest-aerial-cabin-01&orientation=landscape",
    label: "Off-Grid Cabin", icon: "ri-home-3-line", buildTypes: ["cabin"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=modern%20campervan%20parked%20on%20mountain%20cliff%20edge%20at%20golden%20hour%2C%20solar%20panels%20gleaming%20on%20roof%2C%20dramatic%20orange%20sky%2C%20cinematic%20wide%20angle%2C%20photorealistic%2C%20adventurous%20off-grid%20lifestyle%2C%20warm%20amber%20tones%2C%20rugged%20terrain%2C%20simple%20sky%20background&width=1920&height=1080&seq=hero-van-forest-01&orientation=landscape",
    label: "Van / Campervan", icon: "ri-car-line", buildTypes: ["van"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=old%20beat-up%20white%20transit%20van%20DIY%20camper%20conversion%20parked%20on%20dusty%20outback%20dirt%20road%2C%20two%20mismatched%20solar%20panels%20bolted%20to%20roof%20with%20basic%20metal%20brackets%2C%20faded%20paint%2C%20red%20dust%20on%20tyres%2C%20scrubby%20dry%20Australian%20bush%20background%2C%20honest%20budget%20off-grid%20build%2C%20photorealistic%2C%20afternoon%20sun%20casting%20long%20shadows%2C%20wide%20angle&width=1920&height=1080&seq=hero-van-green-01&orientation=landscape",
    label: "Van / Campervan", icon: "ri-car-line", buildTypes: ["van"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=beautiful%20rustic%20off-grid%20log%20cabin%20in%20dense%20pine%20forest%20clearing%2C%20large%20solar%20panel%20array%20on%20south-facing%20roof%2C%20warm%20glowing%20windows%20at%20dusk%2C%20mountain%20backdrop%2C%20photorealistic%2C%20cozy%20remote%20wilderness%20retreat%2C%20deep%20green%20forest%20tones%2C%20simple%20forest%20background&width=1920&height=1080&seq=hero-cabin-forest-01&orientation=landscape",
    label: "Off-Grid Cabin", icon: "ri-home-3-line", buildTypes: ["cabin"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=older%20fibreglass%20sailing%20yacht%20anchored%20in%20calm%20bay%2C%20two%20solar%20panels%20mounted%20on%20stern%20rail%20arch%20with%20basic%20stainless%20brackets%2C%20weathered%20teak%20deck%2C%20anchor%20chain%20visible%2C%20green%20hills%20in%20background%2C%20photorealistic%2C%20practical%20liveaboard%20sailing%20setup%2C%20soft%20afternoon%20light%2C%20simple%20coastal%20background&width=1920&height=1080&seq=hero-boat-forest-01&orientation=landscape",
    label: "Boat / Marine", icon: "ri-ship-line", buildTypes: ["boat"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=old%20vintage%20caravan%20from%20the%201980s%20parked%20on%20a%20grassy%20rural%20property%2C%20two%20solar%20panels%20bolted%20to%20the%20curved%20aluminium%20roof%20with%20basic%20brackets%2C%20faded%20cream%20and%20brown%20paint%2C%20awning%20extended%2C%20basic%20camp%20chairs%20outside%2C%20gum%20trees%20in%20background%2C%20photorealistic%2C%20budget%20DIY%20off-grid%20caravan%20setup%2C%20warm%20afternoon%20light&width=1920&height=1080&seq=hero-caravan-forest-01&orientation=landscape",
    label: "Old Caravan", icon: "ri-caravan-line", buildTypes: ["caravan"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=large%20motorhome%20RV%20parked%20in%20red%20rock%20desert%20canyon%20landscape%2C%20solar%20panels%20on%20roof%2C%20dramatic%20sunset%20sky%20with%20orange%20and%20red%20clouds%2C%20photorealistic%20wide%20angle%2C%20off-grid%20camping%2C%20cinematic%20composition%2C%20simple%20desert%20background&width=1920&height=1080&seq=hero-rv-forest-01&orientation=landscape",
    label: "RV / Motorhome", icon: "ri-caravan-line", buildTypes: ["rv"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=rugged%20dual-cab%20ute%20pickup%20truck%20with%20aluminium%20canopy%20and%20two%20solar%20panels%20on%20the%20roof%2C%20parked%20on%20a%20remote%20red%20dirt%20track%20in%20the%20Australian%20outback%20at%20golden%20hour%2C%204x4%20adventure%20setup%2C%20tools%20visible%20through%20canopy%20window%2C%20dramatic%20wide%20sky%2C%20photorealistic%2C%20warm%20amber%20tones%2C%20wide%20angle&width=1920&height=1080&seq=hero-ute-forest-01&orientation=landscape",
    label: "Pickup / Ute", icon: "ri-truck-line", buildTypes: ["vehicle"],
  },
];

// ── Aotearoa / New Zealand ────────────────────────────────────────────────────
const AOTEAROA_SLIDES: HeroSlide[] = [
  {
    src: "https://readdy.ai/api/search-image?query=classic%20New%20Zealand%20wooden%20sailing%20yacht%20anchored%20in%20the%20Marlborough%20Sounds%2C%20deep%20jade%20green%20fiord%20water%2C%20native%20bush%20covered%20hills%20rising%20steeply%20behind%2C%20two%20solar%20panels%20mounted%20on%20stern%20arch%2C%20golden%20afternoon%20light%2C%20photorealistic%2C%20peaceful%20remote%20anchorage%2C%20lush%20green%20New%20Zealand%20native%20forest%20background%2C%20misty%20mountains&width=1920&height=1080&seq=hero-nz-boat-sounds-01&orientation=landscape",
    label: "Boat in the Sounds", icon: "ri-ship-line", buildTypes: ["boat"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=small%20off-grid%20bach%20cabin%20nestled%20in%20dense%20New%20Zealand%20native%20bush%2C%20silver%20fern%20fronds%20in%20foreground%2C%20solar%20panels%20on%20corrugated%20iron%20roof%2C%20misty%20Fiordland%20mountains%20in%20background%2C%20photorealistic%2C%20remote%20New%20Zealand%20wilderness%2C%20pounamu%20jade%20green%20tones%2C%20damp%20forest%20atmosphere%2C%20simple%20native%20bush%20background&width=1920&height=1080&seq=hero-nz-cabin-bush-01&orientation=landscape",
    label: "NZ Bush Bach", icon: "ri-home-3-line", buildTypes: ["cabin"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=converted%20campervan%20parked%20on%20a%20gravel%20road%20overlooking%20a%20dramatic%20New%20Zealand%20fiord%2C%20Milford%20Sound%20style%20steep%20cliffs%20and%20dark%20green%20water%2C%20solar%20panels%20on%20van%20roof%2C%20overcast%20moody%20sky%20with%20shafts%20of%20light%2C%20photorealistic%2C%20adventure%20travel%20New%20Zealand%2C%20lush%20green%20fiordland%20background&width=1920&height=1080&seq=hero-nz-van-fiord-01&orientation=landscape",
    label: "Van in Fiordland", icon: "ri-car-line", buildTypes: ["van"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=old%20New%20Zealand%20caravan%20parked%20beside%20a%20crystal%20clear%20braided%20river%20in%20the%20South%20Island%2C%20Mount%20Cook%20alpine%20backdrop%20with%20snow%2C%20solar%20panel%20on%20caravan%20roof%2C%20tussock%20grassland%20surrounding%2C%20photorealistic%2C%20classic%20Kiwi%20camping%2C%20dramatic%20Southern%20Alps%20background%2C%20jade%20green%20river%20water&width=1920&height=1080&seq=hero-nz-caravan-river-01&orientation=landscape",
    label: "Caravan by the River", icon: "ri-caravan-line", buildTypes: ["caravan"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=rugged%204WD%20ute%20parked%20on%20a%20remote%20New%20Zealand%20high%20country%20station%20track%2C%20volcanic%20plateau%20landscape%2C%20solar%20panel%20on%20canopy%20roof%2C%20dramatic%20wide%20open%20sky%2C%20tussock%20and%20volcanic%20rock%20terrain%2C%20photorealistic%2C%20New%20Zealand%20backcountry%20adventure%2C%20simple%20volcanic%20plateau%20background&width=1920&height=1080&seq=hero-nz-ute-highcountry-01&orientation=landscape",
    label: "Ute in High Country", icon: "ri-truck-line", buildTypes: ["vehicle"],
  },
];

// ── Pacific Northwest / Canada ────────────────────────────────────────────────
const PACIFIC_NW_SLIDES: HeroSlide[] = [
  {
    src: "https://readdy.ai/api/search-image?query=rustic%20log%20cabin%20deep%20in%20a%20British%20Columbia%20old-growth%20cedar%20forest%2C%20solar%20panels%20on%20cedar%20shake%20roof%2C%20misty%20Pacific%20Northwest%20forest%20atmosphere%2C%20ferns%20and%20moss%20covered%20ground%2C%20photorealistic%2C%20remote%20Canadian%20wilderness%2C%20deep%20green%20forest%20background%2C%20soft%20diffused%20light%20through%20tall%20Douglas%20fir%20trees&width=1920&height=1080&seq=hero-pnw-cabin-cedar-01&orientation=landscape",
    label: "BC Forest Cabin", icon: "ri-home-3-line", buildTypes: ["cabin"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=converted%20Sprinter%20van%20parked%20on%20a%20forest%20service%20road%20in%20the%20Pacific%20Northwest%2C%20towering%20Douglas%20fir%20trees%20surrounding%2C%20solar%20panels%20on%20van%20roof%2C%20misty%20morning%20light%20filtering%20through%20forest%20canopy%2C%20photorealistic%2C%20Pacific%20Northwest%20van%20life%2C%20deep%20green%20cedar%20forest%20background%2C%20rain-washed%20gravel%20road&width=1920&height=1080&seq=hero-pnw-van-forest-01&orientation=landscape",
    label: "Van in BC Forest", icon: "ri-car-line", buildTypes: ["van"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=wooden%20sailboat%20anchored%20in%20a%20calm%20British%20Columbia%20inlet%2C%20Salish%20Sea%2C%20forested%20mountains%20rising%20from%20the%20water%2C%20solar%20panels%20on%20stern%20arch%2C%20overcast%20Pacific%20Northwest%20sky%2C%20photorealistic%2C%20remote%20Canadian%20coastal%20anchorage%2C%20dark%20green%20forested%20mountains%20background%2C%20still%20grey%20water&width=1920&height=1080&seq=hero-pnw-boat-salish-01&orientation=landscape",
    label: "Boat in Salish Sea", icon: "ri-ship-line", buildTypes: ["boat"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=old%20Airstream%20caravan%20parked%20in%20a%20clearing%20in%20a%20Pacific%20Northwest%20forest%2C%20tall%20cedar%20trees%20surrounding%2C%20solar%20panels%20on%20curved%20aluminium%20roof%2C%20autumn%20leaves%20on%20ground%2C%20photorealistic%2C%20Canadian%20forest%20camping%2C%20simple%20forest%20background%20with%20cedar%20and%20fir%20trees&width=1920&height=1080&seq=hero-pnw-caravan-forest-01&orientation=landscape",
    label: "Caravan in the Forest", icon: "ri-caravan-line", buildTypes: ["caravan"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=4WD%20pickup%20truck%20on%20a%20remote%20logging%20road%20in%20British%20Columbia%2C%20dense%20Pacific%20Northwest%20forest%20on%20both%20sides%2C%20solar%20panel%20on%20truck%20canopy%2C%20overcast%20moody%20sky%2C%20photorealistic%2C%20Canadian%20backcountry%20adventure%2C%20simple%20dark%20green%20forest%20background&width=1920&height=1080&seq=hero-pnw-ute-logging-01&orientation=landscape",
    label: "Truck on Logging Road", icon: "ri-truck-line", buildTypes: ["vehicle"],
  },
];

// ── Eastern Seaboard / Canada East ───────────────────────────────────────────
const EASTERN_SEABOARD_SLIDES: HeroSlide[] = [
  {
    src: "https://readdy.ai/api/search-image?query=rustic%20off-grid%20cabin%20in%20a%20New%20England%20maple%20forest%20in%20autumn%2C%20brilliant%20red%20and%20orange%20foliage%20surrounding%2C%20solar%20panels%20on%20metal%20roof%2C%20granite%20boulders%20in%20foreground%2C%20photorealistic%2C%20remote%20New%20England%20wilderness%2C%20stunning%20autumn%20maple%20forest%20background&width=1920&height=1080&seq=hero-es-cabin-maple-01&orientation=landscape",
    label: "Autumn Cabin", icon: "ri-home-3-line", buildTypes: ["cabin"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=converted%20campervan%20parked%20on%20a%20coastal%20Maine%20road%2C%20Atlantic%20Ocean%20visible%2C%20rocky%20coastline%2C%20autumn%20foliage%20on%20hillside%2C%20solar%20panels%20on%20van%20roof%2C%20photorealistic%2C%20New%20England%20coastal%20van%20life%2C%20dramatic%20Atlantic%20coast%20background%20with%20autumn%20colours&width=1920&height=1080&seq=hero-es-van-maine-01&orientation=landscape",
    label: "Van on the Atlantic Coast", icon: "ri-car-line", buildTypes: ["van"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=classic%20wooden%20lobster%20boat%20converted%20to%20liveaboard%20in%20a%20Nova%20Scotia%20harbour%2C%20solar%20panels%20on%20cabin%20roof%2C%20weathered%20wooden%20dock%2C%20autumn%20foliage%20on%20hillside%20behind%2C%20photorealistic%2C%20Atlantic%20Canada%20maritime%20scene%2C%20simple%20harbour%20background%20with%20autumn%20colours&width=1920&height=1080&seq=hero-es-boat-nova-01&orientation=landscape",
    label: "Boat in Nova Scotia", icon: "ri-ship-line", buildTypes: ["boat"],
  },
];

// ── UK Moorland ───────────────────────────────────────────────────────────────
const UK_MOORLAND_SLIDES: HeroSlide[] = [
  {
    src: "https://readdy.ai/api/search-image?query=stone%20cottage%20off-grid%20on%20Scottish%20moorland%2C%20heather%20in%20bloom%20purple%20and%20green%2C%20solar%20panels%20on%20slate%20roof%2C%20dramatic%20overcast%20Highland%20sky%2C%20photorealistic%2C%20remote%20Scottish%20wilderness%2C%20simple%20moorland%20background%20with%20heather%20and%20rolling%20hills&width=1920&height=1080&seq=hero-uk-cabin-moor-01&orientation=landscape",
    label: "Scottish Cottage", icon: "ri-home-3-line", buildTypes: ["cabin"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=converted%20Land%20Rover%20Defender%20camper%20parked%20on%20a%20Welsh%20mountain%20pass%2C%20dramatic%20moorland%20landscape%2C%20solar%20panel%20on%20roof%20rack%2C%20moody%20overcast%20sky%2C%20photorealistic%2C%20British%20off-grid%20adventure%2C%20simple%20moorland%20and%20mountain%20background&width=1920&height=1080&seq=hero-uk-van-wales-01&orientation=landscape",
    label: "Defender on the Moors", icon: "ri-car-line", buildTypes: ["van", "vehicle"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=classic%20British%20narrowboat%20on%20a%20Scottish%20loch%2C%20solar%20panels%20on%20cabin%20roof%2C%20heather%20covered%20hills%20surrounding%2C%20still%20dark%20water%2C%20photorealistic%2C%20remote%20Scottish%20loch%2C%20simple%20moorland%20and%20loch%20background&width=1920&height=1080&seq=hero-uk-boat-loch-01&orientation=landscape",
    label: "Narrowboat on a Loch", icon: "ri-ship-line", buildTypes: ["boat"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=vintage%20British%20caravan%20parked%20on%20a%20Cornish%20clifftop%2C%20Atlantic%20Ocean%20visible%20below%2C%20heather%20and%20gorse%20surrounding%2C%20solar%20panel%20on%20roof%2C%20photorealistic%2C%20British%20coastal%20camping%2C%20simple%20Cornish%20cliff%20and%20ocean%20background&width=1920&height=1080&seq=hero-uk-caravan-cornwall-01&orientation=landscape",
    label: "Caravan on the Cliffs", icon: "ri-caravan-line", buildTypes: ["caravan"],
  },
];

// ── Outback / Australia ───────────────────────────────────────────────────────
const OUTBACK_SLIDES: HeroSlide[] = [
  {
    src: "https://readdy.ai/api/search-image?query=old%20beat-up%20white%20transit%20van%20DIY%20camper%20conversion%20parked%20on%20dusty%20outback%20dirt%20road%2C%20two%20mismatched%20solar%20panels%20bolted%20to%20roof%20with%20basic%20metal%20brackets%2C%20faded%20paint%2C%20red%20dust%20on%20tyres%2C%20scrubby%20dry%20Australian%20bush%20background%2C%20honest%20budget%20off-grid%20build%2C%20photorealistic%2C%20afternoon%20sun%20casting%20long%20shadows%2C%20wide%20angle&width=1920&height=1080&seq=hero-outback-van-01&orientation=landscape",
    label: "Van in the Outback", icon: "ri-car-line", buildTypes: ["van"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=corrugated%20iron%20homestead%20on%20a%20remote%20Australian%20outback%20station%2C%20red%20dirt%20surrounding%2C%20solar%20panel%20array%20on%20roof%2C%20spinifex%20grass%20and%20mulga%20trees%2C%20photorealistic%2C%20remote%20Australian%20outback%20property%2C%20simple%20red%20earth%20and%20blue%20sky%20background&width=1920&height=1080&seq=hero-outback-cabin-01&orientation=landscape",
    label: "Outback Homestead", icon: "ri-home-3-line", buildTypes: ["cabin"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=rugged%20dual-cab%20ute%20pickup%20truck%20with%20aluminium%20canopy%20and%20two%20solar%20panels%20on%20the%20roof%2C%20parked%20on%20a%20remote%20red%20dirt%20track%20in%20the%20Australian%20outback%20at%20golden%20hour%2C%204x4%20adventure%20setup%2C%20tools%20visible%20through%20canopy%20window%2C%20dramatic%20wide%20sky%2C%20photorealistic%2C%20warm%20amber%20tones%2C%20wide%20angle&width=1920&height=1080&seq=hero-outback-ute-01&orientation=landscape",
    label: "Ute in the Outback", icon: "ri-truck-line", buildTypes: ["vehicle"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=old%20vintage%20caravan%20from%20the%201980s%20parked%20on%20a%20grassy%20rural%20property%2C%20two%20solar%20panels%20bolted%20to%20the%20curved%20aluminium%20roof%20with%20basic%20brackets%2C%20faded%20cream%20and%20brown%20paint%2C%20awning%20extended%2C%20basic%20camp%20chairs%20outside%2C%20gum%20trees%20in%20background%2C%20photorealistic%2C%20budget%20DIY%20off-grid%20caravan%20setup%2C%20warm%20afternoon%20light&width=1920&height=1080&seq=hero-outback-caravan-01&orientation=landscape",
    label: "Caravan in the Bush", icon: "ri-caravan-line", buildTypes: ["caravan"],
  },
];

// ── Coastal NSW ───────────────────────────────────────────────────────────────
const COASTAL_NSW_SLIDES: HeroSlide[] = [
  {
    src: "https://readdy.ai/api/search-image?query=older%20fibreglass%20sailing%20yacht%20anchored%20in%20a%20crystal%20clear%20NSW%20coastal%20bay%2C%20turquoise%20Pacific%20water%2C%20white%20sand%20beach%2C%20eucalyptus%20covered%20headland%2C%20two%20solar%20panels%20on%20stern%20arch%2C%20photorealistic%2C%20Australian%20east%20coast%20sailing%2C%20simple%20turquoise%20bay%20and%20eucalyptus%20headland%20background&width=1920&height=1080&seq=hero-nsw-boat-bay-01&orientation=landscape",
    label: "Boat in a NSW Bay", icon: "ri-ship-line", buildTypes: ["boat"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=converted%20campervan%20parked%20on%20a%20NSW%20coastal%20headland%20overlooking%20the%20Pacific%20Ocean%2C%20bleached%20white%20sand%20beach%20below%2C%20coastal%20eucalyptus%20trees%2C%20solar%20panels%20on%20van%20roof%2C%20photorealistic%2C%20Australian%20east%20coast%20van%20life%2C%20simple%20Pacific%20Ocean%20and%20beach%20background&width=1920&height=1080&seq=hero-nsw-van-coast-01&orientation=landscape",
    label: "Van on the NSW Coast", icon: "ri-car-line", buildTypes: ["van"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=beach%20shack%20off-grid%20cabin%20on%20a%20remote%20NSW%20coastal%20property%2C%20solar%20panels%20on%20corrugated%20iron%20roof%2C%20coastal%20eucalyptus%20trees%2C%20Pacific%20Ocean%20visible%2C%20photorealistic%2C%20Australian%20coastal%20off-grid%20living%2C%20simple%20coastal%20background%20with%20eucalyptus%20and%20ocean&width=1920&height=1080&seq=hero-nsw-cabin-coast-01&orientation=landscape",
    label: "Coastal Beach Shack", icon: "ri-home-3-line", buildTypes: ["cabin"],
  },
];

// ── Nordic / Europe ───────────────────────────────────────────────────────────
const NORDIC_SLIDES: HeroSlide[] = [
  {
    src: "https://readdy.ai/api/search-image?query=Scandinavian%20off-grid%20cabin%20on%20a%20Norwegian%20fjord%2C%20birch%20trees%20surrounding%2C%20solar%20panels%20on%20turf%20roof%2C%20still%20dark%20fjord%20water%2C%20dramatic%20mountain%20backdrop%2C%20photorealistic%2C%20remote%20Nordic%20wilderness%2C%20simple%20fjord%20and%20mountain%20background&width=1920&height=1080&seq=hero-nordic-cabin-fjord-01&orientation=landscape",
    label: "Nordic Fjord Cabin", icon: "ri-home-3-line", buildTypes: ["cabin"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=converted%20Volkswagen%20van%20parked%20on%20a%20Scandinavian%20forest%20road%2C%20birch%20trees%20in%20autumn%20gold%2C%20solar%20panels%20on%20roof%2C%20misty%20morning%20light%2C%20photorealistic%2C%20Nordic%20van%20life%2C%20simple%20birch%20forest%20background%20with%20autumn%20colours&width=1920&height=1080&seq=hero-nordic-van-birch-01&orientation=landscape",
    label: "Van in Birch Forest", icon: "ri-car-line", buildTypes: ["van"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=wooden%20sailing%20boat%20anchored%20in%20a%20Norwegian%20fjord%2C%20steep%20mountain%20walls%20rising%20from%20dark%20water%2C%20solar%20panels%20on%20cabin%20roof%2C%20overcast%20Nordic%20sky%2C%20photorealistic%2C%20remote%20Scandinavian%20fjord%20anchorage%2C%20simple%20dramatic%20fjord%20background&width=1920&height=1080&seq=hero-nordic-boat-fjord-01&orientation=landscape",
    label: "Boat in a Norwegian Fjord", icon: "ri-ship-line", buildTypes: ["boat"],
  },
];

// ── South Africa ──────────────────────────────────────────────────────────────
const FYNBOS_SLIDES: HeroSlide[] = [
  {
    src: "https://readdy.ai/api/search-image?query=off-grid%20Cape%20Dutch%20style%20farmhouse%20on%20the%20Cape%20Winelands%2C%20fynbos%20surrounding%2C%20solar%20panels%20on%20whitewashed%20roof%2C%20Table%20Mountain%20visible%20in%20distance%2C%20photorealistic%2C%20South%20African%20Cape%20countryside%2C%20simple%20fynbos%20and%20mountain%20background&width=1920&height=1080&seq=hero-fynbos-cabin-cape-01&orientation=landscape",
    label: "Cape Farmhouse", icon: "ri-home-3-line", buildTypes: ["cabin"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=converted%20Land%20Cruiser%204WD%20camper%20parked%20on%20a%20Cape%20coastal%20road%2C%20fynbos%20and%20protea%20flowers%20surrounding%2C%20Atlantic%20Ocean%20visible%2C%20solar%20panel%20on%20roof%20rack%2C%20photorealistic%2C%20South%20African%20coastal%20adventure%2C%20simple%20fynbos%20and%20ocean%20background&width=1920&height=1080&seq=hero-fynbos-van-coast-01&orientation=landscape",
    label: "4WD on the Cape Coast", icon: "ri-car-line", buildTypes: ["van", "vehicle"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=wooden%20sailing%20yacht%20anchored%20in%20a%20Cape%20Town%20bay%2C%20Table%20Mountain%20backdrop%2C%20solar%20panels%20on%20stern%20arch%2C%20clear%20blue%20Atlantic%20water%2C%20photorealistic%2C%20South%20African%20sailing%2C%20simple%20Table%20Mountain%20and%20bay%20background&width=1920&height=1080&seq=hero-fynbos-boat-cape-01&orientation=landscape",
    label: "Boat in Cape Town Bay", icon: "ri-ship-line", buildTypes: ["boat"],
  },
];

// ── Great Plains / Central USA ────────────────────────────────────────────────
const GREAT_PLAINS_SLIDES: HeroSlide[] = [
  {
    src: "https://readdy.ai/api/search-image?query=off-grid%20homestead%20on%20the%20American%20Great%20Plains%2C%20vast%20prairie%20grassland%20surrounding%2C%20large%20solar%20panel%20array%2C%20dramatic%20big%20sky%20with%20cumulus%20clouds%2C%20photorealistic%2C%20remote%20American%20prairie%2C%20simple%20golden%20grassland%20and%20big%20sky%20background&width=1920&height=1080&seq=hero-gp-cabin-plains-01&orientation=landscape",
    label: "Prairie Homestead", icon: "ri-home-3-line", buildTypes: ["cabin"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=converted%20pickup%20truck%20camper%20on%20a%20remote%20Southwest%20USA%20desert%20highway%2C%20red%20mesa%20landscape%2C%20solar%20panels%20on%20camper%20roof%2C%20dramatic%20sunset%20sky%2C%20photorealistic%2C%20American%20Southwest%20adventure%2C%20simple%20red%20mesa%20and%20desert%20sky%20background&width=1920&height=1080&seq=hero-gp-van-mesa-01&orientation=landscape",
    label: "Truck Camper in the Southwest", icon: "ri-truck-line", buildTypes: ["van", "vehicle"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=large%20motorhome%20RV%20parked%20in%20a%20red%20rock%20canyon%20in%20Utah%2C%20dramatic%20sandstone%20cliffs%2C%20solar%20panels%20on%20roof%2C%20clear%20blue%20sky%2C%20photorealistic%2C%20American%20Southwest%20RV%20camping%2C%20simple%20red%20rock%20canyon%20background&width=1920&height=1080&seq=hero-gp-rv-canyon-01&orientation=landscape",
    label: "RV in Red Rock Country", icon: "ri-caravan-line", buildTypes: ["rv"],
  },
];

// ── Temperate South / Victoria & Tasmania ─────────────────────────────────────
const TEMPERATE_SOUTH_SLIDES: HeroSlide[] = [
  {
    src: "https://readdy.ai/api/search-image?query=rustic%20off-grid%20cabin%20nestled%20in%20dense%20mountain%20ash%20forest%20in%20the%20Dandenong%20Ranges%20Victoria%20Australia%2C%20solar%20panels%20on%20corrugated%20iron%20roof%2C%20tall%20eucalyptus%20trees%20surrounding%2C%20misty%20morning%20light%20filtering%20through%20forest%20canopy%2C%20photorealistic%2C%20cool%20temperate%20Australian%20forest%2C%20deep%20green%20tones%2C%20simple%20forest%20background&width=1920&height=1080&seq=hero-vic-cabin-dandenong-01&orientation=landscape",
    label: "Dandenong Cabin", icon: "ri-home-3-line", buildTypes: ["cabin"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=converted%20campervan%20parked%20on%20the%20Great%20Ocean%20Road%20Victoria%20Australia%2C%20dramatic%20limestone%20cliffs%20and%20Southern%20Ocean%20visible%2C%20solar%20panels%20on%20van%20roof%2C%20overcast%20moody%20sky%2C%20photorealistic%2C%20iconic%20Australian%20coastal%20road%2C%20teal%20grey%20ocean%20background%2C%20rugged%20cliff%20scenery&width=1920&height=1080&seq=hero-vic-van-gor-01&orientation=landscape",
    label: "Van on Great Ocean Road", icon: "ri-car-line", buildTypes: ["van"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=sailing%20yacht%20anchored%20in%20a%20calm%20Tasmanian%20bay%2C%20wild%20rugged%20coastline%2C%20dense%20temperate%20rainforest%20on%20hills%2C%20solar%20panels%20on%20stern%20arch%2C%20overcast%20moody%20sky%2C%20photorealistic%2C%20remote%20Tasmanian%20wilderness%20anchorage%2C%20dark%20green%20forest%20and%20grey%20water%20background&width=1920&height=1080&seq=hero-tas-boat-bay-01&orientation=landscape",
    label: "Boat in Tassie", icon: "ri-ship-line", buildTypes: ["boat"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=old%20caravan%20parked%20in%20a%20clearing%20in%20the%20Otway%20Ranges%20Victoria%20Australia%2C%20tall%20mountain%20ash%20trees%20surrounding%2C%20solar%20panel%20on%20roof%2C%20cool%20misty%20morning%2C%20photorealistic%2C%20Victorian%20temperate%20rainforest%20camping%2C%20simple%20deep%20green%20forest%20background&width=1920&height=1080&seq=hero-vic-caravan-otway-01&orientation=landscape",
    label: "Caravan in the Otways", icon: "ri-caravan-line", buildTypes: ["caravan"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=rugged%204WD%20ute%20on%20a%20remote%20track%20in%20the%20Victorian%20High%20Country%2C%20alpine%20ash%20forest%2C%20solar%20panel%20on%20canopy%2C%20dramatic%20mountain%20backdrop%2C%20photorealistic%2C%20Victorian%20alpine%20adventure%2C%20simple%20mountain%20and%20forest%20background&width=1920&height=1080&seq=hero-vic-ute-highcountry-01&orientation=landscape",
    label: "Ute in High Country", icon: "ri-truck-line", buildTypes: ["vehicle"],
  },
];

// ── California & Southwest ────────────────────────────────────────────────────
const CALIFORNIA_SW_SLIDES: HeroSlide[] = [
  {
    src: "https://readdy.ai/api/search-image?query=converted%20Sprinter%20van%20parked%20on%20a%20golden%20California%20coastal%20highway%2C%20Pacific%20Ocean%20visible%2C%20golden%20hills%20in%20background%2C%20solar%20panels%20on%20van%20roof%2C%20warm%20afternoon%20light%2C%20photorealistic%2C%20California%20van%20life%2C%20simple%20golden%20hills%20and%20Pacific%20coast%20background&width=1920&height=1080&seq=hero-ca-van-coast-01&orientation=landscape",
    label: "Van on the California Coast", icon: "ri-car-line", buildTypes: ["van"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=off-grid%20cabin%20in%20the%20Joshua%20Tree%20desert%20California%2C%20dramatic%20boulder%20landscape%2C%20solar%20panels%20on%20flat%20roof%2C%20clear%20blue%20sky%2C%20Joshua%20trees%20surrounding%2C%20photorealistic%2C%20California%20desert%20off-grid%20living%2C%20simple%20desert%20and%20boulder%20background&width=1920&height=1080&seq=hero-ca-cabin-joshua-01&orientation=landscape",
    label: "Desert Cabin", icon: "ri-home-3-line", buildTypes: ["cabin"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=large%20motorhome%20RV%20parked%20in%20a%20red%20rock%20canyon%20in%20Arizona%2C%20dramatic%20sandstone%20cliffs%2C%20solar%20panels%20on%20roof%2C%20clear%20blue%20sky%2C%20photorealistic%2C%20American%20Southwest%20RV%20camping%2C%20simple%20red%20rock%20canyon%20background&width=1920&height=1080&seq=hero-az-rv-canyon-01&orientation=landscape",
    label: "RV in Red Rock Country", icon: "ri-caravan-line", buildTypes: ["rv"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=rugged%20pickup%20truck%20camper%20on%20a%20remote%20Nevada%20desert%20highway%2C%20vast%20open%20desert%20landscape%2C%20solar%20panels%20on%20camper%20roof%2C%20dramatic%20sunset%20sky%2C%20photorealistic%2C%20American%20Southwest%20adventure%2C%20simple%20desert%20and%20sky%20background&width=1920&height=1080&seq=hero-nv-ute-desert-01&orientation=landscape",
    label: "Truck Camper in the Desert", icon: "ri-truck-line", buildTypes: ["vehicle"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=sailing%20yacht%20anchored%20in%20a%20calm%20California%20bay%2C%20golden%20hills%20surrounding%2C%20solar%20panels%20on%20stern%20arch%2C%20warm%20afternoon%20light%2C%20photorealistic%2C%20California%20coastal%20sailing%2C%20simple%20golden%20hills%20and%20bay%20background&width=1920&height=1080&seq=hero-ca-boat-bay-01&orientation=landscape",
    label: "Boat in a California Bay", icon: "ri-ship-line", buildTypes: ["boat"],
  },
];

// ── Rocky Mountain ────────────────────────────────────────────────────────────
const ROCKY_MOUNTAIN_SLIDES: HeroSlide[] = [
  {
    src: "https://readdy.ai/api/search-image?query=rustic%20off-grid%20log%20cabin%20in%20a%20Colorado%20aspen%20forest%20in%20autumn%2C%20brilliant%20gold%20and%20orange%20foliage%2C%20solar%20panels%20on%20metal%20roof%2C%20Rocky%20Mountain%20peaks%20in%20background%2C%20photorealistic%2C%20Colorado%20mountain%20retreat%2C%20stunning%20autumn%20aspen%20forest%20background&width=1920&height=1080&seq=hero-co-cabin-aspen-01&orientation=landscape",
    label: "Aspen Cabin", icon: "ri-home-3-line", buildTypes: ["cabin"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=converted%20van%20parked%20on%20a%20Montana%20mountain%20pass%2C%20dramatic%20Rocky%20Mountain%20peaks%2C%20alpine%20meadow%2C%20solar%20panels%20on%20van%20roof%2C%20clear%20blue%20sky%2C%20photorealistic%2C%20Montana%20van%20life%2C%20simple%20mountain%20and%20meadow%20background&width=1920&height=1080&seq=hero-mt-van-pass-01&orientation=landscape",
    label: "Van in Montana", icon: "ri-car-line", buildTypes: ["van"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=4WD%20pickup%20truck%20on%20a%20remote%20Wyoming%20mountain%20track%2C%20dramatic%20granite%20peaks%2C%20alpine%20lake%20visible%2C%20solar%20panel%20on%20canopy%2C%20photorealistic%2C%20Wyoming%20backcountry%20adventure%2C%20simple%20mountain%20and%20lake%20background&width=1920&height=1080&seq=hero-wy-ute-mountain-01&orientation=landscape",
    label: "Truck in Wyoming", icon: "ri-truck-line", buildTypes: ["vehicle"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=old%20Airstream%20caravan%20parked%20in%20a%20Colorado%20mountain%20meadow%2C%20aspen%20trees%20in%20autumn%20gold%2C%20solar%20panels%20on%20curved%20roof%2C%20Rocky%20Mountain%20backdrop%2C%20photorealistic%2C%20Colorado%20mountain%20camping%2C%20simple%20aspen%20and%20mountain%20background&width=1920&height=1080&seq=hero-co-caravan-meadow-01&orientation=landscape",
    label: "Caravan in the Rockies", icon: "ri-caravan-line", buildTypes: ["caravan"],
  },
];

// ── Mediterranean ─────────────────────────────────────────────────────────────
const MEDITERRANEAN_SLIDES: HeroSlide[] = [
  {
    src: "https://readdy.ai/api/search-image?query=rustic%20stone%20farmhouse%20off-grid%20in%20the%20Spanish%20countryside%2C%20olive%20grove%20surrounding%2C%20solar%20panels%20on%20terracotta%20roof%2C%20warm%20golden%20afternoon%20light%2C%20photorealistic%2C%20Mediterranean%20rural%20off-grid%20living%2C%20simple%20olive%20grove%20and%20blue%20sky%20background&width=1920&height=1080&seq=hero-med-cabin-spain-01&orientation=landscape",
    label: "Spanish Farmhouse", icon: "ri-home-3-line", buildTypes: ["cabin"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=classic%20wooden%20sailing%20yacht%20anchored%20in%20a%20turquoise%20Greek%20island%20bay%2C%20white%20limestone%20cliffs%2C%20solar%20panels%20on%20stern%20arch%2C%20clear%20blue%20Mediterranean%20water%2C%20photorealistic%2C%20Greek%20island%20sailing%2C%20simple%20turquoise%20bay%20and%20limestone%20background&width=1920&height=1080&seq=hero-med-boat-greece-01&orientation=landscape",
    label: "Boat in Greece", icon: "ri-ship-line", buildTypes: ["boat"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=converted%20campervan%20parked%20on%20a%20coastal%20road%20in%20southern%20France%2C%20lavender%20fields%20visible%2C%20Mediterranean%20Sea%20in%20background%2C%20solar%20panels%20on%20van%20roof%2C%20warm%20golden%20light%2C%20photorealistic%2C%20French%20Riviera%20van%20life%2C%20simple%20lavender%20and%20sea%20background&width=1920&height=1080&seq=hero-med-van-france-01&orientation=landscape",
    label: "Van in Southern France", icon: "ri-car-line", buildTypes: ["van"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=vintage%20caravan%20parked%20in%20a%20Moroccan%20olive%20grove%2C%20terracotta%20earth%2C%20ancient%20olive%20trees%2C%20solar%20panel%20on%20roof%2C%20warm%20afternoon%20light%2C%20photorealistic%2C%20North%20African%20camping%2C%20simple%20olive%20grove%20and%20terracotta%20background&width=1920&height=1080&seq=hero-med-caravan-morocco-01&orientation=landscape",
    label: "Caravan in Morocco", icon: "ri-caravan-line", buildTypes: ["caravan"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=rugged%204WD%20on%20a%20remote%20Italian%20mountain%20track%2C%20dramatic%20Apennine%20peaks%2C%20ancient%20stone%20village%20visible%20in%20valley%2C%20solar%20panel%20on%20roof%20rack%2C%20photorealistic%2C%20Italian%20backcountry%20adventure%2C%20simple%20mountain%20and%20valley%20background&width=1920&height=1080&seq=hero-med-ute-italy-01&orientation=landscape",
    label: "4WD in Italy", icon: "ri-truck-line", buildTypes: ["vehicle"],
  },
];

// ── Savanna / East Africa ─────────────────────────────────────────────────────
const SAVANNA_SLIDES: HeroSlide[] = [
  {
    src: "https://readdy.ai/api/search-image?query=off-grid%20safari%20lodge%20on%20the%20East%20African%20savanna%2C%20acacia%20trees%20surrounding%2C%20large%20solar%20panel%20array%20on%20thatched%20roof%2C%20dramatic%20golden%20sunset%20sky%2C%20photorealistic%2C%20Kenya%20Tanzania%20safari%20camp%2C%20simple%20savanna%20and%20acacia%20background&width=1920&height=1080&seq=hero-sav-cabin-lodge-01&orientation=landscape",
    label: "Safari Lodge", icon: "ri-home-3-line", buildTypes: ["cabin"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=converted%20Land%20Cruiser%204WD%20camper%20on%20a%20remote%20East%20African%20savanna%20track%2C%20acacia%20trees%2C%20dramatic%20big%20sky%2C%20solar%20panel%20on%20roof%20rack%2C%20photorealistic%2C%20African%20overland%20adventure%2C%20simple%20savanna%20and%20big%20sky%20background&width=1920&height=1080&seq=hero-sav-van-overland-01&orientation=landscape",
    label: "Overland in Africa", icon: "ri-car-line", buildTypes: ["van", "vehicle"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=rugged%20expedition%20truck%20camper%20parked%20on%20a%20red%20laterite%20road%20in%20East%20Africa%2C%20vast%20savanna%20landscape%2C%20acacia%20silhouettes%2C%20solar%20panels%20on%20roof%2C%20dramatic%20sunset%2C%20photorealistic%2C%20African%20expedition%20camping%2C%20simple%20savanna%20and%20sunset%20background&width=1920&height=1080&seq=hero-sav-ute-track-01&orientation=landscape",
    label: "Expedition Truck", icon: "ri-truck-line", buildTypes: ["vehicle"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=wooden%20dhow%20sailing%20boat%20on%20the%20East%20African%20coast%2C%20turquoise%20Indian%20Ocean%2C%20palm%20trees%20on%20shore%2C%20solar%20panels%20on%20cabin%20roof%2C%20photorealistic%2C%20Swahili%20coast%20sailing%2C%20simple%20turquoise%20ocean%20and%20palm%20background&width=1920&height=1080&seq=hero-sav-boat-coast-01&orientation=landscape",
    label: "Dhow on the Coast", icon: "ri-ship-line", buildTypes: ["boat"],
  },
];

// ── Tropical Monsoon / SE Asia ────────────────────────────────────────────────
const TROPICAL_MONSOON_SLIDES: HeroSlide[] = [
  {
    src: "https://readdy.ai/api/search-image?query=off-grid%20bamboo%20and%20timber%20eco-cabin%20in%20a%20dense%20tropical%20jungle%20in%20Thailand%2C%20solar%20panels%20on%20palm%20leaf%20roof%2C%20lush%20green%20jungle%20surrounding%2C%20photorealistic%2C%20Southeast%20Asian%20off-grid%20living%2C%20simple%20tropical%20jungle%20background&width=1920&height=1080&seq=hero-trop-cabin-thai-01&orientation=landscape",
    label: "Jungle Cabin", icon: "ri-home-3-line", buildTypes: ["cabin"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=converted%20van%20parked%20on%20a%20remote%20jungle%20road%20in%20Bali%20Indonesia%2C%20dense%20tropical%20vegetation%2C%20solar%20panels%20on%20van%20roof%2C%20warm%20humid%20light%2C%20photorealistic%2C%20Southeast%20Asian%20van%20life%2C%20simple%20tropical%20jungle%20road%20background&width=1920&height=1080&seq=hero-trop-van-bali-01&orientation=landscape",
    label: "Van in Bali", icon: "ri-car-line", buildTypes: ["van"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=traditional%20wooden%20sailing%20boat%20anchored%20in%20a%20turquoise%20Philippine%20island%20bay%2C%20tropical%20jungle%20covered%20islands%2C%20solar%20panels%20on%20cabin%20roof%2C%20photorealistic%2C%20Philippine%20island%20sailing%2C%20simple%20turquoise%20bay%20and%20jungle%20island%20background&width=1920&height=1080&seq=hero-trop-boat-phil-01&orientation=landscape",
    label: "Boat in the Philippines", icon: "ri-ship-line", buildTypes: ["boat"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=rugged%204WD%20on%20a%20remote%20jungle%20track%20in%20Malaysia%2C%20dense%20tropical%20rainforest%20on%20both%20sides%2C%20solar%20panel%20on%20roof%20rack%2C%20photorealistic%2C%20Malaysian%20jungle%20adventure%2C%20simple%20tropical%20rainforest%20background&width=1920&height=1080&seq=hero-trop-ute-malaysia-01&orientation=landscape",
    label: "4WD in Malaysian Jungle", icon: "ri-truck-line", buildTypes: ["vehicle"],
  },
];

// ── Indian Subcontinent ───────────────────────────────────────────────────────
const INDIAN_SUBCONTINENT_SLIDES: HeroSlide[] = [
  {
    src: "https://readdy.ai/api/search-image?query=off-grid%20stone%20cottage%20in%20the%20Himalayan%20foothills%20of%20northern%20India%2C%20terraced%20fields%20surrounding%2C%20solar%20panels%20on%20slate%20roof%2C%20dramatic%20mountain%20backdrop%2C%20photorealistic%2C%20Indian%20Himalayan%20off-grid%20living%2C%20simple%20mountain%20and%20terraced%20field%20background&width=1920&height=1080&seq=hero-in-cabin-himalaya-01&orientation=landscape",
    label: "Himalayan Cottage", icon: "ri-home-3-line", buildTypes: ["cabin"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=converted%20Ambassador%20car%20camper%20on%20a%20remote%20Rajasthan%20desert%20road%2C%20sand%20dunes%2C%20warm%20ochre%20landscape%2C%20solar%20panel%20on%20roof%2C%20photorealistic%2C%20Indian%20desert%20road%20trip%2C%20simple%20sand%20dune%20and%20desert%20sky%20background&width=1920&height=1080&seq=hero-in-van-rajasthan-01&orientation=landscape",
    label: "Road Trip in Rajasthan", icon: "ri-car-line", buildTypes: ["van"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=traditional%20wooden%20houseboat%20on%20the%20Kerala%20backwaters%20India%2C%20lush%20green%20palm%20trees%2C%20solar%20panels%20on%20thatched%20roof%2C%20calm%20still%20water%2C%20photorealistic%2C%20Kerala%20houseboat%20off-grid%2C%20simple%20backwater%20and%20palm%20background&width=1920&height=1080&seq=hero-in-boat-kerala-01&orientation=landscape",
    label: "Houseboat in Kerala", icon: "ri-ship-line", buildTypes: ["boat"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=rugged%20Mahindra%204WD%20on%20a%20remote%20Himalayan%20mountain%20track%2C%20dramatic%20peaks%2C%20prayer%20flags%2C%20solar%20panel%20on%20roof%20rack%2C%20photorealistic%2C%20Indian%20Himalayan%20adventure%2C%20simple%20mountain%20and%20prayer%20flag%20background&width=1920&height=1080&seq=hero-in-ute-himalaya-01&orientation=landscape",
    label: "4WD in the Himalayas", icon: "ri-truck-line", buildTypes: ["vehicle"],
  },
];

// ── East Asian Minimal ────────────────────────────────────────────────────────
const EAST_ASIAN_SLIDES: HeroSlide[] = [
  {
    src: "https://readdy.ai/api/search-image?query=minimalist%20off-grid%20cabin%20in%20a%20Japanese%20bamboo%20forest%2C%20solar%20panels%20on%20clean%20modern%20roof%2C%20misty%20mountain%20backdrop%2C%20photorealistic%2C%20Japanese%20off-grid%20living%2C%20simple%20bamboo%20forest%20and%20mountain%20mist%20background&width=1920&height=1080&seq=hero-ea-cabin-japan-01&orientation=landscape",
    label: "Japanese Forest Cabin", icon: "ri-home-3-line", buildTypes: ["cabin"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=converted%20Hiace%20van%20parked%20on%20a%20remote%20Japanese%20mountain%20road%2C%20cherry%20blossom%20trees%2C%20solar%20panels%20on%20van%20roof%2C%20misty%20mountain%20backdrop%2C%20photorealistic%2C%20Japanese%20van%20life%2C%20simple%20cherry%20blossom%20and%20mountain%20background&width=1920&height=1080&seq=hero-ea-van-japan-01&orientation=landscape",
    label: "Van in Japan", icon: "ri-car-line", buildTypes: ["van"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=traditional%20wooden%20junk%20sailing%20boat%20in%20a%20calm%20South%20Korean%20coastal%20bay%2C%20green%20forested%20islands%2C%20solar%20panels%20on%20cabin%20roof%2C%20misty%20morning%20light%2C%20photorealistic%2C%20Korean%20coastal%20sailing%2C%20simple%20forested%20island%20and%20bay%20background&width=1920&height=1080&seq=hero-ea-boat-korea-01&orientation=landscape",
    label: "Boat in Korea", icon: "ri-ship-line", buildTypes: ["boat"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=rugged%204WD%20on%20a%20remote%20Taiwanese%20mountain%20road%2C%20dramatic%20forested%20peaks%2C%20solar%20panel%20on%20roof%20rack%2C%20misty%20mountain%20atmosphere%2C%20photorealistic%2C%20Taiwanese%20mountain%20adventure%2C%20simple%20forested%20mountain%20background&width=1920&height=1080&seq=hero-ea-ute-taiwan-01&orientation=landscape",
    label: "4WD in Taiwan", icon: "ri-truck-line", buildTypes: ["vehicle"],
  },
];

// ── Desert & Oasis / Middle East ──────────────────────────────────────────────
const DESERT_OASIS_SLIDES: HeroSlide[] = [
  {
    src: "https://readdy.ai/api/search-image?query=off-grid%20desert%20camp%20in%20the%20UAE%20Empty%20Quarter%2C%20vast%20golden%20sand%20dunes%2C%20large%20solar%20panel%20array%2C%20dramatic%20sunset%20sky%2C%20photorealistic%2C%20Arabian%20desert%20off-grid%20camp%2C%20simple%20sand%20dune%20and%20sunset%20background&width=1920&height=1080&seq=hero-me-cabin-uae-01&orientation=landscape",
    label: "Desert Camp", icon: "ri-home-3-line", buildTypes: ["cabin"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=converted%20Land%20Cruiser%204WD%20camper%20on%20a%20remote%20Jordanian%20desert%20track%2C%20Wadi%20Rum%20red%20rock%20landscape%2C%20solar%20panel%20on%20roof%20rack%2C%20dramatic%20desert%20sky%2C%20photorealistic%2C%20Jordanian%20desert%20adventure%2C%20simple%20red%20rock%20and%20desert%20sky%20background&width=1920&height=1080&seq=hero-me-van-jordan-01&orientation=landscape",
    label: "4WD in Wadi Rum", icon: "ri-car-line", buildTypes: ["van", "vehicle"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=traditional%20dhow%20sailing%20boat%20on%20the%20Arabian%20Gulf%2C%20turquoise%20water%2C%20desert%20coastline%2C%20solar%20panels%20on%20cabin%20roof%2C%20photorealistic%2C%20Arabian%20Gulf%20sailing%2C%20simple%20turquoise%20water%20and%20desert%20coast%20background&width=1920&height=1080&seq=hero-me-boat-gulf-01&orientation=landscape",
    label: "Dhow on the Gulf", icon: "ri-ship-line", buildTypes: ["boat"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=rugged%20expedition%20truck%20on%20a%20remote%20Moroccan%20Sahara%20track%2C%20vast%20sand%20dunes%2C%20solar%20panels%20on%20roof%2C%20dramatic%20golden%20sunset%2C%20photorealistic%2C%20Sahara%20expedition%2C%20simple%20sand%20dune%20and%20sunset%20background&width=1920&height=1080&seq=hero-me-ute-sahara-01&orientation=landscape",
    label: "Expedition in the Sahara", icon: "ri-truck-line", buildTypes: ["vehicle"],
  },
];

// ── Andes & Amazon / Latin America ───────────────────────────────────────────
const ANDES_AMAZON_SLIDES: HeroSlide[] = [
  {
    src: "https://readdy.ai/api/search-image?query=off-grid%20cabin%20in%20the%20Colombian%20cloud%20forest%2C%20dense%20tropical%20vegetation%2C%20solar%20panels%20on%20corrugated%20roof%2C%20misty%20mountain%20backdrop%2C%20photorealistic%2C%20Latin%20American%20cloud%20forest%20off-grid%20living%2C%20simple%20cloud%20forest%20and%20mountain%20background&width=1920&height=1080&seq=hero-la-cabin-colombia-01&orientation=landscape",
    label: "Cloud Forest Cabin", icon: "ri-home-3-line", buildTypes: ["cabin"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=converted%20van%20on%20a%20remote%20Andean%20mountain%20road%20in%20Peru%2C%20dramatic%20Andes%20peaks%2C%20terraced%20fields%2C%20solar%20panels%20on%20van%20roof%2C%20photorealistic%2C%20Peruvian%20Andes%20van%20life%2C%20simple%20Andean%20mountain%20and%20terrace%20background&width=1920&height=1080&seq=hero-la-van-peru-01&orientation=landscape",
    label: "Van in the Andes", icon: "ri-car-line", buildTypes: ["van"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=wooden%20river%20boat%20on%20the%20Amazon%20River%20Brazil%2C%20dense%20jungle%20on%20both%20banks%2C%20solar%20panels%20on%20cabin%20roof%2C%20warm%20humid%20light%2C%20photorealistic%2C%20Amazon%20river%20boat%2C%20simple%20Amazon%20jungle%20and%20river%20background&width=1920&height=1080&seq=hero-la-boat-amazon-01&orientation=landscape",
    label: "Boat on the Amazon", icon: "ri-ship-line", buildTypes: ["boat"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=rugged%204WD%20on%20a%20remote%20Bolivian%20altiplano%20track%2C%20vast%20high%20altitude%20plateau%2C%20dramatic%20sky%2C%20solar%20panel%20on%20roof%20rack%2C%20photorealistic%2C%20Bolivian%20altiplano%20adventure%2C%20simple%20altiplano%20and%20sky%20background&width=1920&height=1080&seq=hero-la-ute-bolivia-01&orientation=landscape",
    label: "4WD on the Altiplano", icon: "ri-truck-line", buildTypes: ["vehicle"],
  },
];

// ── Patagonia ─────────────────────────────────────────────────────────────────
const PATAGONIA_SLIDES: HeroSlide[] = [
  {
    src: "https://readdy.ai/api/search-image?query=off-grid%20cabin%20on%20the%20Patagonian%20steppe%20Chile%2C%20dramatic%20Torres%20del%20Paine%20peaks%20in%20background%2C%20solar%20panels%20on%20roof%2C%20wind-swept%20landscape%2C%20photorealistic%2C%20Patagonian%20off-grid%20living%2C%20simple%20steppe%20and%20dramatic%20mountain%20background&width=1920&height=1080&seq=hero-pat-cabin-torres-01&orientation=landscape",
    label: "Patagonian Cabin", icon: "ri-home-3-line", buildTypes: ["cabin"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=converted%20van%20on%20a%20remote%20Patagonian%20gravel%20road%2C%20dramatic%20wind-swept%20landscape%2C%20Torres%20del%20Paine%20peaks%20visible%2C%20solar%20panels%20on%20van%20roof%2C%20photorealistic%2C%20Patagonian%20van%20life%2C%20simple%20steppe%20and%20mountain%20background&width=1920&height=1080&seq=hero-pat-van-gravel-01&orientation=landscape",
    label: "Van in Patagonia", icon: "ri-car-line", buildTypes: ["van"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=sailing%20yacht%20anchored%20in%20a%20Patagonian%20fjord%20Chile%2C%20dramatic%20glacier%20and%20mountain%20backdrop%2C%20solar%20panels%20on%20stern%20arch%2C%20still%20dark%20water%2C%20photorealistic%2C%20Patagonian%20fjord%20sailing%2C%20simple%20glacier%20and%20fjord%20background&width=1920&height=1080&seq=hero-pat-boat-fjord-01&orientation=landscape",
    label: "Boat in a Patagonian Fjord", icon: "ri-ship-line", buildTypes: ["boat"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=rugged%204WD%20on%20a%20remote%20Patagonian%20track%2C%20dramatic%20wind-swept%20steppe%2C%20condor%20soaring%20overhead%2C%20solar%20panel%20on%20roof%20rack%2C%20photorealistic%2C%20Patagonian%20overland%20adventure%2C%20simple%20steppe%20and%20dramatic%20sky%20background&width=1920&height=1080&seq=hero-pat-ute-steppe-01&orientation=landscape",
    label: "4WD on the Steppe", icon: "ri-truck-line", buildTypes: ["vehicle"],
  },
];

// ── Queensland Tropical ───────────────────────────────────────────────────────
const QUEENSLAND_SLIDES: HeroSlide[] = [
  {
    src: "https://readdy.ai/api/search-image?query=converted%20campervan%20parked%20on%20a%20headland%20overlooking%20the%20Whitsunday%20Islands%20Queensland%20Australia%2C%20vivid%20turquoise%20Coral%20Sea%20water%2C%20tropical%20vegetation%2C%20solar%20panels%20on%20van%20roof%2C%20bright%20sunny%20day%2C%20photorealistic%2C%20Queensland%20tropical%20van%20life%2C%20simple%20turquoise%20ocean%20and%20tropical%20island%20background&width=1920&height=1080&seq=hero-qld-van-whitsunday-01&orientation=landscape",
    label: "Van at the Whitsundays", icon: "ri-car-line", buildTypes: ["van"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=off-grid%20tropical%20cabin%20nestled%20in%20the%20Daintree%20Rainforest%20Queensland%20Australia%2C%20ancient%20dark%20green%20rainforest%20canopy%2C%20solar%20panels%20on%20corrugated%20roof%2C%20warm%20humid%20light%20filtering%20through%20dense%20canopy%2C%20photorealistic%2C%20Queensland%20tropical%20off-grid%20living%2C%20simple%20dense%20rainforest%20background&width=1920&height=1080&seq=hero-qld-cabin-daintree-01&orientation=landscape",
    label: "Daintree Cabin", icon: "ri-home-3-line", buildTypes: ["cabin"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=sailing%20catamaran%20anchored%20in%20a%20turquoise%20Coral%20Sea%20bay%20near%20the%20Great%20Barrier%20Reef%20Queensland%20Australia%2C%20coral%20reef%20visible%20below%20water%2C%20solar%20panels%20on%20cabin%20roof%2C%20bright%20tropical%20sky%2C%20photorealistic%2C%20Queensland%20sailing%2C%20simple%20turquoise%20reef%20and%20tropical%20sky%20background&width=1920&height=1080&seq=hero-qld-boat-reef-01&orientation=landscape",
    label: "Boat on the Reef", icon: "ri-ship-line", buildTypes: ["boat"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=rugged%20dual-cab%20ute%20on%20a%20remote%20Cape%20York%20Peninsula%20track%20Queensland%20Australia%2C%20tropical%20savanna%20landscape%2C%20termite%20mounds%20visible%2C%20solar%20panel%20on%20canopy%2C%20dramatic%20tropical%20sky%2C%20photorealistic%2C%20Queensland%20outback%20adventure%2C%20simple%20tropical%20savanna%20background&width=1920&height=1080&seq=hero-qld-ute-capeyork-01&orientation=landscape",
    label: "Ute on Cape York", icon: "ri-truck-line", buildTypes: ["vehicle"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=old%20caravan%20parked%20beside%20a%20tropical%20Queensland%20river%2C%20palm%20trees%20and%20tropical%20vegetation%2C%20solar%20panel%20on%20roof%2C%20warm%20golden%20afternoon%20light%2C%20photorealistic%2C%20Queensland%20tropical%20camping%2C%20simple%20tropical%20river%20and%20palm%20background&width=1920&height=1080&seq=hero-qld-caravan-river-01&orientation=landscape",
    label: "Caravan in the Tropics", icon: "ri-caravan-line", buildTypes: ["caravan"],
  },
];

// ── Western Australia ─────────────────────────────────────────────────────────
const WESTERN_AUSTRALIA_SLIDES: HeroSlide[] = [
  {
    src: "https://readdy.ai/api/search-image?query=rugged%20dual-cab%20ute%20on%20a%20remote%20Pilbara%20track%20Western%20Australia%2C%20ancient%20red%20iron%20ore%20landscape%2C%20dramatic%20red%20rock%20formations%2C%20solar%20panel%20on%20canopy%2C%20vast%20blue%20sky%2C%20photorealistic%2C%20WA%20outback%20adventure%2C%20simple%20red%20Pilbara%20rock%20and%20blue%20sky%20background&width=1920&height=1080&seq=hero-wa-ute-pilbara-01&orientation=landscape",
    label: "Ute in the Pilbara", icon: "ri-truck-line", buildTypes: ["vehicle"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=converted%20campervan%20parked%20on%20a%20remote%20Kimberley%20gorge%20track%20Western%20Australia%2C%20dramatic%20red%20sandstone%20gorge%20walls%2C%20solar%20panels%20on%20van%20roof%2C%20clear%20blue%20sky%2C%20photorealistic%2C%20Kimberley%20WA%20van%20life%2C%20simple%20red%20gorge%20and%20blue%20sky%20background&width=1920&height=1080&seq=hero-wa-van-kimberley-01&orientation=landscape",
    label: "Van in the Kimberley", icon: "ri-car-line", buildTypes: ["van"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=sailing%20yacht%20anchored%20in%20a%20crystal%20clear%20bay%20at%20Exmouth%20Western%20Australia%2C%20deep%20Indian%20Ocean%20blue%20water%2C%20red%20Ningaloo%20reef%20coastline%2C%20solar%20panels%20on%20stern%20arch%2C%20photorealistic%2C%20WA%20coastal%20sailing%2C%20simple%20Indian%20Ocean%20blue%20and%20red%20coastline%20background&width=1920&height=1080&seq=hero-wa-boat-exmouth-01&orientation=landscape",
    label: "Boat at Ningaloo", icon: "ri-ship-line", buildTypes: ["boat"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=off-grid%20homestead%20on%20a%20remote%20Western%20Australian%20station%2C%20vast%20red%20earth%20landscape%2C%20large%20solar%20panel%20array%2C%20wildflowers%20in%20foreground%2C%20dramatic%20wide%20sky%2C%20photorealistic%2C%20WA%20station%20off-grid%20living%2C%20simple%20red%20earth%20and%20wildflower%20background&width=1920&height=1080&seq=hero-wa-cabin-station-01&orientation=landscape",
    label: "WA Station Homestead", icon: "ri-home-3-line", buildTypes: ["cabin"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=old%20caravan%20parked%20on%20a%20remote%20Western%20Australian%20coastal%20track%2C%20Indian%20Ocean%20visible%2C%20red%20coastal%20cliffs%2C%20solar%20panel%20on%20roof%2C%20photorealistic%2C%20WA%20coastal%20camping%2C%20simple%20red%20cliff%20and%20Indian%20Ocean%20background&width=1920&height=1080&seq=hero-wa-caravan-coast-01&orientation=landscape",
    label: "Caravan on the WA Coast", icon: "ri-caravan-line", buildTypes: ["caravan"],
  },
];

// ── South Australia ───────────────────────────────────────────────────────────
const SOUTH_AUSTRALIA_SLIDES: HeroSlide[] = [
  {
    src: "https://readdy.ai/api/search-image?query=converted%20campervan%20parked%20in%20the%20Flinders%20Ranges%20South%20Australia%2C%20dramatic%20ancient%20ochre%20quartzite%20peaks%2C%20solar%20panels%20on%20van%20roof%2C%20clear%20blue%20sky%2C%20photorealistic%2C%20SA%20Flinders%20Ranges%20van%20life%2C%20simple%20ochre%20mountain%20and%20blue%20sky%20background&width=1920&height=1080&seq=hero-sa-van-flinders-01&orientation=landscape",
    label: "Van in the Flinders Ranges", icon: "ri-car-line", buildTypes: ["van"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=off-grid%20stone%20cottage%20in%20the%20Barossa%20Valley%20South%20Australia%2C%20old%20vine%20rows%20surrounding%2C%20solar%20panels%20on%20slate%20roof%2C%20warm%20golden%20afternoon%20light%2C%20photorealistic%2C%20SA%20wine%20country%20off-grid%20living%2C%20simple%20vineyard%20and%20golden%20light%20background&width=1920&height=1080&seq=hero-sa-cabin-barossa-01&orientation=landscape",
    label: "Barossa Valley Cottage", icon: "ri-home-3-line", buildTypes: ["cabin"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=sailing%20yacht%20anchored%20in%20a%20calm%20Eyre%20Peninsula%20bay%20South%20Australia%2C%20clear%20turquoise%20water%2C%20limestone%20cliffs%2C%20solar%20panels%20on%20stern%20arch%2C%20photorealistic%2C%20SA%20coastal%20sailing%2C%20simple%20turquoise%20bay%20and%20limestone%20background&width=1920&height=1080&seq=hero-sa-boat-eyre-01&orientation=landscape",
    label: "Boat on the Eyre Peninsula", icon: "ri-ship-line", buildTypes: ["boat"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=rugged%20dual-cab%20ute%20on%20a%20remote%20Outback%20South%20Australia%20track%2C%20vast%20flat%20gibber%20plain%2C%20solar%20panel%20on%20canopy%2C%20dramatic%20wide%20sky%2C%20photorealistic%2C%20SA%20outback%20adventure%2C%20simple%20gibber%20plain%20and%20wide%20sky%20background&width=1920&height=1080&seq=hero-sa-ute-outback-01&orientation=landscape",
    label: "Ute in the SA Outback", icon: "ri-truck-line", buildTypes: ["vehicle"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=old%20caravan%20parked%20beside%20the%20Coorong%20lagoon%20South%20Australia%2C%20still%20teal%20water%2C%20coastal%20dunes%2C%20solar%20panel%20on%20roof%2C%20warm%20afternoon%20light%2C%20photorealistic%2C%20SA%20Coorong%20camping%2C%20simple%20teal%20lagoon%20and%20dune%20background&width=1920&height=1080&seq=hero-sa-caravan-coorong-01&orientation=landscape",
    label: "Caravan at the Coorong", icon: "ri-caravan-line", buildTypes: ["caravan"],
  },
];

// ── Global Coastal (generic ocean — not AU-specific) ──────────────────────────
const GLOBAL_COASTAL_SLIDES: HeroSlide[] = [
  {
    src: "https://readdy.ai/api/search-image?query=sailing%20yacht%20anchored%20in%20a%20calm%20tropical%20bay%2C%20turquoise%20water%2C%20palm-fringed%20beach%2C%20solar%20panels%20on%20stern%20arch%2C%20warm%20afternoon%20light%2C%20photorealistic%2C%20global%20coastal%20off-grid%20sailing%2C%20simple%20turquoise%20bay%20and%20palm%20beach%20background&width=1920&height=1080&seq=hero-global-boat-bay-01&orientation=landscape",
    label: "Boat in a Tropical Bay", icon: "ri-ship-line", buildTypes: ["boat"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=converted%20campervan%20parked%20on%20a%20coastal%20headland%2C%20dramatic%20ocean%20view%2C%20solar%20panels%20on%20van%20roof%2C%20golden%20sunset%20sky%2C%20photorealistic%2C%20coastal%20van%20life%20anywhere%20in%20the%20world%2C%20simple%20ocean%20and%20sunset%20background&width=1920&height=1080&seq=hero-global-van-coast-01&orientation=landscape",
    label: "Van on the Coast", icon: "ri-car-line", buildTypes: ["van"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=off-grid%20beach%20shack%20on%20a%20remote%20coastline%2C%20solar%20panels%20on%20corrugated%20roof%2C%20ocean%20visible%2C%20driftwood%20on%20beach%2C%20photorealistic%2C%20global%20coastal%20off-grid%20living%2C%20simple%20ocean%20and%20beach%20background&width=1920&height=1080&seq=hero-global-cabin-beach-01&orientation=landscape",
    label: "Coastal Beach Shack", icon: "ri-home-3-line", buildTypes: ["cabin"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=old%20caravan%20parked%20on%20a%20coastal%20campsite%2C%20ocean%20view%2C%20solar%20panel%20on%20roof%2C%20warm%20afternoon%20light%2C%20photorealistic%2C%20coastal%20camping%20anywhere%20in%20the%20world%2C%20simple%20ocean%20and%20coastal%20background&width=1920&height=1080&seq=hero-global-caravan-coast-01&orientation=landscape",
    label: "Caravan by the Sea", icon: "ri-caravan-line", buildTypes: ["caravan"],
  },
];

// ── Highveld / South Africa Interior ─────────────────────────────────────────
const HIGHVELD_SLIDES: HeroSlide[] = [
  {
    src: "https://readdy.ai/api/search-image?query=off-grid%20homestead%20on%20the%20South%20African%20Highveld%2C%20vast%20golden%20dry%20grassland%20stretching%20to%20horizon%2C%20dramatic%20thunderstorm%20building%20on%20the%20horizon%20with%20dark%20purple%20clouds%2C%20solar%20panels%20on%20corrugated%20iron%20roof%2C%20acacia%20trees%20silhouetted%20against%20stormy%20sky%2C%20photorealistic%2C%20Gauteng%20Mpumalanga%20interior%2C%20simple%20golden%20grassland%20and%20storm%20sky%20background&width=1920&height=1080&seq=hero-highveld-cabin-storm-01&orientation=landscape",
    label: "Highveld Homestead", icon: "ri-home-3-line", buildTypes: ["cabin"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=converted%20Land%20Cruiser%204WD%20camper%20on%20a%20remote%20Mpumalanga%20escarpment%20track%2C%20dramatic%20Blyde%20River%20Canyon%20visible%20below%2C%20golden%20highveld%20grassland%2C%20solar%20panel%20on%20roof%20rack%2C%20photorealistic%2C%20South%20African%20interior%20adventure%2C%20simple%20canyon%20and%20grassland%20background&width=1920&height=1080&seq=hero-highveld-van-blyde-01&orientation=landscape",
    label: "4WD at Blyde Canyon", icon: "ri-car-line", buildTypes: ["van", "vehicle"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=old%20caravan%20parked%20on%20a%20Highveld%20farm%20in%20South%20Africa%2C%20golden%20dry%20grass%20surrounding%2C%20acacia%20trees%2C%20dramatic%20big%20sky%20with%20cumulus%20clouds%2C%20solar%20panel%20on%20roof%2C%20photorealistic%2C%20South%20African%20farm%20camping%2C%20simple%20golden%20grassland%20and%20big%20sky%20background&width=1920&height=1080&seq=hero-highveld-caravan-farm-01&orientation=landscape",
    label: "Caravan on the Highveld", icon: "ri-caravan-line", buildTypes: ["caravan"],
  },
  {
    src: "https://readdy.ai/api/search-image?query=rugged%20expedition%20truck%20on%20a%20remote%20Limpopo%20bushveld%20track%2C%20baobab%20trees%20and%20dry%20savanna%2C%20solar%20panels%20on%20roof%2C%20dramatic%20African%20sky%2C%20photorealistic%2C%20South%20African%20bushveld%20adventure%2C%20simple%20baobab%20and%20savanna%20background&width=1920&height=1080&seq=hero-highveld-ute-limpopo-01&orientation=landscape",
    label: "Truck in the Bushveld", icon: "ri-truck-line", buildTypes: ["vehicle"],
  },
];

// ── Master map: paletteId → slides ───────────────────────────────────────────
const REGIONAL_SLIDES: Record<string, HeroSlide[]> = {
  "aotearoa":              AOTEAROA_SLIDES,
  "pacific-nw":            PACIFIC_NW_SLIDES,
  "eastern-seaboard":      EASTERN_SEABOARD_SLIDES,
  "uk-moorland":           UK_MOORLAND_SLIDES,
  "outback":               OUTBACK_SLIDES,
  "coastal-nsw":           COASTAL_NSW_SLIDES,
  "queensland-tropical":   QUEENSLAND_SLIDES,
  "western-australia":     WESTERN_AUSTRALIA_SLIDES,
  "south-australia":       SOUTH_AUSTRALIA_SLIDES,
  "coastal":               GLOBAL_COASTAL_SLIDES,
  "nordic":                NORDIC_SLIDES,
  "fynbos":                FYNBOS_SLIDES,
  "highveld":              HIGHVELD_SLIDES,
  "temperate-south":       TEMPERATE_SOUTH_SLIDES,
  "california-sw":         CALIFORNIA_SW_SLIDES,
  "rocky-mountain":        ROCKY_MOUNTAIN_SLIDES,
  "mediterranean":         MEDITERRANEAN_SLIDES,
  "savanna":               SAVANNA_SLIDES,
  "tropical-monsoon":      TROPICAL_MONSOON_SLIDES,
  "indian-subcontinent":   INDIAN_SUBCONTINENT_SLIDES,
  "east-asian":            EAST_ASIAN_SLIDES,
  "desert-oasis":          DESERT_OASIS_SLIDES,
  "andes-amazon":          ANDES_AMAZON_SLIDES,
  "patagonia":             PATAGONIA_SLIDES,
  "great-plains":          GREAT_PLAINS_SLIDES,
  "sa-aus":                GENERIC_SLIDES,
  "earthy":                GENERIC_SLIDES,
  "dark-forest":           GENERIC_SLIDES,
};

/**
 * Get the slide set for a given palette, weighted so the user's active
 * setup type appears first.
 */
export function getSlidesForPalette(paletteId: string, activeSetupType?: string | null): HeroSlide[] {
  const slides = REGIONAL_SLIDES[paletteId] ?? GENERIC_SLIDES;

  if (!activeSetupType) return slides;

  // Partition: matching build type first, then the rest
  const matching = slides.filter((s) => s.buildTypes.includes(activeSetupType));
  const rest = slides.filter((s) => !s.buildTypes.includes(activeSetupType));

  // If we have matching slides, put them first; otherwise return all
  return matching.length > 0 ? [...matching, ...rest] : slides;
}

/**
 * Get slides respecting a planning destination override.
 * If a planning destination is active, use its paletteId for slides.
 * Falls back to the regular palette.
 */
export function getSlidesForPaletteWithPlanning(
  paletteId: string,
  activeSetupType?: string | null,
  planningPaletteId?: string | null,
): HeroSlide[] {
  const effectivePaletteId = planningPaletteId ?? paletteId;
  return getSlidesForPalette(effectivePaletteId, activeSetupType);
}

export { GENERIC_SLIDES };

// ── Feature teaser slides — shown to users missing a license tier ─────────────
export const FEATURE_SLIDES: HeroSlide[] = [
  {
    src: "https://readdy.ai/api/search-image?query=beautiful%20dark-themed%20trip%20planning%20dashboard%20on%20a%20tablet%20screen%20showing%20solar%20forecast%20for%20a%20destination%2C%20route%20map%2C%20expected%20battery%20levels%2C%20weather%20overlay%2C%20modern%20clean%20UI%2C%20sitting%20on%20a%20van%20dashboard%20at%20sunset%2C%20photorealistic%2C%20warm%20golden%20light&width=1920&height=1080&seq=feature-trip-mode-01&orientation=landscape",
    label: "Trip Mode — plan your solar before you go",
    icon: "ri-route-line",
    buildTypes: [],
    featureTag: "trip-mode",
  },
  {
    src: "https://readdy.ai/api/search-image?query=professional%20electrical%20wiring%20diagram%20displayed%20on%20a%20large%20monitor%20screen%2C%20detailed%20solar%20system%20schematic%20with%20colour%20coded%20cables%2C%20component%20connections%2C%20fuse%20ratings%2C%20clean%20technical%20drawing%2C%20dark%20themed%20UI%2C%20photorealistic%2C%20simple%20dark%20background&width=1920&height=1080&seq=feature-wire-diagram-01&orientation=landscape",
    label: "Wire Diagram — your exact system, drawn for you",
    icon: "ri-git-branch-line",
    buildTypes: [],
    featureTag: "wire-diagram",
  },
  {
    src: "https://readdy.ai/api/search-image?query=system%20health%20score%20dashboard%20on%20a%20tablet%20screen%2C%20showing%20battery%20health%20gauge%2C%20solar%20efficiency%20rating%2C%20component%20compatibility%20score%2C%20alerts%20and%20recommendations%2C%20modern%20dark%20UI%20design%2C%20photorealistic%2C%20warm%20ambient%20light&width=1920&height=1080&seq=feature-health-score-01&orientation=landscape",
    label: "Health Score — know your system is safe",
    icon: "ri-heart-pulse-line",
    buildTypes: [],
    featureTag: "health-score",
  },
  {
    src: "https://readdy.ai/api/search-image?query=professional%20PDF%20system%20report%20printed%20on%20paper%20showing%20solar%20system%20specifications%2C%20component%20list%2C%20wiring%20diagram%2C%20battery%20sizing%2C%20clean%20professional%20document%20design%2C%20sitting%20on%20a%20wooden%20desk%2C%20photorealistic%2C%20warm%20desk%20light&width=1920&height=1080&seq=feature-pdf-export-01&orientation=landscape",
    label: "PDF Export — share your system with your installer",
    icon: "ri-file-pdf-line",
    buildTypes: [],
    featureTag: "pdf-export",
  },
  {
    src: "https://readdy.ai/api/search-image?query=build%20journal%20app%20interface%20on%20a%20tablet%20showing%20photo%20timeline%20of%20a%20van%20conversion%20build%2C%20progress%20photos%2C%20notes%20and%20milestones%2C%20dark%20themed%20UI%2C%20photorealistic%2C%20warm%20ambient%20light%2C%20simple%20background&width=1920&height=1080&seq=feature-build-journal-01&orientation=landscape",
    label: "Rig Journal — document your build as you go",
    icon: "ri-book-2-line",
    buildTypes: [],
    featureTag: "build-journal",
  },
  {
    src: "https://readdy.ai/api/search-image?query=energy%20usage%20tracker%20dashboard%20on%20a%20phone%20screen%20showing%20daily%20power%20consumption%20charts%2C%20appliance%20usage%20breakdown%2C%20battery%20cycle%20history%2C%20clean%20dark%20UI%2C%20person%20holding%20phone%20outside%20their%20campervan%2C%20photorealistic%2C%20warm%20outdoor%20light&width=1920&height=1080&seq=feature-usage-tracker-01&orientation=landscape",
    label: "Usage Tracker — see where your power goes",
    icon: "ri-bar-chart-2-line",
    buildTypes: [],
    featureTag: "usage-tracker",
  },
  {
    src: "https://readdy.ai/api/search-image?query=upgrade%20planner%20interface%20on%20a%20laptop%20screen%20showing%20current%20system%20components%20with%20upgrade%20recommendations%2C%20cost%20comparison%2C%20compatibility%20check%2C%20modern%20dark%20UI%20design%2C%20photorealistic%2C%20simple%20background&width=1920&height=1080&seq=feature-upgrade-planner-01&orientation=landscape",
    label: "Upgrade Planner — know exactly what to upgrade next",
    icon: "ri-arrow-up-circle-line",
    buildTypes: [],
    featureTag: "upgrade-planner",
  },
  {
    src: "https://readdy.ai/api/search-image?query=community%20builds%20gallery%20on%20a%20tablet%20screen%20showing%20verified%20off-grid%20builds%20with%20photos%2C%20system%20specs%2C%20ratings%2C%20dark%20themed%20social%20UI%2C%20photorealistic%2C%20warm%20ambient%20light%2C%20simple%20background&width=1920&height=1080&seq=feature-publish-build-01&orientation=landscape",
    label: "Publish Your Rig — inspire the community",
    icon: "ri-share-line",
    buildTypes: [],
    featureTag: "publish-build",
  },
];

/**
 * Get the anonymous journey slide sequence — tells the full product story.
 * Order: problem → learn → tools → planner → community → dashboard → payoff
 * Interspersed with regional build photos.
 *
 * If setupType is provided (from onboarding localStorage), regional slides
 * matching that build type are weighted to the front so the user sees their
 * own setup type in the slideshow before they've even logged in.
 */
export function getAnonymousSlides(paletteId: string, setupType?: string | null): HeroSlide[] {
  // Use setup-type-weighted regional slides if we have a setup type
  const regional = setupType
    ? getSlidesForPalette(paletteId, setupType)
    : (REGIONAL_SLIDES[paletteId] ?? GENERIC_SLIDES);

  // Pick a representative regional slide for each journey beat
  const pickRegional = (idx: number) => regional[idx % regional.length];

  // Interleave: journey slide → regional build slide → journey slide → ...
  const sequence: HeroSlide[] = [];
  const journeyOrder: Array<HeroSlide["journeyTag"]> = [
    "problem", "learn", "tools", "planner", "community", "dashboard", "payoff",
  ];

  journeyOrder.forEach((tag, i) => {
    const journeySlide = JOURNEY_SLIDES.find((s) => s.journeyTag === tag);
    if (journeySlide) sequence.push(journeySlide);
    sequence.push(pickRegional(i));
  });

  return sequence;
}

/**
 * Get feature teaser slides for a user's missing features.
 * Returns slides for features the user doesn't have access to.
 */
export function getFeatureTeaserSlides(
  missingFeatureTags: HeroSlide["featureTag"][],
): HeroSlide[] {
  return FEATURE_SLIDES.filter(
    (s) => s.featureTag && missingFeatureTags.includes(s.featureTag),
  );
}

/**
 * Get the most relevant single hero image for the current context.
 *
 * Logic (highest priority first):
 * 1. Registered user: slides matching (palette + setupType), pick first
 * 2. Returning guest (setupType in localStorage from onboarding): pick matching
 * 3. Anonymous guest with known region: pick first slide for that region
 * 4. Fallback: first generic slide
 */
export function getContextualHeroImage(
  paletteId: string,
  setupType?: string | null,
  planningPaletteId?: string | null,
): HeroSlide {
  const effectivePalette = planningPaletteId ?? paletteId;
  const allSlides = getSlidesForPalette(effectivePalette, setupType);

  // If we have setupType and there are matching slides, return the first one
  if (setupType) {
    const matching = allSlides.filter((s) => s.buildTypes.includes(setupType));
    if (matching.length > 0) return matching[0];
  }

  // Return first slide from the set (already weighted by setupType if any)
  if (allSlides.length > 0) return allSlides[0];

  // Ultimate fallback
  return GENERIC_SLIDES[0];
}
