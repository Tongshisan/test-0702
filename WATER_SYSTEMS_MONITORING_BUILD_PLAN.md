# Vehicle Systems Monitoring Expansion
## Water, Thermal, Gas & Environmental Monitoring Build Plan
### Version 1.0 | May 2026

---

## 1. WHY NOW

The platform has best-in-class power monitoring (Victron VRM, Renogy, generic MQTT). But off-grid living is **not just electrons** — it's water, thermal comfort, LPG, and environmental conditions. Users are asking:

- "How long will my fresh water last?"
- "My Truma is drawing 900W on electric — should I switch to gas?"
- "What's the closest dump point?"
- "Can I dump grey water here legally?"
- "Is my battery too cold to charge?"

This expansion turns the platform from **"power calculator"** into **"full vehicle operations center."**

---

## 2. SCOPE MATRIX

| System | What We Monitor | Data Source | Priority |
|--------|----------------|-------------|----------|
| **Water Heaters** | Truma, Whale, Isotherm, Dometic, Renogy | Manual load config + fuel mode switching | P1 |
| **Fresh Water** | Level, capacity, consumption rate | Manual log + tank sensors (Renogy, SeeLeveL, Garnet) | P1 |
| **Grey Water** | Level, capacity | Manual log + tank sensors | P1 |
| **Black Water** | Level, cassette status | Manual log + sensor (rare) | P2 |
| **LPG / Gas** | Level, pressure, temperature-compensated | Pressure sensor + manual log | P1 |
| **Temperature** | Battery temp, ambient, fridge, heater zones | Renogy smart distribution, Victron Cerbo IO, Simarine | P1 |
| **Smart Hubs** | Renogy RBM + tank sensors, Victron Cerbo, Simarine | Bluetooth / API / MQTT | P1 |
| **Dump Points** | Location, cost, services, potable water | Community submissions + curated data | P2 |
| **Regulations** | Regional sanitation rules per country/state | Curated database + community updates | P2 |

---

## 3. DATA MODEL

### Schema Philosophy: Reuse, Don't Duplicate

We already have `monitoring_readings` and `monitoring_connections`. Instead of new tables for every sensor type, we **broaden the existing schema** with 4 new columns and 2 new enum values.

---

### 3.1 monitoring_readings — Expanded

```sql
ALTER TABLE monitoring_readings ADD COLUMN IF NOT EXISTS
  channel_type VARCHAR(20) DEFAULT 'power',
  sub_type VARCHAR(30),
  sensor_id VARCHAR(50),
  raw_value NUMERIC,
  temperature_compensated_value NUMERIC;

-- channel_type enum values: 'power', 'thermal', 'liquid', 'gas', 'environmental'
-- sub_type examples: 'fresh', 'grey', 'black', 'lpg', 'battery', 'ambient', 'fridge', 'heater'
-- metric_type expanded: 'voltage', 'current', 'power', 'soc', 'temperature', 'tank_level', 'gas_level', 'pressure', 'flow_rate'
```

**Migration impact:** Zero breaking changes. Existing power data has `channel_type = 'power'` (default). All existing queries continue working.

---

### 3.2 monitoring_connections — Expanded

```sql
ALTER TABLE monitoring_connections ADD COLUMN IF NOT EXISTS
  hub_type VARCHAR(30),
  discovered_capabilities JSONB DEFAULT '[]',
  last_discovery_at TIMESTAMPTZ;

-- hub_type enum: 'victron_cerbo', 'simarine', 'renogy_hub', 'renogy_rbm', 'generic_mqtt'
-- discovered_capabilities: ["battery", "solar", "fresh_tank", "grey_tank", "lpg", "temperature"]
```

---

### 3.3 system_loads — Water Heater Loads

```sql
ALTER TABLE system_loads ADD COLUMN IF NOT EXISTS
  fuel_source VARCHAR(20),
  fuel_modes JSONB;

-- fuel_source enum: 'gas', 'electric_ac', 'electric_dc', 'mixed', 'none'
-- fuel_modes: [
--   { "fuel": "gas", "watts": 10, "duty_cycle": 1.0, "label": "Gas only" },
--   { "fuel": "electric_ac", "watts": 900, "duty_cycle": 0.3, "label": "900W element" },
--   { "fuel": "mixed", "watts": 900, "duty_cycle": 0.25, "label": "Electric + gas boost" }
-- ]
```

---

### 3.4 campsites — Water Services

```sql
ALTER TABLE campsites ADD COLUMN IF NOT EXISTS
  potable_water_available BOOLEAN DEFAULT FALSE,
  water_cost NUMERIC,
  dump_station_available BOOLEAN DEFAULT FALSE,
  dump_station_cost NUMERIC,
  black_water_accepted BOOLEAN DEFAULT FALSE,
  grey_water_accepted BOOLEAN DEFAULT FALSE,
  lpg_refill_available BOOLEAN DEFAULT FALSE,
  potable_water_notes TEXT;
```

---

### 3.5 New Table: tank_levels

```sql
CREATE TABLE tank_levels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  system_id UUID NOT NULL REFERENCES saved_systems(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tank_type VARCHAR(20) NOT NULL, -- 'fresh', 'grey', 'black', 'lpg'
  tank_group_id UUID, -- for multiple tanks of same type (e.g. main + aux fresh)
  display_order INT DEFAULT 0,
  label VARCHAR(50), -- e.g. "Main", "Aux", "Front", "Rear"
  capacity_liters NUMERIC NOT NULL,
  current_level_liters NUMERIC,
  level_source VARCHAR(20) DEFAULT 'manual', -- 'manual', 'sensor', 'estimate', 'offline'
  sensor_id VARCHAR(50), -- which physical sensor / channel
  monitoring_connection_id UUID REFERENCES monitoring_connections(id),
  last_updated TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- RLS: users see only their own tanks
CREATE POLICY "Users can manage their own tank levels" ON tank_levels
  FOR ALL USING (auth.uid() = user_id);
```

---

### 3.6 New Table: regional_sanitation_rules

```sql
CREATE TABLE regional_sanitation_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  country_code VARCHAR(2) NOT NULL,
  region_code VARCHAR(10), -- state/province, e.g. 'VIC', 'QLD', 'CA'
  region_name VARCHAR(100) NOT NULL,
  black_water_dumping_legal BOOLEAN,
  grey_water_restrictions TEXT, -- e.g. "prohibited on public land", "allowed with biodegradable soap"
  cassette_required BOOLEAN DEFAULT FALSE,
  lpg_refill_notes TEXT,
  notes TEXT,
  source_url TEXT,
  last_verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Seeded with known rules for AU, US, UK, EU, NZ, ZA
-- Community can suggest updates (tracked in campsite_reports or new table)
```

---

### 3.7 New Table: water_consumption_profiles

```sql
CREATE TABLE water_consumption_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  system_id UUID NOT NULL REFERENCES saved_systems(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  profile_name VARCHAR(50) DEFAULT 'Default',
  daily_fresh_consumption_liters NUMERIC DEFAULT 30, -- rough default for 2 people
  daily_grey_production_liters NUMERIC DEFAULT 25,
  shower_duration_minutes NUMERIC DEFAULT 5,
  shower_flow_rate_lpm NUMERIC DEFAULT 6,
  drinking_liters_per_person NUMERIC DEFAULT 3,
  cooking_liters_per_day NUMERIC DEFAULT 5,
  dishwashing_liters_per_day NUMERIC DEFAULT 8,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

---

## 4. EDGE FUNCTIONS

### 4.1 fetch-monitoring-data v2 (Expansion)

**Current:** Parses Victron, Renogy, generic BMS for power data.
**v2 Adds:**

| Parser Module | Handles |
|-------------|---------|
| `renogy_v2` | RBM + tank sensor accessories (resistive strip → percentage) |
| `victron_cerbo_v2` | Analog/digital IO inputs configured as tank/gas/temp sensors |
| `simarine_v2` | Integrated tank + temp + gas payloads |
| `generic_mqtt_v2` | Standardized MQTT topics: `tanks/fresh/level`, `gas/level`, `temp/battery` |

**Renogy Tank Sensor Mapping:**
```typescript
// Resistive strip sends resistance (ohms) → RBM converts to %
// We store both raw and normalized
{
  metric_type: "tank_level",
  sub_type: "fresh", // or grey, black, lpg
  channel_type: "liquid",
  value: 67.5,        // percent
  unit: "percent",
  raw_value: 847,     // ohms
  sensor_id: "renogy_rbm_tank_1"
}
```

**Temperature Mapping:**
```typescript
{
  metric_type: "temperature",
  sub_type: "battery", // ambient, fridge, heater
  channel_type: "thermal",
  value: 12.3,
  unit: "celsius",
  sensor_id: "renogy_temp_1"
}
```

**LPG Pressure with Temperature Compensation:**
```typescript
{
  metric_type: "gas_level",
  sub_type: "lpg",
  channel_type: "gas",
  value: 45.2,                       // percent (geometric, not legal capacity)
  unit: "percent",
  raw_value: 2.1,                   // bar pressure
  temperature_compensated_value: 48.7, // adjusted for 15°C ambient
  sensor_id: "victron_cerbo_ai_1"
}
```

---

### 4.2 get-dump-points (New)

**Purpose:** Find dump points near a location or along a route.

```typescript
// GET /get-dump-points?lat=-37.8&lng=144.9&radius_km=50&services=dump,potable,lpg
interface DumpPoint {
  id: string;
  name: string;
  lat: number;
  lng: number;
  has_dump_station: boolean;
  dump_cost: number | null;
  potable_water_available: boolean;
  water_cost: number | null;
  lpg_refill_available: boolean;
  black_water_accepted: boolean;
  grey_water_accepted: boolean;
  notes: string;
  source: "campsite" | "community" | "council";
  distance_km: number;
}
```

---

### 4.3 get-regional-sanitation-rules (New)

**Purpose:** Return rules for a given lat/lng or country/region.

```typescript
// GET /get-regional-sanitation-rules?lat=-37.8&lng=144.9
// Or: GET /get-regional-sanitation-rules?country=AU&region=VIC
interface SanitationRules {
  country_code: string;
  region_code: string;
  region_name: string;
  black_water_dumping_legal: boolean;
  grey_water_restrictions: string;
  cassette_required: boolean;
  lpg_refill_notes: string;
  notes: string;
  source_url: string;
  last_verified_at: string;
}
```

---

### 4.4 calculate-water-autonomy (New)

**Purpose:** "Days until empty" for fresh, "days until full" for grey/black.

```typescript
// POST /calculate-water-autonomy
{
  system_id: string,
  trip_days?: number,
  consumption_profile_id?: string
}

interface WaterAutonomy {
  fresh: {
    current_liters: number;
    capacity_liters: number;
    daily_consumption_liters: number;
    days_until_empty: number;
    days_for_trip: number | null; // null if won't last
    status: "ok" | "warning" | "critical";
  };
  grey: {
    current_liters: number;
    capacity_liters: number;
    daily_production_liters: number;
    days_until_full: number;
    status: "ok" | "warning" | "critical";
  };
  black: {
    current_liters: number;
    capacity_liters: number;
    days_until_full: number;
    status: "ok" | "warning" | "critical";
  };
  lpg: {
    current_kg: number;
    capacity_kg: number;
    daily_consumption_kg: number;
    days_until_empty: number;
    status: "ok" | "warning" | "critical";
  };
}
```

---

### 4.5 suggest-dump-point (New)

**Purpose:** Smart alert — "You're in VIC. Grey water dumping on public land is prohibited. Closest legal dump point is 12km away."

```typescript
// Triggered by: trip planner, proximity alert, manual check
// Consumes: user location + tank_levels + regional_sanitation_rules + campsites
```

---

## 5. UI COMPONENT ARCHITECTURE

### 5.1 Dashboard "Vitals" Panel

Replaces the power-only dashboard hero with a unified vitals strip:

```
┌─────────────────────────────────────────────────────────────┐
│  [Battery: 82%]  [Fresh: 45%]  [Grey: 60%]  [LPG: 30%]  [Temp: 18°C] │
│  [SoC sparkline] [tank bars]   [gas ring]   [temp gauge]            │
└─────────────────────────────────────────────────────────────┘
```

**Components:**
- `VitalsStrip` — container, responsive grid
- `BatteryVital` — existing SoC gauge, slightly compacted
- `TankVital` — horizontal progress bar with color zones
- `GasVital` — circular ring gauge (LPG is "fuel-like")
- `TempVital` — vertical thermometer-style with safe/warning/cold zones

**Color semantics:**
| Tank | 100% Meaning | Color Logic |
|------|-------------|-------------|
| Fresh | Full (good) | Green at top, drains to amber/red |
| Grey | Full (bad) | Green at bottom, fills to amber/red |
| Black | Full (very bad) | Green at bottom, fills to red quickly |
| LPG | Full (good) | Green at top, drains to amber/red |

---

### 5.2 Tank Management Panel

**Location:** Rig Hub → new "Water & Gas" tab

**Manual Mode:**
- 3 sliders: Fresh / Grey / Black (0–100% or liter input)
- "Update" button with timestamp
- "Reset after dump" button (sets grey/black to 0, fresh unchanged)
- "Refill fresh" button (sets to 100%)
- History log: "Updated fresh to 80L — 2 hours ago"

**Sensor Mode:**
- Auto-populated from monitoring_readings
- "Sensor offline" badge if no reading > 5 min
- "Calibrate" button (offset adjustment)
- Manual override toggle ("Ignore sensor, track manually")

**Multiple Tanks:**
- Fresh Main: 80L @ 65%
- Fresh Aux (jerry): 20L @ 100%
- Show combined total: 100L capacity, 72L current

---

### 5.3 Water Heater Load Editor

**Location:** `/loads` → new "Thermal / Water Heating" category

**Truma Combi Example:**
```
┌────────────────────────────────────────┐
│  Truma Combi 4E                        │
│  ┌─────────┐  ┌─────────┐  ┌─────────┐│
│  │ Gas     │  │ 900W    │  │ 1800W   ││
│  │ 10W     │  │ Electric│  │ Electric││
│  │ ✅      │  │         │  │         ││
│  └─────────┘  └─────────┘  └─────────┘│
│  Duty cycle: 30% (heater cycles)       │
│  Daily Wh: 72 Wh (gas) / 648 Wh (900W)│
└────────────────────────────────────────┘
```

**Fuel mode toggle updates SoC projection in real-time.**

---

### 5.4 Dump Point Map Layer

**Location:** `/campsites` → toggle layer

- Purple icons for dump points (distinct from campsite markers)
- Filter: "Show only dump points with potable water"
- Filter: "Show only free dump points"
- Click popup: name, services, cost, notes, "Navigate" button
- Route-aware: "Dump points along your route" in trip planner

---

### 5.5 Regional Regulation Tooltip

**Location:** Campsite detail, trip planner, rig hub

- Smart banner: "You're in Victoria, AU. Grey water dumping on public land is prohibited."
- Expandable: full rules for current region
- "See all rules for this region" → link to regulations page
- Cross-reference with trip route: "3 of your planned stops are in QLD — no grey water restrictions there"

---

### 5.6 Temperature Monitor Panel

**Location:** Rig Hub → Monitoring tab → Temperature sub-tab

| Sensor | Current | 24h Min | 24h Max | Status |
|--------|---------|---------|---------|--------|
| Battery | 12°C | 8°C | 15°C | ⚠️ Cold charge risk |
| Ambient | 18°C | 12°C | 22°C | ✅ Normal |
| Fridge | 4°C | 3°C | 5°C | ✅ Normal |
| Heater Outlet | 42°C | 38°C | 45°C | ✅ Normal |

**Cold Charge Warning:** When battery temp < 5°C and solar is charging → alert: "LiFePO4 charging below 0°C can damage cells. Heating pad recommended."

---

## 6. TRIP PLANNER INTEGRATION

### 6.1 Water Autonomy in Trip Viability

Current trip planner shows: "Power autonomy: 4.2 days"
**Add:** "Water autonomy: 2.8 days (fresh), Grey: 1.5 days until full"

**Pre-trip checklist expanded:**
- [ ] Fresh tank full
- [ ] Grey tank dumped
- [ ] Black tank dumped / cassette empty
- [ ] LPG checked
- [ ] Battery temp acceptable for region

### 6.2 Route-Aware Dump Point Suggestions

When planning Melbourne → Cairns:
- "Day 3: Grey tank will be ~75% full. Dump point at [campsite] on your route."
- "Day 5: Fresh water low. Next refill: [campsite with potable water]."
- "Day 7: LPG ~20%. Refill available at [service station]."

### 6.3 Regional Regulation Alerts Per Stop

- "Stop 3 is in NSW National Park. Grey water dumping prohibited."
- "Stop 5 is in QLD. No grey water restrictions."
- "Stop 8 is in NT. Cassette toilets required in some areas."

---

## 7. WIZARD INTEGRATION

### 7.1 "What Are You Running?" Step Expansion

Add to wizard's lifestyle/equipment step:

**Hot Water:**
- [ ] None (cold water only)
- [ ] Gas only (e.g. Suburban SW6DE)
- [ ] Electric only (e.g. small 12V unit)
- [ ] Gas + Electric dual (e.g. Truma Combi)
- [ ] Instant / tankless (e.g. Smarttek)

**Water Tanks:**
- Fresh capacity: [slider: 0–300L]
- Grey capacity: [slider: 0–150L]
- Black system: [None / Cassette / Fixed tank / Composting]

**LPG:**
- [ ] None (all electric)
- [ ] 1× 4.5kg bottle
- [ ] 1× 9kg bottle
- [ ] 2× 9kg bottles
- [ ] Fixed tank (e.g. 30L underfloor)

**Monitoring:**
- [ ] None
- [ ] Standalone tank monitor (SeeLeveL, Garnet)
- [ ] Integrated with power monitor (Victron Cerbo, Simarine)

This feeds into:
- Load profile (water heater fuel mode)
- Tank tracking setup (pre-populated capacities)
- Component recommendations (tank sensors if monitoring selected)

---

## 8. ALERT & NOTIFICATION ARCHITECTURE

### 8.1 Alert Priority Matrix

| Condition | Priority | Channel | Message |
|-----------|----------|---------|---------|
| Black tank > 80% | CRITICAL | Push + In-app | "Black tank 80% full — dump immediately" |
| Fresh < 15% | WARNING | In-app | "Fresh water low — 15% remaining" |
| Grey > 85% | WARNING | In-app | "Grey tank nearly full — find dump point" |
| LPG < 10% | WARNING | In-app + Daily summary | "LPG at 10% — refill today" |
| Battery temp < 0°C + charging | CRITICAL | Push | "Battery freezing — charging paused" |
| Battery temp > 45°C | WARNING | Push | "Battery overheating — reduce load" |
| Sensor offline > 1h | INFO | In-app | "Fresh tank sensor offline — manual mode active" |

### 8.2 Predictive Alerts

- "At your current consumption, fresh water will reach 25% in 1.5 days."
- "Grey tank will be full by Thursday if you don't dump."
- "LPG will last ~3 more days at current heating usage."

---

## 9. EDGE CASES & FAILURE MODES

| Scenario | System Behavior |
|----------|----------------|
| Slosh while driving | 60-second averaging window, discard outliers >2 std dev |
| Sensor above liquid on slope | Flag: "Vehicle angle may affect reading" |
| Resistive strip corrosion | User calibration offset, "re-calibrate" nudge every 90 days |
| LPG pressure low in cold | Store ambient temp, show compensated estimate |
| Sensor disconnected | Heartbeat timeout — mark "sensor offline" after 5 min |
| Multiple hubs same tank | Deduplicate by sensor_id + tank assignment |
| Negative delta (level increases while driving) | Anomaly flag: "Unusual change detected" |
| Clock drift on hub | Use `received_at` (server time) as authoritative |
| Partial payload | Ingest valid fields, mark missing as "stale" |
| User manually overrides | Per-tank "Ignore sensor" toggle, manual mode |
| Winterization (tank drained) | Seasonal profile hides fresh tank from dashboard |
| LPG "100%" = 80% legal | UI shows "80% (legally full)" with educational tooltip |

---

## 10. PHASED BUILD PLAN

### PHASE 1: Schema Foundation (Week 1)
**Goal:** Database ready, no UI yet. All migrations applied, edge functions deployed.

**Sprint 1.1: Database Migrations**
- [ ] `monitoring_readings` — add `channel_type`, `sub_type`, `sensor_id`, `raw_value`, `temperature_compensated_value`
- [ ] `monitoring_connections` — add `hub_type`, `discovered_capabilities`, `last_discovery_at`
- [ ] `system_loads` — add `fuel_source`, `fuel_modes`
- [ ] `campsites` — add water service columns
- [ ] New table: `tank_levels`
- [ ] New table: `regional_sanitation_rules`
- [ ] New table: `water_consumption_profiles`
- [ ] RLS policies for all new tables
- [ ] Seed `regional_sanitation_rules` with AU/US/UK/EU/NZ/ZA data

**Sprint 1.2: Edge Function — fetch-monitoring-data v2**
- [ ] Refactor to modular parser system (power / liquid / gas / thermal)
- [ ] Renogy RBM tank sensor parser (resistance → percentage)
- [ ] Victron Cerbo IO parser (analog/digital inputs)
- [ ] Simarine integrated payload parser
- [ ] Generic MQTT topic parser
- [ ] Temperature compensation for LPG pressure readings
- [ ] Sensor discovery — populate `discovered_capabilities` on connection

**Deliverable:** Database schema live, edge function deployed, zero UI impact.

---

### PHASE 2: Manual Tank Tracking & Loads (Week 2)
**Goal:** Users can manually track tanks and configure water heater loads. UI value without hardware dependency.

**Sprint 2.1: Tank Management UI**
- [ ] `TankManagerPanel` component — manual sliders + history log
- [ ] `TankLevelBar` — horizontal progress with inverted semantics for grey/black
- [ ] `TankHistoryLog` — timestamped updates
- [ ] "Refill / Dump / Reset" action buttons
- [ ] Multiple tank support (main + aux fresh)
- [ ] Add "Water & Gas" tab to Rig Hub

**Sprint 2.2: Water Heater Loads**
- [ ] New load category: "Thermal / Water Heating"
- [ ] `WaterHeaterLoadCard` — fuel mode selector with real-time SoC impact
- [ ] Truma, Whale, Isotherm, Dometic, Renogy presets in load catalog
- [ ] `fuelModes` schema integration
- [ ] SoC projection updates when fuel mode changes
- [ ] "Most builders use gas mode for boondocking" contextual tip

**Sprint 2.3: Water Autonomy Calculation**
- [ ] `calculate-water-autonomy` edge function
- [ ] `useWaterAutonomy` hook
- [ ] Dashboard integration — "Days of water" alongside "Days of power"

**Deliverable:** Users can track tanks manually, configure water heaters, see water autonomy.

---

### PHASE 3: Monitoring Integration (Week 3)
**Goal:** Tank and temperature data auto-populates from Renogy, Victron, Simarine hardware.

**Sprint 3.1: Monitoring Data Pipeline**
- [ ] `fetch-monitoring-data` v2 deployed with new parsers
- [ ] Test against Renogy RBM + tank sensor accessory
- [ ] Test against Victron Cerbo with tank inputs
- [ ] Auto-populate `tank_levels` from monitoring readings
- [ ] Auto-populate temperature readings
- [ ] Sensor offline detection + fallback to manual

**Sprint 3.2: Temperature Monitoring UI**
- [ ] `TempMonitorPanel` — battery, ambient, fridge, heater zones
- [ ] Cold charge warning (LiFePO4 < 0°C)
- [ ] Overheat warning (> 45°C)
- [ ] 24h min/max display
- [ ] Temperature sparkline

**Sprint 3.3: Monitoring Config UI**
- [ ] "Discover sensors" button in monitoring setup
- [ ] Show discovered capabilities: "Found: battery + solar + fresh tank + temperature"
- [ ] Map discovered sensors to tank types (user assigns "Tank 1 = Fresh")
- [ ] Calibration offset input

**Deliverable:** Hardware-connected users see auto-updating tank levels and temperatures.

---

### PHASE 4: Dashboard & Trip Integration (Week 4)
**Goal:** Unified vitals panel, trip planner water awareness, dump point layer.

**Sprint 4.1: Vitals Strip**
- [ ] Replace power-only dashboard hero with unified vitals
- [ ] `BatteryVital`, `TankVital`, `GasVital`, `TempVital` components
- [ ] Responsive: 5-col desktop, 2-col tablet, scrollable mobile
- [ ] Color-coded status orbs (green/amber/red)
- [ ] Click to expand detail panel

**Sprint 4.2: Trip Planner Water Integration**
- [ ] Water autonomy in trip viability panel
- [ ] Pre-trip checklist expanded with tanks + LPG
- [ ] Route-aware dump point suggestions
- [ ] "Day 3: Grey tank ~75% — dump point on route" alert
- [ ] Regional regulation alerts per planned stop

**Sprint 4.3: Dump Point Map Layer**
- [ ] Toggle layer on `/campsites` map
- [ ] Purple dump point icons
- [ ] Filter by services (dump, potable, lpg)
- [ ] Click popup with details + navigate button
- [ ] `get-dump-points` edge function

**Deliverable:** Dashboard shows unified vitals. Trip planner is water-aware. Map has dump points.

---

### PHASE 5: Regulations & Smart Alerts (Week 5)
**Goal:** Regional rules, smart alerts, LPG nuances.

**Sprint 5.1: Regional Sanitation Rules**
- [ ] `get-regional-sanitation-rules` edge function
- [ ] Regulation tooltip component
- [ ] Smart banner: "You're in [Region]. Grey water dumping is [allowed/restricted]."
- [ ] Campsite detail shows local rules
- [ ] "See all rules" link to `/regulations` with region pre-selected

**Sprint 5.2: LPG Intelligence**
- [ ] 80% legal fill education tooltip ("100% on gauge = 80% legal capacity")
- [ ] Temperature compensation display
- [ ] Daily consumption estimate from heating loads
- [ ] "Refill today" predictive alert
- [ ] LPG refill locations on map (AU servos, EU camping shops)

**Sprint 5.3: Alert System**
- [ ] Push notification templates for all alert types
- [ ] In-app alert banner with priority colors
- [ ] Predictive alerts: "Fresh water will reach 25% in 1.5 days"
- [ ] Alert settings panel (toggle per alert type)

**Deliverable:** Users get smart, location-aware alerts. LPG handling is accurate.

---

### PHASE 6: Wizard Integration & Polish (Week 6)
**Goal:** Water questions in wizard, community dump point submissions, final polish.

**Sprint 6.1: Wizard Water Questions**
- [ ] Add hot water, tank, LPG, monitoring questions to wizard
- [ ] Auto-populate tank capacities from wizard answers
- [ ] Pre-select water heater in loads from wizard choice
- [ ] "Based on your Truma Combi, you'll need a 12V gas valve controller..."

**Sprint 6.2: Community Dump Point Submissions**
- [ ] "Add dump point" button on map
- [ ] Submit form: location, services, cost, notes
- [ ] Review queue (lightweight — admin approves)
- [ ] Community points for submissions

**Sprint 6.3: Polish**
- [ ] Mobile responsive audit for all new components
- [ ] Empty states ("No tanks configured yet — add in wizard")
- [ ] Loading skeletons
- [ ] Error boundaries
- [ ] Analytics: track tank updates, fuel mode switches, dump point searches

**Deliverable:** Wizard asks about water. Community can add dump points. Mobile works.

---

## 11. SUCCESS METRICS

| Metric | Baseline | 30-day Target | 90-day Target |
|--------|----------|---------------|---------------|
| Users with tank tracking configured | 0% | 30% | 60% |
| Manual tank updates per week | 0 | 3+ | 5+ |
| Water heater loads added | 0 | 25% of new rigs | 40% |
| Monitoring connections with tank sensors | 0 | 10% | 25% |
| Dump point searches per week | 0 | 50+ | 200+ |
| Regulation tooltip views | 0 | 100+ | 500+ |
| Temperature alert open rate | N/A | >40% | >50% |
| "Water autonomy" feature awareness | 0% | 40% | 70% |

---

## 12. RISK ASSESSMENT

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Schema migration complexity | Medium | Medium | Add columns with defaults, no breaking changes |
| Renogy API changes | Medium | Medium | Modular parser, easy to update |
| LPG sensor accuracy poor | High | Low | Always allow manual override, educate about limitations |
| Regional rules outdated | Medium | Medium | Community submission + admin review workflow |
| Feature bloat perception | Medium | Medium | Phase 1–2 are lean; 3+ only for users with hardware |
| Temperature sensor adoption low | High | Low | Most users won't have temp sensors — UI handles gracefully |
| Dump point data quality | Medium | Medium | Community votes + admin review |

---

## 13. COMPETITIVE POSITION

After this expansion:

| Capability | Victron VRM | Renogy DC Home | Simarine | **Us** |
|---|---|---|---|---|
| Battery monitoring | ✅ | ✅ | ✅ | ✅ |
| Solar monitoring | ✅ | ✅ | ✅ | ✅ |
| Tank monitoring | ❌ | ✅ (RBM only) | ✅ | **✅ Multi-brand** |
| Temperature monitoring | ✅ (Cerbo) | ✅ (RBM) | ✅ | **✅ Multi-brand** |
| LPG monitoring | ❌ | ❌ | ❌ | **✅ Manual + sensor** |
| Dump point map | ❌ | ❌ | ❌ | **✅ UNIQUE** |
| Regional regulations | ❌ | ❌ | ❌ | **✅ UNIQUE** |
| Trip water planning | ❌ | ❌ | ❌ | **✅ UNIQUE** |
| Water heater load planning | ❌ | ❌ | ❌ | **✅ UNIQUE** |
| Unified vitals dashboard | ❌ | ❌ | ❌ | **✅ UNIQUE** |

**Net:** We go from "best power monitoring" to **"only full vehicle operations center."**

---

*Build plan maintained alongside development. Updated 2026-05-13.*