# DIY Off-Grid Advisor — Best-in-Class Campsite & Trip Planner Roadmap
> Written: 2026-04-23
> Supersedes: Travel sprint plans in project_plan.md
> Goal: Become the undisputed best campsite + trip planning tool for off-grid solar travellers

---

## The Vision

> "I plug in my build, plan my route, and the app tells me exactly where I'll run out of power and what to buy to fix it — updated daily with real weather and my actual battery monitor data."

That's the product. The campsite cards are just the data layer. The power budgeting + weather integration + equipment recommendations is the product.

---

## Current State (Honest Assessment)

| What We Have | Status |
|--------------|--------|
| 12 campsites (Australia only) | ✅ Live |
| Monthly PSH columns (psh_jan–psh_dec) | ✅ Schema ready, data NULL — seeder needs run |
| Trip planner with drag reorder | ✅ Live |
| Weather alerts per stop | ✅ Live |
| Community reports table | ✅ Schema ready, no submit UI |
| Full build system data (panels, battery, voltage, chemistry, alternator) | ✅ Live |
| 5-tier licensing | ✅ Live |
| Monitoring integration (Victron VRM, Renogy ONE) | ✅ Live |
| AI edge functions (trip analysis, morning briefing) | ✅ Live |
| Intel icons (signal/Starlink/road/shade) | ✅ Live |
| Month selector | ✅ Live (but no real data yet) |

| What We Don't Have | Gap |
|--------------------|-----|
| Real monthly PSH data in DB | Data problem, not code |
| "Will I Make It?" calculator | The killer feature |
| 14-day weather-adjusted yield | Historical only, no forecast |
| Smart equipment recommendations | Revenue + user value engine |
| Structured community reports | Trust + data quality |
| Route-aware solar optimization | Nobody else has this |
| Offline mode | Table stakes for campers |
| Real monitoring data in trip planner | Closes the prediction loop |
| AI trip optimization | The "holy shit" feature |
| Global campsite database | 12 sites vs iOverlander's 30K+ |

---

## The 10-Sprint Roadmap to Best-in-Class

### Sprint B1: Data Foundation + Sparklines
**Theme: Fix the foundation so everything else works**

1. **Run seeder** to populate 12 monthly PSH columns for all existing campsites
2. **Add mini sparkline** to each campsite card — 12 tiny bars showing monthly solar curve, selected month highlighted
3. **Fix month switching** — verify it actually updates sun hours when data is present
4. **Add `efficiency_factor` column** to `saved_setups` — auto-adjusted from real monitoring data over time
5. **Seed 50 more campsites** via OSM Overpass (expand beyond AU test data)

**Deliverable:** Cards show real month-aware solar with sparklines. 60+ campsites in DB.

---

### Sprint B2: "Will I Make It?" Calculator
**Theme: The screenshot-worthy feature**

1. **Build `TripViabilityEngine`** — for each trip stop, calculate:
   - Driving time from previous stop = alternator charging (if DC-DC charger in build)
   - Solar yield at stop = panel watts × monthly PSH × system efficiency × (1 - forecast cloud %)
   - Starting SoC = previous stop's end SoC + driving charge + solar - overnight drain
   - End SoC = starting - (daily load × nights stayed)
   - Daily load = from user's actual load profile (not estimate)

2. **Build `TripViabilityPanel`** — timeline showing battery % at every point:
   - Green bars: comfortable (>50%)
   - Yellow bars: tight (20-50%)
   - Red bars: critical (<20%)
   - Single number: "Trip viability: 87%"

3. **Add to trip planner** — viability panel above the stops list, updates when stops change

4. **Edge case handling** — what if no alternator? What if no load profile? Graceful degradation.

**Deliverable:** Every trip shows a viability score with per-stop battery timeline.

---

### Sprint B3: 14-Day Weather Integration
**Theme: Make predictions actionable for real trips**

1. **Fetch 14-day forecast** from Open-Meteo for every stop on trip creation + daily refresh
2. **Weather-adjusted yield** = historical PSH × (1 - forecast cloud cover %) × efficiency factor
3. **Daily morning re-calculation** — when user opens app, re-run viability with fresh weather
4. **Smart weather alerts** — not just "rain >60%" but "Rain Tuesday at Byron Bay — your battery will drop to 34% by Wednesday morning. Consider adding a charging day or upgrading to 400W."
5. **Weather confidence indicator** — "Forecast confidence: high (day 1-3), medium (day 4-7), low (day 8-14)"

**Deliverable:** Trip viability updates daily with real weather. Users see exactly how forecast affects their power.

---

### Sprint B4: Smart Equipment Recommendations
**Theme: The investment engine — "what should I buy?"**

1. **Build `InvestmentRecommendationEngine`**:
   - Analyze why trip viability is low (which stop, which factor)
   - Calculate marginal utility of every possible upgrade:
     - Add 100W portable panel → +X% viability, $Y cost
     - Add DC-DC charger → +X% viability from driving, $Y cost
     - Upgrade battery → +X days autonomy, $Y cost
     - Add alternator → +X% viability from driving, $Y cost
   - Rank by ROI (viability gain per dollar)

2. **Build `InvestmentRecommendations` component**:
   - "Your trip viability is 62%. Here's why: Stop 3 only gives 4.1h sun in July, but your 200W system needs 5.2h to break even."
   - "Add a 100W portable panel ($180) → viability jumps to 89%"
   - "Or add a DC-DC charger ($220) → driving between Stop 2 and 3 gives +15% battery → viability 84%"
   - "Or stay one less day at Stop 3 → viability 78%, free"

3. **Affiliate product links** — link to recommended products in our product database (not external affiliates yet)

**Deliverable:** Every trip with viability <90% shows specific, priced upgrade recommendations.

---

### Sprint B5: Structured Community Reports
**Theme: Trust + real-world data quality**

1. **Build `SubmitCampsiteReportModal` v2** with structured fields:
   - System size (auto-filled from active build: "300W panels, 200Ah LiFePO4")
   - Actual yield % (slider: "I got 85% of what the app predicted")
   - Signal quality (1-5 bars)
   - Starlink worked? (Y/N + uptime %)
   - Road condition (dropdown: paved/gravel/rough/4WD)
   - Shade reality vs app prediction ("App said light shade, actually heavy from 2pm")
   - Photos (up to 3)
   - Notes (free text, optional)

2. **Build `CampsiteReportCard`** — show structured data with visual indicators:
   - Yield % badge (green if >80%, yellow 50-80%, red <50%)
   - Signal bars visualization
   - Starlink uptime ring
   - Road condition icon
   - Shade level icon
   - Photo thumbnails

3. **Smart report surfacing** — show the most relevant report to each viewer:
   - "Someone with a 300W system (like yours) got 92% yield here."
   - "3 van lifers with 200W+ panels stayed here last month."

4. **Verification tiers** — Bronze (1 report), Silver (5+), Gold (10+ with photos)

**Deliverable:** Users submit structured reports. Cards show relevant community data. Trust system in place.

---

### Sprint B6: Route-Aware Solar Optimization
**Theme: Nobody else has this**

1. **Build `RouteOptimizer`**:
   - For each candidate campsite near the route, calculate solar yield with user's system
   - Calculate driving distance from previous stop
   - Run power budget forward
   - Score by minimum SoC across all stops

2. **"Optimize my route" button** — reorders stops to maximize minimum battery level

3. **Alternative campsite suggestions** — "This campsite 12km off your route gives 2.3h more sun/day than your current stop. Adding it improves viability from 72% to 91%."

4. **Solar impact of each stop** — in the trip planner, show next to each stop:
   - "+45km driving, +2.7h sun, +18% viability"

**Deliverable:** Users can optimize their route for solar. Alternative campsites suggested with impact calculations.

---

### Sprint B7: Offline Mode
**Theme: Table stakes for campers**

1. **Download offline packs** — "Download Queensland coast pack (12MB)" before leaving
   - Campsite data + solar profiles + photos
   - Cached trip data
   - Historical weather averages (no forecast offline)

2. **Offline power budget calculator** — works without connection, uses historical averages

3. **Offline maps** — Mapbox offline tile packs for downloaded regions

4. **Service worker** — cache static assets, show "You're offline" banner gracefully

5. **IndexedDB storage** — for large offline datasets (campsites, photos, trip data)

**Deliverable:** Full offline functionality for downloaded regions. App works in airplane mode.

---

### Sprint B8: Monitoring Integration in Trip Planner
**Theme: Close the prediction loop**

1. **Pull real SoC** from Victron VRM / Renogy ONE for active system
2. **Compare actual vs predicted yield** — "You got 4.2kWh today, we predicted 4.8kWh. Cloud cover was higher than forecast."
3. **Auto-adjust efficiency factor** — if actual yield is consistently 12% below prediction, adjust the factor
4. **Panel performance alert** — "Your panels are underperforming by 12% vs prediction — check for shade or dirty panels"
5. **Use real SoC as trip starting point** — instead of assuming 100%, use actual current SoC

**Deliverable:** Real monitoring data improves predictions. Predictions improve trip planning. Flywheel effect.

---

### Sprint B9: AI Trip Optimization
**Theme: The "holy shit" feature**

1. **Natural language trip planning** — "I want to go from Melbourne to Cairns in 3 weeks, starting July 1st, with my 300W system."

2. **AI suggests complete itinerary**:
   - Optimal stops with solar data
   - Accounts for seasonal patterns (July = winter in AU = lower sun angles)
   - Suggests tilt adjustments for panels at each latitude
   - Warns about known problem areas
   - Suggests rest days at high-solar sites

3. **Build `AiTripPlannerModal`** — chat-style interface where user describes trip, AI returns structured itinerary

4. **One-click create trip** from AI suggestion — populates trip + stops + dates

5. **Edge function: `optimize-trip`** — Claude AI with access to campsite DB + solar data + user's system

**Deliverable:** Users describe their dream trip in plain English. AI returns a complete, solar-optimized itinerary.

---

### Sprint B10: Scale + Global
**Theme: From 60 campsites to 10,000**

1. **Expand seeder to global OSM data** — query `tourism=camp_site` across all continents
2. **Regional solar data** — Open-Meteo archive API for global locations
3. **Regional pricing** — AU/NZ/UK/US/EU pricing tiers already in DB, wire them up
4. **Multi-language support** — i18n for campsite names, descriptions, facilities
5. **Performance optimization** — virtualized lists, image lazy loading, DB indexing
6. **Community-driven expansion** — user-submitted campsites with admin approval workflow

**Deliverable:** 10,000+ campsites globally. Multi-region, multi-language. Performance scales.

---

## Sprint Dependencies

```
B1 (Data Foundation)
  ↓
B2 (Will I Make It?) ← requires B1 monthly PSH data
  ↓
B3 (Weather) ← requires B2 viability engine
  ↓
B4 (Recommendations) ← requires B2 + B3
  ↓
B5 (Reports) ← independent, can parallel with B2-B4
  ↓
B6 (Route Optimization) ← requires B2 + B3 + B4
  ↓
B7 (Offline) ← requires B1 + B2 + B3
  ↓
B8 (Monitoring) ← requires B2 + B3, can parallel with B6-B7
  ↓
B9 (AI Optimization) ← requires B1-B6
  ↓
B10 (Scale) ← requires everything above
```

**Parallel tracks possible:**
- B5 (Reports) can run alongside B2-B4
- B7 (Offline) can start after B1 completes
- B8 (Monitoring) can run alongside B6-B7

---

## Timeline Estimate

| Sprint | Duration | Cumulative |
|--------|----------|------------|
| B1 | 1 week | Week 1 |
| B2 | 1.5 weeks | Week 2.5 |
| B3 | 1.5 weeks | Week 4 |
| B4 | 1 week | Week 5 |
| B5 | 1 week | Week 6 |
| B6 | 1.5 weeks | Week 7.5 |
| B7 | 2 weeks | Week 9.5 |
| B8 | 1 week | Week 10.5 |
| B9 | 2 weeks | Week 12.5 |
| B10 | 2 weeks | Week 14.5 |

**Total: ~14-15 weeks to best-in-class** (3.5 months)

**MVP milestone (B1-B4): Week 5** — "Will I Make It?" + weather + recommendations. This is the core product.

**Launch-ready milestone (B1-B7): Week 9.5** — Everything a user needs for real trips, including offline.

**Best-in-class milestone (B1-B10): Week 14.5** — AI optimization, global scale, monitoring integration.

---

## Competitive Position After Each Milestone

| Milestone | What We Beat | What We Don't Yet |
|-----------|--------------|-------------------|
| After B1 | Nothing new yet, but data is real | Still just a directory |
| After B2 | iOverlander (they don't do power budgets) | No weather, no recommendations |
| After B3 | Wikicamps, Campendium (no weather-aware solar) | No equipment recommendations |
| After B4 | Everyone (nobody recommends gear based on your trip) | No offline, no route optimization |
| After B5 | Everyone (structured reports > star ratings) | No offline, no AI |
| After B6 | Everyone (route optimization is unique) | No offline, no monitoring |
| After B7 | Everyone (offline mode is table stakes) | No AI, no monitoring loop |
| After B8 | Everyone (monitoring closes the loop) | No AI optimization |
| After B9 | Everyone (AI trip planning is unique) | Scale limited |
| After B10 | Everyone (global scale + all features) | — |

---

## Revenue Opportunities

| Feature | Revenue Model |
|---------|---------------|
| Smart equipment recommendations | Affiliate links to products (Amazon, REI, etc.) |
| AI trip optimization | Premium feature (Vanlifer+ tier) |
| Offline packs | Included in Traveller+, upsell for Scout |
| Monitoring integration | Included in Vanlifer+, upsell for Traveller |
| Global campsite database | Free (growth engine) |
| Structured reports | Free (trust engine) |

---

## Risk Assessment

| Risk | Mitigation |
|------|------------|
| Open-Meteo API limits | Cache aggressively, fallback to historical averages |
| OSM data quality | Community reports + verification tiers |
| Affiliate program complexity | Start with our own product DB links, expand later |
| Offline pack size | Compress images, limit to 50 campsites per pack |
| AI trip optimization accuracy | Start with rule-based, add AI as confidence grows |
| Monitoring API reliability | Graceful fallback to manual SoC input |

---

## Success Metrics

| Metric | Target (3 months post-launch) |
|--------|-------------------------------|
| Campsites in DB | 10,000+ |
| Community reports submitted | 500+ |
| Trips planned | 1,000+ |
| Average trip viability score | >85% |
| Equipment recommendation click-through | 15% |
| Offline pack downloads | 200+ |
| Monitoring-connected users | 100+ |
| AI trip plans created | 200+ |
| NPS score | >50 |

---

*This is the roadmap. Next step: pick a sprint and start building.*