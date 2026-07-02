import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// ── Vehicle colour → descriptive phrase ──────────────────────────────────────
function describeColour(colour: string | null): string {
  if (!colour) return "";
  const c = colour.toLowerCase().trim();
  const colourMap: Record<string, string> = {
    white: "white", "#ffffff": "white", "#fff": "white",
    black: "black", "#000000": "black", "#000": "black",
    silver: "silver", grey: "grey", gray: "grey", "#808080": "grey",
    red: "red", "#ff0000": "red",
    blue: "blue", "#0000ff": "blue", navy: "navy blue",
    green: "green", "#008000": "green",
    yellow: "yellow", "#ffff00": "yellow",
    orange: "orange", "#ffa500": "orange",
    brown: "brown", tan: "tan", beige: "beige",
    gold: "gold", "#ffd700": "gold",
    purple: "purple", "#800080": "purple",
    pink: "pink", "#ffc0cb": "pink",
    cream: "cream", "#fffdd0": "cream",
    "dark blue": "dark blue", "light blue": "light blue",
    "dark green": "dark green", "forest green": "forest green",
    "gunmetal": "gunmetal grey", "charcoal": "charcoal grey",
    "pearl white": "pearl white", "off white": "off-white",
  };
  return colourMap[c] ?? c;
}

// ── Build vehicle description from make/model/year/colour ─────────────────────
function buildVehicleDesc(
  setupType: string | null,
  vehicleMake: string | null,
  vehicleModel: string | null,
  vehicleYear: number | null,
  setupColour: string | null,
  systemName: string | null,
): string {
  const colour = describeColour(setupColour);
  const colourPrefix = colour ? `${colour} ` : "";
  const yearPrefix = vehicleYear ? `${vehicleYear} ` : "";
  const makeModel = [vehicleMake, vehicleModel].filter(Boolean).join(" ");
  const nameTag = systemName ? ` named "${systemName}"` : "";

  if (makeModel) {
    const fullDesc = `${colourPrefix}${yearPrefix}${makeModel}`;
    switch (setupType) {
      case "van":
        return `${fullDesc} campervan${nameTag} with solar panels on the roof`;
      case "boat":
        return `${fullDesc} sailing boat${nameTag} with solar panels on the stern arch`;
      case "caravan":
        return `${fullDesc} caravan${nameTag} with solar panels on the roof`;
      case "rv":
        return `${fullDesc} motorhome${nameTag} with solar panels on the roof`;
      case "vehicle":
      case "ute":
        return `${fullDesc} 4WD${nameTag} with solar panels on the aluminium canopy`;
      case "cabin":
        return `${colourPrefix}off-grid cabin${nameTag} with solar panels on the roof`;
      case "shed":
        return `${colourPrefix}off-grid shed${nameTag} with solar panels on the roof`;
      default:
        return `${fullDesc}${nameTag} with solar panels`;
    }
  }

  switch (setupType) {
    case "van":
      return `${colourPrefix}converted campervan${nameTag} with solar panels on the roof`;
    case "cabin":
      return `${colourPrefix}rustic off-grid cabin${nameTag} with solar panels on the roof`;
    case "boat":
      return `${colourPrefix}sailing yacht${nameTag} with solar panels on the stern arch`;
    case "caravan":
      return `${colourPrefix}vintage caravan${nameTag} with solar panels on the roof`;
    case "rv":
      return `${colourPrefix}large motorhome RV${nameTag} with solar panels on the roof`;
    case "vehicle":
      return `${colourPrefix}rugged 4WD pickup truck${nameTag} with solar panels on the canopy`;
    case "shed":
      return `${colourPrefix}off-grid shed or workshop${nameTag} with solar panels on the roof`;
    case "ute":
      return `${colourPrefix}dual-cab ute${nameTag} with solar panels on the aluminium canopy`;
    default:
      return `${colourPrefix}converted campervan${nameTag} with solar panels on the roof`;
  }
}

// ── Location → landscape description ─────────────────────────────────────────
function getLocationPrompt(
  locationName: string | null,
  setupType: string | null,
  vehicleMake: string | null,
  vehicleModel: string | null,
  vehicleYear: number | null,
  setupColour: string | null,
  systemName: string | null,
): string {
  const build = buildVehicleDesc(setupType, vehicleMake, vehicleModel, vehicleYear, setupColour, systemName);
  const loc = (locationName ?? "").toLowerCase();

  if (loc.includes("british columbia") || loc.includes("vancouver") || loc.includes("victoria")) {
    return `${build} parked on a remote forest service road in British Columbia, towering Douglas fir and cedar trees surrounding, misty Pacific Northwest morning light filtering through forest canopy, photorealistic, deep green cedar forest background, rain-washed gravel road, cinematic wide angle`;
  }
  if (loc.includes("alberta") || loc.includes("calgary") || loc.includes("edmonton") || loc.includes("banff") || loc.includes("jasper")) {
    return `${build} on a remote track in the Canadian Rockies Alberta, dramatic snow-capped peaks, alpine meadow, clear blue sky, photorealistic, stunning Rocky Mountain backdrop, cinematic wide angle`;
  }
  if (loc.includes("ontario") || loc.includes("toronto") || loc.includes("ottawa")) {
    return `${build} in a clearing in an Ontario maple forest in autumn, brilliant red and orange foliage surrounding, granite boulders, photorealistic, stunning autumn maple forest background, cinematic wide angle`;
  }
  if (loc.includes("quebec") || loc.includes("montreal")) {
    return `${build} on a remote Laurentian forest road in Quebec, autumn maple colours, St Lawrence River visible in distance, photorealistic, stunning autumn Canadian forest background, cinematic wide angle`;
  }
  if (loc.includes("nova scotia") || loc.includes("new brunswick") || loc.includes("newfoundland") || loc.includes("atlantic")) {
    return `${build} on a rocky Atlantic Canada coastline, dramatic ocean cliffs, autumn foliage on hillside, photorealistic, Atlantic Canada maritime scene, cinematic wide angle`;
  }
  if (loc.includes("yukon") || loc.includes("northwest territories") || loc.includes("nunavut")) {
    return `${build} on a remote Yukon wilderness track, boreal forest, aurora borealis in the sky, photorealistic, dramatic northern Canadian wilderness, cinematic wide angle`;
  }
  if (loc.includes("canada") || loc.includes("canadian")) {
    return `${build} in a remote Canadian wilderness clearing, mixed forest, dramatic big sky, photorealistic, beautiful Canadian landscape background, cinematic wide angle`;
  }
  if (loc.includes("queensland") || loc.includes("brisbane") || loc.includes("cairns") || loc.includes("whitsunday") || loc.includes("gold coast") || loc.includes("sunshine coast")) {
    return `${build} on a headland overlooking the Whitsunday Islands Queensland Australia, vivid turquoise Coral Sea water, tropical vegetation, bright sunny day, photorealistic, Queensland tropical background, cinematic wide angle`;
  }
  if (loc.includes("western australia") || loc.includes("perth") || loc.includes("kimberley") || loc.includes("pilbara") || loc.includes("broome")) {
    return `${build} on a remote Kimberley gorge track Western Australia, dramatic red sandstone gorge walls, clear blue sky, photorealistic, Kimberley WA background, cinematic wide angle`;
  }
  if (loc.includes("victoria") || loc.includes("melbourne") || loc.includes("great ocean road") || loc.includes("dandenong") || loc.includes("mornington")) {
    return `${build} on the Great Ocean Road Victoria Australia, dramatic limestone cliffs and Southern Ocean visible, overcast moody sky, photorealistic, iconic Australian coastal road, cinematic wide angle`;
  }
  if (loc.includes("tasmania") || loc.includes("hobart") || loc.includes("launceston")) {
    return `${build} in a clearing in Tasmanian wilderness, wild rugged coastline, dense temperate rainforest on hills, overcast moody sky, photorealistic, remote Tasmanian wilderness, cinematic wide angle`;
  }
  if (loc.includes("new south wales") || loc.includes("sydney") || loc.includes("nsw") || loc.includes("byron") || loc.includes("newcastle")) {
    return `${build} on a NSW coastal headland overlooking the Pacific Ocean, bleached white sand beach below, coastal eucalyptus trees, photorealistic, Australian east coast background, cinematic wide angle`;
  }
  if (loc.includes("south australia") || loc.includes("adelaide") || loc.includes("flinders") || loc.includes("barossa") || loc.includes("eyre")) {
    return `${build} in the Flinders Ranges South Australia, dramatic ancient ochre quartzite peaks, clear blue sky, photorealistic, SA Flinders Ranges background, cinematic wide angle`;
  }
  if (loc.includes("northern territory") || loc.includes("darwin") || loc.includes("uluru") || loc.includes("alice springs")) {
    return `${build} on a remote red dirt track in the Australian outback at golden hour, dramatic wide sky, photorealistic, warm amber tones, cinematic wide angle`;
  }
  if (loc.includes("australia") || loc.includes("australian")) {
    return `${build} on a remote Australian outback dirt road, scrubby dry bush background, afternoon sun casting long shadows, photorealistic, wide angle`;
  }
  if (loc.includes("new zealand") || loc.includes("aotearoa") || loc.includes("fiordland") || loc.includes("milford") || loc.includes("queenstown") || loc.includes("christchurch") || loc.includes("auckland")) {
    return `${build} on a gravel road overlooking a dramatic New Zealand fiord, Milford Sound style steep cliffs and dark green water, overcast moody sky with shafts of light, photorealistic, lush green fiordland background, cinematic wide angle`;
  }
  if (loc.includes("scotland") || loc.includes("highland") || loc.includes("edinburgh") || loc.includes("glasgow")) {
    return `${build} on a Scottish moorland, heather in bloom purple and green, dramatic overcast Highland sky, photorealistic, remote Scottish wilderness, cinematic wide angle`;
  }
  if (loc.includes("wales") || loc.includes("england") || loc.includes("cornwall") || loc.includes("united kingdom") || loc.includes("uk") || loc.includes("london")) {
    return `${build} on a British coastal clifftop, Atlantic Ocean visible below, heather and gorse surrounding, photorealistic, British coastal landscape, cinematic wide angle`;
  }
  if (loc.includes("california") || loc.includes("los angeles") || loc.includes("san francisco") || loc.includes("san diego")) {
    return `${build} on a golden California coastal highway, Pacific Ocean visible, golden hills in background, warm afternoon light, photorealistic, California van life background, cinematic wide angle`;
  }
  if (loc.includes("colorado") || loc.includes("denver") || loc.includes("rocky mountain") || loc.includes("boulder")) {
    return `${build} in a Colorado aspen forest in autumn, brilliant gold and orange foliage, Rocky Mountain peaks in background, photorealistic, Colorado mountain retreat, cinematic wide angle`;
  }
  if (loc.includes("pacific northwest") || loc.includes("oregon") || loc.includes("washington") || loc.includes("seattle") || loc.includes("portland")) {
    return `${build} on a forest service road in the Pacific Northwest, towering Douglas fir trees surrounding, misty morning light, photorealistic, Pacific Northwest background, cinematic wide angle`;
  }
  if (loc.includes("arizona") || loc.includes("utah") || loc.includes("nevada") || loc.includes("new mexico") || loc.includes("moab")) {
    return `${build} in a red rock canyon in the American Southwest, dramatic sandstone cliffs, clear blue sky, photorealistic, American Southwest background, cinematic wide angle`;
  }
  if (loc.includes("texas") || loc.includes("midwest") || loc.includes("plains") || loc.includes("montana") || loc.includes("wyoming")) {
    return `${build} on the American Great Plains, vast prairie grassland, dramatic big sky with cumulus clouds, photorealistic, American prairie background, cinematic wide angle`;
  }
  if (loc.includes("florida") || loc.includes("gulf coast") || loc.includes("keys")) {
    return `${build} on a Florida coastal road, turquoise Gulf water visible, palm trees, warm tropical light, photorealistic, Florida coastal background, cinematic wide angle`;
  }
  if (loc.includes("cape town") || loc.includes("western cape") || loc.includes("cape")) {
    return `${build} on a Cape coastal road, fynbos and protea flowers surrounding, Atlantic Ocean visible, photorealistic, South African coastal background, cinematic wide angle`;
  }
  if (loc.includes("south africa") || loc.includes("johannesburg") || loc.includes("gauteng") || loc.includes("durban") || loc.includes("kwazulu")) {
    return `${build} on the South African Highveld, vast golden dry grassland, dramatic thunderstorm building on the horizon, photorealistic, South African interior background, cinematic wide angle`;
  }
  if (loc.includes("norway") || loc.includes("sweden") || loc.includes("finland") || loc.includes("denmark") || loc.includes("nordic") || loc.includes("scandinavia")) {
    return `${build} on a Scandinavian forest road, birch trees in autumn gold, misty morning light, photorealistic, Nordic background, cinematic wide angle`;
  }
  if (loc.includes("france") || loc.includes("spain") || loc.includes("italy") || loc.includes("greece") || loc.includes("portugal") || loc.includes("mediterranean")) {
    return `${build} on a coastal road in southern Europe, Mediterranean Sea in background, warm golden light, photorealistic, Mediterranean background, cinematic wide angle`;
  }
  if (loc.includes("germany") || loc.includes("austria") || loc.includes("switzerland") || loc.includes("alps")) {
    return `${build} on a remote Alpine road, dramatic snow-capped peaks, green meadows, photorealistic, European Alps background, cinematic wide angle`;
  }

  const genericPrompts: Record<string, string> = {
    van:     `${build} parked on a mountain cliff edge at golden hour, dramatic orange sky, cinematic wide angle, photorealistic, adventurous off-grid lifestyle, warm amber tones`,
    cabin:   `${build} nestled in dense pine forest clearing, large solar panel array on south-facing roof, warm glowing windows at dusk, mountain backdrop, photorealistic, cozy remote wilderness retreat`,
    boat:    `${build} anchored in a calm tropical bay, turquoise water, palm-fringed beach, warm afternoon light, photorealistic, coastal off-grid sailing`,
    caravan: `${build} parked on a grassy rural property, awning extended, gum trees in background, photorealistic, budget DIY off-grid caravan setup, warm afternoon light`,
    rv:      `${build} parked in a red rock desert canyon landscape, dramatic sunset sky, photorealistic wide angle, off-grid camping`,
    vehicle: `${build} parked on a remote dirt track at golden hour, dramatic wide sky, photorealistic, warm amber tones`,
    shed:    `${build} on a rural property, clear blue sky, photorealistic, practical off-grid setup`,
    ute:     `${build} parked on a remote red dirt track at golden hour, dramatic wide sky, photorealistic, warm amber tones`,
  };

  return genericPrompts[setupType ?? "van"] ?? genericPrompts.van;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user } } = await supabaseClient.auth.getUser();
    if (!user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json() as {
      setupId: string;
      setupType?: string | null;
      locationName?: string | null;
      vehicleMake?: string | null;
      vehicleModel?: string | null;
      vehicleYear?: number | null;
      setupColour?: string | null;
      systemName?: string | null;
      forceRegenerate?: boolean;
    };

    const {
      setupId,
      setupType = null,
      locationName = null,
      vehicleMake = null,
      vehicleModel = null,
      vehicleYear = null,
      setupColour = null,
      systemName = null,
      forceRegenerate = false,
    } = body;

    if (!setupId) {
      return new Response(JSON.stringify({ error: "setupId required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!forceRegenerate) {
      const { data: existing } = await supabaseClient
        .from("saved_systems")
        .select("hero_image_url")
        .eq("id", setupId)
        .eq("user_id", user.id)
        .maybeSingle();

      if (existing?.hero_image_url) {
        return new Response(JSON.stringify({ imageUrl: existing.hero_image_url, cached: true }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    const prompt = getLocationPrompt(
      locationName,
      setupType,
      vehicleMake,
      vehicleModel,
      vehicleYear,
      setupColour,
      systemName,
    );

    const seqBase = setupId.replace(/-/g, "").slice(0, 8);
    const colourSlug = (setupColour ?? "").replace(/[^a-z0-9]/gi, "").slice(0, 4).toLowerCase();
    const makeSlug = (vehicleMake ?? "").replace(/[^a-z0-9]/gi, "").slice(0, 4).toLowerCase();
    const seq = `hero-personal-${seqBase}-${makeSlug}${colourSlug}`;

    const imageUrl = `https://readdy.ai/api/search-image?query=${encodeURIComponent(prompt)}&width=1920&height=1080&seq=${seq}&orientation=landscape`;

    fetch(imageUrl).catch(() => {});

    const { error: updateError } = await supabaseClient
      .from("saved_systems")
      .update({ hero_image_url: imageUrl })
      .eq("id", setupId)
      .eq("user_id", user.id);

    if (updateError) {
      console.error("Failed to update hero_image_url:", updateError);
      return new Response(JSON.stringify({ error: "Failed to save image URL" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ imageUrl, cached: false }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("generate-hero-image error:", err);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});