# Appliance Preset Expansion — Full Build Plan & Sprint List

**Initiative:** Turn the load calculator from "generic buckets" into a brand-aware, model-accurate energy planning tool.
**Strategic Value:** A fridge isn't "40L = 45W" — a Dometic CFX3 40L and an Engel MT45 40L have fundamentally different compressor profiles. When users can pick their actual appliance, daily Wh estimates improve 20-40%, battery sizing becomes accurate, and the trip viability planner actually works.
**Scope:** Water heaters, air conditioning, refrigeration, heating, cooking (induction + 12V), water pumps, washing machines, evaporative coolers.

---

## 1. The 6 Appliance Categories

| Category | Why It Matters | Current Presets | Target Presets |
|----------|---------------|-----------------|----------------|
| **Water Heating** | #1 surprise battery killer when on electric element | 10 (7 DC + 3 AC) | 20+ |
| **Air Conditioning** | Highest intermittent draw, seasonal-only, brand variance massive | 5 (1 DC + 4 AC) | 25+ |
| **Refrigeration** | 24/7 baseline load, compressor tech varies wildly | 9 (all DC) | 20+ |
| **Diesel/Combustion Heaters** | Major winter load, startup surge varies 2-3x by brand | 2 (generic) | 8+ |
| **Induction Cooktops** | #1 AC cooking load, power-split behavior matters | 2 (generic) | 8+ |
| **12V Cooking** | Growing category, budget vs premium varies | 3 (generic) | 10+ |
| **Water Pumps** | Intermittent but duty cycle varies by brand | 2 (generic) | 6+ |
| **Washing Machines** | 5th wheeler / large RV / cabin only, emerging | 2 (generic) | 5+ |
| **Evaporative Coolers** | Climate-specific (dry regions) | 1 (generic) | 4+ |

**Total: ~108 new appliance presets** across 9 categories.

---

## 2. The Database: `appliance_specs` Table

The existing `products` table is for **components** (batteries, inverters, panels). Appliances need a dedicated table with appliance-specific fields.

### Schema

```sql
CREATE TABLE appliance_specs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brand text NOT NULL,
  model_name text NOT NULL,
  product_code text,                    -- SKU / model number
  category text NOT NULL,               -- water_heater | climate | refrigeration | heating | cooking | pump | laundry | cooler
  sub_category text NOT NULL,           -- See sub-categories below
  
  -- Electrical profile (primary mode)
  voltage_v integer NOT NULL,           -- 12 | 24 | 240
  type text NOT NULL,                   -- dc | ac
  continuous_watts integer,
  peak_watts integer,
  load_cycle numeric(3,2),              -- 0.00-1.00
  hours_per_day numeric(4,2),
  
  -- Multi-mode appliances (like water heaters, heat pumps)
  has_fuel_modes boolean DEFAULT false,
  fuel_modes jsonb,                     -- Array of {fuel, watts, duty_cycle, label}
  default_fuel_index integer DEFAULT 0,
  
  -- Seasonal behavior
  seasons text[],                       -- ['summer'] | ['winter'] | ['summer','winter']
  
  -- Physical / performance specs
  capacity_l integer,                   -- Fridge litres, water heater tank size
  btu_rating integer,                   -- AC only
  heating_watts integer,                -- For reverse-cycle units (heat pump heating mode)
  cooling_watts integer,                -- For reverse-cycle units (heat pump cooling mode)
  
  -- Usage metadata
  setup_types text[] NOT NULL,          -- ['van','rv','cabin','marine','shed','ute']
  priority text DEFAULT 'flexible',     -- critical | flexible | opportunistic
  usage_mode text DEFAULT 'continuous', -- continuous | cyclic
  concurrent_group text,                -- cooking | climate | refrigeration | electronics | plumbing | tools | other
  
  -- Verification
  verified_by text,                     -- Community verifier name
  verified_at timestamptz,
  community_verified boolean DEFAULT false,
  notes text,
  
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
```

### Sub-Category Taxonomy

| Category | Sub-Categories |
|----------|---------------|
| `water_heater` | `gas_instant`, `gas_storage`, `electric_element`, `heat_pump`, `dc_element`, `diesel` |
| `climate` | `dc_compressor_ac`, `rooftop_240v`, `mini_split`, `portable_ac`, `evaporative`, `diesel_driven` |
| `refrigeration` | `compressor_fridge`, `compressor_freezer`, `absorption_fridge`, `drawer_fridge`, `chest_fridge`, `portable_cooler` |
| `heating` | `diesel_air_heater`, `gas_air_heater`, `electric_fan_heater`, `diesel_water_heater`, `heated_blanket` |
| `cooking` | `induction_cooktop`, `induction_portable`, `12v_kettle`, `12v_oven`, `12v_slow_cooker`, `12v_air_fryer`, `espresso_machine` |
| `pump` | `pressure_pump`, `submersible_pump`, `transfer_pump`, `macerator_pump`, `bilge_pump` |
| `laundry` | `front_load_washer`, `top_load_washer`, `heat_pump_dryer`, `resistive_dryer`, `combo_washer_dryer` |
| `cooler` | `evaporative_personal`, `evaporative_cabin`, `swamp_cooler_12v` |

---

## 3. Preset Master List — All 108 Appliances

### Water Heating — 20 Presets

| # | ID | Brand | Model | Type | Watts | Peak | Modes | Setup Types |
|---|----|-------|-------|------|-------|------|-------|-------------|
| 1 | `truma-combi-4e` | Truma | Combi 4E | DC | 10 | 15 | Gas (~10W), 900W elec, 1800W fast, Mixed | van, rv, ute |
| 2 | `truma-combi-6e` | Truma | Combi 6E | DC | 10 | 15 | Gas (~10W), 900W elec, 1800W fast, Mixed | rv, motorhome |
| 3 | `truma-ultra-rapid` | Truma | Ultra Rapid | DC | 10 | 15 | Gas (~10W), 850W elec | van, rv, ute |
| 4 | `truma-aquago` | Truma | AquaGo Instant | DC | 10 | 15 | Gas only (~10W) | van, rv, ute |
| 5 | `webasto-dual-top` | Webasto | Dual Top | DC | 10 | 15 | Diesel (~10W), 900W elec boost | van, rv |
| 6 | `whale-expanse` | Whale | Expanse | DC | 10 | 15 | Gas (~10W), 850W elec | van, rv |
| 7 | `dometic-hwh` | Dometic | HWH Series | DC | 10 | 15 | Gas (~10W), 1200W elec | rv |
| 8 | `suburban-sw6de` | Suburban | SW6DE | DC | 10 | 15 | Gas (~10W), 1440W elec | rv, caravan |
| 9 | `suburban-sw10de` | Suburban | SW10DE | DC | 10 | 15 | Gas (~10W), 1440W elec | rv, 5th_wheel |
| 10 | `smarttek-tankless` | Smarttek | Tankless Gas | DC | 8 | 12 | Gas only (~8W) | van, rv, ute |
| 11 | `renogy-12v-heater` | Renogy | 12V DC Water Heater | DC | 200 | 220 | DC element only | van, rv, ute |
| 12 | `rinnai-infinity-16` | Rinnai | Infinity 16 | AC | 10 | 15 | Gas instant (~10W DC control) | cabin, shed |
| 13 | `isotemp-slim` | Isotemp | Slim Water Heater | AC | 750 | 900 | 240V element only | marine, cabin |
| 14 | `bosch-compact` | Bosch | Compact Electric | AC | 2000 | 2200 | 240V storage element | cabin |
| 15 | `heat-pump-hw` | Generic | Heat Pump Hot Water | AC | 800 | 1200 | Heat pump only | cabin |
| 16 | `instant-hot-water` | Generic | Instant Electric | AC | 3600 | 4000 | Instant 240V | cabin |
| 17 | `storage-hot-water` | Generic | Storage 240V | AC | 2400 | 2600 | Storage tank element | cabin |
| 18 | `webasto-isotherm` | Webasto | Isotherm Marine | DC | 10 | 15 | Diesel (~10W), 750W elec | marine |
| 19 | `atwood-gas-electric` | Atwood | GC6AA-10E | DC | 10 | 15 | Gas (~10W), 1400W elec | rv, caravan |
| 20 | `precision-temp-rv` | Precision Temp | RV-500 | DC | 10 | 15 | Gas (~10W), 12V fan ~30W | rv, caravan |

### Air Conditioning — 25 Presets

| # | ID | Brand | Model | Type | Cont. | Peak | Duty | Setup Types |
|---|----|-------|-------|------|-------|------|------|-------------|
| 1 | `dometic-rtx-1000` | Dometic | RTX 1000 | DC | 250 | 450 | 0.70 | van, rv |
| 2 | `dometic-rtx-2000` | Dometic | RTX 2000 | DC | 350 | 600 | 0.70 | van, rv |
| 3 | `nomadic-cooling-12v` | Nomadic Cooling | 12V Portable | DC | 300 | 550 | 0.65 | van, rv, ute |
| 4 | `indel-b-sleeping-well` | Indel B | Sleeping Well | DC | 280 | 500 | 0.65 | van, rv |
| 5 | `gree-12v-mini-split` | Gree | 12V Mini-Split | DC | 400 | 700 | 0.60 | van, rv |
| 6 | `webasto-cool-top` | Webasto | Cool Top | DC | 350 | 600 | 0.65 | van, rv |
| 7 | `zero-breeze-mark-2` | Zero Breeze | Mark 2 | DC | 240 | 350 | 0.60 | van, rv, ute |
| 8 | `ecoflow-wave-2` | EcoFlow | Wave 2 | DC | 400 | 600 | 0.65 | van, rv, ute |
| 9 | `dometic-penguin-ii` | Dometic | Penguin II | AC | 1000 | 2800 | 0.70 | rv, caravan, motorhome |
| 10 | `dometic-freshjet` | Dometic | FreshJet | AC | 900 | 2500 | 0.70 | rv, caravan |
| 11 | `coleman-mach-3` | Coleman | Mach 3 | AC | 1100 | 3200 | 0.70 | rv, caravan |
| 12 | `coleman-mach-8` | Coleman | Mach 8 Low-Profile | AC | 1200 | 3500 | 0.70 | rv, caravan |
| 13 | `truma-aventa` | Truma | Aventa | AC | 800 | 2000 | 0.70 | rv, caravan |
| 14 | `advent-air-13-5k` | Advent | Air 13.5k BTU | AC | 1300 | 3500 | 0.70 | rv, caravan |
| 15 | `gree-2-5kw-split` | Gree | 2.5kW Mini-Split | AC | 600 | 1800 | 0.70 | cabin |
| 16 | `gree-3-5kw-split` | Gree | 3.5kW Mini-Split | AC | 800 | 2400 | 0.70 | cabin |
| 17 | `midea-2-5kw-split` | Midea | 2.5kW Mini-Split | AC | 600 | 1800 | 0.70 | cabin |
| 18 | `mitsubishi-2-5kw` | Mitsubishi | 2.5kW Split | AC | 550 | 1600 | 0.70 | cabin |
| 19 | `daikin-2-5kw` | Daikin | 2.5kW Split | AC | 500 | 1500 | 0.70 | cabin |
| 20 | `fujitsu-3-5kw` | Fujitsu | 3.5kW Split | AC | 750 | 2200 | 0.70 | cabin |
| 21 | `bonaire-12v-swampy` | Bonaire | 12V Swampy | DC | 150 | 200 | 1.00 | van, ute |
| 22 | `convair-magicool` | Convair | Magicool 12V | DC | 60 | 80 | 1.00 | van, ute |
| 23 | `marine-ac-unit` | Generic | Marine AC | AC | 1500 | 4500 | 0.70 | marine |
| 24 | `heat-pump-hvac` | Generic | Heat Pump 2.5kW | AC | 600 | 2400 | 0.65 | cabin |
| 25 | `webasto-diavia` | Webasto | Diavia Diesel AC | DC | 10 | 15 | Diesel driven (10W DC control) | marine, truck |

### Refrigeration — 20 Presets

| # | ID | Brand | Model | Type | Cont. | Peak | Duty | Cap. | Setup Types |
|---|----|-------|-------|------|-------|------|------|------|-------------|
| 1 | `dometic-cfx3-35` | Dometic | CFX3 35L | DC | 40 | 80 | 0.28 | 35 | van, rv, ute |
| 2 | `dometic-cfx3-45` | Dometic | CFX3 45L | DC | 45 | 90 | 0.30 | 45 | van, rv, ute |
| 3 | `dometic-cfx3-55` | Dometic | CFX3 55L | DC | 50 | 100 | 0.32 | 55 | van, rv, ute |
| 4 | `dometic-cfx3-75dz` | Dometic | CFX3 75DZ Dual Zone | DC | 65 | 130 | 0.35 | 75 | van, rv, ute |
| 5 | `dometic-cfx3-95dz` | Dometic | CFX3 95DZ Dual Zone | DC | 75 | 150 | 0.38 | 95 | rv, ute |
| 6 | `engel-mt35` | Engel | MT35F | DC | 30 | 50 | 0.45 | 35 | van, rv, ute |
| 7 | `engel-mt45` | Engel | MT45F | DC | 35 | 60 | 0.45 | 45 | van, rv, ute |
| 8 | `engel-mt60` | Engel | MT60F | DC | 45 | 70 | 0.48 | 60 | rv, ute |
| 9 | `arb-zero-47` | ARB | Zero 47L | DC | 45 | 90 | 0.30 | 47 | van, rv, ute |
| 10 | `arb-zero-60` | ARB | Zero 60L | DC | 50 | 100 | 0.32 | 60 | van, rv, ute |
| 11 | `isotherm-cr130` | Isotherm | CR130 | DC | 55 | 110 | 0.35 | 130 | marine, rv |
| 12 | `national-luna-50` | National Luna | Weekender 50 | DC | 50 | 100 | 0.30 | 50 | van, rv, ute |
| 13 | `national-luna-90` | National Luna | Twin 90 | DC | 60 | 120 | 0.32 | 90 | rv, ute |
| 14 | `snomaster-40` | Snomaster | 40L | DC | 45 | 100 | 0.35 | 40 | van, rv, ute |
| 15 | `snomaster-60` | Snomaster | 60L | DC | 55 | 130 | 0.35 | 60 | van, rv, ute |
| 16 | `iceco-go20` | IceCo | GO20 | DC | 35 | 70 | 0.35 | 20 | van, ute |
| 17 | `dometic-rm2350` | Dometic | RM2350 Absorption | DC | 25 | 50 | 0.80 | 120 | rv, caravan |
| 18 | `isotherm-cruise-drawer` | Isotherm | Cruise Drawer 65 | DC | 50 | 100 | 0.35 | 65 | van, rv |
| 19 | `setpower-12v-45` | SetPower | 12V 45L | DC | 40 | 80 | 0.35 | 45 | van, ute |
| 20 | `evercool-12v-30` | Evercool | 30L Portable | DC | 30 | 50 | 0.40 | 30 | van, ute |

### Diesel / Combustion Heaters — 8 Presets

| # | ID | Brand | Model | Type | Cont. | Peak | Duty | Setup Types |
|---|----|-------|-------|------|-------|------|------|-------------|
| 1 | `webasto-air-top-2000` | Webasto | Air Top 2000 STC | DC | 15 | 80 | 0.35 | van, rv, ute |
| 2 | `webasto-air-top-evo` | Webasto | Air Top 2000 EVO | DC | 15 | 80 | 0.35 | van, rv, ute |
| 3 | `eberspacher-d2` | Eberspacher | D2 Airtronic | DC | 12 | 90 | 0.35 | van, rv, ute |
| 4 | `eberspacher-d4` | Eberspacher | D4 Airtronic | DC | 18 | 100 | 0.35 | rv, ute |
| 5 | `planar-2d` | Planar | 2D-12-TM | DC | 18 | 100 | 0.40 | van, rv, ute |
| 6 | `chinese-clone-vevor` | Vevor | Generic Diesel | DC | 20 | 150 | 0.50 | van, rv, ute |
| 7 | `belief-autoterm` | Autoterm | Flow 2D | DC | 15 | 80 | 0.35 | van, rv, ute |
| 8 | `webasto-dual-top` | Webasto | Dual Top (diesel + elec) | DC | 15 | 80 | 0.35 | van, rv |

### Induction Cooktops — 8 Presets

| # | ID | Brand | Model | Type | Cont. | Peak | Setup Types |
|---|----|-------|-------|------|-------|------|-------------|
| 1 | `dometic-pi8022` | Dometic | PI8022 Dual | AC | 1000 | 2200 | van, rv |
| 2 | `dometic-pi9031` | Dometic | PI9031 Premium | AC | 1200 | 2600 | rv, motorhome |
| 3 | `thetford-k1520` | Thetford | K1520 | AC | 900 | 1800 | rv, motorhome |
| 4 | `ciarra-n1` | Ciarra | N1 Single | AC | 1000 | 2000 | van, rv |
| 5 | `karinear-2-burner` | Karinear | 2-Burner | AC | 1000 | 2000 | van, rv |
| 6 | `portable-induction-single` | Generic | Portable Single | AC | 1000 | 2000 | van, rv, cabin |
| 7 | `induction-cooktop-double` | Generic | Domestic Double | AC | 2000 | 3500 | cabin |
| 8 | `induction-cooktop-single` | Generic | Domestic Single | AC | 1200 | 2000 | cabin |

### 12V Cooking — 10 Presets

| # | ID | Brand | Model | Type | Cont. | Peak | Setup Types |
|---|----|-------|-------|------|-------|------|-------------|
| 1 | `travel-buddy-oven` | Travel Buddy | 12V Oven | DC | 120 | 140 | van, rv, ute |
| 2 | `road-chef-press` | Road Chef | 12V Sandwich Press | DC | 150 | 180 | van, rv, ute |
| 3 | `koolatron-kettle` | Koolatron | 12V Kettle | DC | 150 | 170 | van, rv, ute |
| 4 | `12v-rice-cooker` | Generic | 12V Rice Cooker | DC | 100 | 120 | van, rv |
| 5 | `12v-slow-cooker` | Generic | 12V Slow Cooker | DC | 100 | 120 | van, rv |
| 6 | `12v-kettle` | Generic | 12V Kettle | DC | 120 | 140 | van, rv, ute |
| 7 | `12v-air-fryer` | Generic | 12V Air Fryer | DC | 200 | 250 | van, rv |
| 8 | `12v-coffee-maker` | Generic | 12V Coffee Maker | DC | 180 | 220 | van, rv |
| 9 | `12v-toaster` | Generic | 12V Toaster | DC | 150 | 180 | van, rv |
| 10 | `12v-hot-plate` | Generic | 12V Hot Plate | DC | 120 | 150 | van, rv |

### Water Pumps — 6 Presets

| # | ID | Brand | Model | Type | Cont. | Peak | Duty | Setup Types |
|---|----|-------|-------|------|-------|------|------|-------------|
| 1 | `shurflo-2088` | Shurflo | 2088 Pressure | DC | 60 | 90 | 0.10 | van, rv, marine |
| 2 | `shurflo-4008` | Shurflo | 4008 Revolution | DC | 45 | 70 | 0.10 | van, rv, marine |
| 3 | `jabsco-par-max` | Jabsco | Par-Max 2.9 | DC | 70 | 100 | 0.10 | marine, rv |
| 4 | `whale-submersible` | Whale | Submersible | DC | 30 | 50 | 0.10 | van, rv |
| 5 | `flojet-4300` | Flojet | 4300 Series | DC | 55 | 80 | 0.10 | van, rv, marine |
| 6 | `pump-pressure-cabin` | Generic | Cabin Pressure | DC | 120 | 180 | 0.15 | cabin |

### Washing Machines — 5 Presets

| # | ID | Brand | Model | Type | Cont. | Peak | Duty | Setup Types |
|---|----|-------|-------|------|-------|------|------|-------------|
| 1 | `splendide-2100` | Splendide | 2100XC Combo | AC | 500 | 2000 | 0.60 | rv, caravan, motorhome |
| 2 | `pinnacle-18-850` | Pinnacle | 18-850 Combo | AC | 400 | 1800 | 0.60 | rv, caravan |
| 3 | `westland-sales-ventless` | Westland | Eco Spin | AC | 450 | 1800 | 0.60 | rv, motorhome |
| 4 | `lg-wm1388` | LG | WM1388HW Mini | AC | 300 | 1500 | 0.60 | cabin |
| 5 | `bosch-waw28440` | Bosch | WAW28440 Serie 8 | AC | 600 | 2000 | 0.60 | cabin |

### Evaporative Coolers — 4 Presets

| # | ID | Brand | Model | Type | Cont. | Peak | Setup Types |
|---|----|-------|-------|------|-------|------|-------------|
| 1 | `bonaire-12v-swampy` | Bonaire | 12V Swampy | DC | 150 | 200 | van, ute |
| 2 | `convair-magicool` | Convair | Magicool 12V | DC | 60 | 80 | van, ute |
| 3 | `breezair-exq` | Breezair | EXQ 240V | AC | 600 | 800 | cabin |
| 4 | `coolbreeze-cbd` | CoolBreeze | CBD Series | AC | 500 | 700 | cabin |

---

## 4. The Universal Double-Click Editor

### What It Is
Every load row in the 24-hour planner and the load list is **double-clickable** to open an inline editor. This applies to **all loads** — not just appliances.

### Editor Fields
| Field | Behavior |
|-------|----------|
| **Brand** | Searchable autocomplete against `appliance_specs` brand column |
| **Model** | Filters by selected brand; searchable autocomplete against `appliance_specs.model_name` |
| **Product Code** | Optional SKU field; auto-fills if product has a `product_code` |
| **Watts** | Auto-fills from selected product; editable override |
| **Peak Watts** | Auto-fills; editable override |
| **Duty Cycle** | Slider 0-100%; auto-fills from product |
| **Hours/Day** | Editable; affects daily Wh |
| **Fuel/Mode** | Dropdown for multi-mode appliances (gas/electric/mixed/eco/turbo) |
| **Seasons** | Checkbox group for seasonal binding |
| **Auto-calc Amps** | Read-only: `watts / voltage` displayed in real-time |

### Data Flow
```
User double-clicks load row
  → Opens LoadSpecEditor modal
  → User types "Truma" in brand field
  → Dropdown shows: Truma Combi 4E, Truma Combi 6E, Truma Ultra Rapid, Truma AquaGo
  → User selects "Truma Ultra Rapid"
  → All fields auto-populate: watts=10, peak=15, duty=0.25, modes=[gas/elec]
  → User switches fuel mode to "850W electric element"
  → Watts updates to 850, duty cycle stays 0.25
  → Amps auto-calculates: 850W / 12V = 70.8A (shown in red if > fuse rating)
  → User clicks "Save"
  → LoadItem updated with: selectedFuelIndex, fuelModes, watts, peakWatts, customBrand, customModel
```

### Persistence
- Edits are saved to the `LoadItem` object in the active `SavedLoadProfile`
- `customBrand` and `customModel` fields added to `LoadItem` interface
- If user selected a product from `appliance_specs`, store `applianceSpecId` for future lookups
- Syncs to Supabase `load_profiles` table (already exists)

---

## 5. Integration Points

### Wizard Integration
- Appliance presets appear in the wizard's "What's Plugged In" loads step
- When a water heater or AC preset is selected, the **fuel/mode selector** appears inline
- Wizard auto-detects if user has a water heater in their setup and suggests the most common model for that rig type
- Wizard results include: "You selected a Truma Ultra Rapid — most [van] builders in [VIC] use this on gas mode"

### 24-Hour Planner Integration
- Water heaters in gas mode: tiny ~10W sliver on the grid (control board only)
- Water heaters in electric mode: visible block at element wattage (e.g., 850W) with duty cycle width
- AC units: large seasonal blocks (summer only), colored distinctively from cooking loads
- Fridges: 24/7 baseline strip at the bottom of the grid, duty-cycled
- All loads: **double-click anywhere on the row** → LoadSpecEditor opens

### Trip Mode Integration
- Trip viability checks seasonal loads: "You're planning a summer trip — AC is active (+2.8kWh/day)"
- Water heater mode matters: "If you run your Truma on gas instead of electric, you save 2.1kWh/day"
- Fridge brand matters for trip duration: "Your Dometic CFX3 uses ~380Wh/day vs. Engel MT45 at ~520Wh/day"

### Load Shedding / Priority Integration
- Water heaters on electric mode: `priority: "flexible"` — can be shed when SOC drops
- AC units: `priority: "flexible"` — shed first on low battery
- Fridges: `priority: "critical"` — never shed
- Diesel heaters: `priority: "flexible"` — but in winter mode, promoted to "critical"

### Rules Registry Integration
- "Rule AC-001: Running a 240V water heater element on a 12V system requires an inverter sized for peak + 20% headroom"
- "Rule HEAT-003: Chinese diesel heater clones may restart glow plug 2-3x on cold starts — budget 3x startup Wh"
- "Rule FRIDGE-002: Absorption fridges (Dometic RM series) have 3x the daily consumption of compressor fridges — never size them the same"

---

## 6. Sprint Plan — 6 Sprints

### Sprint A1: Water Heater + Aircon Preset Expansion
**Duration:** 3 days  
**Goal:** Add all 45 water heater + aircon presets to `data.ts`

**Tasks:**
- [ ] Add 20 water heater presets (DC + AC) with `fuelModes` where applicable
- [ ] Add 25 aircon presets (DC compressor, rooftop, mini-split, portable, evaporative, diesel)
- [ ] Add `heating_watts` / `cooling_watts` fields for reverse-cycle heat pumps
- [ ] Update `LOAD_CATEGORIES_DC` and `LOAD_CATEGORIES_AC` with new categories
- [ ] Update curated defaults (`CURATED_DC_DEFAULTS` / `CURATED_AC_DEFAULTS`) to include relevant water heater + AC for each rig type
- [ ] Add seasonal binding logic: AC cooling auto-enabled summer, AC heating auto-enabled winter
- [ ] Build check

**Files:**
- `src/pages/loads/data.ts` — major expansion
- `src/pages/loads/components/LoadRow.tsx` — fuel mode selector polish
- `src/pages/loads/components/WaterHeaterFuelModeCard.tsx` — rename/generalize to `ApplianceFuelModeCard`

**Success Criteria:**
- All 45 presets render in the Add Load modal
- Fuel mode switching updates watts and daily Wh in real-time
- Seasonal binding works (AC only shows in relevant seasons)
- No build errors, no broken existing presets

---

### Sprint A2: Refrigeration + Heating + Cooking Preset Expansion
**Duration:** 3 days  
**Goal:** Add all 38 refrigeration + heating + cooking presets

**Tasks:**
- [ ] Add 20 refrigeration presets (compressor, absorption, drawer, chest, portable)
- [ ] Add 8 diesel/combustion heater presets with accurate startup surge profiles
- [ ] Add 8 induction cooktop presets with power-split behavior noted
- [ ] Add 10 12V cooking presets
- [ ] Add 6 water pump presets
- [ ] Add 4 evaporative cooler presets
- [ ] Add 5 washing machine presets (5th wheel / large RV / cabin)
- [ ] Update curated defaults per rig type to include realistic fridge + heater + cooking combos
- [ ] Build check

**Files:**
- `src/pages/loads/data.ts` — continued expansion
- `src/pages/loads/components/LoadsLoadList.tsx` — verify all categories display correctly

**Success Criteria:**
- All 63 new presets render correctly
- Curated defaults per rig type include realistic appliance combinations
- No category overflow in the Add Load modal (scroll or accordion if needed)

---

### Sprint A3: The `appliance_specs` Database Table
**Duration:** 2 days  
**Goal:** Create the backend table and seed it with all 108 appliances

**Tasks:**
- [ ] Create `appliance_specs` table in Supabase (SQL migration)
- [ ] Add RLS policies: read = public, write = admin/spec reviewers only
- [ ] Create `seed_appliance_specs.sql` with all 108 appliances from the master list
- [ ] Add `applianceSpecId` field to `LoadItem` interface
- [ ] Add `customBrand`, `customModel` fields to `LoadItem` interface
- [ ] Build `useApplianceSpecs()` hook — queries `appliance_specs` table
- [ ] Build `searchApplianceSpecs(brand?, model?, category?)` helper
- [ ] Build check

**Files:**
- `supabase/migrations/20260513_appliance_specs.sql`
- `supabase/migrations/20260513_seed_appliance_specs.sql`
- `src/hooks/useApplianceSpecs.ts`
- `src/lib/applianceSearch.ts`
- `src/pages/loads/data.ts` — add new fields to LoadItem interface

**Success Criteria:**
- Table exists with correct schema
- All 108 appliances seeded with accurate specs
- Hook returns data correctly
- RLS policies prevent unauthorized writes

---

### Sprint A4: Universal Double-Click Editor
**Duration:** 3 days  
**Goal:** Build the LoadSpecEditor modal and wire it to all load rows

**Tasks:**
- [ ] Build `LoadSpecEditor` modal component
- [ ] Brand search field with autocomplete against `appliance_specs`
- [ ] Model search field filtered by selected brand
- [ ] Auto-populate: watts, peakWatts, dutyCycle, loadCycle, fuelModes
- [ ] Fuel/mode selector for multi-mode appliances
- [ ] Real-time amps calculation: `watts / voltage` with color coding (green < 50% fuse, amber < 80%, red > 100%)
- [ ] "Save as my unit" checkbox — remembers custom specs for this load type
- [ ] Wire double-click handler on `LoadRow.tsx`
- [ ] Wire double-click handler on `DraggableHourlyGrid` rows
- [ ] Wire double-click handler on `LoadProfileRow`
- [ ] Persist edits to `SavedLoadProfile` and sync to Supabase
- [ ] Build check

**Files:**
- `src/pages/loads/components/LoadSpecEditor.tsx` — NEW
- `src/pages/loads/components/LoadRow.tsx` — add double-click handler
- `src/pages/loads/components/DraggableHourlyGrid.tsx` — add double-click handler
- `src/pages/loads/components/LoadProfileRow.tsx` — add double-click handler
- `src/pages/loads/data.ts` — add `customBrand`, `customModel`, `applianceSpecId` to LoadItem

**Success Criteria:**
- Double-clicking any load opens the editor
- Searching "Dometic" shows all Dometic products in dropdown
- Selecting a product auto-fills all electrical specs
- Fuel mode switching updates the grid display in real-time
- Edits persist across page refresh
- Mobile: long-press as fallback for double-click

---

### Sprint A5: Fuel Mode System Expansion + Seasonal Intelligence
**Duration:** 2 days  
**Goal:** Generalize the fuel mode system beyond water heaters, add seasonal auto-binding

**Tasks:**
- [ ] Generalize `WaterHeaterFuelModeCard` → `ApplianceModeCard` (works for any multi-mode appliance)
- [ ] Add mode switching to: heat pumps (cool/heat), diesel heaters (diesel/elec), 3-way fridges (12V/240V/gas)
- [ ] Build `SeasonalAutoBinder` — when user selects a seasonal preset, auto-enable/disable based on active seasons
- [ ] Add "Summer AC" vs "Winter Heating" toggle in seasonal profile switcher
- [ ] When user switches from summer to winter profile: AC loads disable, heating loads enable
- [ ] When user switches from winter to summer: heating loads disable, AC loads enable
- [ ] Visual indicator on load rows: "Summer only", "Winter only", "All year"
- [ ] Build check

**Files:**
- `src/pages/loads/components/ApplianceModeCard.tsx` — NEW (generalized from WaterHeaterFuelModeCard)
- `src/pages/loads/components/SeasonalAutoBinder.tsx` — NEW
- `src/pages/loads/components/LoadRow.tsx` — mode card integration
- `src/pages/loads/components/SeasonalLoadPlan.tsx` — seasonal toggle integration

**Success Criteria:**
- A heat pump shows "Cooling" and "Heating" modes in the editor
- A 3-way fridge shows "12V / 240V / Gas" modes
- Switching seasonal profile auto-enables/disables relevant loads
- Visual badges show seasonal status on each load row

---

### Sprint A6: Integration + Polish + Analytics
**Duration:** 2 days  
**Goal:** Wire everything together, add analytics, polish UX

**Tasks:**
- [ ] Wire wizard loads step to suggest appliance presets based on rig type
- [ ] Wizard: "Most van builders in VIC choose the Dometic CFX3 45L" — community data-driven suggestions
- [ ] Trip mode: water heater fuel mode affects daily Wh calculation
- [ ] Trip mode: fridge brand affects daily Wh (Dometic vs Engel difference shown)
- [ ] Add appliance preset usage analytics:
  - Which presets are most commonly selected per rig type
  - Which fuel modes are preferred (gas vs electric for water heaters)
  - Which brands are most common in the community
- [ ] Add "Appliance not listed?" CTA in the editor → feeds into product request flow
- [ ] Mobile responsiveness: editor modal works on small screens, long-press fallback
- [ ] Keyboard shortcuts: `Enter` to save, `Esc` to close, `Tab` to navigate fields
- [ ] Accessibility: ARIA labels, focus traps, screen reader announcements
- [ ] Build check

**Files:**
- `src/components/feature/NewRigWizard.tsx` — wizard integration
- `src/pages/loads/components/AddLoadModal.tsx` — appliance-first ordering
- `src/pages/trip-mode/page.tsx` — trip mode integration
- `src/lib/wizardAnalytics.ts` — add appliance preset tracking

**Success Criteria:**
- Wizard suggests realistic appliances for the selected rig type
- Trip mode shows accurate daily Wh with appliance-specific profiles
- Analytics track preset selection rates
- "Appliance not listed?" CTA creates a product request
- Editor works on mobile (long-press + modal)
- All keyboard shortcuts functional

---

## 7. Rollout Order (Progressive Release)

| Week | Sprint | What Ships | User Impact |
|------|--------|-----------|-------------|
| Week 1 | A1 | Water heaters + Aircon (45 presets) | Users can now plan with Truma Ultra Rapid, Dometic RTX, etc. |
| Week 2 | A2 | Fridges + Heaters + Cooking + Pumps + Washers + Coolers (63 presets) | Full appliance coverage across all major categories |
| Week 3 | A3 | `appliance_specs` database + seed | Backend ready for community contributions |
| Week 4 | A4 | Double-click editor | Users can customize ANY load with brand/model lookup |
| Week 5 | A5 | Fuel modes + Seasonal binding | Heat pumps switch cool/heat, AC auto-enables in summer |
| Week 6 | A6 | Full integration + analytics | Wizard suggests appliances, trip mode uses real profiles |

---

## 8. Competitive Position

After this initiative completes, no competitor in the off-grid space will have:

| Capability | Victron Toolkit | Renogy | EXPLORIST.life | Us (Post-A6) |
|---|---|---|---|---|
| Brand-specific appliance presets | ❌ | ❌ | ❌ | **108 presets** |
| Fuel mode switching (gas/elec/mixed) | ❌ | ❌ | ❌ | **✅ All dual-fuel appliances** |
| Double-click spec editor | ❌ | ❌ | ❌ | **✅ Every load** |
| Community appliance database | ❌ | ❌ | ❌ | **✅ appliance_specs table** |
| Seasonal auto-binding | ❌ | ❌ | ❌ | **✅ Auto-enable/disable** |
| Real brand/model Wh variance | ❌ | ❌ | ❌ | **✅ Dometic vs Engel = 30% diff** |
| Heat pump cool/heat modes | ❌ | ❌ | ❌ | **✅ Mode-dependent wattage** |
| Washing machines for big rigs | ❌ | ❌ | ❌ | **✅ Splendide, Pinnacle, etc.** |

**Unfair advantage:** We know the user's actual build (voltage, battery, inverter). When they select a Dometic RTX 2000, we can instantly flag: "Your 2000W inverter can't handle the 600W peak — upgrade to 2500W+" or "Your 200Ah battery gives you 4.2 hours of continuous RTX runtime."

---

## 9. Community Flywheel (Post-Launch)

Once the `appliance_specs` table is live, the community can contribute:

1. **"My appliance isn't listed"** → CTA in editor → feeds `product_requests` table
2. **Spec Reviewers** validate submitted appliances → add to `appliance_specs`
3. **Contributors earn points** for verified appliance submissions (50 pts = "Appliance Pioneer")
4. **Sentinel Program** tier progression: scout → spotter → sleuth → guardian → sentinel
5. **Regional variants** tracked: AU model vs US model vs EU model of same appliance

**Target:** 10 new community-contributed appliances per month after launch.

---

## 10. Exit Criteria (Phase A Complete)

1. ✅ 108 appliance presets live across 9 categories
2. ✅ `appliance_specs` database table seeded with all presets
3. ✅ Double-click editor functional on all load rows (desktop + mobile)
4. ✅ Fuel/mode switching works for water heaters, heat pumps, 3-way fridges, diesel heaters
5. ✅ Seasonal auto-binding: AC loads enable summer, heating loads enable winter
6. ✅ Wizard suggests realistic appliances per rig type
7. ✅ Trip mode uses appliance-specific Wh profiles (not generic buckets)
8. ✅ Analytics tracking preset selection rates
9. ✅ "Appliance not listed?" CTA feeds product request pipeline
10. ✅ Mobile responsive (editor modal, long-press fallback)
11. ✅ Accessibility: keyboard nav, ARIA labels, screen reader support
12. ✅ Build passes clean

---

## 11. Success Metrics

| Metric | Baseline | Target (30 days post-launch) |
|--------|----------|------------------------------|
| Daily Wh estimate accuracy (vs. user-reported actual) | ±40% (generic buckets) | ±15% (brand-specific) |
| Users who customize a load with editor | 0% | >30% |
| Water heater fuel mode switches (gas→elec or reverse) | N/A | >20% of water heater users |
| Appliance preset selection rate (vs. generic) | 0% | >60% of new loads |
| "Appliance not listed" product requests | 0/month | >10/month |
| Trip viability accuracy (predicted vs. actual SOC) | ±25% | ±12% |
| Community-contributed appliances added | 0/month | >5/month |

---

*This is a living document. Updated 2026-05-13.*