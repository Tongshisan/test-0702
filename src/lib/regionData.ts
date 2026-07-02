export const REGION_STORAGE_KEY = "offgrid_region";
export const SUB_REGION_OVERRIDE_KEY = "offgrid_sub_region_override";

import { safeParseJson } from "@/lib/safeStorage";

export interface RegionOption {
  code: string;
  label: string;
  flag: string;
  currency: string;
  currencySymbol: string;
  countryCode: string;
}

export interface SubRegionOption {
  code: string;           // e.g. "NSW", "CA", "WC"
  label: string;          // e.g. "New South Wales", "California", "Western Cape"
  countryCode: string;
  knownFor?: string;      // Short "known for" tagline shown in picker
  defaultVariantId?: string; // Preferred palette variant for this sub-region
  defaultSetupType?: string; // van, caravan, cabin, boat, rv, vehicle
}

export const REGIONS: RegionOption[] = [
  { code: "AU", label: "Australia",      flag: "🇦🇺", currency: "AUD", currencySymbol: "A$",  countryCode: "AU" },
  { code: "NZ", label: "New Zealand",    flag: "🇳🇿", currency: "NZD", currencySymbol: "NZ$", countryCode: "NZ" },
  { code: "ZA", label: "South Africa",   flag: "🇿🇦", currency: "ZAR", currencySymbol: "R",   countryCode: "ZA" },
  { code: "UK", label: "United Kingdom", flag: "🇬🇧", currency: "GBP", currencySymbol: "£",   countryCode: "GB" },
  { code: "US", label: "United States",  flag: "🇺🇸", currency: "USD", currencySymbol: "$",   countryCode: "US" },
  { code: "CA", label: "Canada",         flag: "🇨🇦", currency: "CAD", currencySymbol: "C$",  countryCode: "CA" },
  { code: "IN", label: "India",          flag: "🇮🇳", currency: "INR", currencySymbol: "₹",   countryCode: "IN" },
  { code: "BR", label: "Brazil",         flag: "🇧🇷", currency: "BRL", currencySymbol: "R$",  countryCode: "BR" },
  { code: "JP", label: "Japan",          flag: "🇯🇵", currency: "JPY", currencySymbol: "¥",   countryCode: "JP" },
  { code: "DE", label: "Germany",        flag: "🇩🇪", currency: "EUR", currencySymbol: "€",   countryCode: "DE" },
  { code: "FR", label: "France",         flag: "🇫🇷", currency: "EUR", currencySymbol: "€",   countryCode: "FR" },
  { code: "ES", label: "Spain",          flag: "🇪🇸", currency: "EUR", currencySymbol: "€",   countryCode: "ES" },
  { code: "IT", label: "Italy",          flag: "🇮🇹", currency: "EUR", currencySymbol: "€",   countryCode: "IT" },
  { code: "MX", label: "Mexico",         flag: "🇲🇽", currency: "MXN", currencySymbol: "MX$", countryCode: "MX" },
  { code: "KE", label: "Kenya",          flag: "🇰🇪", currency: "KES", currencySymbol: "KSh", countryCode: "KE" },
  { code: "NG", label: "Nigeria",        flag: "🇳🇬", currency: "NGN", currencySymbol: "₦",   countryCode: "NG" },
  { code: "AE", label: "UAE",            flag: "🇦🇪", currency: "AED", currencySymbol: "AED", countryCode: "AE" },
  { code: "TH", label: "Thailand",       flag: "🇹🇭", currency: "THB", currencySymbol: "฿",   countryCode: "TH" },
  { code: "ID", label: "Indonesia",      flag: "🇮🇩", currency: "IDR", currencySymbol: "Rp",  countryCode: "ID" },
  { code: "PH", label: "Philippines",    flag: "🇵🇭", currency: "PHP", currencySymbol: "₱",   countryCode: "PH" },
  { code: "AR", label: "Argentina",      flag: "🇦🇷", currency: "ARS", currencySymbol: "AR$", countryCode: "AR" },
  { code: "CL", label: "Chile",          flag: "🇨🇱", currency: "CLP", currencySymbol: "CL$", countryCode: "CL" },
  { code: "MA", label: "Morocco",        flag: "🇲🇦", currency: "MAD", currencySymbol: "MAD", countryCode: "MA" },
  { code: "GR", label: "Greece",         flag: "🇬🇷", currency: "EUR", currencySymbol: "€",   countryCode: "GR" },
  { code: "PT", label: "Portugal",       flag: "🇵🇹", currency: "EUR", currencySymbol: "€",   countryCode: "PT" },
];

// ── Sub-region maps per country ───────────────────────────────────────────────

export const AU_STATES: SubRegionOption[] = [
  { code: "NSW", label: "New South Wales",    countryCode: "AU", knownFor: "Pacific coast, Blue Mountains, surf culture",       defaultVariantId: "coastal-nsw-default", defaultSetupType: "van" },
  { code: "VIC", label: "Victoria",           countryCode: "AU", knownFor: "Dandenong Ranges, Great Ocean Road, cool & green",  defaultVariantId: "temperate-south-default", defaultSetupType: "van" },
  { code: "QLD", label: "Queensland",         countryCode: "AU", knownFor: "Tropical reef, intense sun, red soil outback",      defaultVariantId: "queensland-tropical-default", defaultSetupType: "caravan" },
  { code: "WA",  label: "Western Australia",  countryCode: "AU", knownFor: "Kimberley red earth, vast desert, Indian Ocean",    defaultVariantId: "western-australia-default", defaultSetupType: "vehicle" },
  { code: "SA",  label: "South Australia",    countryCode: "AU", knownFor: "Barossa Valley, Flinders Ranges, dry wine country", defaultVariantId: "south-australia-default", defaultSetupType: "caravan" },
  { code: "TAS", label: "Tasmania",           countryCode: "AU", knownFor: "Wild rainforest, rugged coast, cool wilderness",    defaultVariantId: "temperate-south-wilderness", defaultSetupType: "van" },
  { code: "ACT", label: "Australian Capital Territory", countryCode: "AU", knownFor: "Bush capital, eucalyptus plateau, dry seasons", defaultVariantId: "coastal-nsw-default", defaultSetupType: "van" },
  { code: "NT",  label: "Northern Territory", countryCode: "AU", knownFor: "Red Centre, Uluru, tropical Top End",               defaultVariantId: "outback-red-earth", defaultSetupType: "vehicle" },
];

export const US_STATES: SubRegionOption[] = [
  { code: "AL", label: "Alabama",        countryCode: "US", knownFor: "Gulf Coast, pine forests, warm south",              defaultVariantId: "eastern-seaboard-default" },
  { code: "AK", label: "Alaska",         countryCode: "US", knownFor: "Arctic wilderness, glaciers, midnight sun",         defaultVariantId: "pacific-nw-default" },
  { code: "AZ", label: "Arizona",        countryCode: "US", knownFor: "Sonoran desert, red rock canyons, intense sun",     defaultVariantId: "california-sw-red-rock" },
  { code: "AR", label: "Arkansas",       countryCode: "US", knownFor: "Ozark mountains, river valleys, southern plains",   defaultVariantId: "great-plains-default" },
  { code: "CA", label: "California",     countryCode: "US", knownFor: "Golden hills, Pacific coast, Joshua tree desert",   defaultVariantId: "california-sw-default" },
  { code: "CO", label: "Colorado",       countryCode: "US", knownFor: "Rocky Mountains, alpine meadows, big sky",          defaultVariantId: "rocky-mountain-default" },
  { code: "CT", label: "Connecticut",    countryCode: "US", knownFor: "New England coast, autumn foliage, colonial towns", defaultVariantId: "eastern-seaboard-default" },
  { code: "DE", label: "Delaware",       countryCode: "US", knownFor: "Atlantic coast, bay shores, mid-Atlantic",          defaultVariantId: "eastern-seaboard-default" },
  { code: "FL", label: "Florida",        countryCode: "US", knownFor: "Subtropical coast, Everglades, year-round sun",     defaultVariantId: "coastal-default" },
  { code: "GA", label: "Georgia",        countryCode: "US", knownFor: "Peach country, Blue Ridge foothills, warm south",   defaultVariantId: "eastern-seaboard-default" },
  { code: "HI", label: "Hawaii",         countryCode: "US", knownFor: "Volcanic islands, tropical coast, Pacific sun",     defaultVariantId: "coastal-seafoam" },
  { code: "ID", label: "Idaho",          countryCode: "US", knownFor: "Snake River canyon, Sawtooth peaks, high desert",   defaultVariantId: "rocky-mountain-default" },
  { code: "IL", label: "Illinois",       countryCode: "US", knownFor: "Great Plains edge, Lake Michigan, prairie",         defaultVariantId: "great-plains-default" },
  { code: "IN", label: "Indiana",        countryCode: "US", knownFor: "Corn belt, dunes, Great Lakes south shore",         defaultVariantId: "great-plains-default" },
  { code: "IA", label: "Iowa",           countryCode: "US", knownFor: "Rolling prairie, corn and soy, big open sky",       defaultVariantId: "great-plains-default" },
  { code: "KS", label: "Kansas",         countryCode: "US", knownFor: "Endless wheat fields, tornado alley, flat horizon", defaultVariantId: "great-plains-default" },
  { code: "KY", label: "Kentucky",       countryCode: "US", knownFor: "Bluegrass hills, horse country, Appalachian edge",  defaultVariantId: "eastern-seaboard-appalachian" },
  { code: "LA", label: "Louisiana",      countryCode: "US", knownFor: "Bayou country, Gulf Coast, subtropical warmth",     defaultVariantId: "eastern-seaboard-default" },
  { code: "ME", label: "Maine",          countryCode: "US", knownFor: "Rugged Atlantic coast, lobster, pine forests",      defaultVariantId: "eastern-seaboard-granite" },
  { code: "MD", label: "Maryland",       countryCode: "US", knownFor: "Chesapeake Bay, mid-Atlantic coast, crab country",  defaultVariantId: "eastern-seaboard-default" },
  { code: "MA", label: "Massachusetts",  countryCode: "US", knownFor: "Cape Cod, autumn foliage, colonial New England",    defaultVariantId: "eastern-seaboard-default" },
  { code: "MI", label: "Michigan",       countryCode: "US", knownFor: "Great Lakes, Upper Peninsula wilderness, dunes",    defaultVariantId: "great-plains-default" },
  { code: "MN", label: "Minnesota",      countryCode: "US", knownFor: "Land of 10,000 lakes, boreal forest, cold winters", defaultVariantId: "great-plains-default" },
  { code: "MS", label: "Mississippi",    countryCode: "US", knownFor: "Delta blues, Gulf Coast, magnolia country",         defaultVariantId: "eastern-seaboard-default" },
  { code: "MO", label: "Missouri",       countryCode: "US", knownFor: "Ozarks, Gateway Arch, plains and river country",    defaultVariantId: "great-plains-default" },
  { code: "MT", label: "Montana",        countryCode: "US", knownFor: "Big Sky country, Glacier NP, Rocky Mountain west",  defaultVariantId: "rocky-mountain-big-sky" },
  { code: "NE", label: "Nebraska",       countryCode: "US", knownFor: "Sandhills, Platte River, vast open prairie",        defaultVariantId: "great-plains-default" },
  { code: "NV", label: "Nevada",         countryCode: "US", knownFor: "Great Basin desert, Basin and Range, intense sun",  defaultVariantId: "california-sw-default" },
  { code: "NH", label: "New Hampshire",  countryCode: "US", knownFor: "White Mountains, autumn colour, granite peaks",     defaultVariantId: "eastern-seaboard-granite" },
  { code: "NJ", label: "New Jersey",     countryCode: "US", knownFor: "Jersey Shore, Pine Barrens, mid-Atlantic coast",    defaultVariantId: "eastern-seaboard-default" },
  { code: "NM", label: "New Mexico",     countryCode: "US", knownFor: "High desert, adobe, Sangre de Cristo mountains",    defaultVariantId: "california-sw-red-rock" },
  { code: "NY", label: "New York",       countryCode: "US", knownFor: "Adirondacks, Finger Lakes, Atlantic coast",         defaultVariantId: "eastern-seaboard-default" },
  { code: "NC", label: "North Carolina", countryCode: "US", knownFor: "Blue Ridge Parkway, Outer Banks, Appalachians",     defaultVariantId: "eastern-seaboard-appalachian" },
  { code: "ND", label: "North Dakota",   countryCode: "US", knownFor: "Badlands, prairie, Theodore Roosevelt country",     defaultVariantId: "great-plains-default" },
  { code: "OH", label: "Ohio",           countryCode: "US", knownFor: "Lake Erie shore, Appalachian foothills, farmland",  defaultVariantId: "great-plains-default" },
  { code: "OK", label: "Oklahoma",       countryCode: "US", knownFor: "Red dirt country, tallgrass prairie, tornado belt", defaultVariantId: "great-plains-mesa" },
  { code: "OR", label: "Oregon",         countryCode: "US", knownFor: "Cascade volcanoes, Pacific coast, Crater Lake",     defaultVariantId: "pacific-nw-default" },
  { code: "PA", label: "Pennsylvania",   countryCode: "US", knownFor: "Appalachian ridges, autumn colour, Amish country",  defaultVariantId: "eastern-seaboard-appalachian" },
  { code: "RI", label: "Rhode Island",   countryCode: "US", knownFor: "Narragansett Bay, Newport coast, New England",      defaultVariantId: "eastern-seaboard-default" },
  { code: "SC", label: "South Carolina", countryCode: "US", knownFor: "Lowcountry coast, Blue Ridge foothills, warm south",defaultVariantId: "eastern-seaboard-default" },
  { code: "SD", label: "South Dakota",   countryCode: "US", knownFor: "Badlands, Black Hills, Rushmore, open prairie",     defaultVariantId: "great-plains-default" },
  { code: "TN", label: "Tennessee",      countryCode: "US", knownFor: "Great Smoky Mountains, Nashville, Appalachian edge",defaultVariantId: "eastern-seaboard-appalachian" },
  { code: "TX", label: "Texas",          countryCode: "US", knownFor: "Big Bend desert, Gulf Coast, vast open sky",        defaultVariantId: "great-plains-mesa" },
  { code: "UT", label: "Utah",           countryCode: "US", knownFor: "Arches, Zion, Bryce Canyon, red rock country",      defaultVariantId: "california-sw-red-rock" },
  { code: "VT", label: "Vermont",        countryCode: "US", knownFor: "Green Mountains, maple syrup, autumn foliage",      defaultVariantId: "eastern-seaboard-winter" },
  { code: "VA", label: "Virginia",       countryCode: "US", knownFor: "Blue Ridge, Shenandoah Valley, Chesapeake coast",   defaultVariantId: "eastern-seaboard-appalachian" },
  { code: "WA", label: "Washington",     countryCode: "US", knownFor: "Rainforest, Cascades, Puget Sound, Pacific coast",  defaultVariantId: "pacific-nw-default" },
  { code: "WV", label: "West Virginia",  countryCode: "US", knownFor: "Appalachian highlands, New River Gorge, wild west", defaultVariantId: "eastern-seaboard-appalachian" },
  { code: "WI", label: "Wisconsin",      countryCode: "US", knownFor: "Great Lakes, dairy country, Northwoods lakes",      defaultVariantId: "great-plains-default" },
  { code: "WY", label: "Wyoming",        countryCode: "US", knownFor: "Yellowstone, Grand Teton, high plains, big sky",    defaultVariantId: "rocky-mountain-big-sky" },
];

export const ZA_PROVINCES: SubRegionOption[] = [
  { code: "WC",  label: "Western Cape",    countryCode: "ZA", knownFor: "Fynbos, Cape winelands, Table Mountain coast",    defaultVariantId: "fynbos-default" },
  { code: "EC",  label: "Eastern Cape",    countryCode: "ZA", knownFor: "Wild Coast, Drakensberg foothills, surf beaches",  defaultVariantId: "fynbos-drakensberg" },
  { code: "NC",  label: "Northern Cape",   countryCode: "ZA", knownFor: "Kalahari desert, Namaqualand flowers, vast sky",   defaultVariantId: "highveld-acacia" },
  { code: "FS",  label: "Free State",      countryCode: "ZA", knownFor: "Golden wheat plains, dry grassland, big sky",      defaultVariantId: "highveld-default" },
  { code: "KZN", label: "KwaZulu-Natal",   countryCode: "ZA", knownFor: "Subtropical coast, Drakensberg peaks, warm ocean", defaultVariantId: "fynbos-cape-teal" },
  { code: "NW",  label: "North West",      countryCode: "ZA", knownFor: "Bushveld, Pilanesberg, dry savanna",               defaultVariantId: "highveld-sienna" },
  { code: "GP",  label: "Gauteng",         countryCode: "ZA", knownFor: "Highveld plateau, summer storms, urban energy",    defaultVariantId: "highveld-storm" },
  { code: "MP",  label: "Mpumalanga",      countryCode: "ZA", knownFor: "Blyde River Canyon, Kruger escarpment, mist",      defaultVariantId: "highveld-veld" },
  { code: "LP",  label: "Limpopo",         countryCode: "ZA", knownFor: "Limpopo bushveld, baobabs, hot dry savanna",       defaultVariantId: "highveld-acacia" },
];

export const CA_PROVINCES: SubRegionOption[] = [
  { code: "AB", label: "Alberta",                    countryCode: "CA", knownFor: "Rocky Mountains, oil country, big prairie sky",      defaultVariantId: "alberta-default" },
  { code: "BC", label: "British Columbia",           countryCode: "CA", knownFor: "Pacific rainforest, cedar, coastal mountains",        defaultVariantId: "british-columbia-default" },
  { code: "MB", label: "Manitoba",                   countryCode: "CA", knownFor: "Flat prairies, lakes, northern lights",               defaultVariantId: "great-plains-default" },
  { code: "NB", label: "New Brunswick",              countryCode: "CA", knownFor: "Bay of Fundy tides, Acadian forest, autumn colour",   defaultVariantId: "maritime-canada-default" },
  { code: "NL", label: "Newfoundland and Labrador",  countryCode: "CA", knownFor: "Rugged Atlantic coast, icebergs, boreal forest",      defaultVariantId: "maritime-canada-default" },
  { code: "NS", label: "Nova Scotia",                countryCode: "CA", knownFor: "Cabot Trail, lobster coast, Celtic heritage",         defaultVariantId: "maritime-canada-default" },
  { code: "NT", label: "Northwest Territories",      countryCode: "CA", knownFor: "Aurora borealis, tundra, Mackenzie River",            defaultVariantId: "canadian-arctic-default" },
  { code: "NU", label: "Nunavut",                    countryCode: "CA", knownFor: "Arctic tundra, polar bears, midnight sun",            defaultVariantId: "canadian-arctic-default" },
  { code: "ON", label: "Ontario",                    countryCode: "CA", knownFor: "Great Lakes, Algonquin forest, autumn maple",         defaultVariantId: "ontario-quebec-default" },
  { code: "PE", label: "Prince Edward Island",       countryCode: "CA", knownFor: "Red sand beaches, Anne of Green Gables, farmland",   defaultVariantId: "maritime-canada-default" },
  { code: "QC", label: "Quebec",                     countryCode: "CA", knownFor: "Laurentian forests, St Lawrence, French heritage",    defaultVariantId: "ontario-quebec-default" },
  { code: "SK", label: "Saskatchewan",               countryCode: "CA", knownFor: "Endless wheat fields, canola gold, big open sky",     defaultVariantId: "alberta-default" },
  { code: "YT", label: "Yukon",                      countryCode: "CA", knownFor: "Klondike gold rush, boreal wilderness, aurora",       defaultVariantId: "canadian-arctic-default" },
];

export const NZ_REGIONS: SubRegionOption[] = [
  { code: "AUK", label: "Auckland",           countryCode: "NZ", knownFor: "Volcanic harbours, kauri forests, urban gateway",    defaultVariantId: "aotearoa-default" },
  { code: "WGN", label: "Wellington",         countryCode: "NZ", knownFor: "Windy capital, Te Papa, rugged Cook Strait coast",   defaultVariantId: "aotearoa-silver-fern" },
  { code: "CAN", label: "Canterbury",         countryCode: "NZ", knownFor: "Southern Alps, Canterbury Plains, Christchurch",     defaultVariantId: "aotearoa-volcanic" },
  { code: "WKO", label: "Waikato",            countryCode: "NZ", knownFor: "Hobbiton, Waitomo caves, lush green farmland",       defaultVariantId: "aotearoa-default" },
  { code: "BOP", label: "Bay of Plenty",      countryCode: "NZ", knownFor: "Kiwifruit orchards, Rotorua geothermal, surf coast", defaultVariantId: "aotearoa-kauri" },
  { code: "OTA", label: "Otago",              countryCode: "NZ", knownFor: "Fiordland edge, gold rush history, Dunedin",         defaultVariantId: "aotearoa-fiordland" },
  { code: "MWT", label: "Manawatu-Whanganui", countryCode: "NZ", knownFor: "Ruapehu volcano, Whanganui River, farmland",         defaultVariantId: "aotearoa-silver-fern" },
  { code: "HKB", label: "Hawke's Bay",        countryCode: "NZ", knownFor: "Art Deco Napier, wine country, Cape Kidnappers",     defaultVariantId: "aotearoa-kauri" },
  { code: "TAS", label: "Tasman",             countryCode: "NZ", knownFor: "Abel Tasman coast, golden beaches, clear waters",    defaultVariantId: "aotearoa-default" },
  { code: "NSN", label: "Nelson",             countryCode: "NZ", knownFor: "Sunniest city, craft beer, Marlborough border",      defaultVariantId: "aotearoa-kauri" },
  { code: "MBH", label: "Marlborough",        countryCode: "NZ", knownFor: "Sauvignon Blanc, Marlborough Sounds, seafood",       defaultVariantId: "aotearoa-fiordland" },
  { code: "WTC", label: "West Coast",         countryCode: "NZ", knownFor: "Wild Tasman Sea, glaciers, dense rainforest",        defaultVariantId: "aotearoa-volcanic" },
  { code: "GIS", label: "Gisborne",           countryCode: "NZ", knownFor: "First sunrise on Earth, Chardonnay, surf breaks",    defaultVariantId: "aotearoa-kauri" },
  { code: "TKI", label: "Taranaki",           countryCode: "NZ", knownFor: "Mt Taranaki volcano, surf coast, dairy farms",       defaultVariantId: "aotearoa-volcanic" },
  { code: "STL", label: "Southland",          countryCode: "NZ", knownFor: "Fiordland, Stewart Island, penguins, wild south",    defaultVariantId: "aotearoa-fiordland" },
  { code: "NTL", label: "Northland",          countryCode: "NZ", knownFor: "Bay of Islands, kauri giants, subtropical warmth",   defaultVariantId: "aotearoa-default" },
];

export const UK_REGIONS: SubRegionOption[] = [
  // Nations
  { code: "SCT", label: "Scotland",              countryCode: "GB", knownFor: "Highland glens, lochs, peat bogs, dramatic storms",       defaultVariantId: "dark-forest-default" },
  { code: "WLS", label: "Wales",                 countryCode: "GB", knownFor: "Snowdonia, green valleys, slate quarries, Atlantic coast", defaultVariantId: "uk-moorland-vegetation" },
  { code: "NIR", label: "Northern Ireland",      countryCode: "GB", knownFor: "Giant's Causeway, emerald fields, Atlantic cliffs",        defaultVariantId: "uk-moorland-water" },
  // English regions
  { code: "LKD", label: "Lake District",         countryCode: "GB", knownFor: "Fells, tarns, Wordsworth country, walking",               defaultVariantId: "uk-moorland-vegetation" },
  { code: "YRK", label: "Yorkshire",             countryCode: "GB", knownFor: "Moors, dales, limestone, North Sea coast",                defaultVariantId: "uk-moorland-earth" },
  { code: "CRN", label: "Cornwall",              countryCode: "GB", knownFor: "Slate cliffs, tin mines, Atlantic surf, Celtic heritage",  defaultVariantId: "uk-moorland-water" },
  { code: "PKD", label: "Peak District",         countryCode: "GB", knownFor: "Limestone dales, gritstone edges, heather moors",         defaultVariantId: "uk-moorland-default" },
  { code: "NTH", label: "Northumberland",        countryCode: "GB", knownFor: "Hadrian's Wall, wild coast, dark sky reserve",            defaultVariantId: "uk-moorland-night" },
  { code: "ENG", label: "Rest of England",       countryCode: "GB", knownFor: "Rolling countryside, market towns, coastal paths",        defaultVariantId: "uk-moorland-default" },
];

// Keep backward compat alias
export const UK_NATIONS = UK_REGIONS;

/** Get the sub-region list for a given country code */
export function getSubRegions(countryCode: string): SubRegionOption[] {
  switch (countryCode.toUpperCase()) {
    case "AU": return AU_STATES;
    case "US": return US_STATES;
    case "ZA": return ZA_PROVINCES;
    case "CA": return CA_PROVINCES;
    case "NZ": return NZ_REGIONS;
    case "GB": return UK_REGIONS;
    default:   return [];
  }
}

/** Human-readable subdivision label for a country */
export function getSubRegionTypeName(countryCode: string): string {
  switch (countryCode.toUpperCase()) {
    case "AU": return "State / Territory";
    case "US": return "State";
    case "ZA": return "Province";
    case "CA": return "Province / Territory";
    case "NZ": return "Region";
    case "GB": return "Region";
    default:   return "Region";
  }
}

// ── Sub-region manual override ────────────────────────────────────────────────

export interface SubRegionOverride {
  countryCode: string;
  subRegionCode: string;
  subRegionLabel: string;
}

export function getSavedSubRegionOverride(): SubRegionOverride | null {
  const raw = localStorage.getItem(SUB_REGION_OVERRIDE_KEY);
  return safeParseJson(raw, null) as SubRegionOverride | null;
}

export function saveSubRegionOverride(override: SubRegionOverride): void {
  try {
    localStorage.setItem(SUB_REGION_OVERRIDE_KEY, JSON.stringify(override));
    // Also update the main region cache so useRegion picks it up
    const regionRaw = localStorage.getItem(REGION_STORAGE_KEY);
    if (regionRaw) {
      const parsed = safeParseJson(regionRaw, {} as Record<string, unknown>);
      parsed.subRegion = override.subRegionLabel;
      parsed.subRegionCode = override.subRegionCode;
      localStorage.setItem(REGION_STORAGE_KEY, JSON.stringify(parsed));
      window.dispatchEvent(new StorageEvent("storage", {
        key: REGION_STORAGE_KEY,
        newValue: JSON.stringify(parsed),
        storageArea: localStorage,
      }));
    }
  } catch { /* ignore */ }
}

export function clearSubRegionOverride(): void {
  try { localStorage.removeItem(SUB_REGION_OVERRIDE_KEY); } catch { /* ignore */ }
}

// ── Default setup type by sub-region ────────────────────────────────────────

const ALL_SUB_REGIONS: SubRegionOption[][] = [
  AU_STATES, US_STATES, ZA_PROVINCES, CA_PROVINCES, NZ_REGIONS, UK_REGIONS,
];

/** Get the most popular off-grid setup type for a given sub-region.
 *  Returns the region-specific default (van, caravan, cabin, boat, rv, vehicle)
 *  or null if no strong regional preference exists.
 */
export function getDefaultSetupTypeForRegion(
  subRegionCode?: string | null,
  countryCode?: string | null,
): string | null {
  if (!subRegionCode) return null;
  for (const list of ALL_SUB_REGIONS) {
    const match = list.find((r) => r.code === subRegionCode);
    if (match?.defaultSetupType) return match.defaultSetupType;
  }
  // Country-level fallback
  if (countryCode) {
    switch (countryCode.toUpperCase()) {
      case "AU": return "van";
      case "NZ": return "van";
      case "US": return "van";
      case "CA": return "van";
      case "GB": return "van";
      case "ZA": return "vehicle";
      default: return "van";
    }
  }
  return null;
}

// ── Existing helpers ──────────────────────────────────────────────────────────

export function getSavedRegion(): RegionOption {
  const raw = localStorage.getItem(REGION_STORAGE_KEY);
  const parsed = safeParseJson(raw, null) as { regionCode?: string } | null;
  const found = REGIONS.find((r) => r.code === parsed?.regionCode);
  return found ?? REGIONS[0];
}

export function saveRegion(code: string): void {
  const region = REGIONS.find((r) => r.code === code);
  if (!region) return;
  const payload = {
    regionCode: region.code,
    countryCode: region.countryCode,
    currency: region.currency,
    currencySymbol: region.currencySymbol,
    detected: false,
  };
  const json = JSON.stringify(payload);
  try {
    localStorage.setItem(REGION_STORAGE_KEY, json);
    window.dispatchEvent(new StorageEvent("storage", {
      key: REGION_STORAGE_KEY,
      newValue: json,
      storageArea: localStorage,
    }));
  } catch { /* ignore */ }
}
