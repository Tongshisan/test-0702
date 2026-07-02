import Anthropic from "npm:@anthropic-ai/sdk@0.24.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const CLAUDE_MODEL = "claude-haiku-4-5-2";
const CLAUDE_FALLBACK = "claude-haiku-4-5-2";

async function callClaude(
  client: Anthropic,
  params: Omit<Parameters<Anthropic["messages"]["create"]>[0], "model">
): Promise<Awaited<ReturnType<Anthropic["messages"]["create"]>>> {
  for (const model of [CLAUDE_MODEL, CLAUDE_FALLBACK]) {
    try {
      const result = await client.messages.create({ ...params, model });
      if (model === CLAUDE_FALLBACK) console.warn(`[location-smart-defaults] Fell back to ${model}`);
      return result;
    } catch (err) {
      const msg = String(err);
      const isRetryable = msg.includes("404") || msg.includes("not_found") || msg.includes("overloaded") || msg.includes("529");
      if (isRetryable && model !== CLAUDE_FALLBACK) {
        console.warn(`[location-smart-defaults] ${model} unavailable, trying fallback`);
        continue;
      }
      throw err;
    }
  }
  throw new Error("All Claude models failed");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const {
      mode,
      locationName,
      lat,
      lon,
      country,
      systemType,
      systemName,
      existingProfile,
      updatedProfile,
      allProfiles,
      isActiveProfile,
    } = await req.json();

    const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "AI unavailable" }), {
        status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const client = new Anthropic({ apiKey });

    if (mode === "defaults") {
      const prompt = `You are an expert off-grid solar system advisor. A user has picked a location for their ${systemType} system and you need to suggest optimal default settings.

LOCATION: ${locationName}
COORDINATES: ${lat?.toFixed(2) ?? "unknown"}°, ${lon?.toFixed(2) ?? "unknown"}°
COUNTRY: ${country ?? "unknown"}
SYSTEM TYPE: ${systemType}

Based on this location, suggest:
1. Panel tilt angle (0-90°) — optimise for the latitude, considering typical ${systemType} mount options
2. Which seasons the user likely ACTUALLY USES this location (array of: "summer", "autumn", "winter", "spring")
3. Autonomy days (1-7) — how many days battery backup is realistic for this location/system type
4. Shade risk ("low", "medium", "high") — based on typical environment for this location
5. A short, friendly explanation (1-2 sentences, conversational, specific to their location)

Respond ONLY with valid JSON:
{
  "tilt": <number>,
  "seasons": ["summer", "winter"],
  "autonomyDays": <number>,
  "shadeRisk": "low|medium|high",
  "explanation": "Based on your latitude of X°, I've set...",
  "tiltExplanation": "short reason for tilt",
  "seasonExplanation": "short reason for seasons",
  "autonomyExplanation": "short reason for autonomy"
}

CRITICAL RULES FOR SEASONS — think about when people ACTUALLY USE each system type, not just worst-case solar:

Van / RV / ute / campervan rules:
- People in temperate climates (Melbourne, Sydney, NZ, UK, Pacific NW) overwhelmingly use vans in SUMMER + SPRING + AUTUMN — they avoid wet muddy winters
- Only suggest winter if the location is warm in winter (e.g. Far North Queensland, Darwin, Mediterranean) or if it's clearly a ski/snow trip scenario
- Melbourne van example: suggest ["summer", "autumn", "spring"] NOT ["winter"] — Melbourne winter camping is rare and miserable
- If latitude puts winter as genuinely cold and wet, leave it out for van/RV/ute
- Tropical locations (lat < 20°, places like Darwin, Cairns, Bali, Hawaii): year-round is fine OR prefer dry season
- UK/Northern Europe vans: summer and maybe spring/autumn only — NOT winter unless they said ski

Marine / sailing rules:
- Sailing season is almost always SPRING + SUMMER + AUTUMN — marinas are quiet in winter
- For tropical destinations (Caribbean, Pacific Islands, SE Asia, NQ): suggest summer/winter (tropical dry season), avoid monsoon months
- For Southern Hemisphere: suggest the Southern Hemisphere summer (Dec-Feb) / autumn / spring cluster
- For Northern Hemisphere Mediterranean: summer dominance

Cabin / shed / off-grid home rules:
- These are often used YEAR-ROUND — suggest all four seasons unless location strongly suggests otherwise
- But if it's a classic "summer shack" (beach house, holiday cabin) lean toward summer/spring/autumn
- Remote cabins in very harsh winter zones (Alaska, Yukon, Northern Scandinavia): you might suggest they're aware of winter demands

General location-specific rules:
- Australian outback: high autonomy (3-5 days), low/medium shade, year-round viable
- Melbourne / Victoria / Tasmania: mild but wet winters — mobile systems avoid winter
- Coastal: moderate shade risk from sea spray and trees
- Urban: higher shade risk
- Be specific — mention the actual location name, not generic advice

Tilt rules:
- Southern hemisphere: tilt = abs(lat) +/- 5 for system type
- Northern hemisphere: tilt = abs(lat) +/- 5 for system type
- Vans/utes/marine: flat mount likely, tilt 0-10°
- Cabins/sheds: optimise for latitude, 25-45° typical
- RV: moderate tilt 5-20°
- Tropical (lat < 20°): tilt 5-15°`;

      const message = await callClaude(client, {
        max_tokens: 600,
        messages: [{ role: "user", content: prompt }],
      });

      const content = message.content[0];
      if (content.type !== "text") throw new Error("Unexpected response type");

      let parsed;
      try {
        parsed = JSON.parse(content.text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim());
      } catch {
        const absLat = Math.abs(lat ?? 30);
        const isMobile = ["van", "rv", "ute", "marine"].includes(systemType);
        parsed = {
          tilt: isMobile ? Math.min(10, Math.round(absLat * 0.3)) : Math.round(absLat),
          seasons: isMobile ? ["summer", "autumn", "spring"] : ["summer", "autumn", "winter", "spring"],
          autonomyDays: 2,
          shadeRisk: "medium",
          explanation: `Smart defaults set for ${locationName}. Adjust these to match your actual setup.`,
          tiltExplanation: "Matched to your latitude",
          seasonExplanation: isMobile
            ? "Summer, autumn and spring selected — most people use mobile setups in warmer months"
            : "All seasons selected — adjust to when you actually use this location",
          autonomyExplanation: "Standard starting point — increase for remote locations",
        };
      }

      return new Response(JSON.stringify(parsed), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (mode === "sanity") {
      const profile = updatedProfile;
      const prompt = `You are an expert off-grid solar advisor. A user is saving a location profile for their ${systemType} system. Check for any issues or improvements.

LOCATION: ${profile.locationName}
LAT/LON: ${profile.lat?.toFixed(2) ?? "?"}°, ${profile.lon?.toFixed(2) ?? "?"}°
COUNTRY: ${profile.country ?? "unknown"}
PANEL TILT: ${profile.tilt}°
SEASONS: ${(profile.selectedSeasons ?? []).join(", ") || "none selected"}
AUTONOMY: ${profile.autonomyDays} days
SHADE RISK: ${profile.shadeRisk}
MOUNT TYPE: ${profile.selectedMount}
CHARGING SOURCES: ${(profile.selectedCharging ?? []).join(", ") || "none"}
SYSTEM TYPE: ${systemType}
SYSTEM NAME: ${systemName}

Check for issues. Respond ONLY with valid JSON:
{
  "hasIssues": true/false,
  "issues": [
    {
      "type": "warning|tip",
      "title": "Issue title",
      "detail": "Specific explanation with their numbers",
      "suggestion": "Specific fix or alternative"
    }
  ],
  "overallMessage": "One encouraging sentence about this profile OR a warning if there's a significant issue"
}

Rules:
- Only flag genuine problems, not minor preferences
- Tilt vs latitude mismatch > 20° for fixed installations is a warning
- No seasons selected = always a warning
- 1 day autonomy in remote locations = warning
- Very high tilt (>60°) for mobile systems = warning
- If everything looks good, hasIssues: false and a positive overallMessage
- Maximum 3 issues — prioritise the most important
- Be specific — use their actual numbers and location name
- For van/RV/ute: having winter selected in cold wet climates (Melbourne, UK) is fine but not ideal — mention it as a tip not a warning`;

      const message = await callClaude(client, {
        max_tokens: 600,
        messages: [{ role: "user", content: prompt }],
      });

      const content = message.content[0];
      if (content.type !== "text") throw new Error("Unexpected response type");

      let parsed;
      try {
        parsed = JSON.parse(content.text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim());
      } catch {
        parsed = { hasIssues: false, issues: [], overallMessage: "Profile looks good." };
      }

      return new Response(JSON.stringify(parsed), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (mode === "impact") {
      const before = existingProfile;
      const after = updatedProfile;
      const changes: string[] = [];

      if (before.tilt !== after.tilt) changes.push(`Tilt: ${before.tilt}° → ${after.tilt}°`);
      if (JSON.stringify(before.selectedSeasons?.sort()) !== JSON.stringify(after.selectedSeasons?.sort())) {
        changes.push(`Seasons: [${(before.selectedSeasons ?? []).join(", ")}] → [${(after.selectedSeasons ?? []).join(", ")}]`);
      }
      if (before.autonomyDays !== after.autonomyDays) changes.push(`Autonomy: ${before.autonomyDays}d → ${after.autonomyDays}d`);
      if (before.shadeRisk !== after.shadeRisk) changes.push(`Shade risk: ${before.shadeRisk} → ${after.shadeRisk}`);
      if (before.avgSunHours !== after.avgSunHours && after.avgSunHours) {
        changes.push(`Sun hours: ${before.avgSunHours ?? "?"}h → ${after.avgSunHours}h/day`);
      }

      if (changes.length === 0) {
        return new Response(JSON.stringify({ hasImpact: false, summary: null }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const prompt = `You are an expert off-grid solar advisor. A user has edited a location profile for their ${systemType} system (${systemName}). Explain what these changes mean for their system sizing.

LOCATION: ${after.locationName ?? locationName}
CHANGES MADE:
${changes.map(c => `- ${c}`).join("\n")}

Previous sun hours: ${before.avgSunHours ?? "unknown"}h/day
New sun hours: ${after.avgSunHours ?? "unknown"}h/day (worst month in selected seasons)

Explain the impact in 1-2 sentences, in plain conversational language. Focus on what it means for their battery and panel sizing — not the settings themselves.

Respond ONLY with valid JSON:
{
  "hasImpact": true,
  "summary": "Changing from 2 seasons to year-round will affect...",
  "sizeDirection": "larger|smaller|unchanged",
  "keyChange": "sun hours|autonomy|both|seasonal"
}`;

      const message = await callClaude(client, {
        max_tokens: 300,
        messages: [{ role: "user", content: prompt }],
      });

      const content = message.content[0];
      if (content.type !== "text") throw new Error("Unexpected response type");

      let parsed;
      try {
        parsed = JSON.parse(content.text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim());
      } catch {
        parsed = { hasImpact: true, summary: "Your changes will affect component sizing calculations.", sizeDirection: "unchanged", keyChange: "both" };
      }

      return new Response(JSON.stringify(parsed), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (mode === "delete_impact") {
      const profile = existingProfile;
      const profileCount = allProfiles?.length ?? 1;

      const prompt = `You are an expert off-grid solar advisor. A user is about to delete a location profile.

PROFILE NAME: ${profile.name}
LOCATION: ${profile.locationName}
SUN HOURS: ${profile.avgSunHours ?? "unknown"}h/day
SEASONS: ${(profile.selectedSeasons ?? []).join(", ")}
IS ACTIVE PROFILE: ${isActiveProfile ? "YES — this is the profile currently driving component sizing" : "No — another profile is active"}
TOTAL PROFILES FOR SYSTEM: ${profileCount}
SYSTEM TYPE: ${systemType}
SYSTEM NAME: ${systemName}

Write a short, clear warning (1-2 sentences) about what happens when they delete this.

Respond ONLY with valid JSON:
{
  "severity": "high|medium|low",
  "message": "Deleting this profile will...",
  "consequence": "What specifically will change or be lost"
}

Rules:
- high severity: it's the only profile OR it's the active profile driving sizing
- medium severity: it has significant solar data (sun hours, multiple seasons)
- low severity: it's a spare/unused profile
- Be specific — mention the location name and what data will be lost`;

      const message = await callClaude(client, {
        max_tokens: 300,
        messages: [{ role: "user", content: prompt }],
      });

      const content = message.content[0];
      if (content.type !== "text") throw new Error("Unexpected response type");

      let parsed;
      try {
        parsed = JSON.parse(content.text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim());
      } catch {
        parsed = {
          severity: isActiveProfile ? "high" : "medium",
          message: `Deleting "${profile.name}" will remove all location data for this profile.`,
          consequence: "Component sizing will need to be recalculated."
        };
      }

      return new Response(JSON.stringify(parsed), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Unknown mode" }), {
      status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
