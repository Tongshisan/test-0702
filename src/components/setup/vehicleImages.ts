// One curated image per vehicle make — hardcoded stable URLs

export function getVehicleImage(
  type: "van" | "rv" | "marine",
  make: string,
): string {
  if (type === "van") return VAN_MAKE_IMAGES[make] ?? VAN_MAKE_IMAGES["default"];
  if (type === "rv") return RV_MAKE_IMAGES[make] ?? RV_MAKE_IMAGES["default"];
  return BOAT_MAKE_IMAGES[make] ?? BOAT_MAKE_IMAGES["default"];
}

// ─── VANS ────────────────────────────────────────────────────────────────────

const VAN_MAKE_IMAGES: Record<string, string> = {
  "default":          "https://readdy.ai/api/search-image?query=campervan%20solar%20panels%20mountain%20golden%20hour&width=800&height=500&seq=van-default&orientation=landscape",
  "Mercedes-Benz":    "https://readdy.ai/api/search-image?query=campervan%20solar%20panels%20alpine%20mountain%20pine%20forest&width=800&height=500&seq=van-mb-01&orientation=landscape",
  "Ford":             "https://readdy.ai/api/search-image?query=campervan%20solar%20panels%20coastal%20cliff%20ocean%20sunset&width=800&height=500&seq=van-ford-01&orientation=landscape",
  "Volkswagen":       "https://readdy.ai/api/search-image?query=campervan%20solar%20panels%20alpine%20lake%20reflection%20sunset&width=800&height=500&seq=van-vw-01&orientation=landscape",
  "Fiat":             "https://readdy.ai/api/search-image?query=campervan%20solar%20panels%20tuscany%20countryside%20rolling%20hills&width=800&height=500&seq=van-fiat-01&orientation=landscape",
  "Renault":          "https://readdy.ai/api/search-image?query=campervan%20solar%20panels%20lavender%20field%20provence%20sunset&width=800&height=500&seq=van-renault-01&orientation=landscape",
  "Peugeot":          "https://readdy.ai/api/search-image?query=campervan%20solar%20panels%20forest%20clearing%20morning%20mist&width=800&height=500&seq=van-peugeot-01&orientation=landscape",
  "Citroën":          "https://readdy.ai/api/search-image?query=campervan%20solar%20panels%20rocky%20beach%20waves%20dramatic%20sky&width=800&height=500&seq=van-citroen-01&orientation=landscape",
  "Vauxhall / Opel":  "https://readdy.ai/api/search-image?query=campervan%20solar%20panels%20green%20countryside%20meadow%20blue%20sky&width=800&height=500&seq=van-vauxhall-01&orientation=landscape",
  "Toyota":           "https://readdy.ai/api/search-image?query=campervan%20solar%20panels%20outback%20red%20dirt%20road%20vast%20sky&width=800&height=500&seq=van-toyota-01&orientation=landscape",
  "Nissan":           "https://readdy.ai/api/search-image?query=campervan%20solar%20panels%20snowy%20mountain%20meadow%20peaks&width=800&height=500&seq=van-nissan-01&orientation=landscape",
  "Iveco":            "https://readdy.ai/api/search-image?query=campervan%20solar%20panels%20mountain%20pass%20winding%20road&width=800&height=500&seq=van-iveco-01&orientation=landscape",
  "RAM":              "https://readdy.ai/api/search-image?query=campervan%20solar%20panels%20american%20southwest%20desert%20mesa&width=800&height=500&seq=van-ram-01&orientation=landscape",
  "Dodge":            "https://readdy.ai/api/search-image?query=campervan%20solar%20panels%20forest%20river%20campsite%20trees&width=800&height=500&seq=van-dodge-01&orientation=landscape",
  "Chevrolet":        "https://readdy.ai/api/search-image?query=campervan%20solar%20panels%20national%20park%20valley%20canyon&width=800&height=500&seq=van-chevy-01&orientation=landscape",
  "GMC":              "https://readdy.ai/api/search-image?query=campervan%20solar%20panels%20mountain%20lake%20dusk%20reflection&width=800&height=500&seq=van-gmc-01&orientation=landscape",
  "Sprinter":         "https://readdy.ai/api/search-image?query=campervan%20solar%20panels%20alpine%20village%20snow%20peaks&width=800&height=500&seq=van-sprinter-01&orientation=landscape",
  "Hyundai":          "https://readdy.ai/api/search-image?query=campervan%20solar%20panels%20coastal%20road%20sea%20cliffs&width=800&height=500&seq=van-hyundai-01&orientation=landscape",
  "Kia":              "https://readdy.ai/api/search-image?query=campervan%20solar%20panels%20bamboo%20forest%20stream%20sunlight&width=800&height=500&seq=van-kia-01&orientation=landscape",
};

// ─── RVs ─────────────────────────────────────────────────────────────────────

const RV_MAKE_IMAGES: Record<string, string> = {
  "default":               "https://readdy.ai/api/search-image?query=motorhome%20RV%20solar%20panels%20lakeside%20mountains%20golden%20hour&width=800&height=500&seq=rv-default&orientation=landscape",
  "Winnebago":             "https://readdy.ai/api/search-image?query=motorhome%20RV%20solar%20panels%20lakeside%20campsite%20mountains&width=800&height=500&seq=rv-winnebago-01&orientation=landscape",
  "Thor Motor Coach":      "https://readdy.ai/api/search-image?query=motorhome%20RV%20solar%20panels%20desert%20red%20rock%20formations&width=800&height=500&seq=rv-thor-01&orientation=landscape",
  "Forest River":          "https://readdy.ai/api/search-image?query=motorhome%20RV%20solar%20panels%20forest%20river%20awning%20camping&width=800&height=500&seq=rv-forestriver-01&orientation=landscape",
  "Coachmen":              "https://readdy.ai/api/search-image?query=motorhome%20RV%20solar%20panels%20coastal%20headland%20ocean%20sunset&width=800&height=500&seq=rv-coachmen-01&orientation=landscape",
  "Jayco":                 "https://readdy.ai/api/search-image?query=motorhome%20RV%20solar%20panels%20alpine%20meadow%20wildflowers%20peaks&width=800&height=500&seq=rv-jayco-01&orientation=landscape",
  "Airstream":             "https://readdy.ai/api/search-image?query=motorhome%20RV%20solar%20panels%20outback%20gravel%20road%20vast%20sky&width=800&height=500&seq=rv-airstream-01&orientation=landscape",
  "Tiffin":                "https://readdy.ai/api/search-image?query=motorhome%20RV%20solar%20panels%20canyon%20overlook%20dramatic%20landscape&width=800&height=500&seq=rv-tiffin-01&orientation=landscape",
  "Newmar":                "https://readdy.ai/api/search-image?query=motorhome%20RV%20solar%20panels%20mountain%20pass%20winding%20road&width=800&height=500&seq=rv-newmar-01&orientation=landscape",
  "Fleetwood":             "https://readdy.ai/api/search-image?query=motorhome%20RV%20solar%20panels%20national%20park%20pine%20forest&width=800&height=500&seq=rv-fleetwood-01&orientation=landscape",
  "Entegra Coach":         "https://readdy.ai/api/search-image?query=motorhome%20RV%20solar%20panels%20vineyard%20countryside%20sunset&width=800&height=500&seq=rv-entegra-01&orientation=landscape",
  "Roadtrek":              "https://readdy.ai/api/search-image?query=motorhome%20RV%20solar%20panels%20rocky%20mountain%20lake%20reflection&width=800&height=500&seq=rv-roadtrek-01&orientation=landscape",
  "Pleasure-Way":          "https://readdy.ai/api/search-image?query=motorhome%20RV%20solar%20panels%20coastal%20highway%20sea%20view&width=800&height=500&seq=rv-pleasureway-01&orientation=landscape",
  "Leisure Travel Vans":   "https://readdy.ai/api/search-image?query=motorhome%20RV%20solar%20panels%20green%20valley%20river%20bend&width=800&height=500&seq=rv-ltv-01&orientation=landscape",
  "Hymer":                 "https://readdy.ai/api/search-image?query=motorhome%20RV%20solar%20panels%20european%20alps%20village&width=800&height=500&seq=rv-hymer-01&orientation=landscape",
  "Bürstner":              "https://readdy.ai/api/search-image?query=motorhome%20RV%20solar%20panels%20black%20forest%20germany&width=800&height=500&seq=rv-burstner-01&orientation=landscape",
  "Dethleffs":             "https://readdy.ai/api/search-image?query=motorhome%20RV%20solar%20panels%20scandinavian%20fjord%20landscape&width=800&height=500&seq=rv-dethleffs-01&orientation=landscape",
  "Knaus":                 "https://readdy.ai/api/search-image?query=motorhome%20RV%20solar%20panels%20mediterranean%20coast%20blue%20sea&width=800&height=500&seq=rv-knaus-01&orientation=landscape",
  "Hobby":                 "https://readdy.ai/api/search-image?query=motorhome%20RV%20solar%20panels%20tulip%20fields%20countryside&width=800&height=500&seq=rv-hobby-01&orientation=landscape",
  "Carado":                "https://readdy.ai/api/search-image?query=motorhome%20RV%20solar%20panels%20mountain%20stream%20waterfall&width=800&height=500&seq=rv-carado-01&orientation=landscape",
  "Adria":                 "https://readdy.ai/api/search-image?query=motorhome%20RV%20solar%20panels%20adriatic%20coast%20sunset&width=800&height=500&seq=rv-adria-01&orientation=landscape",
};

// ─── BOATS ───────────────────────────────────────────────────────────────────

const BOAT_MAKE_IMAGES: Record<string, string> = {
  "default":               "https://readdy.ai/api/search-image?query=sailing%20yacht%20solar%20panels%20turquoise%20bay%20tropical&width=800&height=500&seq=boat-default&orientation=landscape",
  "Beneteau":              "https://readdy.ai/api/search-image?query=sailing%20yacht%20solar%20panels%20bimini%20turquoise%20tropical%20bay&width=800&height=500&seq=boat-beneteau-01&orientation=landscape",
  "Jeanneau":              "https://readdy.ai/api/search-image?query=sailing%20yacht%20solar%20panels%20mediterranean%20cove%20white%20cliffs&width=800&height=500&seq=boat-jeanneau-01&orientation=landscape",
  "Catalina":              "https://readdy.ai/api/search-image?query=sailing%20yacht%20solar%20panels%20pacific%20island%20lagoon%20anchorage&width=800&height=500&seq=boat-catalina-01&orientation=landscape",
  "Hunter":                "https://readdy.ai/api/search-image?query=sailing%20yacht%20solar%20panels%20bay%20sunset%20golden%20hour&width=800&height=500&seq=boat-hunter-01&orientation=landscape",
  "Lagoon":                "https://readdy.ai/api/search-image?query=catamaran%20solar%20panels%20bimini%20tropical%20lagoon%20sunset&width=800&height=500&seq=boat-lagoon-01&orientation=landscape",
  "Leopard":               "https://readdy.ai/api/search-image?query=catamaran%20solar%20panels%20caribbean%20anchorage%20clear%20water&width=800&height=500&seq=boat-leopard-01&orientation=landscape",
  "Bavaria":               "https://readdy.ai/api/search-image?query=sailing%20yacht%20solar%20panels%20adriatic%20sea%20island%20anchorage&width=800&height=500&seq=boat-bavaria-01&orientation=landscape",
  "Hanse":                 "https://readdy.ai/api/search-image?query=sailing%20yacht%20solar%20panels%20harbour%20mountains%20golden%20hour&width=800&height=500&seq=boat-hanse-01&orientation=landscape",
  "Dufour":                "https://readdy.ai/api/search-image?query=sailing%20yacht%20solar%20panels%20french%20riviera%20coast&width=800&height=500&seq=boat-dufour-01&orientation=landscape",
  "Hallberg-Rassy":        "https://readdy.ai/api/search-image?query=sailing%20yacht%20solar%20panels%20norwegian%20fjord%20dramatic&width=800&height=500&seq=boat-hr-01&orientation=landscape",
  "Oyster":                "https://readdy.ai/api/search-image?query=sailing%20yacht%20solar%20panels%20offshore%20ocean%20passage&width=800&height=500&seq=boat-oyster-01&orientation=landscape",
  "Moody":                 "https://readdy.ai/api/search-image?query=sailing%20yacht%20solar%20panels%20coastal%20anchorage%20cliffs&width=800&height=500&seq=boat-moody-01&orientation=landscape",
  "Fountaine Pajot":       "https://readdy.ai/api/search-image?query=catamaran%20solar%20panels%20indian%20ocean%20atoll&width=800&height=500&seq=boat-fp-01&orientation=landscape",
  "Leopard Catamarans":    "https://readdy.ai/api/search-image?query=catamaran%20solar%20panels%20south%20pacific%20island&width=800&height=500&seq=boat-leopardcat-01&orientation=landscape",
  "Sunseeker":             "https://readdy.ai/api/search-image?query=motor%20yacht%20solar%20panels%20mediterranean%20harbour&width=800&height=500&seq=boat-sunseeker-01&orientation=landscape",
  "Princess":              "https://readdy.ai/api/search-image?query=motor%20yacht%20solar%20panels%20cornish%20coast%20dramatic&width=800&height=500&seq=boat-princess-01&orientation=landscape",
  "Azimut":                "https://readdy.ai/api/search-image?query=motor%20yacht%20solar%20panels%20amalfi%20coast%20italy&width=800&height=500&seq=boat-azimut-01&orientation=landscape",
  "Riviera":               "https://readdy.ai/api/search-image?query=motor%20yacht%20solar%20panels%20whitsundays%20australia&width=800&height=500&seq=boat-riviera-01&orientation=landscape",
  "Maritimo":              "https://readdy.ai/api/search-image?query=motor%20yacht%20solar%20panels%20great%20barrier%20reef&width=800&height=500&seq=boat-maritimo-01&orientation=landscape",
  "Hatteras":              "https://readdy.ai/api/search-image?query=motor%20yacht%20solar%20panels%20florida%20keys%20turquoise&width=800&height=500&seq=boat-hatteras-01&orientation=landscape",
  "Viking":                "https://readdy.ai/api/search-image?query=motor%20yacht%20solar%20panels%20bahamas%20anchorage&width=800&height=500&seq=boat-viking-01&orientation=landscape",
  "Nordhavn":              "https://readdy.ai/api/search-image?query=trawler%20yacht%20solar%20panels%20remote%20alaska%20fjord&width=800&height=500&seq=boat-nordhavn-01&orientation=landscape",
  "Selene":                "https://readdy.ai/api/search-image?query=trawler%20yacht%20solar%20panels%20pacific%20northwest&width=800&height=500&seq=boat-selene-01&orientation=landscape",
  "Krogen":                "https://readdy.ai/api/search-image?query=trawler%20yacht%20solar%20panels%20chesapeake%20bay&width=800&height=500&seq=boat-krogen-01&orientation=landscape",
  "Custom / Homebuilt":    "https://readdy.ai/api/search-image?query=sailing%20yacht%20solar%20panels%20secluded%20cove%20turquoise&width=800&height=500&seq=boat-custom-01&orientation=landscape",
};