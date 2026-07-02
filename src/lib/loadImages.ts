/**
 * loadImages — Shared appliance imagery for load pickers across the app
 *
 * Used by:
 *   - WizardLoadsStepV2 (full catalog)
 *   - WattArchitectLoadsStep (8-biggest picker)
 *   - WizardResultStep (load grid)
 */

export const LOAD_IMAGES: Record<string, string> = {
  fridge: "https://readdy.ai/api/search-image?query=small%20stainless%20steel%2012V%20compressor%20camping%20fridge%20with%20black%20lid%20and%20digital%20temperature%20display%20on%20top%2C%20portable%20car%20refrigerator%20with%20Dometic%20or%20Engel%20style%20box%20shape%20on%20a%20camper%20van%20kitchen%20counter%2C%20product%20photography%20showing%20the%20actual%20appliance%20clearly%2C%20warm%20interior%20lighting%2C%20muted%20warm%20tones%2C%20no%20text%20no%20logos&width=300&height=200&seq=load-fridge-v2&orientation=landscape",
  lights: "https://readdy.ai/api/search-image?query=warm%20white%20LED%20strip%20lights%20mounted%20along%20the%20ceiling%20of%20a%20camper%20van%20interior%2C%20modern%20rectangular%20LED%20light%20panels%20recessed%20into%20the%20roof%2C%20soft%20ambient%20glow%20at%20dusk%2C%20the%20actual%20lighting%20fixtures%20clearly%20visible%2C%20lifestyle%20photography%2C%20muted%20warm%20tones%2C%20no%20text%20no%20logos&width=300&height=200&seq=load-lights-v2&orientation=landscape",
  laptop: "https://readdy.ai/api/search-image?query=laptop%20on%20a%20small%20wooden%20table%20inside%20camper%20van%20with%20mountain%20view%20through%20window%2C%20remote%20work%20vanlife%20setup%2C%20warm%20natural%20light%2C%20lifestyle%20photography%2C%20muted%20warm%20tones%2C%20no%20text%20no%20logos&width=300&height=200&seq=load-laptop-v2&orientation=landscape",
  phone: "https://readdy.ai/api/search-image?query=smartphone%20connected%20to%20a%20USB%20charging%20cable%20plugged%20into%20a%2012V%20dashboard%20socket%20inside%20a%20camper%20van%2C%20phone%20screen%20showing%20charging%20icon%2C%20warm%20afternoon%20light%2C%20simple%20vanlife%20tech%20moment%2C%20lifestyle%20photography%2C%20muted%20warm%20tones%2C%20no%20text%20no%20logos&width=300&height=200&seq=load-phone-v2&orientation=landscape",
  pump: "https://readdy.ai/api/search-image?query=small%2012V%20diaphragm%20water%20pump%20with%20red%20and%20black%20wires%20mounted%20under%20a%20camper%20van%20sink%2C%20Shurflo%20or%20Jabsco%20style%20pump%20with%20brass%20fittings%20and%20clear%20hose%20connections%2C%20the%20actual%20pump%20clearly%20visible%2C%20warm%20workshop%20lighting%2C%20muted%20tones%2C%20no%20text%20no%20logos&width=300&height=200&seq=load-pump-v2&orientation=landscape",
  fan: "https://readdy.ai/api/search-image?query=MaxxFan%20or%20similar%20white%20roof%20ventilation%20fan%20installed%20in%20a%20camper%20van%20ceiling%2C%20rectangular%20white%20plastic%20vent%20with%20open%20lid%2C%20warm%20sunset%20light%20streaming%20through%2C%20the%20actual%20fan%20unit%20clearly%20visible%2C%20lifestyle%20photography%2C%20muted%20warm%20tones%2C%20no%20text%20no%20logos&width=300&height=200&seq=load-fan-v2&orientation=landscape",
  tv: "https://readdy.ai/api/search-image?query=small%2024%20inch%20flat%20LED%20TV%20mounted%20on%20a%20swivel%20bracket%20on%20a%20camper%20van%20wall%2C%20slim%20black%20bezel%20television%20showing%20a%20nature%20scene%2C%20the%20actual%20TV%20clearly%20visible%2C%20warm%20ambient%20interior%20lighting%2C%20lifestyle%20photography%2C%20muted%20warm%20tones%2C%20no%20text%20no%20logos&width=300&height=200&seq=load-tv-v2&orientation=landscape",
  heater: "https://readdy.ai/api/search-image?query=Webasto%20or%20Eberspacher%20diesel%20heater%20unit%20with%20round%20outlet%20vent%20and%20small%20black%20control%20panel%20mounted%20in%20a%20camper%20van%2C%20the%20actual%20heater%20appliance%20clearly%20visible%20with%20warm%20air%20outlet%2C%20cozy%20interior%20on%20cold%20morning%2C%20lifestyle%20photography%2C%20muted%20warm%20tones%2C%20no%20text%20no%20logos&width=300&height=200&seq=load-heater-v2&orientation=landscape",
  inverter: "https://readdy.ai/api/search-image?query=Victron%20Energy%20pure%20sine%20wave%20inverter%20charger%20mounted%20inside%20a%20camper%20van%20electrical%20bay%2C%20blue%20and%20black%20unit%20with%20LED%20display%20screen%20and%20clean%20copper%20wiring%2C%20the%20actual%20inverter%20clearly%20visible%2C%20warm%20workshop%20lighting%2C%20muted%20tones%2C%20no%20text%20no%20logos&width=300&height=200&seq=load-inverter-v2&orientation=landscape",
  microwave: "https://readdy.ai/api/search-image?query=small%20compact%20microwave%20oven%20with%20silver%20front%20and%20black%20door%20window%20on%20a%20camper%20van%20kitchen%20counter%2C%20the%20actual%20microwave%20appliance%20clearly%20visible%2C%20turntable%20and%20interior%20light%20visible%20through%20door%2C%20warm%20interior%20lighting%2C%20lifestyle%20photography%2C%20muted%20warm%20tones%2C%20no%20text%20no%20logos&width=300&height=200&seq=load-microwave-v2&orientation=landscape",
  kettle: "https://readdy.ai/api/search-image?query=electric%20kettle%20with%20gooseneck%20spout%20boiling%20water%20with%20visible%20steam%20rising%2C%20stainless%20steel%20cordless%20kettle%20on%20a%20camper%20van%20counter%2C%20the%20actual%20electric%20kettle%20clearly%20visible%2C%20morning%20warm%20light%2C%20lifestyle%20photography%2C%20muted%20warm%20tones%2C%20no%20text%20no%20logos&width=300&height=200&seq=load-kettle-v2&orientation=landscape",
  airfryer: "https://readdy.ai/api/search-image?query=compact%20black%20air%20fryer%20with%20basket%20pulled%20out%20showing%20crispy%20golden%20fries%20inside%2C%20small%20countertop%20air%20fryer%20appliance%20on%20a%20camper%20van%20kitchen%20counter%2C%20the%20actual%20air%20fryer%20clearly%20visible%2C%20warm%20interior%20lighting%2C%20lifestyle%20photography%2C%20muted%20warm%20tones%2C%20no%20text%20no%20logos&width=300&height=200&seq=load-airfryer-v2&orientation=landscape",
  ac: "https://readdy.ai/api/search-image?query=Dometic%20or%20Truma%20rooftop%20air%20conditioning%20unit%20mounted%20on%20top%20of%20a%20camper%20van%2C%20white%20rectangular%20rooftop%20AC%20with%20vent%2C%20the%20actual%20AC%20unit%20clearly%20visible%20against%20sky%2C%20warm%20golden%20hour%20light%2C%20lifestyle%20photography%2C%20muted%20warm%20tones%2C%20no%20text%20no%20logos&width=300&height=200&seq=load-ac-v2&orientation=landscape",
  washing: "https://readdy.ai/api/search-image?query=small%20compact%20front-loading%20washing%20machine%2C%20Splendide%20or%20similar%20RV%20washer%20with%20round%20door%20and%20control%20panel%2C%20the%20actual%20washing%20machine%20appliance%20clearly%20visible%20inside%20an%20off-grid%20cabin%2C%20warm%20interior%20lighting%2C%20lifestyle%20photography%2C%20muted%20warm%20tones%2C%20no%20text%20no%20logos&width=300&height=200&seq=load-washing-v2&orientation=landscape",
  hotwater: "https://readdy.ai/api/search-image?query=instant%20tankless%20water%20heater%20mounted%20on%20a%20wall%20with%20copper%20pipes%20and%20red%20LED%20temperature%20display%2C%20the%20actual%20water%20heater%20appliance%20clearly%20visible%2C%20compact%20gas%20or%20electric%20unit%2C%20warm%20lighting%2C%20lifestyle%20photography%2C%20muted%20warm%20tones%2C%20no%20text%20no%20logos&width=300&height=200&seq=load-hotwater-v2&orientation=landscape",
  tools: "https://readdy.ai/api/search-image?query=power%20tools%20on%20a%20workbench%20inside%20off-grid%20workshop%20shed%2C%20cordless%20drill%20and%20batteries%2C%20warm%20workshop%20lighting%2C%20lifestyle%20photography%2C%20muted%20warm%20tones%2C%20no%20text%20no%20logos&width=300&height=200&seq=load-tools-v2&orientation=landscape",
  nav: "https://readdy.ai/api/search-image?query=Raymarine%20or%20Garmin%20marine%20chart%20plotter%20display%20showing%20nautical%20charts%20mounted%20on%20a%20sailboat%20helm%2C%20the%20actual%20navigation%20screen%20clearly%20visible%20with%20map%20and%20data%2C%20warm%20golden%20hour%20lighting%2C%20boating%20lifestyle%2C%20muted%20warm%20tones%2C%20no%20text%20no%20logos&width=300&height=200&seq=load-nav-v2&orientation=landscape",
  windlass: "https://readdy.ai/api/search-image?query=anchor%20windlass%20winch%20on%20the%20bow%20of%20a%20sailboat%20with%20vertical%20gypsy%20and%20chain%20coming%20up%2C%20the%20actual%20windlass%20deck%20hardware%20clearly%20visible%2C%20stainless%20steel%20marine%20equipment%20at%20sunset%2C%20warm%20golden%20light%2C%20nautical%20detail%20shot%2C%20muted%20tones%2C%20no%20text%20no%20logos&width=300&height=200&seq=load-windlass-v2&orientation=landscape",
  watermaker: "https://readdy.ai/api/search-image?query=compact%20marine%20watermaker%20desalination%20unit%20with%20membranes%2C%20pressure%20gauge%20and%20blue%20filter%20housings%20installed%20in%20a%20sailboat%20engine%20room%2C%20the%20actual%20watermaker%20equipment%20clearly%20visible%2C%20warm%20lighting%2C%20nautical%20lifestyle%2C%20muted%20warm%20tones%2C%20no%20text%20no%20logos&width=300&height=200&seq=load-watermaker-v2&orientation=landscape",
  vhf: "https://readdy.ai/api/search-image?query=ICOM%20or%20Standard%20Horizon%20VHF%20marine%20radio%20with%20black%20rectangular%20body%20and%20LCD%20screen%20mounted%20on%20a%20sailboat%20helm%2C%20the%20actual%20VHF%20radio%20handset%20clearly%20visible%2C%20warm%20golden%20hour%20lighting%2C%20boating%20lifestyle%2C%20muted%20warm%20tones%2C%20no%20text%20no%20logos&width=300&height=200&seq=load-vhf-v2&orientation=landscape",
  autopilot: "https://readdy.ai/api/search-image?query=Raymarine%20or%20Garmin%20marine%20autopilot%20control%20head%20display%20mounted%20on%20a%20sailboat%20helm%20showing%20compass%20heading%20and%20course%20data%2C%20the%20actual%20autopilot%20screen%20clearly%20visible%2C%20warm%20sunset%20lighting%20on%20deck%2C%20nautical%20lifestyle%2C%20muted%20warm%20tones%2C%20no%20text%20no%20logos&width=300&height=200&seq=load-autopilot-v2&orientation=landscape",
  bilge: "https://readdy.ai/api/search-image?query=Rule%20brand%20submersible%20bilge%20pump%20with%20automatic%20float%20switch%20installed%20at%20the%20bottom%20of%20a%20sailboat%20hull%2C%20the%20actual%20bilge%20pump%20clearly%20visible%20in%20the%20bilge%20water%2C%20warm%20lighting%2C%20nautical%20engineering%20detail%2C%20muted%20warm%20tones%2C%20no%20text%20no%20logos&width=300&height=200&seq=load-bilge-v2&orientation=landscape",
  grinder: "https://readdy.ai/api/search-image?query=Makita%20or%20DeWalt%20angle%20grinder%20with%20disc%20guard%20held%20by%20gloved%20hands%20cutting%20metal%20with%20bright%20orange%20sparks%20flying%2C%20the%20actual%20angle%20grinder%20tool%20clearly%20visible%20in%20action%2C%20workshop%20setting%20with%20warm%20lighting%2C%20shed%20lifestyle%2C%20muted%20warm%20tones%2C%20no%20text%20no%20logos&width=300&height=200&seq=load-grinder-v2&orientation=landscape",
  compressor: "https://readdy.ai/api/search-image?query=portable%20air%20compressor%20with%20red%20tank%20and%20black%20motor%20unit%20in%20a%20workshop%20shed%2C%20the%20actual%20air%20compressor%20appliance%20clearly%20visible%2C%20power%20tools%20nearby%2C%20warm%20lighting%2C%20maker%20lifestyle%2C%20muted%20warm%20tones%2C%20no%20text%20no%20logos&width=300&height=200&seq=load-compressor-v2&orientation=landscape",
  welder: "https://readdy.ai/api/search-image?query=stick%20welder%20machine%20with%20dials%20and%20cable%20leads%20on%20a%20workshop%20floor%2C%20bright%20blue-white%20welding%20arc%20light%20and%20sparks%2C%20the%20actual%20welder%20unit%20clearly%20visible%2C%20metal%20fabrication%20in%20off-grid%20shed%2C%20dramatic%20warm%20lighting%2C%20maker%20lifestyle%2C%20muted%20warm%20tones%2C%20no%20text%20no%20logos&width=300&height=200&seq=load-welder-v2&orientation=landscape",
  winch: "https://readdy.ai/api/search-image?query=Warn%20or%20ARB%204WD%20winch%20mounted%20on%20a%20steel%20bull%20bar%20with%20synthetic%20rope%20and%20fairlead%20hook%2C%20the%20actual%20winch%20clearly%20visible%20on%20a%20rugged%20vehicle%20front%2C%20off-road%20recovery%20equipment%2C%20warm%20sunset%20light%2C%20adventure%20vehicle%20detail%2C%20muted%20warm%20tones%2C%20no%20text%20no%20logos&width=300&height=200&seq=load-winch-v2&orientation=landscape",
  uhf: "https://readdy.ai/api/search-image?query=GME%20or%20Uniden%20UHF%20CB%20radio%20with%20black%20microphone%20and%20LCD%20channel%20display%20mounted%20on%20a%204WD%20vehicle%20dashboard%2C%20the%20actual%20UHF%20radio%20unit%20clearly%20visible%2C%20warm%20interior%20lighting%2C%20outback%20adventure%20vehicle%20detail%2C%20muted%20warm%20tones%2C%20no%20text%20no%20logos&width=300&height=200&seq=load-uhf-v2&orientation=landscape",
  toaster: "https://readdy.ai/api/search-image?query=small%20two-slice%20stainless%20steel%20toaster%20with%20bread%20slices%20popping%20up%2C%20the%20actual%20toaster%20appliance%20clearly%20visible%20on%20a%20camper%20van%20kitchen%20counter%2C%20warm%20interior%20lighting%2C%20lifestyle%20photography%2C%20muted%20warm%20tones%2C%20no%20text%20no%20logos&width=300&height=200&seq=load-toaster-v2&orientation=landscape",
  router: "https://readdy.ai/api/search-image?query=small%20WiFi%206%20router%20with%20glowing%20LED%20status%20lights%20and%20antennas%20on%20a%20shelf%20inside%20an%20off-grid%20cabin%2C%20the%20actual%20router%20device%20clearly%20visible%2C%20warm%20interior%20lighting%2C%20lifestyle%20photography%2C%20muted%20warm%20tones%2C%20no%20text%20no%20logos&width=300&height=200&seq=load-router-v2&orientation=landscape",
  charger: "https://readdy.ai/api/search-image?query=DeWalt%20or%20Makita%20battery%20charger%20with%20yellow%20and%20black%20tool%20battery%20inserted%20and%20red%20charging%20LED%20light%2C%20the%20actual%20battery%20charger%20clearly%20visible%20on%20a%20workshop%20bench%2C%20warm%20lighting%2C%20maker%20lifestyle%2C%20muted%20warm%20tones%2C%20no%20text%20no%20logos&width=300&height=200&seq=load-charger-v2&orientation=landscape",
  drill: "https://readdy.ai/api/search-image?query=cordless%20drill%20driver%20with%20chuck%20and%20bit%20standing%20upright%20on%20a%20workshop%20bench%2C%20the%20actual%20power%20drill%20tool%20clearly%20visible%2C%20warm%20workshop%20lighting%2C%20maker%20lifestyle%2C%20muted%20warm%20tones%2C%20no%20text%20no%20logos&width=300&height=200&seq=load-drill-v2&orientation=landscape",
  radio: "https://readdy.ai/api/search-image?query=small%20DAB%20workshop%20radio%20with%20speaker%20grille%20and%20LCD%20display%20on%20a%20cluttered%20workbench%2C%20the%20actual%20radio%20device%20clearly%20visible%2C%20warm%20workshop%20lighting%2C%20maker%20lifestyle%2C%20muted%20warm%20tones%2C%20no%20text%20no%20logos&width=300&height=200&seq=load-radio-v2&orientation=landscape",
  camera: "https://readdy.ai/api/search-image?query=small%20dome%20security%20IP%20camera%20with%20glass%20lens%20and%20infrared%20LEDs%20mounted%20on%20a%20shed%20wall%2C%20the%20actual%20camera%20device%20clearly%20visible%2C%20warm%20lighting%2C%20maker%20lifestyle%2C%20muted%20warm%20tones%2C%20no%20text%20no%20logos&width=300&height=200&seq=load-camera-v2&orientation=landscape",
  air_pump: "https://readdy.ai/api/search-image?query=small%20portable%2012V%20air%20pump%20with%20hose%20and%20pressure%20gauge%20inflating%20a%20camping%20mattress%2C%20the%20actual%20air%20pump%20device%20clearly%20visible%2C%20warm%20interior%20lighting%2C%20lifestyle%20photography%2C%20muted%20warm%20tones%2C%20no%20text%20no%20logos&width=300&height=200&seq=load-airpump-v2&orientation=landscape",
  speaker: "https://readdy.ai/api/search-image?query=small%20cylindrical%20portable%20Bluetooth%20speaker%20with%20fabric%20mesh%20and%20rubber%20base%20on%20a%20camper%20van%20table%2C%20the%20actual%20speaker%20device%20clearly%20visible%2C%20warm%20interior%20lighting%2C%20lifestyle%20photography%2C%20muted%20warm%20tones%2C%20no%20text%20no%20logos&width=300&height=200&seq=load-speaker-v2&orientation=landscape",
  induction: "https://readdy.ai/api/search-image?query=single%20portable%20induction%20cooktop%20with%20black%20glass%20surface%20and%20control%20touch%20panel%2C%20the%20actual%20induction%20hob%20appliance%20clearly%20visible%20on%20a%20kitchen%20counter%2C%20warm%20interior%20lighting%2C%20lifestyle%20photography%2C%20muted%20warm%20tones%2C%20no%20text%20no%20logos&width=300&height=200&seq=load-induction-v2&orientation=landscape",
  default: "https://readdy.ai/api/search-image?query=electrical%20power%20system%20inside%20camper%20van%20with%20lithium%20battery%20and%20Victron%20charge%20controller%2C%20clean%20wiring%20installation%2C%20off-grid%20energy%20concept%2C%20the%20actual%20equipment%20clearly%20visible%2C%20lifestyle%20photography%2C%20muted%20warm%20tones%2C%20no%20text%20no%20logos&width=300&height=200&seq=load-default-v2&orientation=landscape",
};

/**
 * Maps a load preset ID, grouping_name, or category to an image URL.
 * Tries:
 *  1. groupingName direct keyword match (DB-aware)
 *  2. Direct key match on preset ID segments
 *  3. Category keyword mapping
 *  4. Returns null if no image found (caller shows icon fallback)
 */
export function getLoadImageForPreset(
  presetId: string | null | undefined,
  category?: string | null,
  label?: string | null,
  groupingName?: string | null
): string | null {
  if (!presetId && !category && !label && !groupingName) return null;

  const pid = (presetId ?? "").toLowerCase();
  const cat = (category ?? "").toLowerCase();
  const lbl = (label ?? "").toLowerCase();
  const grp = (groupingName ?? "").toLowerCase();
  const combined = `${grp} ${pid} ${cat} ${lbl}`;

  // 1. Grouping name direct lookup (DB canonical name)
  if (grp) {
    if (grp.includes("fridge") || grp.includes("refrigerator") || grp.includes("dual zone")) return LOAD_IMAGES.fridge;
    if (grp.includes("kettle")) return grp.includes("12v") || grp.includes("dc") ? LOAD_IMAGES.kettle : LOAD_IMAGES.kettle;
    if (grp.includes("induction") || grp.includes("cooktop")) return LOAD_IMAGES.induction;
    if (grp.includes("microwave")) return LOAD_IMAGES.microwave;
    if (grp.includes("air fryer")) return LOAD_IMAGES.airfryer;
    if (grp.includes("toaster")) return LOAD_IMAGES.toaster;
    if (grp.includes("coffee") || grp.includes("espresso")) return LOAD_IMAGES.kettle;
    if (grp.includes("air condition") || grp.includes("rooftop ac") || grp.includes("portable ac")) return LOAD_IMAGES.ac;
    if (grp.includes("diesel heater") || grp.includes("electric heater")) return LOAD_IMAGES.heater;
    if (grp.includes("water heater") || grp.includes("hot water")) return LOAD_IMAGES.hotwater;
    if (grp.includes("water pump") || grp.includes("shurflo") || grp.includes("jabsco")) return LOAD_IMAGES.pump;
    if (grp.includes("roof vent") || grp.includes("maxxair") || grp.includes("fan")) return LOAD_IMAGES.fan;
    if (grp.includes("led") || grp.includes("light")) return LOAD_IMAGES.lights;
    if (grp.includes("laptop")) return LOAD_IMAGES.laptop;
    if (grp.includes("phone") || grp.includes("usb") || grp.includes("charger")) return LOAD_IMAGES.phone;
    if (grp.includes("router") || grp.includes("starlink") || grp.includes("modem")) return LOAD_IMAGES.router;
    if (grp.includes("washing") || grp.includes("laundry")) return LOAD_IMAGES.washing;
    if (grp.includes("tv") || grp.includes("television")) return LOAD_IMAGES.tv;
    if (grp.includes("compressor") || grp.includes("freezer")) return LOAD_IMAGES.fridge;
    if (grp.includes("uhf") || grp.includes("vhf") || grp.includes("radio")) return LOAD_IMAGES.vhf;
    if (grp.includes("winch")) return LOAD_IMAGES.winch;
    if (grp.includes("windlass")) return LOAD_IMAGES.windlass;
  }

  // 2. Direct key lookup on preset ID
  for (const key of Object.keys(LOAD_IMAGES)) {
    if (key === "default") continue;
    if (pid.includes(key) || pid.startsWith(key)) {
      return LOAD_IMAGES[key];
    }
  }

  // Keyword rules — order matters (more specific first)
  const rules: Array<[RegExp, string]> = [
    [/fridge|freezer|cooler|refrigerat/, "fridge"],
    [/kettle/, "kettle"],
    [/induction|cooktop/, "induction"],
    [/microwave/, "microwave"],
    [/air.*fry|airfry|toaster.*oven/, "airfryer"],
    [/toaster/, "toaster"],
    [/air.*con|aircon|mini.*split/, "ac"],
    [/heater|diesel.*heat|webasto|eberspach/, "heater"],
    [/washing|laundry/, "washing"],
    [/water.*heat|hot.*water|truma|aquago/, "hotwater"],
    [/water.*pump|shower.*pump|pressure.*pump|pump/, "pump"],
    [/watermaker|desalin/, "watermaker"],
    [/fan|vent.*fan|roof.*fan/, "fan"],
    [/light|led|lamp|anchor.*light|nav.*light/, "lights"],
    [/laptop/, "laptop"],
    [/phone|usb.*charg|charg.*usb/, "phone"],
    [/\btv\b|television|screen/, "tv"],
    [/router|modem|wifi|starlink|4g|5g/, "router"],
    [/inverter/, "inverter"],
    [/winch/, "winch"],
    [/windlass/, "windlass"],
    [/bilge/, "bilge"],
    [/nav.*elec|chartplot|mfd|chart/, "nav"],
    [/autopilot/, "autopilot"],
    [/vhf.*radio|marine.*radio/, "vhf"],
    [/uhf|cb.*radio/, "uhf"],
    [/welder|welding/, "welder"],
    [/grinder/, "grinder"],
    [/air.*compress|compressor/, "compressor"],
    [/drill|impact.*driver/, "drill"],
    [/battery.*charg|charg.*battery/, "charger"],
    [/camera|cam(?!p)/, "camera"],
    [/speaker|stereo|audio/, "speaker"],
    [/radio/, "radio"],
    [/air.*pump|inflat/, "air_pump"],
    [/tool/, "tools"],
  ];

  for (const [re, key] of rules) {
    if (re.test(combined)) return LOAD_IMAGES[key];
  }

  return null;
}

export function getLoadImage(id: string): string {
  return LOAD_IMAGES[id] ?? LOAD_IMAGES.default;
}