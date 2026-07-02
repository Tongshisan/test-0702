# Watt Live Data Integration Architecture

**Goal:** Give Watt access to real-time data (monitoring, weather, solar forecast, trip context, community stats, health scoring) by enriching the `ask-my-system` edge function with live API calls before the AI prompt is assembled.

---

## 1. High-Level Flow

```
User Query
    |
    v
[ask-my-system] Edge Function
    |
    +-- Step 1: INTENT CLASSIFIER (lightweight)
    |       Parse keywords / LLM-fast-classify the query
    |       -> determines which data sources are needed
    |
    +-- Step 2: DATA FETCHER (parallel async)
    |       Calls existing internal edge functions & Supabase
    |       -> aggregates live context into a "data envelope"
    |
    +-- Step 3: CONTEXT BUILDER
    |       Injects data envelope into the system prompt
    |       alongside rig context, memory, skill profile, etc.
    |
    +-- Step 4: STREAM RESPONSE
            Normal SSE streaming to the client
```

---

## 2. Intent Classification Matrix

| Intent Tag | Trigger Keywords | Data Sources | Existing Edge Function |
|---|---|---|---|
| `monitoring` | battery, SOC, voltage, amps, watts, drain, charge, BMS | Victron VRM data, cached monitoring | `victron-vrm` |
| `weather` | weather, rain, wind, temperature, forecast, storm | Weather API (Open-Meteo or similar) | `fetch-monitoring-data` (partial) |
| `solar_forecast` | solar today, yield, PV, sun hours, irradiance | Solar forecast API + weather | `get-rig-season-intel` |
| `trip_context` | trip, route, drive, campsite, where to stay | Trip plans, campsite search, route | `search-campsites`, `morning-briefing` |
| `community` | forum, community, someone else, others did, popular | Community stats, popular builds | Supabase `community_posts` |
| `health` | health, status, score, diagnostic, checkup, audit | Rig health scoring, component audits | `thermal-analyze`, `rig-readiness` |
| `market` | buy, price, cost, budget, where to get, cheapest | Component pricing, affiliate links | `search-products` (future) |
| `general` | (default, no keywords matched) | None — pure AI response | — |

---

## 3. Data Fetcher Layer

### 3.1 Internal Edge Function Calls
The `ask-my-system` function calls these **existing** edge functions internally using `Deno.fetch()` to the same project:

```ts
// Example: parallel data fetching based on intent
type DataEnvelope = {
  monitoring?: VictronData;
  weather?: WeatherData;
  solarForecast?: SolarForecastData;
  tripContext?: TripContextData;
  communityStats?: CommunityStatsData;
  healthScore?: HealthScoreData;
};

async function fetchLiveData(
  intents: string[],
  userId: string,
  systemSnapshot: any,
  region: string
): Promise<DataEnvelope> {
  const promises: Promise<any>[] = [];
  const envelope: DataEnvelope = {};

  if (intents.includes("monitoring")) {
    promises.push(
      fetchInternal("victron-vrm", { userId })
        .then((d) => { envelope.monitoring = d; })
        .catch(() => {})
    );
  }

  if (intents.includes("weather") || intents.includes("solar_forecast")) {
    const { lat, lon } = systemSnapshot?.lastKnownLocation ?? {};
    promises.push(
      fetchInternal("fetch-monitoring-data", { lat, lon, region })
        .then((d) => { envelope.weather = d; })
        .catch(() => {})
    );
  }

  if (intents.includes("trip_context")) {
    promises.push(
      fetchInternal("search-campsites", { region, lat, lon })
        .then((d) => { envelope.tripContext = d; })
        .catch(() => {})
    );
  }

  if (intents.includes("health")) {
    promises.push(
      fetchInternal("thermal-analyze", { systemSnapshot })
        .then((d) => { envelope.healthScore = d; })
        .catch(() => {})
    );
  }

  // Wait for all with a 3s timeout cap
  await Promise.race([
    Promise.all(promises),
    new Promise((_, reject) => setTimeout(() => reject(new Error("data-timeout")), 3000)),
  ]);

  return envelope;
}
```

### 3.2 Supabase Direct Queries (no edge function needed)
For community stats and user-specific data, query Supabase directly from inside `ask-my-system`:

```ts
// Community insights
const { data: popularTopics } = await supabase
  .from("community_posts")
  .select("topic, count")
  .order("count", { ascending: false })
  .limit(5);

// User's own recent trips
const { data: trips } = await supabase
  .from("trips")
  .select("*")
  .eq("user_id", userId)
  .order("created_at", { ascending: false })
  .limit(3);
```

---

## 4. Context Builder — Prompt Injection

The data envelope is serialized and injected into the system prompt **before** the Claude API call:

```ts
function buildLiveContext(envelope: DataEnvelope): string {
  const parts: string[] = [];

  if (envelope.monitoring) {
    parts.push(`[LIVE MONITORING]\nBattery SOC: ${envelope.monitoring.soc}%\nVoltage: ${envelope.monitoring.voltage}V\nCurrent: ${envelope.monitoring.current}A\nPower: ${envelope.monitoring.power}W\nLast updated: ${envelope.monitoring.timestamp}`);
  }

  if (envelope.weather) {
    parts.push(`[WEATHER NOW]\n${envelope.weather.summary}\nTemp: ${envelope.weather.temp}°C\nWind: ${envelope.weather.wind}km/h\nRain: ${envelope.weather.rain}%\nForecast next 6h: ${envelope.weather.shortForecast}`);
  }

  if (envelope.solarForecast) {
    parts.push(`[SOLAR FORECAST]\nExpected yield today: ${envelope.solarForecast.expectedWh}Wh\nPeak sun hours: ${envelope.solarForecast.peakHours}\nConfidence: ${envelope.solarForecast.confidence}`);
  }

  if (envelope.tripContext) {
    parts.push(`[TRIP CONTEXT]\nActive trip: ${envelope.tripContext.tripName ?? "none"}\nNext campsite: ${envelope.tripContext.nextCampsite ?? "not planned"}\nRoute progress: ${envelope.tripContext.progress ?? "N/A"}`);
  }

  if (envelope.communityStats) {
    parts.push(`[COMMUNITY INSIGHTS]\nTop discussed topic this week: ${envelope.communityStats.topTopic}\nUsers with similar rigs typically: ${envelope.communityStats.commonAction}`);
  }

  if (envelope.healthScore) {
    parts.push(`[RIG HEALTH]\nOverall score: ${envelope.healthScore.totalScore}/100\nCritical issues: ${envelope.healthScore.criticalCount}\nTop concern: ${envelope.healthScore.topConcern}`);
  }

  return parts.join("\n\n");
}
```

**Prompt injection order:**
1. Base system prompt (Watt personality, 7 pillars)
2. Rig context (static from `systemSnapshot`)
3. **LIVE DATA** (from this architecture)
4. Memory context (weak topics, recent topics)
5. Skill profile (beginner/expert framing)
6. Conversation history
7. User query

---

## 5. Error & Fallback Strategy

| Scenario | Behavior |
|---|---|
| Data fetch times out (>3s) | Skip live data, fall back to static context. AI says "I don't have live data right now, but based on your saved rig..." |
| API returns empty / error | Same as timeout — silent skip, no crash |
| User has no monitoring hardware | Skip `monitoring` intent entirely if no VRM credentials stored |
| Rate limit on external weather API | Cache weather for 15 minutes per region, serve stale data |
| No active trip | `tripContext` returns `"none"`, AI knows to not reference trips |

---

## 6. New Edge Functions Needed

| Function | Purpose | Calls |
|---|---|---|
| `classify-intent` (optional — can be inline) | Fast keyword + light LLM to tag the query | None (pure logic) |
| `fetch-weather` | Get current weather + 6h forecast for lat/lon | Open-Meteo or OpenWeatherMap |
| `fetch-solar-forecast` | PV yield estimate for today based on weather + panel config | PVWatts-style calculation or Solcast |
| `fetch-community-insights` | Aggregate top topics / common actions from community_posts | Supabase only |
| `fetch-rig-health` | Compute health score from systemSnapshot + thermal rules | Supabase + rules engine |

> **Note:** Several of these already exist in some form (`victron-vrm`, `fetch-monitoring-data`, `get-rig-season-intel`, `search-campsites`, `thermal-analyze`, `morning-briefing`). The architecture reuses them rather than duplicating logic.

---

## 7. Implementation Phases

### Phase 1 — Intent Classifier (Week 1)
- Add keyword-based classifier inside `ask-my-system`
- No new APIs yet, just log which intent gets matched
- Validate accuracy against real user queries

### Phase 2 — Monitoring & Weather (Week 2)
- Wire `victron-vrm` and `fetch-monitoring-data` into the data fetcher
- Inject live SOC, voltage, weather into prompts
- A/B test responses with/without live data

### Phase 3 — Solar & Trip (Week 3)
- Add `fetch-solar-forecast` and `search-campsites` wiring
- Trip context from user's saved trips table
- Morning briefing integration

### Phase 4 — Community & Health (Week 4)
- Community insights from `community_posts`
- Rig health scoring from `thermal-analyze` + readiness gaps
- Full end-to-end live data pipeline

### Phase 5 — Caching & Optimization (Week 5)
- Add 15-minute weather cache in Supabase `weather_cache` table
- Batch parallel data fetches with timeout guards
- Monitor latency — keep p95 < 4s total

---

## 8. Data Privacy Notes

- Live monitoring data (VRM) is **user-owned** and only fetched for the authenticated user
- Weather / solar forecast uses approximate location (city-level, not GPS-precise)
- Community insights are **anonymized aggregates** — no individual user data exposed
- All live data is ephemeral: fetched at query time, not stored permanently
- Health scores are computed from user's own `systemSnapshot`, never compared to others by identity

---

## 9. Quick Reference: Which Edge Function Does What

| Your Question | Intent | Data Source | Edge Function |
|---|---|---|---|
| "What's my battery at?" | `monitoring` | VRM live data | `victron-vrm` |
| "Will it rain tomorrow?" | `weather` | Weather API | `fetch-monitoring-data` |
| "How much solar today?" | `solar_forecast` | Weather + panel math | `get-rig-season-intel` |
| "Where should I camp near X?" | `trip_context` | Campsite DB | `search-campsites` |
| "What's wrong with my rig?" | `health` | Readiness + thermal | `thermal-analyze` |
| "What do other people do for X?" | `community` | Community posts | Supabase direct |
| "How's my trip going?" | `trip_context` | Saved trips | Supabase direct |

---

*Document version: 1.0 | Last updated: matches current project state*